'use strict';
// Offline timing and settlement conflicts from T1 / ST3. No provider or server is used.
const test = require('node:test');
const assert = require('node:assert/strict');
const { newGame } = require('../helpers/game.cjs');

const flush = () => new Promise(resolve => setImmediate(resolve));
const abs = s => s.day * 1440 + s.minute;
function game(day = 3, minute = 19 * 60) {
  const t = newGame({ seed: 'ego-conflicts', day, minute });
  t.s.queue = []; t.s.weekLoaded = [0, 1, 2, 3, 4, 5, 6, 7];
  t.g.PRESENCE.reset();
  return t;
}
function write(t, id = 'adam', text = 'no weź', due = abs(t.s) + 1, classifying = false) {
  const { g, s } = t;
  const msg = { who: 'it', id: `test:${id}:${s.chats[id].length}`, day: s.day, min: s.minute,
    at: g.CLOCK.hhmm(s.minute), text, awaitingReply: true };
  s.chats[id].push(msg);
  const e = g.PRESENCE.enqueue(s, id, { text, source: msg.id, topic: null, claims: [], classifying });
  e.due = due;
  return e;
}
function fourPushes(t) {
  const { s, g } = t, W = g.WORLD;
  W.ensure(s).img.adam.trust = 75;
  for (let i = 0; i < 4; i++) {
    const min = 19 * 60 + i * 2;
    s.chats.adam.push({ who: 'it', day: s.day, min, at: g.CLOCK.hhmm(min), text: 'no weź' });
    s.chats.adam.push({ who: 'npc', day: s.day, min: min + 1, at: g.CLOCK.hhmm(min + 1), text: 'hmm' });
  }
  assert.equal(W.planOf(s, 'adam').exit, 'now', 'four exchanges make END an allowed outcome');
}
const say = (id, text) => ({ kind: 'SAY', data: { npc: id, text } });
const end = (id, reason = 'bored') => ({ kind: 'END', data: { npc: id, reason } });
function delivery(t, delivered) {
  return {
    typing() {},
    reply(id, e, answer, opts) {
      delivered.push(t.g.PIPE.turn(t.s, 'reply', id, e.text, { ...opts, answer }));
    }
  };
}
function replyCount(s, id = 'adam') { return s.chats[id].filter(m => m.who === 'npc').length; }

test('Friday opener reserves the disclosure for the scripted line but keeps a harmless reply', () => {
  for(const [text,blocked] of [
    ['wywalili mnie dzisiaj z net-serwisu',true],['I got fired today',true],
    ['I still have company files.',true],['daj mi chwilę, ok?',false],['can we talk?',false]
  ]){
    const {g,s}=game(0,911);
    s.chats.adam=[{who:'npc',week:'d0_adam_hi',day:0,min:901,id:'hi',text:'hej'},
      {who:'it',day:0,min:903,id:'answer',text:'jasne'}];
    const out=g.PIPE.turn(s,'reply','adam','jasne',{answer:{ops:[say('adam',text)]}});
    assert.equal(s.chats.adam.length,3);
    assert.equal(s.chats.adam.at(-1).text===text,!blocked,text);
    assert.equal(out.dropped.some(d=>d.reason==='story_order'),blocked);
    assert.equal(out.applied.filter(a=>a.op==='SAY').length,1);
    assert.equal(out.via,blocked?'fallback':'model');
  }
});

test('delivery after the story event preserves a truthful follow-up and rejects a different day',()=>{
  const {g,s}=game(0,948);
  s.chats.adam=[{who:'npc',week:'d0_adam_hi',day:0,min:901,id:'hi',text:'hej'},
    {who:'it',day:0,min:903,id:'answer',text:'jasne'},
    {who:'npc',week:'w0_1945_adam',day:0,min:940,id:'story',text:'got let go on Thursday'}];
  for(const [text,blocked] of [['I lost my job today',true],['zwolnili mnie dzisiaj',true],['yes, they let me go on Thursday',false]]){
    const out=g.PIPE.turn(s,'reply','adam','jasne',{answer:{ops:[say('adam',text)]}});
    assert.equal(out.dropped.some(d=>d.reason==='story_order'),blocked,text);
    assert.equal(s.chats.adam.at(-1).text===text,!blocked);
  }
});

