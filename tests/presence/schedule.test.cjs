'use strict';
// SCHEDULE (prototype/js/game/schedule.js): the usual hours read from the routine table.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const campaign = load({ suffix: `({SCHEDULE})` });
const S = campaign.run(sandbox()).SCHEDULE;
const m = (h, mi = 0) => h * 60 + mi;

test('ranges: Ewa, Tomek in a shift week, Jacek', () => {
  assert.equal(JSON.stringify(S.ranges('ewa', 'wd')), JSON.stringify([{ from: m(21), to: m(22, 30) }]));
  assert.equal(JSON.stringify(S.ranges('ewa', 'we')), JSON.stringify([{ from: m(15), to: m(18, 30) }, { from: m(22), to: m(22, 30) }]));
  assert.equal(JSON.stringify(S.ranges('tomek', 'shift')), JSON.stringify([{ from: m(22, 15), to: m(23, 15) }]));
  assert.equal(JSON.stringify(S.ranges('tomek', 'wd')), JSON.stringify([{ from: m(15), to: m(20, 30) }]));
  for (const k of ['wd', 'we', 'shift']) assert.equal(JSON.stringify(S.ranges('jacek', k)), JSON.stringify([{ from: m(22), to: 1500 }]));
  assert.equal(JSON.stringify(S.ranges('ewa', 'shift')), JSON.stringify(S.ranges('ewa', 'wd')), 'a missing shift falls back to wd');
});

test('kindOf follows the weekend and the shift weeks', () => {
  assert.equal(S.kindOf('tomek', 0), 'shift');   // day 0 is a Friday of an even week
  assert.equal(S.kindOf('tomek', 1), 'we');
  assert.equal(S.kindOf('tomek', 3), 'shift');
  assert.equal(S.kindOf('tomek', 10), 'wd');
  assert.equal(S.kindOf('ewa', 3), 'wd');
});

test('line in both languages', () => {
  const l = S.line('ewa', { day: 3 }); assert.equal(l.pl, 'w tygodniu 21:00–22:30 · weekend 15:00–18:30, 22:00–22:30'); assert.equal(l.en, 'weekdays 21:00–22:30 · weekend 15:00–18:30, 22:00–22:30');
  assert.equal(S.line('tomek', { day: 3 }).en, 'weekdays 22:15–23:15 · weekend 15:00–16:30, 20:00–23:00');
  assert.equal(S.line('tomek', { day: 10 }).pl, 'w tygodniu 15:00–20:30 · weekend 15:00–16:30, 20:00–23:00');
  assert.equal(S.line('jacek', { day: 3 }).en, 'weekdays 22:00–01:00 · weekend 22:00–01:00');
  assert.equal(JSON.stringify(S.today('ewa', { day: 3 })), JSON.stringify([{ from: m(21), to: m(22, 30) }]));
});
