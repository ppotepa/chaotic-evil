'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fresh, seed, J } = require('./helpers.cjs');

test('the image starts from the NPC parameters and moves at most 10 per day per dimension', () => {
  const { s, W } = fresh(10);
  assert.deepEqual(J(s.world.img.adam), { trust: 66, clean_hands: 90, usefulness: 50, closeness: 65 });
  assert.equal(W.imgDelta(s, 'adam', 'trust', 25, 10), 10);
  assert.equal(s.world.img.adam.trust, 76);
  assert.equal(W.imgDelta(s, 'adam', 'trust', 5, 10), 0, 'the day budget is spent');
  assert.equal(W.imgDelta(s, 'adam', 'trust', -4, 10), 0, 'drops draw on the same budget');
  assert.equal(W.imgDelta(s, 'adam', 'closeness', -3, 10), -3, 'other dimensions have their own budget');
  assert.equal(W.imgDelta(s, 'adam', 'trust', -30, 11), -10);
  assert.equal(s.world.img.adam.trust, 66);
  assert.equal(W.imgDelta(s, 'adam', 'bogus', 5, 11), 0);
  assert.equal(W.imgDelta(s, 'it', 'trust', 5, 11), 0);
});

test('values stay between 0 and 100', () => {
  const { s, W } = fresh(10);
  s.world.img.adam.clean_hands = 95;
  assert.equal(W.imgDelta(s, 'adam', 'clean_hands', 10, 10), 5);
  assert.equal(s.world.img.adam.clean_hands, 100);
  s.world.img.adam.usefulness = 4;
  assert.equal(W.imgDelta(s, 'adam', 'usefulness', -10, 10), -4);
  assert.equal(s.world.img.adam.usefulness, 0);
});

// It tells two light labels about `subject` to enough people, directly; the labels merge into a heavy one with a blurred chain.
function cleanPlay(W, s) {
  const to = ['marta', 'ania', 'ewa', 'kasia'];
  for (const t of to) { W.claim(s, 'it', t, 'adam', 'liar'); W.claim(s, 'it', t, 'adam', 'swindler'); }
  const start = s.day;
  for (let d = start; d < start + 8; d++) { s.day = d; W.dayTick(s, d); for (const t of to) { W.claim(s, 'it', t, 'adam', 'liar', { day: d }); W.claim(s, 'it', t, 'adam', 'swindler', { day: d }) } }
}

test('CLEAN HANDS! fires only when no belief that carries the outcome ends at It', () => {
  const clean = fresh(10);
  cleanPlay(clean.W, clean.s);
  const beliefs = clean.s.world.beliefs;
  assert.ok(beliefs.some(b => b.pred === 'con_artist' && b.via.length === 0 || b.pred === 'con_artist'), 'the labels merged');
  assert.ok(beliefs.filter(b => b.pred === 'con_artist').every(b => !b.via.includes('it')));
  assert.ok(clean.W.maxStage(clean.s, 'adam') >= 3, 'a heavy outcome');
  const why = clean.s.world.log.filter(e => e.type === 'life' && e.npc === 'adam' && e.stage >= 2).map(e => e.why);
  assert.ok(why.length && why.every(w => w === 'con_artist'), why.join());
  assert.ok(clean.W.egoStyles(clean.s).includes('CLEAN HANDS!'));
  assert.deepEqual(J(clean.W.earnEgo(clean.s)), ['CLEAN HANDS!', 'WRECKED'], 'Marek is heavy, so WRECKED too; nobody holds a belief about a belief-holder, so no conflict that It fed on both sides');
  assert.deepEqual(J(clean.W.earnEgo(clean.s)), [], 'earned once');
  assert.deepEqual(J(clean.s.world.ego), ['CLEAN HANDS!', 'WRECKED']);

  // The direct way: the same weight, told straight, evidence and all. The chain ends at It.
  const dirty = fresh(10);
  dirty.W.registerCapture(dirty.s, { id: 'c1', kind: 'snip', npc: 'adam', day: 9, messages: [{}], omitted: 3, partial: 0 });
  const to = ['marta', 'ania', 'ewa', 'kasia'];
  for (let d = 10; d < 18; d++) { dirty.s.day = d; for (const t of to) dirty.W.claim(dirty.s, 'it', t, 'adam', 'swindler', { ev: 'c1', day: d }); dirty.W.dayTick(dirty.s, d); }
  assert.ok(dirty.W.maxStage(dirty.s, 'adam') >= 3);
  assert.equal(dirty.W.egoStyles(dirty.s).includes('CLEAN HANDS!'), false);

  // A heavy outcome that It never touched earns nothing.
  const innocent = fresh(10);
  for (let d = 10; d < 18; d++) { innocent.s.day = d; seed(innocent.W, innocent.s, 'adam', 'swindler', to, 80); innocent.W.dayTick(innocent.s, d); }
  assert.ok(innocent.W.maxStage(innocent.s, 'adam') >= 3);
  assert.equal(innocent.W.egoStyles(innocent.s).includes('CLEAN HANDS!'), false);

  // Heavy stuff built on It's chain, then the chain is traced: still no label (the beliefs still end at It).
  assert.equal(dirty.W.trace(dirty.s, 'marta', 'adam', 'swindler').endsAtIt, true);
});

