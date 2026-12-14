'use strict';
// The bus (prototype/js/kernel/bus.js): one envelope, ordered dispatch, a bounded log that lives in the saved state.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { newGame, sandbox } = require('../helpers/game.cjs');

const J = x => JSON.parse(JSON.stringify(x));   // the game runs in its own realm
const game = load({ suffix: '({ BUS, initial })' });
// A fresh bus with no subscribers (the game's own, such as the town's hour handler, are dropped) and a fresh state.
function fresh() {
  const g = game.run(sandbox());
  g.BUS.reset();
  return { BUS: g.BUS, st: g.initial() };
}

test('an envelope has seq, at, kind, source and data; seq counts up in the state', () => {
  const { BUS, st } = fresh();
  st.day = 2; st.minute = 930;
  const seen = [];
  BUS.on('*', e => seen.push(e));
  BUS.emit(st, 'line.seen', { chat: 'adam', n: 1 }, 'shell');
  BUS.emit(st, 'status.changed', { id: 'adam' }, 'world');
  assert.deepEqual(seen.map(e => e.seq), [1, 2]);
  assert.deepEqual(J(seen[0].at), { day: 2, minute: 930 });
  assert.equal(seen[0].kind, 'line.seen');
  assert.equal(seen[0].source, 'shell');
  assert.deepEqual(J(seen[0].data), { chat: 'adam', n: 1 });
  assert.equal(st.logSeq, 2);
});

test('subscribers run in subscription order, by kind and for every kind', () => {
  const { BUS, st } = fresh();
  const order = [];
  BUS.on('hour.struck', () => order.push('a'));
  BUS.on('*', () => order.push('b'));
  BUS.on('hour.struck', () => order.push('c'));
  BUS.on('day.closing', () => order.push('never'));
  BUS.emit(st, 'hour.struck', {});
  assert.deepEqual(J(order), ['a', 'b', 'c']);
  BUS.off('*');
  BUS.emit(st, 'hour.struck', {});
  assert.deepEqual(order, ['a', 'b', 'c', 'a', 'c']);
});

test('an emit made inside a handler waits: dispatch order is emission order', () => {
  const { BUS, st } = fresh();
  const order = [];
  BUS.on('hour.struck', () => { order.push('hour:first'); BUS.emit(st, 'day.closing', {}); BUS.emit(st, 'night.ran', {}); });
  BUS.on('hour.struck', () => order.push('hour:second'));
  BUS.on('day.closing', () => { order.push('closing'); BUS.emit(st, 'morning.reached', {}); });
  BUS.on('night.ran', () => order.push('night'));
  BUS.on('morning.reached', () => order.push('morning'));
  BUS.emit(st, 'hour.struck', {});
  assert.deepEqual(order, ['hour:first', 'hour:second', 'closing', 'night', 'morning']);
  assert.deepEqual(J(BUS.log(st).map(e => e.kind)), ['hour.struck', 'day.closing', 'night.ran', 'morning.reached']);
});

test('an unknown kind throws in tests and only warns when the page switches strict off', () => {
  const { BUS, st } = fresh();
  assert.throws(() => BUS.emit(st, 'line.addedd', {}), /unknown event kind/);
  assert.throws(() => BUS.on('nope', () => {}), /unknown event kind/);
  assert.equal(BUS.log(st).length, 0);
  BUS.strict = false;
  assert.doesNotThrow(() => BUS.emit(st, 'line.addedd', {}));
  BUS.strict = true;
  assert.ok(BUS.kinds.includes('minute.ticked') && BUS.kinds.indexOf('minute.ticked') === 23, 'the kernel catalogue is 24 kinds; layers declare theirs after it');
});