test('prepared early question plus END applies in order exactly at due and reports once', async () => {
  const t = game(3, 19 * 60 + 8), { g, s } = t;
  fourPushes(t);
  const e = write(t, 'adam', 'Czy weźmiesz tę ofertę?', abs(s) + 3);
  let resolve, resultCalls = 0;
  g.LLMHOOK.reply = () => new Promise(r => { resolve = r; });
  const verdicts = [];
  g.LLMHOOK.done = (id, r) => verdicts.push([id, r.via, r.applied.map(x => x.op)]);
  g.PRESENCE.prime(s, 'adam');
  await flush();
  resolve({ callId: 'early-end', ops: [say('adam', 'Zastanowię się?'), end('adam')] });
  await flush();
  assert.equal(replyCount(s), 4, 'provider result is ready but not delivered before due');
  assert.deepEqual(verdicts, []);
  const rows = [];
  s.minute = e.due - s.day * 1440;
  const answered = g.PRESENCE.pump(s, 1000, delivery(t, rows));
  resultCalls += answered.length;
  assert.equal(resultCalls, 1);
  assert.equal(replyCount(s), 5);
  const line = s.chats.adam.at(-1);
  assert.match(line.text, /\?$/);
  assert.deepEqual(JSON.parse(JSON.stringify(line.out.map(x => x.kind))), ['end'], 'question text does not suppress valid END');
  assert.equal(g.WORLD.ensure(s).ended.adam, s.day);
  assert.ok(g.WORLD.ensure(s).log.some(x => x.type === 'end' && x.npc === 'adam'));
  assert.deepEqual(JSON.parse(JSON.stringify(verdicts)), [['early-end', 'model', ['SAY', 'END']]]);
  assert.equal(s.presence.queue.adam, undefined);
});

test('day close forces one bank answer; a late SAY and END are dropped without effects', async () => {
  const t = game(3, 19 * 60), { g, s } = t;
  fourPushes(t);
  const e = write(t, 'adam', 'no weź', abs(s) + 1);
  let resolve;
  g.LLMHOOK.reply = () => new Promise(r => { resolve = r; });
  const verdicts = [];
  g.LLMHOOK.done = (id, r) => verdicts.push([id, r.via]);
  g.PRESENCE.prime(s, 'adam'); await flush();
  g.SESSION.closeDay(s);
  const afterClose = replyCount(s), endedAfterClose = g.WORLD.ensure(s).ended.adam;
  assert.equal(s.presence.queue.adam, undefined);
  assert.equal(afterClose, 5, 'the forced offline reply is delivered once before close completes');
  assert.equal(endedAfterClose, s.day, 'the bank follows the four-exchange plan');
  assert.equal(s.chats.adam.at(-1).source, 'reply.bank');
  resolve({ callId: 'late-close', ops: [say('adam', 'Nieuprawnione pytanie?'), end('adam', 'done')] });
  await flush();
  assert.equal(replyCount(s), afterClose);
  assert.notEqual(s.chats.adam.at(-1).text, 'Nieuprawnione pytanie?');
  assert.ok(verdicts.some(v => v[0] === 'late-close' && v[1] === 'dropped'));
  assert.equal(g.WORLD.ensure(s).ended.adam, endedAfterClose);
  assert.equal(g.WORLD.ensure(s).log.filter(x => x.type === 'end' && x.npc === 'adam').length, 1);
  assert.deepEqual(verdicts.filter(v => v[0] === 'late-close'), [['late-close', 'dropped']]);
  assert.ok(e.due - s.day * 1440 < 1500);
});

test('inactive contact keeps the same unanswered reservation and can answer next day', async () => {
  const t = game(3, 19 * 60), { g, s } = t;
  const e = write(t, 'adam', 'hej', abs(s));
  g.PRESENCE.hold(s, 'adam', 'offline', 60);
  const before = replyCount(s);
  g.PRESENCE.dueNow(s, () => assert.fail('inactive contact must not answer immediately'));
  assert.equal(s.presence.queue.adam, e);
  assert.equal(replyCount(s), before);
  s.day++;
  s.minute = 19 * 60;
  g.PRESENCE.hold(s, 'adam', 'online', 60);
  g.LLMHOOK.reply = async () => ({ callId: 'return-day', ops: [say('adam', 'Wróciłem.')] });
  g.PRESENCE.prime(s, 'adam'); await flush();
  const rows = [];
  g.PRESENCE.pump(s, 1000, delivery(t, rows));
  assert.equal(replyCount(s), before + 1);
  assert.equal(s.chats.adam.at(-1).day, s.day);
  assert.equal(s.presence.queue.adam, undefined);
});

