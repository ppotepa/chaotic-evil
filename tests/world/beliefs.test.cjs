'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fresh, seed, J } = require('./helpers.cjs');

test('createBelief normalises and rejects unknown predicates and ids', () => {
  const { s, W } = fresh();
  const b = W.createBelief(s, { holder: 'tomek', subject: 'adam', pred: 'liar', c: 140.4, via: ['piotr', 'tomek', 'piotr', 'it'] });
  assert.deepEqual(J(b), { holder: 'tomek', subject: 'adam', pred: 'liar', c: 100, via: ['piotr', 'it'], ev: null, day: 10 });
  assert.throws(() => W.createBelief(s, { holder: 'tomek', subject: 'adam', pred: 'is_a_nuisance', c: 50 }));
  assert.throws(() => W.createBelief(s, { holder: 'nobody', subject: 'adam', pred: 'liar', c: 50 }));
  assert.equal(W.createBelief(s, { holder: 'tomek', subject: 'adam', predicate: 'liar', c: -5 }).c, 0);
});

test('beliefs merge by holder+subject+pred: a second teller corroborates, via is extended, evidence kept', () => {
  const { s, W } = fresh();
  W.addBelief(s, { holder: 'tomek', subject: 'adam', pred: 'liar', c: 50, via: ['piotr'], ev: 'cap_1', day: 8 });
  const m = W.addBelief(s, { holder: 'tomek', subject: 'adam', pred: 'liar', c: 40, via: ['marta', 'it'], day: 10 });
  assert.equal(s.world.beliefs.length, 1);
  assert.equal(m.c, 58, 'the higher confidence plus corroboration from a different teller');
  assert.deepEqual(J(m.via), ['piotr', 'marta', 'it']);
  assert.equal(m.ev, 'cap_1');
  assert.equal(m.day, 10);
  W.addBelief(s, { holder: 'tomek', subject: 'adam', pred: 'liar', c: 70, via: [], day: 10 });
  assert.equal(s.world.beliefs[0].c, 70);
  W.addBelief(s, { holder: 'tomek', subject: 'adam', pred: 'gossip', c: 40, via: [] });
  assert.equal(s.world.beliefs.length, 2);
});

test('a departed holder gets no new beliefs', () => {
  const { s, W } = fresh();
  s.world.departed.tomek = { day: 9 };
  assert.equal(W.addBelief(s, { holder: 'tomek', subject: 'adam', pred: 'liar', c: 80 }), null);
  assert.equal(s.world.beliefs.length, 0);
});

test('confidence from a teller: half of Trust plus 30 percent of Faith, +20 for supporting evidence that is not exposed', () => {
  const { s, W } = fresh();
  // kasia: Faith 72, Trust 63, img trust 63 -> (63+63)/2*.5 + 72*.3 = 53.1
  assert.equal(W.claimConf(s, 'it', 'kasia', 'adam', 'thief', null), 53);
  assert.equal(W.claimConf(s, 'piotr', 'kasia', 'adam', 'thief', null), 53);
  s.world.img.kasia.trust = 100;
  assert.equal(W.claimConf(s, 'it', 'kasia', 'adam', 'thief', null), 62);   // (63+100)/2*.5 + 21.6
  s.world.caps.c1 = { id: 'c1', day: 9, app: 'chat', npc: 'adam', shown: 3, omitted: 2, partial: 0, owners: ['adam', 'it'] };
  assert.equal(W.claimConf(s, 'it', 'kasia', 'adam', 'thief', 'c1'), 82);   // +20
  assert.equal(W.claimConf(s, 'it', 'kasia', 'adam', 'gossip', 'c1'), 62, 'character claims are not supported by a capture');
  assert.equal(W.claimConf(s, 'it', 'kasia', 'marta', 'thief', 'c1'), 62, 'capture is of someone else');
  s.world.exposed.c1 = ['kasia'];
  assert.equal(W.claimConf(s, 'it', 'kasia', 'adam', 'thief', 'c1'), 62, 'a capture the listener saw through adds nothing');
  assert.equal(W.claimConf(s, 'it', 'kasia', 'adam', 'thief', 'c1') <= 100, true);
});

