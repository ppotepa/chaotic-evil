'use strict';
// Regressions for async work that must keep its game-time identity across skips and sleep.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox, storageStub } = require('../helpers/game.cjs');

const deferred = () => {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  return { promise, resolve };
};
const expose = `({get state(){return state}, initial, WORLD, OS, PIPE, CLOCK, SESSION, PRESENCE, LLMHOOK, MORNINGS, sendChat, submitMail, chatLocked, waitLine, save, answerMail:CLOCK.answerMail, resetForTest(){sessionToken++;state=initial()}})`;
function play(localStorage = storageStub()) {
  const g = load({ suffix: expose }).run(sandbox({ localStorage }));
  if (!g.state.started) { const seed = g.initial(); Object.assign(g.state, seed); g.state.started = true; }
  g.WORLD.ensure(g.state).seed = 'send-reservation';
  g.CLOCK.start(g.state); g.OS.open('chat');
  return g;
}
async function send(g, text = 'hej') {
  g.state.activeNpc = Object.keys(g.state.contacts)[0];
  await g.OS.input.type('chat.box', text, { pace: 0 });
  return g.sendChat();
}
const pump = () => new Promise(resolve => setImmediate(resolve));

test('send reserves its reply before classification; Wait keeps the send-time due', async () => {
  const g = play(), gate = deferred(), st = g.state;
  g.LLMHOOK.classify = async () => gate.promise;
  const start = st.day * 1440 + st.minute;
  const pending = send(g);
  await pump();
  const outgoing = st.chats[st.activeNpc].find(m => m.who === 'it');
  assert.ok(outgoing, 'the sent line is recorded while classification is pending');
  const reserved = g.PRESENCE.ensure(st).queue[st.activeNpc];
  assert.ok(reserved, 'reply obligation is already in the presence queue');
  assert.equal(reserved.source, outgoing.id);
  const due = reserved.due;
  assert.ok(due > start);
  const npcBefore = st.chats[st.activeNpc].filter(m => m.who === 'npc').length;
  g.CLOCK.wait(st, Math.max(0, due - start - 1));
  assert.equal(g.PRESENCE.ensure(st).queue[st.activeNpc].due, due);
  gate.resolve({ applied: [] });
  await pending;
  await pump();
  g.CLOCK.wait(st, 2);
  const arrived = st.chats[st.activeNpc].filter(m => m.who === 'npc').slice(npcBefore);
  const reply = arrived[0];
  assert.ok(reply, 'the reserved reply is delivered');
  assert.equal(reply.day * 1440 + reply.min, due);
  assert.equal(arrived.length, 1, 'one reservation produces one reply');
});

test('a late classifier after sleep cannot mutate the closed day', async () => {
  const g = play(), gate = deferred(), st = g.state;
  g.LLMHOOK.classify = async () => gate.promise;
  const pending = send(g, 'hej'); await pump();
  g.SESSION.sleep(st);
  const afterSleep = JSON.stringify({day: st.day, minute: st.minute, queue: st.queue, world: st.world});
  gate.resolve({ applied: [{ op: 'CLAIM', data: { subject: 'late' } }] });
  await pending; await pump();
  assert.equal(JSON.stringify({day: st.day, minute: st.minute, queue: st.queue, world: st.world}), afterSleep,
    'stale async work must not alter the slept session');
  assert.notEqual(st.day, 0);
});

test('a late classifier after save and reset cannot mutate the new session', async () => {
  const g = play(), gate = deferred(), st = g.state;
  g.LLMHOOK.classify = async () => gate.promise;
  const pending = send(g, 'hej'); await pump();
  g.save();
  const saved = JSON.stringify(st);
  g.resetForTest();
  const fresh = JSON.stringify(g.state);
  gate.resolve({ applied: [{ op: 'CLAIM', data: { subject: 'late' } }] });
  await pending; await pump();
  assert.equal(JSON.stringify(g.state), fresh);
  assert.notEqual(fresh, saved);
});

test('mail reply reserves its scheduled day before async wording and survives sleep', async () => {
  const g = play(), gate = deferred(), st = g.state, id = Object.keys(st.contacts)[0];
  g.CLOCK.modelOn = () => true;
  g.LLMHOOK.reply = async () => gate.promise;
  const pending = g.answerMail(st, { to: id, subject: 'Pytanie', body: 'Czy jesteś?' });
  await pump();
  const reserved = st.queue.find(e => e.kind === 'mail' && e.subject_pl === 'Re: Pytanie');
  assert.ok(reserved, 'mail event and delivery day are reserved before model wording resolves');
  const due = reserved.day * 1440 + reserved.minute;
  const fallback = reserved.pl;
  g.CLOCK.sleep(st);
  const delivered = st.mail.find(m => m.fromId === id && m.subjectPL === 'Re: Pytanie');
  assert.ok(delivered, 'sleep delivers the reserved letter');
  gate.resolve({ ops: [{ kind: 'SAY', data: { npc: id, text: 'Jutro.' } }] });
  const result = await pending;
  assert.equal(result.day * 1440 + result.minute, due);
  assert.equal(result.pl, fallback, 'late words do not rewrite an already delivered letter');
  assert.equal(delivered.pl, fallback);
  assert.equal(st.queue.filter(e => e.id === reserved.id).length, 0, 'delivered reservation is removed once');
});

