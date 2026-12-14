'use strict';
// Lines with a deadline (docs/game-model.md 7.9): every `until` of the week is a real minute after its row, within the night.
const test = require('node:test');
const assert = require('node:assert/strict');
const { WEEK } = require('../../prototype/js/data-week.js');

const min = (t) => { const m = /^(\d\d):(\d\d)$/.exec(t); assert.ok(m, `bad time ${t}`); const h = +m[1]; return (h === 0 ? 24 : h) * 60 + +m[2]; };
const withUntil = WEEK.events.filter((e) => e.until);

test('at least 8 rows carry a deadline', () => assert.ok(withUntil.length >= 8, `only ${withUntil.length}`));

test('each deadline parses, lies 30+ minutes after its row and not after 01:00', () => {
  for (const e of withUntil) {
    const u = min(e.until);
    assert.ok(u - min(e.at) >= 30, `${e.id}: until ${e.until} too close to ${e.at}`);
    assert.ok(u <= 25 * 60, `${e.id}: until ${e.until} after 01:00`);
  }
});

test('no row of the meeting day carries a deadline', () => {
  assert.deepEqual(withUntil.filter((e) => e.day === 7).map((e) => e.id), []);
});
