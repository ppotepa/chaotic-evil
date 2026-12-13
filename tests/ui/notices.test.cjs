'use strict';
// Notices have a rank (docs/game-model.md 14b.10): the pure ordering, merging, dropping and the limit of two.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');

const g = load({ suffix: `({noticePlan, noticeMeta})` }).run({ localStorage: { getItem: () => null, setItem() {} }, tutorialDid() {} });
let seq = 0;
const n = (rank, text, o = {}) => Object.assign({ text, rank, st: null, who: null, t: 100, seq: seq++ }, o);
const pres = (who, name, state, t = 100) => n(5, name + ' ' + state, { who, name, state, st: state, t });
const texts = (a) => [...a].map((x) => x.text);

test('ordered by rank, then time; only two show, the rest wait in order', () => {
  const list = [pres('a', 'Ala', 'online'), n(4, 'saved'), n(3, 'mail'), n(2, 'Bob: hi', { who: 'bob' }), n(1, 'Cy: re', { who: 'cy' }), n(4, 'done')];
  const r = g.noticePlan(list, 100, { free: 2 });
  assert.deepEqual(texts(r.show), ['Cy: re', 'Bob: hi']);
  assert.deepEqual(texts(r.wait), ['mail', 'saved', 'done']);
  assert.equal(g.noticePlan(list, 100, { free: 0 }).show.length, 0, 'no free slot, nothing shows');
  assert.equal(g.noticePlan(list, 100, { free: 1 }).show.length, 1);
});

test('two notices about one person merge into the newer', () => {
  const r = g.noticePlan([n(2, 'Bob: one', { who: 'bob' }), n(2, 'Bob: two', { who: 'bob' }), n(3, 'mail')], 100, { free: 5 });
  assert.deepEqual(texts(r.show), ['Bob: two', 'mail']);
  const s = g.noticePlan([n(1, 'Bob: reply', { who: 'bob' }), pres('bob', 'Bob', 'away')], 100, { free: 5 });
  assert.deepEqual(texts(s.show), ['Bob: reply'], 'a status never replaces a message');
});

test('rank 5 notices waiting together merge into one line, in both languages', () => {
  const list = [pres('m', 'Marta', 'online'), pres('e', 'Ewa', 'online')];
  assert.deepEqual(texts(g.noticePlan(list, 100, { lang: 'pl' }).show), ['Marta i Ewa są dostępne']);
  assert.deepEqual(texts(g.noticePlan(list, 100, { lang: 'en' }).show), ['Marta and Ewa are online']);
  const mixed = [pres('m', 'Marta', 'online'), pres('e', 'Ewa', 'offline'), pres('r', 'Robert', 'away')];
  const r = g.noticePlan(mixed, 100, { lang: 'en' }).show;
  assert.equal(r.length, 1);
  assert.equal(r[0].text, 'Marta online, Ewa offline, Robert away');
});

test('rank 5 notices are dropped after about 30 game minutes and when two or more higher ranks wait', () => {
  const old = pres('m', 'Marta', 'online', 60);
  assert.equal(g.noticePlan([old], 100, {}).show.length, 0, '40 minutes old');
  assert.equal(g.noticePlan([pres('m', 'Marta', 'online', 75)], 100, {}).show.length, 1, '25 minutes old stays');
  const r = g.noticePlan([pres('m', 'Marta', 'online'), n(3, 'mail'), n(4, 'saved')], 100, { free: 5 });
  assert.deepEqual(texts(r.show), ['mail', 'saved']);
  const one = g.noticePlan([pres('m', 'Marta', 'online'), n(4, 'saved')], 100, { free: 5 });
  assert.equal(one.show.length, 2, 'one higher rank does not drop it');
});

test('a notice sent without a rank is classed by its look', () => {
  const contacts = { adam: { name: 'Marek', en: 'Marek' } };
  assert.equal(g.noticeMeta('Marek: hej', null, null, contacts).rank, 2);
  assert.equal(g.noticeMeta('Marek: hej', null, { rank: 1, who: 'adam' }, contacts).rank, 1);
  assert.equal(g.noticeMeta('Nowa poczta', 'mail', null, contacts).rank, 3);
  assert.equal(g.noticeMeta('Zapisano', 'info', null, contacts).rank, 4);
  assert.equal(g.noticeMeta('Ewa jest teraz dostępny', 'online', null, contacts).rank, 5);
});
