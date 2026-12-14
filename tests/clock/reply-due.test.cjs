'use strict';
// With a model on, a skip stops at the minute a reply to the player is due and the person is at the computer; the clock waits ('reply'
// hold) until the words are there, and the line keeps its due minute (docs/messenger-presence.md "Time skips", docs/time-model.md 6).
const test = require('node:test');
const assert = require('node:assert/strict');
const { newGame } = require('../helpers/game.cjs');

const abs = s => s.day * 1440 + s.minute;
const flush = () => new Promise(r => setTimeout(r, 0));
// A model whose reply resolves only when the test says so.
function slowModel() {
  const calls = [];
  const reply = (st, id, text) => new Promise(res => calls.push({ id, text, res }));
  const answer = (i = 0, text = 'no hej, wszystko gra') => calls[i].res({ ops: [{ kind: 'SAY', data: { text } }] });
  return { reply, calls, answer };
}
function game(o, model) {
  const t = newGame({ ...o, model: model ? { reply: model.reply } : 'offline' });
  t.s.queue = []; t.s.weekLoaded = [0, 1, 2, 3, 4, 5, 6, 7];
  return t;
}
function wrote(t, id, text = 'cześć, co słychać?') {
  const { g, s } = t;
  s.chats[id].push({ who: 'it', at: g.CLOCK.hhmm(s.minute), day: s.day, min: s.minute, text, id: 'chat:' + id + ':' + s.chats[id].length, awaitingReply: true, source: 'ego', seenAt: { day: s.day, minute: s.minute } });
  return g.PRESENCE.enqueue(s, id, { text, topic: 'matter', source: 'x', claims: [] });
}
const after = (s, id) => { const i = s.chats[id].findIndex(m => m.who === 'it'); return s.chats[id].slice(i + 1); };
const beats = (t, n) => { const out = []; for (let i = 0; i < n; i++) out.push(t.g.SESSION.beat(t.s)); return out; };

test('a wait stops at the due minute; the hold lets the pump deliver, stamped at the due minute; the scripted line comes after', async () => {
  const m = slowModel(), t = game({ seed: 'due', day: 3, minute: 19 * 60 }, m), { g, s } = t;
  g.PRESENCE.reset();
  g.CLOCK.schedule(s, { id: 'wk_x', day: 3, minute: 19 * 60 + 1, kind: 'chat', from: 'adam', pl: 'a przy okazji', en: 'by the way' });
  const e = wrote(t, 'adam');
  const r = g.SESSION.wait(s, 120);
  assert.equal(r.interrupt.kind, 'reply-due');
  assert.equal(r.interrupt.from, 'adam');
  assert.equal(abs(s), e.due, 'stopped at the due minute');
  assert.ok(g.SESSION.held(s).includes('reply'));
  assert.deepEqual(g.SESSION.wait(s, 30).interrupt.kind, 'held', 'no second skip while the words are awaited');
  const b1 = g.SESSION.beat(s);
  assert.equal(b1.waiting, true); assert.equal(b1.minute, false);
  assert.ok(b1.typing.some(x => x.id === 'adam' && x.on), 'typing at once');
  await flush();
  assert.equal(m.calls.length, 1, 'the model was asked');
  beats(t, 5);
  assert.equal(abs(s), e.due, 'the clock stands');
  m.answer(0); await flush();
  const b2 = g.SESSION.beat(s);
  assert.equal(b2.answered.length, 1);
  await b2.answered[0].done;
  assert.ok(!g.SESSION.held(s).includes('reply'), 'released');
  const lines = after(s, 'adam');
  assert.equal(lines.length, 1);
  assert.ok(/^reply/.test(lines[0].source));
  assert.equal(lines[0].min, e.due % 1440, 'stamped at its due minute');
  g.SESSION.wait(s, 30);
  assert.deepEqual([...after(s, 'adam').map(x => x.week || 'reply')], ['reply', 'wk_x'], 'the scripted line follows the reply');
});

test('a wait that starts over an overdue reply returns at once with 0 minutes', () => {
  const m = slowModel(), t = game({ seed: 'over', day: 3, minute: 19 * 60 }, m), { g, s } = t;
  g.PRESENCE.reset();
  const e = wrote(t, 'adam'); e.due = abs(s);
  const r = g.SESSION.wait(s, 120);
  assert.equal(r.interrupt.kind, 'reply-due'); assert.equal(r.minutes, 0);
});

test('a reply due while the person is offline does not stop the wait', () => {
  const m = slowModel(), t = game({ seed: 'away', day: 3, minute: 19 * 60 }, m), { g, s } = t;
  g.PRESENCE.reset();
  assert.equal(g.PRESENCE.status(s, 'ewa'), 'offline');
  const e = wrote(t, 'ewa');
  e.due = abs(s) + 10;   // due while she is still away from the computer
  const r = g.SESSION.wait(s, 60);
  assert.notEqual(r.interrupt && r.interrupt.kind, 'reply-due');
  assert.ok(!g.SESSION.held(s).includes('reply'));
  assert.ok(s.presence.queue.ewa, 'still owed: it lands when she is back');
});

test('after 20 beats without the words the offline voice answers and the hold is released', () => {
  const m = slowModel(), t = game({ seed: 'safe', day: 3, minute: 19 * 60 }, m), { g, s } = t;
  g.PRESENCE.reset();
  const e = wrote(t, 'adam');
  g.SESSION.wait(s, 120);
  assert.ok(g.SESSION.held(s).includes('reply'));
  const out = beats(t, 19);
  assert.ok(g.SESSION.held(s).includes('reply'), 'still waiting after 19 beats');
  assert.ok(out.every(x => !x.delivered.length));
  const last = g.SESSION.beat(s);
  assert.ok(last.delivered.some(x => x.reply && x.from === 'adam'), 'answered by the bank');
  assert.ok(last.typing.some(x => x.id === 'adam' && !x.on));
  assert.ok(!g.SESSION.held(s).includes('reply'));
  assert.equal(s.presence.queue.adam, undefined);
  const lines = after(s, 'adam');
  assert.equal(lines.length, 1); assert.equal(lines[0].min, e.due % 1440);
});

test('ordinary beats: the due minute does not pass a reply whose words are not there', async () => {
  const m = slowModel(), t = game({ seed: 'beats', day: 3, minute: 19 * 60 }, m), { g, s } = t;
  g.PRESENCE.reset();
  const e = wrote(t, 'adam');
  const r = t.advance(60);
  assert.deepEqual([...r.held], ['reply']);
  assert.equal(abs(s), e.due, 'the clock stands at the due minute');
  await flush();
  m.answer(0); await flush();
  const r2 = g.SESSION.advance(s, { beats: 1 });
  assert.equal(r2.answered.length, 1);
  await r2.answered[0].done;
  assert.ok(!g.SESSION.held(s).includes('reply'));
  assert.equal(after(s, 'adam')[0].min, e.due % 1440);
});

test('with no model hook a wait never stops on reply-due and nothing is held', () => {
  const t = game({ seed: 'none', day: 3, minute: 19 * 60 }), { g, s } = t;
  const e = wrote(t, 'adam');
  const r = g.SESSION.wait(s, 120);
  assert.equal(r.interrupt.kind, 'chat');
  assert.equal(abs(s), e.due);
  assert.equal(g.PRESENCE.owedNow(s).length, 0);
  assert.ok(!g.SESSION.held(s).includes('reply'));
});
