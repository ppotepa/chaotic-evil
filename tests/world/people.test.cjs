// Every person has a public profile in both languages; numbers and screen names are unique.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');

const g = load({ suffix: '({PEOPLE, IT_PROFILE})' }).run({ localStorage: { getItem: () => null, setItem() {} }, tutorialDid() {} });
const ids = Object.keys(g.PEOPLE);
const both = v => Array.isArray(v) ? v.length === 2 && v.every(x => typeof x === 'string' && x.length > 2) : v && v.pl && v.en;

test('nine people with the full public profile in PL and EN', () => {
  assert.equal(ids.length, 9);
  for (const id of ids) {
    const p = g.PEOPLE[id];
    assert.ok(Number.isInteger(p.age) && p.age >= 18 && p.age < 80, id + ' age');
    assert.ok(p.screen && /^[a-z0-9_]+$/.test(p.screen), id + ' screen');
    for (const k of ['home', 'work', 'about', 'knowsIt']) assert.ok(both(p[k]), id + ' ' + k);
    assert.ok(p.interests.length >= 2 && p.interests.length <= 4 && p.interests.every(both), id + ' interests');
  }
});

test('GG numbers (4-8 digits) and screen names are unique, It has its own', () => {
  const nums = ids.map(i => g.PEOPLE[i].num), screens = ids.map(i => g.PEOPLE[i].screen);
  assert.ok(nums.every(n => /^\d{4,8}$/.test(String(n))));
  assert.equal(new Set(nums).size, 9);
  assert.equal(new Set(screens).size, 9);
  assert.ok(!nums.includes(g.IT_PROFILE.num) && !screens.includes(g.IT_PROFILE.screen));
  assert.equal(g.IT_PROFILE.nick, 'Artur');
});

test('Marek has just left Net-SERWIS', () => {
  assert.match(g.PEOPLE.adam.work[1], /Net-SERWIS/);
});
