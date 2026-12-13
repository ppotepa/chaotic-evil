// Overmind lab: scenario tests of the town simulation (docs/town-simulation.md).
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../../prototype/overmind-lab/town.js');
const C = require('../../prototype/overmind-lab/cast.js');
const V = require('../../prototype/overmind-lab/vocab.js');

const cast = C.testCast();
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

test('same seed, same reckoning', () => {
  const a = T.simulate(cast, 'seed-1', T.strategies.smear('kasia'), 8);
  const b = T.simulate(cast, 'seed-1', T.strategies.smear('kasia'), 8);
  assert.deepEqual(T.reckoning(a), T.reckoning(b));
  assert.deepEqual(a.log, b.log);
  const g = C.makeCast('g1');
  assert.deepEqual(T.reckoning(T.simulate(g, 'x', T.strategies.charm(), 5)), T.reckoning(T.simulate(g, 'x', T.strategies.charm(), 5)));
});

test('two contradicting lies to two close friends are caught within 3 days', () => {
  const t = T.createTown(cast, 'lies');
  const m = (to, claim) => T.itMove(t, { to, tactic: 'claim', topic: 'club', claim, about: 'tomek', evidence: 'hearsay' });
  assert.notEqual(m('marta', 'took the money').plan.believe, 'none');
  assert.notEqual(m('ania', 'sold the equipment').plan.believe, 'none');
  for (let d = 0; d < 3; d++) {
    for (let h = 0; h < 24; h++) T.hourTick(t);
    T.dayTick(t);
  }
  assert.ok(t.people.marta.caughtIt && t.people.ania.caughtIt, 'both caught It');
  assert.ok(t.people.marta.grudge >= 3 && t.people.marta.suspicion >= 3);
  assert.ok(t.warns.length > 0, 'the group was warned');
  assert.ok(t.people.robert.suspicion >= 1, 'club mates got suspicion');
});

test('a claim held by three incl. standing >= 1.5 becomes town truth and spreads', () => {
  const t = T.createTown(cast, 'truth');
  const cid = T.claimId('tomek', 'is leaving');
  t.claims[cid] = { id: cid, about: 'tomek', text: 'is leaving', truth: false, origin: 'it', topic: 'work' };
  for (const h of ['ania', 'piotr']) T.giveBelief(t, h, cid, 0.8, 'it', 'it');
  T.dayTick(t);
  assert.ok(!t.claims[cid].townTruth, 'two holders are not enough');
  T.giveBelief(t, 'adam', cid, 0.8, 'it', 'it');
  T.dayTick(t);
  assert.ok(!t.claims[cid].townTruth, 'no one with standing >= 1.5');
  T.giveBelief(t, 'marta', cid, 0.8, 'it', 'it');
  T.dayTick(t);
  assert.ok(t.claims[cid].townTruth);
  const kasia = t.beliefs.find((b) => b.holder === 'kasia' && b.claim === cid);
  assert.ok(kasia && kasia.strength === 0.5 && kasia.via === 'town' && kasia.origin === 'it');
  assert.ok(!t.beliefs.find((b) => b.holder === 'tomek' && b.claim === cid), 'the subject knows the truth');
});

test('the same trick four times on one person stops working', () => {
  const t = T.createTown(cast, 'trick');
  const react = [];
  for (let i = 0; i < 4; i++) react.push(T.itMove(t, { to: 'ania', tactic: 'fake_concern', topic: 'family' }).plan.reaction);
  const open = react.map((r) => V.OPENNESS[r]);
  assert.ok(open[3] < open[0], react.join());
  assert.ok(t.people.ania.resist.learn >= 0.4, 'resist grows with each answered use');
});

test('reputation grows with the number of controlled people (charm)', () => {
  const t = T.simulate(cast, 'charm', T.strategies.charm(), 25);
  const h = t.history;
  const at = (d) => h.find((x) => x.day === d);
  assert.ok(at(26).reputation > 0);
  assert.ok(at(26).reputation > at(4).reputation);
  assert.ok(at(26).influence > at(4).influence);
  const st = T.itState(t);
  assert.ok(Math.abs(st.reputation - sum(Object.keys(st.control).map((i) => t.people[i].standing * st.control[i]))) < 0.05);
});

test("It's picture overestimates control on average after the smear", () => {
  let truth = 0, pic = 0;
  for (const seed of ['a', 'b', 'c']) {
    for (const target of ['kasia', 'tomek']) {
      const rows = T.reckoning(T.simulate(cast, seed, T.strategies.smear(target), 10)).filter((r) => !r.left);
      truth += sum(rows.map((r) => r.trueControl)); pic += sum(rows.map((r) => r.pictured));
    }
  }
  assert.ok(pic > truth, pic + ' vs ' + truth);
  assert.ok(T.itPicture(T.createTown(cast, 'z')).ego >= 0.15);
});

test('a person who left town does not count in reputation', () => {
  const t = T.simulate(cast, 'left', T.strategies.charm(), 15);
  const before = T.itState(t);
  assert.ok(before.control.marta > 0);
  T.leave(t, 'marta', 'test');
  const after = T.itState(t);
  assert.ok(Math.abs(before.reputation - after.reputation - before.control.marta * t.people.marta.standing) < 0.02);
  assert.equal(after.control.marta, undefined);
  assert.equal(T.reckoning(t).find((r) => r.id === 'marta').trueControl, 0);
});
