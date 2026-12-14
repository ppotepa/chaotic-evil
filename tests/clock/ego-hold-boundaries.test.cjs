'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { newGame } = require('../helpers/game.cjs');
const flush = () => new Promise(resolve => setImmediate(resolve));

function fixture(seed) {
  const calls = [];
  const t = newGame({ seed, day: 3, minute: 19 * 60, model: { reply: (_s, id) => new Promise(resolve => calls.push({ id, resolve })) } });
  const { g, s } = t;
  s.queue = []; s.weekLoaded = [0,1,2,3,4,5,6,7];
  g.PRESENCE.reset();
  const queued = {};
  for (const id of ['adam']) {
    const line = { id: 'out:' + id, who: 'it', source: 'ego', awaitingReply: true, day: s.day, min: s.minute,
      at: g.CLOCK.hhmm(s.minute), text: 'Can you help me?', seenAt: { day: s.day, minute: s.minute } };
    s.chats[id].push(line);
    queued[id] = g.PRESENCE.enqueue(s, id, { text: line.text, topic: 'matter', source: line.id, claims: [] });
  }
  const lines = id => s.chats[id].filter(m => m.who === 'npc' && /^reply/.test(m.source));
  return { g, s, calls, queued, lines };
}

async function boundary({ name, limit, delay, skip }) {
  const { g, s, calls, queued, lines } = fixture(name), terminal = [];
  g.BUS.on('reply.delivered', e => terminal.push(e.data.chat));
  if (skip) g.SESSION.wait(s);
  else for (let i = 0; i < 80 && !g.SESSION.held(s).includes('reply'); i++) g.SESSION.beat(s);
  assert.ok(g.SESSION.held(s).includes('reply'));
  assert.equal(calls.length, 1);
  let elapsed = skip ? 0 : 1; // first ordinary held beat is returned by the beat that set the hold
  while (elapsed < delay && g.SESSION.held(s).includes('reply')) { g.SESSION.beat(s); elapsed++; }
  calls[0].resolve({ callId: name, ops: [{ kind: 'SAY', data: { npc: 'adam', text: 'I can help with that.' } }] });
  await flush();
  while (g.SESSION.held(s).includes('reply')) g.SESSION.beat(s);
  await flush();
  assert.equal(lines('adam').length, 1, `${name}: exactly one line despite the boundary result`);
  assert.equal(lines('adam')[0].source, delay < limit ? 'reply.model' : 'reply.bank', `${name}: result cutoff`);
  assert.deepEqual(terminal, ['adam'], `${name}: one terminal delivery`);
  assert.equal(s.presence.queue.adam, undefined);
  assert.equal(g.SESSION.held(s).includes('reply'), false);
  assert.equal(s.minute, queued.adam.due % 1440, 'reply resolution never advances the minute');
}

test('reply results immediately before, at and after the six and twenty beat cutoffs settle once', async t => {
  for (const [skip, limit] of [[true, 6], [false, 20]]) {
    for (const delay of [limit - 1, limit, limit + 1]) {
      await t.test(`${skip ? 'Wait' : 'beats'} delay ${delay}`, () => boundary({ name: `b${skip}-${delay}`, limit, delay, skip }));
    }
  }
});

test('never resolving reply uses the offline voice once and releases its contact', () => {
  const { g, s, calls, lines } = fixture('never');
  const terminal = [];
  g.BUS.on('reply.delivered', e => terminal.push(e.data.chat));
  g.SESSION.wait(s);
  assert.equal(calls.length, 1);
  for (let i = 0; i < 6; i++) g.SESSION.beat(s);
  assert.equal(lines('adam').length, 1);
  assert.equal(lines('adam')[0].source, 'reply.bank');
  assert.deepEqual(terminal, ['adam']);
  assert.equal(s.presence.queue.adam, undefined);
  assert.equal(g.SESSION.held(s).includes('reply'), false);
});

test('zero minute Wait while held does not duplicate, and an obsolete duplicate result cannot rewrite delivery', async () => {
  const { g, s, calls, lines } = fixture('duplicate');
  const terminal = [];
  g.BUS.on('reply.delivered', e => terminal.push(e.data.chat));
  g.SESSION.wait(s);
  const r = g.SESSION.wait(s);
  assert.equal(r.minutes, 0);
  assert.equal(r.interrupt.kind, 'held');
  calls[0].resolve({ callId: 'duplicate', ops: [{ kind: 'SAY', data: { npc: 'adam', text: 'The first reply.' } }] });
  await flush(); g.SESSION.beat(s);
  assert.equal(lines('adam').length, 1);
  assert.equal(lines('adam')[0].text, 'The first reply.');
  assert.deepEqual(terminal, ['adam']);
  for (let i = 0; i < 3; i++) g.SESSION.beat(s);
  calls[0].resolve({ callId: 'duplicate-again', ops: [{ kind: 'SAY', data: { npc: 'adam', text: 'A duplicate reply.' } }] });
  await flush();
  assert.equal(lines('adam').length, 1);
  assert.deepEqual(terminal, ['adam']);
});

test('one contact unlocks independently; disabling the model settles only the other owed contact', async () => {
  const { g, s, calls, queued } = fixture('independent');
  const terminal = [], lines = id => s.chats[id].filter(m => m.who === 'npc' && /^reply/.test(m.source));
  const line = { id: 'out:ania', who: 'it', source: 'ego', awaitingReply: true, day: s.day, min: s.minute,
    at: g.CLOCK.hhmm(s.minute), text: 'Are you coming?', seenAt: { day: s.day, minute: s.minute } };
  s.chats.ania.push(line);
  const ania = g.PRESENCE.enqueue(s, 'ania', { text: line.text, topic: 'matter', source: line.id, claims: [] });
  ania.due = queued.adam.due;
  g.BUS.on('reply.delivered', e => terminal.push(e.data.chat));
  g.SESSION.wait(s);
  assert.equal(calls.length, 2);
  calls.find(x => x.id === 'adam').resolve({ callId: 'adam-ok', ops: [{ kind: 'SAY', data: { npc: 'adam', text: 'I can help.' } }] });
  await flush(); g.SESSION.beat(s);
  assert.equal(lines('adam').length, 1);
  assert.equal(lines('adam')[0].source, 'reply.model');
  assert.equal(lines('ania').length, 0);
  assert.ok(g.SESSION.held(s).includes('reply'), 'Ania remains owed without rewriting Adam');
  g.LLMHOOK.enabled = () => false;
  g.SESSION.beat(s);
  assert.equal(lines('ania').length, 1);
  assert.equal(lines('ania')[0].source, 'reply.bank');
  const late = calls.find(x => x.id === 'ania');
  late.resolve({ callId: 'ania-late', ops: [{ kind: 'SAY', data: { npc: 'ania', text: 'I arrived later.' } }] });
  await flush();
  for (let i = 0; i < 3; i++) g.SESSION.beat(s);
  assert.equal(lines('adam').length, 1);
  assert.equal(lines('ania').length, 1);
  assert.deepEqual(terminal.sort(), ['adam', 'ania']);
  assert.equal(g.SESSION.held(s).includes('reply'), false);
  assert.equal(s.presence.queue.adam, undefined);
  assert.equal(s.presence.queue.ania, undefined);
});
