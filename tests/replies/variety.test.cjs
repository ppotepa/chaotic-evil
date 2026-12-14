'use strict';
// People and EGO do not repeat themselves: every table raised against the repeats of the golden weeks has at least six variants in both languages,
// none over 140 characters, and the variants of a claim-carrying EGO line are read by the offline reader like the first one.
const test = require('node:test');
const assert = require('node:assert/strict');
const { game } = require('./helpers.cjs');

const long = (pl, en) => assert.ok(pl.length <= 140 && en.length <= 140, 'too long: ' + pl);

test('EGO tables have at least six variants, none over 140 characters', () => {
  const { g } = game();
  const T = g.EGO.T;
  for (const k of ['COMFORTS', 'EVES', 'EXITS', 'HEARDS', 'CHECKS', 'REMINDS']) {
    assert.ok(T[k].length >= 6, `${k}: ${T[k].length}`);
    for (const [pl, en] of T[k]) { assert.ok(pl && en, k); long(pl, en); }
    assert.equal(new Set(T[k].map(v => v[0])).size, T[k].length, k + ': duplicates');
  }
});

test('the reply-reaction tables have at least six variants in both languages', () => {
  const { g } = game();
  for (const k of ['boast', 'news', 'comfort', 'answer']) {
    const v = g.REPLY_BANK.REACT[k];
    for (const r of ['c', 'p']) {
      assert.ok(v[r].length >= 6, `${k}.${r}: ${v[r].length}`);
      for (const [pl, en] of v[r]) { assert.ok(pl && en); long(pl, en); }
    }
  }
});

test('the reminders about the files all classify like the first one', () => {
  const { g, s } = game();
  const rs = g.EGO.T.REMINDS, first = g.OFFLINE.classify(s, 'adam', rs[0][0]);
  for (const [pl, en] of rs) {
    for (const [t, id] of [[pl, 'adam'], [en, 'adam']]) {
      const c = g.OFFLINE.classify(s, id, t);
      assert.equal(c.act, first.act, t);
      assert.equal(c.about, first.about, t);
    }
  }
});
