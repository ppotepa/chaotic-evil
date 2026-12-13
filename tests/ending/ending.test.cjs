'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');

const campaign = load({ suffix: '({state, initial, WORLD, ENDING, PEOPLE})' });
function game(region = 'PL') {
  const g = campaign.run({ localStorage: { getItem: () => null, setItem() {} }, tutorialDid() {} });
  const s = g.initial(); s.started = true; s.day = 12; s.region = region;
  g.WORLD.ensure(s);
  return { g, s, w: s.world };
}
const CLUB = ['marta', 'robert', 'ania', 'piotr', 'kasia', 'tomek', 'ewa', 'jacek'];
// trusted, and each club member holds something It told them (a follower needs both)
const trustAll = (w, v = 80) => {
  for (const id of [...CLUB, 'adam']) w.img[id].trust = v;
  for (const id of CLUB) w.beliefs.push({ holder: id, subject: 'adam', pred: 'took_files', c: 70, via: ['it'], day: 2 });
};
const fall = w => { w.domains.adam.work = 3; w.domains.adam.friends = 2; };

test('liked is not a follower: nobody follows It before It told them anything', () => {
  const { g, s, w } = game();
  for (const id of [...CLUB, 'adam']) w.img[id].trust = 80;
  assert.equal(g.ENDING.outcome(s).followers.length, 0);
});

test('fresh game ends as the shadow', () => {
  const { g, s } = game();
  assert.equal(g.ENDING.outcome(s).id, 'cien');
  assert.equal(g.ENDING.outcome(g.initial()).id, 'cien');
});

test('prorok: Marek fell, club trusts, nobody suspects', () => {
  const { g, s, w } = game(); trustAll(w); fall(w);
  const o = g.ENDING.outcome(s);
  assert.equal(o.id, 'prorok'); assert.ok(o.marek.fell); assert.ok(o.followers.length >= 4);
  assert.ok(o.why.length >= 2 && o.why.length <= 4);
});

test('dobry_kolega: Marek fell and trusts It, the club does not follow', () => {
  const { g, s, w } = game(); trustAll(w, 45); w.img.adam.trust = 80; fall(w);
  assert.equal(g.ENDING.outcome(s).id, 'dobry_kolega');
});

test('dziel_i_rzadz: two sides, both trust It', () => {
  const { g, s, w } = game(); trustAll(w);
  g.WORLD.addBelief(s, { holder: 'marta', subject: 'robert', pred: 'shady', c: 80, via: [], day: 5 });
  g.WORLD.addBelief(s, { holder: 'ania', subject: 'robert', pred: 'shady', c: 80, via: [], day: 5 });
  g.WORLD.addBelief(s, { holder: 'piotr', subject: 'robert', pred: 'stingy', c: 80, via: [], day: 5 });
  g.WORLD.addBelief(s, { holder: 'kasia', subject: 'robert', pred: 'stingy', c: 80, via: [], day: 5 });
  const o = g.ENDING.outcome(s);
  assert.equal(o.id, 'dziel_i_rzadz');
});

test('zdemaskowany beats everything', () => {
  const { g, s, w } = game(); trustAll(w); fall(w);
  w.exposed.cap1 = ['marta'];
  const o = g.ENDING.outcome(s);
  assert.equal(o.id, 'zdemaskowany'); assert.ok(o.enemies.includes('marta'));
  const b = game(); b.w.suspect.marta = 6; b.w.suspect.ania = 7;
  assert.equal(b.g.ENDING.outcome(b.s).id, 'zdemaskowany');
});

test('departure counts as Marek falling', () => {
  const { g, s, w } = game(); trustAll(w); w.departed.adam = { day: 9 };
  const o = g.ENDING.outcome(s);
  assert.equal(o.id, 'prorok'); assert.ok(o.marek.departed);
});

test('finish is idempotent and sets over; outcome does not mutate', () => {
  const { g, s, w } = game(); trustAll(w); fall(w);
  const before = JSON.stringify(s);
  g.ENDING.outcome(s);
  assert.equal(JSON.stringify(s), before);
  const e = g.ENDING.finish(s);
  assert.equal(s.over, true); assert.equal(e.id, 'prorok');
  w.exposed.x = ['marta'];
  assert.equal(g.ENDING.finish(s).id, 'prorok');
});

test('every outcome has PL and EN title and text', () => {
  const { ENDING } = game().g;
  assert.deepEqual([...ENDING.OUTCOMES].sort(), Object.keys(ENDING.TEXT).sort());
  for (const id of ENDING.OUTCOMES) {
    const t = ENDING.TEXT[id];
    assert.ok(t.t[0] && t.t[1] && t.p[0] && t.p[1], id);
    assert.notEqual(t.t[0], t.t[1] + '!');
  }
  const { g, s } = game('US');
  const o = g.ENDING.outcome(s);
  assert.ok(o.why.every(x => x.pl && x.en) && o.traces.every(x => x.pl && x.en));
});