test('delayed classification blocks only its own reply; overlap remains isolated', async () => {
  const t = game(3, 19 * 60), { g, s } = t;
  let resolveClassify;
  g.LLMHOOK.classify = () => new Promise(r => { resolveClassify = r; });
  const a = write(t, 'adam', 'Marek obiecał pracę', abs(s), true);
  const b = write(t, 'ania', 'hej Aniu', abs(s));
  let replies = 0;
  g.LLMHOOK.reply = async (_st, id) => ({ callId: 'overlap-' + id, ops: [say(id, 'Odpowiedź.')] });
  g.PRESENCE.classify(s, 'adam', a, () => true, () => {});
  await flush();
  const rows = [];
  g.PRESENCE.prime(s, 'ania'); await flush();
  g.PRESENCE.pump(s, 1000, { ...delivery(t, rows), reply(...args) { replies++; delivery(t, rows).reply(...args); } });
  assert.equal(replyCount(s, 'ania'), 1);
  assert.equal(replyCount(s, 'adam'), 0);
  assert.equal(s.presence.queue.adam, a);
  assert.equal(a.due, b.due, 'independent same-minute due reservations remain distinct');
  resolveClassify({ callId: 'classify-adam', ops: [] }); await flush();
  assert.equal(a.classifying, undefined);
  g.PRESENCE.pump(s, 2000, delivery(t, rows));
  assert.equal(replyCount(s, 'adam'), 1);
  assert.equal(replyCount(s, 'ania'), 1);
  assert.equal(replies, 1, 'overlap did not redirect the first NPC reply');
  assert.equal(s.presence.queue.adam, undefined);
  assert.equal(s.presence.queue.ania, undefined);
});

test('an END that supersedes a prepared reply prevents its late result from reopening the talk', async () => {
  const t = game(3, 19 * 60 + 8), { g, s } = t;
  fourPushes(t);
  const e = write(t, 'adam', 'no weź', abs(s) + 1);
  let resolve;
  g.LLMHOOK.reply = () => new Promise(r => { resolve = r; });
  const verdicts = [];
  g.LLMHOOK.done = (id, r) => verdicts.push([id, r.via]);
  g.PRESENCE.prime(s, 'adam'); await flush();
  const superseding = g.PIPE.turn(s, 'reply', 'adam', 'no weź', { offline: true });
  assert.ok(superseding.applied.some(x => x.op === 'END'));
  const before = replyCount(s);
  s.minute = e.due - s.day * 1440;
  g.CLOCK.answerDue(s, ['adam']);
  resolve({ callId: 'superseded', ops: [say('adam', 'Nochce?'), end('adam', 'done')] }); await flush();
  assert.equal(replyCount(s), before, 'a superseded result cannot add a second line');
  assert.equal(g.WORLD.ensure(s).ended.adam, s.day);
  assert.equal(g.WORLD.ensure(s).log.filter(x => x.type === 'end' && x.npc === 'adam').length, 1);
  assert.equal(s.presence.queue.adam, undefined);
  assert.deepEqual(verdicts.filter(x => x[0] === 'superseded'), [['superseded', 'dropped']]);
});

test('a failed prepared reply writes one neutral line and reaches a terminal verdict', async () => {
  const t = game(3, 19 * 60), { g, s } = t;
  const e = write(t, 'adam', 'hej', abs(s));
  let resolve;
  g.LLMHOOK.reply = () => new Promise(r => { resolve = r; });
  const verdicts = [];
  g.LLMHOOK.done = (id, r) => verdicts.push([id, r.via, r.applied.map(x => x.op)]);
  g.PRESENCE.prime(s, 'adam'); await flush();
  resolve({ callId: 'neutral-failure', failed: 'timeout' }); await flush();
  const before = replyCount(s);
  const rows = [];
  g.PRESENCE.pump(s, 1000, delivery(t, rows));
  assert.equal(replyCount(s), before + 1);
  assert.equal(s.chats.adam.at(-1).source, 'reply.fallback');
  assert.equal(s.modelFails, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(verdicts)), [['neutral-failure', 'fallback', ['SAY']]]);
  assert.equal(s.presence.queue.adam, undefined);
});