test('decay: a belief not refreshed loses its durability rate per day and is forgotten under 30', () => {
  const { s, W } = fresh();
  W.addBelief(s, { holder: 'tomek', subject: 'adam', pred: 'liar', c: 33, via: [], day: 10 });        // character, long: -2
  W.addBelief(s, { holder: 'tomek', subject: 'adam', pred: 'idiot', c: 33, via: [], day: 10 });       // competence, permanent: -1
  W.addBelief(s, { holder: 'tomek', subject: 'adam', pred: 'flirts', c: 33, via: [], day: 10 });      // relationships, medium: -3
  W.addBelief(s, { holder: 'tomek', subject: 'adam', pred: 'stingy', c: 33, via: [], day: 10, frozen: true });
  W.dayTick(s, 10);
  assert.deepEqual(J(s.world.beliefs.map(b => b.c)), [33, 33, 33, 33], 'refreshed today: no decay');
  W.dayTick(s, 11);
  const by = Object.fromEntries(s.world.beliefs.map(b => [b.pred, b.c]));
  assert.deepEqual(by, { liar: 31, idiot: 32, flirts: 30, stingy: 33 });   // 30 is kept, only under 30 is forgotten
  W.dayTick(s, 12);
  const left = J(s.world.beliefs.map(b => b.pred).sort());
  assert.deepEqual(left, ['idiot', 'stingy'], 'liar 29 and flirts 27 are forgotten, permanent and frozen survive');
  for (let d = 13; d < 80; d++) W.dayTick(s, d);
  assert.deepEqual(J(s.world.beliefs.map(b => b.pred)), ['stingy'], 'even a permanent label fades without refresh; frozen stays');
});

test('refreshing a belief resets its decay clock', () => {
  const { s, W } = fresh();
  W.addBelief(s, { holder: 'tomek', subject: 'adam', pred: 'liar', c: 45, via: [], day: 10 });
  for (let d = 11; d < 40; d++) { W.dayTick(s, d); W.addBelief(s, { holder: 'tomek', subject: 'adam', pred: 'liar', c: 45, via: [], day: d }); }
  assert.equal(s.world.beliefs.length, 1);
  assert.equal(s.world.beliefs[0].c, 45);
});

test('accumulation: two light labels held together become a heavy one and the chain of sources blurs', () => {
  const { s, W } = fresh();
  W.addBelief(s, { holder: 'kasia', subject: 'adam', pred: 'liar', c: 55, via: ['it'] });
  assert.equal(s.world.beliefs.length, 1);
  W.addBelief(s, { holder: 'kasia', subject: 'adam', pred: 'swindler', c: 45, via: ['marta', 'piotr', 'it'] });
  const merged = s.world.beliefs.find(b => b.pred === 'con_artist');
  assert.ok(merged, 'con_artist appears');
  assert.equal(merged.c, 55);
  assert.deepEqual(J(merged.via), ['marta'], 'only the nearest teller of each label, never It');
  assert.ok(s.world.log.some(e => e.type === 'merge' && e.into === 'con_artist'));
  // below 40 nothing merges
  W.addBelief(s, { holder: 'ewa', subject: 'adam', pred: 'informer', c: 80, via: [] });
  W.addBelief(s, { holder: 'ewa', subject: 'adam', pred: 'two_faced', c: 39, via: [] });
  assert.equal(s.world.beliefs.some(b => b.holder === 'ewa' && b.pred === 'snake'), false);
  // different holders never merge
  W.addBelief(s, { holder: 'piotr', subject: 'adam', pred: 'idiot', c: 80, via: [] });
  W.addBelief(s, { holder: 'tomek', subject: 'adam', pred: 'shady', c: 80, via: [] });
  assert.equal(s.world.beliefs.some(b => b.pred === 'waste_of_time'), false);
  W.addBelief(s, { holder: 'piotr', subject: 'adam', pred: 'shady', c: 80, via: [] });
  assert.ok(s.world.beliefs.some(b => b.holder === 'piotr' && b.pred === 'waste_of_time'));
});

test('second-order beliefs follow a hop and decay on their own', () => {
  const { s, W } = fresh();
  seed(W, s, 'adam', 'gossip', ['piotr'], 80);
  s.day = 11;
  assert.equal(W.spread(s, 'adam', 'gossip', 'piotr', 'tomek').ok, true);
  assert.equal(s.world.beliefs2.length, 2);
  assert.deepEqual(J(s.world.beliefs2.map(b => [b.holder, b.other])), [['piotr', 'tomek'], ['tomek', 'piotr']]);
  for (let d = 12; d < 20; d++) W.dayTick(s, d);
  assert.equal(s.world.beliefs2.length, 0);
});
