'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { IRL } = require('../../prototype/js/data-irl.js');

test('every IRL event is dated, bilingual, sourced and unique', () => {
  assert.ok(IRL.events.length >= 8 && IRL.events.length <= 14);
  const seen = new Set();
  for (const e of IRL.events) {
    assert.ok(e.date >= '2006-08-25' && e.date <= '2006-09-08', e.date);
    assert.ok(['pl', 'world'].includes(e.scope));
    assert.ok(e.pl && e.en && e.pl.length <= 90 && e.en.length <= 90, e.en);
    assert.match(e.source, /^https:\/\/[^/]+\//);
    const k = e.date + e.en;
    assert.ok(!seen.has(k)); seen.add(k);
  }
  assert.equal(new Set(IRL.events.map((e) => e.source)).size, IRL.events.length);
});

test('IRL.of maps game days to dates', () => {
  assert.ok(IRL.of(0).every((e) => e.date === '2006-09-01') && IRL.of(0).length > 0);
  assert.ok(IRL.of(3).every((e) => e.date === '2006-09-04'));
  assert.deepEqual(IRL.of(20), []);
});