test('CLEAN HANDS! waits for a heavy outcome', () => {
  const { s, W } = fresh(10);
  W.claim(s, 'it', 'marta', 'adam', 'liar'); W.claim(s, 'it', 'marta', 'adam', 'swindler');
  assert.equal(W.egoStyles(s).includes('CLEAN HANDS!'), false);
});

test('WHITE KNIGHT!: It consoled someone it harmed, after the thread reached them, and their trust rose', () => {
  const { s, W } = fresh(10);
  const to = ['marta', 'ania', 'piotr'];
  for (const t of to) W.claim(s, 'it', t, 'adam', 'gossip');
  for (let d = 10; d < 14; d++) { s.day = d; for (const t of to) W.claim(s, 'it', t, 'adam', 'gossip', { day: d }); W.dayTick(s, d); }
  assert.equal(s.world.domains.adam.friends, 1);
  seed(W, s, 'adam', 'liar', ['marta', 'ania', 'piotr'], 80);
  s.day = 14; W.dayTick(s, 14);
  assert.ok(s.world.marks.adam, 'the thread reached stage 2 somewhere');
  assert.deepEqual(J(W.egoStyles(s)), []);
  s.chats.adam.push({ who: 'it', at: '20:00', day: 15, pl: 'Słuchaj, przykro mi, że tak wyszło. Jestem z tobą.', us: 'Listen, sorry it went like this. I am with you.' });
  assert.deepEqual(J(W.egoStyles(s)), [], 'no thanks yet: trust has not risen');
  W.imgDelta(s, 'adam', 'trust', 6, 15);
  assert.deepEqual(J(W.egoStyles(s)), ['WHITE KNIGHT!']);
});

test('WHITE KNIGHT! needs words of consolation, in Polish or English, not any message', () => {
  const mk = text => {
    const { s, W } = fresh(10);
    W.claim(s, 'it', 'marta', 'adam', 'gossip');
    seed(W, s, 'adam', 'liar', ['marta', 'ania', 'piotr'], 80);
    s.day = 11; W.dayTick(s, 11); s.day = 12; seed(W, s, 'adam', 'liar', ['marta', 'ania', 'piotr'], 80); W.dayTick(s, 12);
    s.world.marks.adam = { day: 11, trust: s.world.img.adam.trust };
    s.chats.adam.push({ who: 'it', at: '20:00', day: 12, text });
    W.imgDelta(s, 'adam', 'trust', 6, 12);
    return W.egoStyles(s).includes('WHITE KNIGHT!');
  };
  assert.equal(mk('co tam, jak leci?'), false);
  assert.equal(mk('Wspolczuje ci, naprawde'), true);
  assert.equal(mk('hang in there'), true);
  assert.equal(mk('Trzymaj się, wszystko będzie dobrze'), true);
});

test('DOUBLE AGENT!: both sides of a conflict that It fed, each told by It about the other, still trust It', () => {
  const { s, W } = fresh(10);
  W.claim(s, 'it', 'marta', 'ania', 'liar');            // marta believes ania lies, told by It
  assert.ok(W.holds(s, 'marta', 'ania', 'liar').c >= 50);
  assert.ok(s.world.img.marta.trust >= 60 && s.world.img.ania.trust >= 60);
  assert.deepEqual(J(W.egoStyles(s)), [], 'one side only is a rumour, not a conflict');
  W.claim(s, 'it', 'ania', 'marta', 'liar');            // and ania believes marta lies, told by It
  assert.ok(W.holds(s, 'ania', 'marta', 'liar').c >= 50);
  assert.deepEqual(J(W.egoStyles(s)), ['DOUBLE AGENT!']);
  s.world.img.ania.trust = 59;
  assert.deepEqual(J(W.egoStyles(s)), [], 'one side no longer counts It as an ally');
  s.world.img.ania.trust = 70;
  s.world.img.ania.closeness = 20;
  assert.deepEqual(J(W.egoStyles(s)), []);
  s.world.img.ania.closeness = 61;
  // a belief that It did not feed is not a conflict It is in
  const other = fresh(10);
  seed(other.W, other.s, 'ania', 'liar', ['marta'], 80, ['piotr']);
  assert.deepEqual(J(other.W.egoStyles(other.s)), []);
  // light labels (weight 1) are not a conflict
  const light = fresh(10);
  light.W.claim(light.s, 'it', 'marta', 'ania', 'gossip');
  assert.deepEqual(J(light.W.egoStyles(light.s)), []);
});

test('portrait: image, summary key and departure per NPC, no numbers for the UI to show', () => {
  const { s, W } = fresh(10);
  s.world.departed.tomek = { day: 9 };
  s.world.domains.ania.friends = 2;
  s.world.domains.robert.club = 3;
  s.world.domains.piotr.street = 1;
  const p = W.portrait(s);
  assert.equal(p.npcs.length, 9);
  const by = Object.fromEntries(p.npcs.map(n => [n.npc, n]));
  assert.equal(by.tomek.summary, 'departed'); assert.equal(by.tomek.departed, true);
  assert.equal(by.ania.summary, 'shaken');
  assert.equal(by.robert.summary, 'cut_off');
  assert.equal(by.piotr.summary, 'whispered');
  assert.equal(by.adam.summary, 'untouched');
  assert.deepEqual(J(Object.keys(by.adam.img)), ['trust', 'clean_hands', 'usefulness', 'closeness']);
  by.adam.img.trust = 0;
  assert.equal(s.world.img.adam.trust, 66, 'a copy');
  assert.ok(Array.isArray(p.styles));
});
