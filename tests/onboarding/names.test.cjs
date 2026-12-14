const test = require('node:test');
const assert = require('node:assert/strict');
const { NAMES, pickName } = require('../../prototype/js/data-names.js');

const seeded = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

test('200 unique plain first names per language', () => {
  for (const lang of ['pl', 'en']) {
    assert.equal(NAMES[lang].length, 200);
    assert.equal(new Set(NAMES[lang]).size, 200);
    for (const n of NAMES[lang]) assert.match(n, /^[\p{L}]+$/u, n);
  }
});

test('pickName is deterministic with a seeded rnd and stays in the list', () => {
  const a = Array.from({ length: 10 }, (() => { const r = seeded(7); return () => pickName('pl', r); })());
  const b = Array.from({ length: 10 }, (() => { const r = seeded(7); return () => pickName('pl', r); })());
  assert.deepEqual(a, b);
  for (const n of a) assert.ok(NAMES.pl.includes(n));
  assert.ok(NAMES.en.includes(pickName('en', seeded(3))));
  assert.equal(pickName('pl', () => 0.9999999), NAMES.pl[199]);
});

test('IT_PROFILE.nick defaults to Artur and follows state.playerName', () => {
  const vm = require('node:vm');
  const fs = require('node:fs');
  const ctx = vm.createContext({ B: (pl, en) => ({ pl, en }), state: null });   // the game's state is a global the profile reads
  const src = fs.readFileSync(require('node:path').join(__dirname, '../../prototype/js/data-people.js'), 'utf8');
  vm.runInContext(src + '\nthis.P = IT_PROFILE;', ctx);
  assert.equal(ctx.P.nick, 'Artur');
  vm.runInContext('var state = { playerName: "Marcin" }', ctx);
  assert.equal(ctx.P.nick, 'Marcin');
});