test('a saved pending real chat reloads locked, settles once, and survives morning restore against late callbacks', async () => {
  let saved = null;
  const storage = storageStub(null, { setItem(_key, value) { saved = value; } });
  const mornings = new Map();
  const morningStorage = storageStub(null, {
    getItem(key) { return mornings.get(key) ?? null; },
    setItem(key, value) { mornings.set(key, value); },
    removeItem(key) { mornings.delete(key); }
  });
  const g = play(storage), gate = deferred(), st = g.state;
  g.MORNINGS.setStorage(morningStorage);
  let classifyCalls = 0;
  g.LLMHOOK.classify = async () => { classifyCalls++; return gate.promise; };
  const pending = send(g, 'Pytanie o poranek'); await pump();
  const id = st.activeNpc, line = st.chats[id].find(m => m.who === 'it');
  assert.ok(line?.awaitingReply);
  assert.equal(classifyCalls, 1);
  const queued = g.PRESENCE.ensure(st).queue[id];
  assert.ok(queued?.classifying);
  assert.equal(queued.source, line.id);
  g.MORNINGS.save(st);
  g.save();
  assert.ok(saved, 'the pending queue is written through normal save storage');

  const reloaded = play(storageStub(saved));
  const restored = reloaded.state;
  restored.activeNpc = id; reloaded.OS.open('chat');
  assert.ok(restored.chats[id].some(m => m.id === line.id && m.awaitingReply));
  assert.equal(reloaded.chatLocked(id), true, 'saved awaitingReply keeps chat input locked after reload');
  assert.match(reloaded.waitLine(id), /Waiting|Czekam/);
  const q = reloaded.PRESENCE.ensure(restored).queue[id];
  assert.equal(q.source, line.id);
  assert.equal(q.due, queued.due);

  reloaded.PRESENCE.settleAll(restored);
  const afterSettle = JSON.stringify({ queue: restored.presence.queue, world: restored.world });
  reloaded.PRESENCE.settleAll(restored);
  assert.equal(JSON.stringify({ queue: restored.presence.queue, world: restored.world }), afterSettle,
    'local settlement and its pledge effects happen once');
  reloaded.MORNINGS.setStorage(morningStorage);
  assert.equal(reloaded.MORNINGS.restore(st.day), true);
  const morningState = reloaded.state;
  const morningAfterRestore = JSON.stringify({ queue: morningState.presence.queue, world: morningState.world });
  gate.resolve({ applied: [{ op: 'CLAIM', data: { subject: 'late model claim' } }] });
  await pending; await pump();
  assert.equal(classifyCalls, 1, 'settling a restored save does not classify it a second time');
  assert.equal(JSON.stringify({ queue: morningState.presence.queue, world: morningState.world }), morningAfterRestore,
    'late pre-restore result cannot rewrite the restored morning');
});

test('legacy awaitingReply without a saved queue is recovered without duplicating a reply', async () => {
  const g = play(), gate = deferred(), st = g.state;
  g.LLMHOOK.classify = async () => gate.promise;
  const pending = send(g, 'Stary zapis'); await pump();
  const id = st.activeNpc, outgoing = st.chats[id].find(m => m.who === 'it');
  assert.ok(outgoing?.awaitingReply);
  delete st.presence;
  const legacyRaw = JSON.stringify(st);
  const reloaded = play(storageStub(legacyRaw));
  const old = reloaded.state; old.activeNpc = id; reloaded.OS.open('chat');
  assert.equal(reloaded.chatLocked(id), true, 'legacy awaitingReply remains visible as a pending turn');
  assert.match(reloaded.waitLine(id), /Waiting|Czekam/);
  reloaded.PRESENCE.settleAll(old);
  reloaded.PRESENCE.settleAll(old);
  const npcLines = old.chats[id].filter(m => m.who === 'npc');
  assert.ok(npcLines.length <= 1, 'legacy recovery does not create duplicate replies');
  gate.resolve({ applied: [] }); await pending; await pump();
});

test('slow outgoing-mail classification cannot change state after delivery or sleep', async t => {
  for (const finish of ['delivery', 'sleep']) await t.test(finish, async () => {
    const g = play(), gate = deferred(), st = g.state;
    g.LLMHOOK.classify = async () => gate.promise;
    const to = Object.keys(st.contacts)[0], subject = 'Pytanie';
    const p = g.PIPE.sendMail(st, { toId: to, subject, body: 'Czy to prawda?', current: () => true,
      reserve: r => g.answerMail(st, { to, subject, body: r.mail.text, source: r.mail.id, current: () => true }) });
    await pump();
    const sent = st.mail.find(m => m.folder === 'sent');
    assert.ok(sent?.classifying, 'the actual sent letter has an in-flight classifier');
    const event = st.queue.find(e => e.kind === 'mail' && e.inReplyTo === sent.id);
    assert.ok(event, 'the reply is reserved while classification is pending');
    if (finish === 'delivery') {
      for (let i = 0; i < 20 && st.queue.some(e => e.id === event.id); i++) g.CLOCK.wait(st, 120);
      assert.equal(st.queue.some(e => e.id === event.id), false, 'reserved reply was actually delivered');
    }
    else g.CLOCK.sleep(st);
    const snapshot = JSON.stringify({ mail: st.mail, queue: st.queue, world: st.world });
    gate.resolve({ applied: [{ op: 'CLAIM', data: { subject: 'late mail claim' } }] });
    await p; await pump();
    assert.equal(JSON.stringify({ mail: st.mail, queue: st.queue, world: st.world }), snapshot,
      'late classification cannot alter the delivered letter, queue, or world');
    assert.equal(sent.classifying, undefined);
  });
});