test('a handler that throws is reported and the others still run', () => {
  const { BUS, st } = fresh();
  const ran = [];
  BUS.on('hour.struck', () => ran.push('a'));
  BUS.on('hour.struck', () => { throw new Error('boom'); });
  BUS.on('hour.struck', () => ran.push('c'));
  const env = BUS.emit(st, 'hour.struck', {});
  assert.deepEqual(ran, ['a', 'c']);
  assert.equal(env.errors.length, 1);
  assert.equal(env.errors[0].message, 'boom');
  BUS.emit(st, 'hour.struck', {});
  assert.deepEqual(ran, ['a', 'c', 'a', 'c']);
});

test('ticks and world facts are dispatched but never logged', () => {
  const { BUS, st } = fresh();
  let ticks = 0, facts = 0;
  BUS.on('minute.ticked', () => ticks++);
  BUS.on('world.fact', () => facts++);
  for (let i = 0; i < 50; i++) BUS.emit(st, 'minute.ticked', {});
  BUS.emit(st, 'world.fact', { type: 'claim' });
  assert.equal(ticks, 50); assert.equal(facts, 1);
  assert.equal(st.log.length, 0);
});

test('the log is bounded and trims its texts', () => {
  const { BUS, st } = fresh();
  for (let i = 0; i < BUS.LOG_MAX * 3; i++) BUS.emit(st, 'line.seen', { chat: 'adam', n: i, text: 'x'.repeat(500) });
  assert.ok(st.log.length <= BUS.LOG_MAX && st.log.length > BUS.LOG_MAX - 200, 'kept ' + st.log.length);
  assert.equal(st.log.at(-1).seq, BUS.LOG_MAX * 3);
  assert.ok(st.log.every(e => e.data.text.length <= 40));
  assert.ok(JSON.stringify(st.log).length < 150 * 1024);
  assert.deepEqual(J(BUS.log(st, { since: BUS.LOG_MAX * 3 - 2 }).map(e => e.seq)), [BUS.LOG_MAX * 3 - 1, BUS.LOG_MAX * 3]);
});

test('the log and the counter survive a save and a load', () => {
  const { BUS, st } = fresh();
  BUS.emit(st, 'hour.struck', { hour: 16 });
  BUS.emit(st, 'day.closing', { day: 0 });
  const back = JSON.parse(JSON.stringify(st));
  assert.deepEqual(J(BUS.log(back).map(e => [e.seq, e.kind])), [[1, 'hour.struck'], [2, 'day.closing']]);
  const env = BUS.emit(back, 'night.ran', {});
  assert.equal(env.seq, 3);
  assert.deepEqual(J(BUS.log(back, { kind: 'night.ran' }).map(e => e.seq)), [3]);
});

test('a whole played week adds under 150 KB to the save and logs only fixed kinds', async () => {
  const t = newGame({ seed: 'wierzbin', lang: 'EN' });
  const { g, s } = t;
  for (let guard = 0; !s.over && guard < 900; guard++) {
    const h = g.HINTS.next(s, {});
    let did = false;
    if (h) { g.HINTS.mark(s, h); if (h.act && h.act.type) did = await g.HINTS.perform(s, h); }
    if (!did) { if (s.minute >= 25 * 60 - 1) g.CLOCK.sleep(s); else { const r = g.CLOCK.wait(s, 60); if (r.interrupt && r.interrupt.kind === 'window') g.CLOCK.sleep(s); } }
  }
  const size = JSON.stringify(s.log).length;
  console.log('# a week of state.log: ' + s.log.length + ' entries, ' + size + ' bytes, last seq ' + s.logSeq);
  assert.ok(size < 150 * 1024, size + ' bytes');
  assert.ok(s.log.every(e => g.BUS.kinds.includes(e.kind) && e.kind !== 'minute.ticked' && e.kind !== 'world.fact'));
  for (const k of ['hour.struck', 'day.closing', 'night.ran', 'morning.reached', 'finale.reached', 'line.added', 'hint.taken', 'scheduled.due'])
    assert.ok(g.BUS.log(s, { kind: k }).length > 0, 'no ' + k + ' in the log of a week');
  assert.equal(g.BUS.log(s, { kind: 'finale.reached' }).length, 1);
});
