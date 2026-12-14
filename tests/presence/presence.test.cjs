'use strict';
// Messenger presence (prototype/js/presence.js, docs/messenger-presence.md): routines, true vs shown status, the reply queue and pump.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const campaign = load({ suffix: `({state, initial, PRESENCE, WORLD, PIPE, LLMHOOK})` });
const fresh = (day = 3, minute = 19 * 60) => {
  const g = campaign.run(sandbox());
  const s = g.initial(); s.started = true; s.day = day; s.minute = minute; g.WORLD.ensure(s); g.PRESENCE.reset();
  return { g, s, P: g.PRESENCE };
};

test('routines are deterministic and differ by person and time', () => {
  const { s, P } = fresh(3, 19 * 60);        // day 3 = Monday 4 Sep 2006
  const a = Object.keys(s.contacts).map(id => P.status(s, id)), b = Object.keys(s.contacts).map(id => P.status(s, id));
  assert.deepEqual(a, b);
  assert.ok(new Set(a).size >= 2, 'not everyone has the same status: ' + a);
  assert.equal(P.status(s, 'ewa'), 'offline');               // at the culture house until ~21:00
  s.minute = 21 * 60 + 30; assert.equal(P.status(s, 'ewa'), 'online');
});

test('Marek is online when the game starts (tutorial)', () => {
  const { g, P } = fresh();
  const s = g.initial(); g.WORLD.ensure(s);
  assert.equal(P.status(s, 'adam'), 'online');
});

test('a departed person is offline; a wary one is invisible but shown offline', () => {
  const { s, P } = fresh(3, 19 * 60 + 30);
  const w = s.world;
  w.departed.ania = { day: 3 }; assert.equal(P.status(s, 'ania'), 'offline');
  w.suspect.adam = 3;
  assert.equal(P.status(s, 'adam'), 'invisible');
  assert.equal(P.shown(s, 'adam'), 'offline');
});

test('someone who just wrote is online whatever the routine', () => {
  const { s, P } = fresh(3, 19 * 60);
  assert.equal(P.status(s, 'ewa'), 'offline');
  s.chats.ewa.push({ who: 'npc', at: '18:55', day: 3, text: 'hej' });
  assert.equal(P.status(s, 'ewa'), 'online');
});

test('typing time grows with length and is clamped', () => {
  const { P } = fresh();
  assert.ok(P.typingMs('ewa', 60) > P.typingMs('jacek', 60));
  assert.equal(P.typingMs('adam', 1), 1800);
  assert.equal(P.typingMs('adam', 10000), 20000);
});

test('pump: online person notices, types, then the reply is applied once; batching restarts the wait', () => {
  const { s, P } = fresh(3, 19 * 60);
  const typing = [], replies = [];
  const hooks = { typing: (id, on) => typing.push([id, on]), reply: (id, e) => replies.push([id, e.n, e.text]) };
  P.enqueue(s, 'adam', { text: 'hej', topic: 'matter', source: 'x', claims: [] });
  P.pump(s, 0, hooks);                                 // noticed: timer set, no typing yet
  assert.deepEqual(typing, []);
  P.enqueue(s, 'adam', { text: 'jestes?', topic: 'matter', source: 'y', claims: [] });   // second message before typing
  P.pump(s, 0, hooks);
  return new Promise(r => setTimeout(r, 0)).then(() => {
    P.pump(s, 60000, hooks);                           // notice time passed -> typing
    assert.deepEqual(typing, [['adam', true]]);
    return new Promise(r => setTimeout(r, 0));
  }).then(() => {
    P.pump(s, 61000, hooks);
    assert.deepEqual(replies, [], 'elapsed wall time cannot advance the scheduled game minute');
    s.minute=P.ensure(s).queue.adam.due-s.day*1440;
    P.pump(s, 90000, hooks);
    assert.deepEqual(replies, [['adam', 2, 'jestes?']]);
    assert.deepEqual(typing.at(-1), ['adam', false]);
    assert.equal(s.presence.queue.adam, undefined);
  });
});

test('pump: an away person does not answer until back by routine', () => {
  const { s, P } = fresh(3, 19 * 60);                  // Kasia is away until ~19:30 on weekdays
  assert.equal(P.status(s, 'kasia'), 'away');
  const typing = [];
  P.enqueue(s, 'kasia', { text: 'hej', claims: [] });
  P.pump(s, 0, { typing: (id, on) => typing.push(on), reply() {} });
  P.pump(s, 600000, { typing: (id, on) => typing.push(on), reply() {} });
  assert.deepEqual(typing, []);
  s.minute = 19 * 60 + 50;
  assert.equal(P.status(s, 'kasia'), 'online');
  assert.ok(P.lateMinutes(s, s.presence.queue.kasia) >= 50);
});

test('the seed is part of the presence jitter; old saves fall back to wierzbin', () => {
  const { s, P } = fresh(3, 19 * 60);
  const trace = seed => Array.from({ length: 12 }, (_, d) => P.routine('ania', 3 + d * 7 % 5, 20 * 60 + 25 + d, seed)).join();
  assert.equal(P.routine('ania', 4, 21 * 60, undefined), P.routine('ania', 4, 21 * 60, 'wierzbin'));
  const sets = new Set(['a1', 'b2', 'c3', 'd4', 'e5', 'f6'].map(trace));
  assert.ok(sets.size > 1, 'different seeds give different evenings');
  s.world.seed = 'zzz'; assert.ok(['online', 'away', 'offline', 'invisible'].includes(P.status(s, 'ania')));
});

test('Tomek works shifts: offline on evening-shift weeks until late', () => {
  const { s, P } = fresh(3, 20 * 60);   // week 0 = evening shift
  assert.equal(P.status(s, 'tomek'), 'offline');
  s.minute = 22 * 60 + 40; assert.equal(P.status(s, 'tomek'), 'online');
});

test('a thrown-away model answer (reset, or the forced night) reports a dropped verdict', async () => {
  const { g, s, P } = fresh(3, 19 * 60);
  const got = [];
  g.LLMHOOK.done = (callId, res) => got.push([callId, res.via, res.applied.length]);
  g.LLMHOOK.reply = async () => ({ callId: 'p1', ops: [] });
  const hooks = { typing() {}, reply() {} };
  P.enqueue(s, 'adam', { text: 'hej', topic: 'matter', source: 'x', claims: [] });
  P.pump(s, 0, hooks);
  P.reset();
  await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(got, [['p1', 'dropped', 0]]);
  g.LLMHOOK.reply = async () => ({ callId: 'p2', ops: [] });
  P.enqueue(s, 'adam', { text: 'jestes?', topic: 'matter', source: 'y', claims: [] });
  P.pump(s, 0, hooks);
  s.minute += 600;
  P.dueNow(s, () => {}, { force: true });
  await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(got.map(x => x[0]), ['p1', 'p2']);
});
