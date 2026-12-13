'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fresh, seed, J } = require('./helpers.cjs');

test('spread obeys the town graph and the one-hop-per-day rule', () => {
  const { s, W } = fresh(10);
  seed(W, s, 'adam', 'gossip', ['piotr'], 80);
  s.day = 11;
  assert.equal(W.spread(s, 'adam', 'gossip', 'piotr', 'ewa').reason, 'not_adjacent');
  assert.equal(W.spread(s, 'adam', 'gossip', 'piotr', 'piotr').reason, 'unknown_id');
  assert.equal(W.spread(s, 'adam', 'gossip', 'tomek', 'robert').reason, 'holder_lacks_belief');
  assert.equal(W.spread(s, 'adam', 'nonsense', 'piotr', 'tomek').reason, 'unknown_predicate');
  const first = W.spread(s, 'adam', 'gossip', 'piotr', 'tomek');
  assert.equal(first.ok, true);
  assert.deepEqual(J(first.belief.via), ['piotr']);
  assert.equal(W.spread(s, 'adam', 'gossip', 'piotr', 'robert').reason, 'hop_limit', 'one hop per belief per day');
  assert.equal(W.spread(s, 'adam', 'gossip', 'tomek', 'jacek').reason, 'hop_limit', 'the arrived belief cannot hop on the same day');
  s.day = 12;
  const next = W.spread(s, 'adam', 'gossip', 'tomek', 'jacek');
  assert.equal(next.ok, true);
  assert.deepEqual(J(next.belief.via), ['tomek', 'piotr']);
});

test('weak beliefs do not travel and slow labels need two days', () => {
  const { s, W } = fresh(10);
  seed(W, s, 'adam', 'gossip', ['piotr'], 29);
  assert.equal(W.spread(s, 'adam', 'gossip', 'piotr', 'tomek').reason, 'low_confidence');
  seed(W, s, 'adam', 'informer', ['piotr'], 90);   // loyalty: slow
  s.day = 11;
  assert.equal(W.spread(s, 'adam', 'informer', 'piotr', 'tomek').reason, 'too_fresh');
  s.day = 12;
  assert.equal(W.spread(s, 'adam', 'informer', 'piotr', 'tomek').ok, true);
});

test('a departed NPC originates nothing and receives nothing', () => {
  const { s, W } = fresh(10);
  seed(W, s, 'adam', 'gossip', ['piotr'], 80);
  s.day = 11;
  s.world.departed.piotr = { day: 5 };
  assert.equal(W.spread(s, 'adam', 'gossip', 'piotr', 'tomek').reason, 'departed');
  assert.equal(W.spread(s, 'adam', 'gossip', 'tomek', 'piotr').reason, 'departed');
  assert.equal(W.claim(s, 'piotr', 'tomek', 'adam', 'gossip').reason, 'departed');
});

// Runs `n` single hops a->b of one belief on n different days and counts mutations.
function mutationRate(a, b, pred, subject, n) {
  const { s, W } = fresh(1);
  let mutated = 0, other = 0;
  for (let d = 2; d < n + 2; d++) {
    s.day = d;
    s.world.beliefs = [];
    W.addBelief(s, { holder: a, subject, pred, c: 80, via: [], day: d - 3 });
    const r = W.spread(s, subject, pred, a, b, { day: d });
    assert.equal(r.ok, true, r.reason);
    if (r.mutated) { mutated++; assert.equal(r.pred, W.CATALOG[pred].next); }
    else assert.equal(r.pred, pred);
    other += r.questioned ? 1 : 0;
  }
  return { rate: mutated / n, questioned: other, W };
}

test('mutation statistics on fixed seeds: 15 percent base, +15 low Integrity, +15 high Faith, +10 stake', () => {
  const N = 2500;
  const base = mutationRate('marta', 'kasia', 'slow_on_the_uptake', 'adam', N);   // kasia Faith 72, Awareness 77; marta Integrity 84
  assert.equal(base.W.mutationChance(fresh().s, 'marta', 'kasia', 'adam'), 15);
  assert.ok(Math.abs(base.rate - 0.15) < 0.03, 'base ' + base.rate);
  const faith = mutationRate('piotr', 'ania', 'slow_on_the_uptake', 'adam', N);   // ania Faith 86
  assert.equal(faith.W.mutationChance(fresh().s, 'piotr', 'ania', 'adam'), 30);
  assert.ok(Math.abs(faith.rate - 0.30) < 0.035, 'faith ' + faith.rate);
  const integrity = mutationRate('nick_bartek_w', 'jacek', 'slow_on_the_uptake', 'adam', N);   // Integrity 40 teller, jacek Faith 64 Awareness 80
  assert.ok(Math.abs(integrity.rate - 0.30) < 0.035, 'integrity ' + integrity.rate);
  const stake = mutationRate('piotr', 'tomek', 'slow_on_the_uptake', 'adam', N);   // tomek has a stake against adam, Faith 58
  assert.equal(stake.W.mutationChance(fresh().s, 'piotr', 'tomek', 'adam'), 25);
  assert.ok(Math.abs(stake.rate - 0.25) < 0.035, 'stake ' + stake.rate);
});

test('the same seed gives the same mutations, a different seed gives different ones', () => {
  const run = seedName => {
    const { s, W } = fresh(1);
    s.world.seed = seedName;
    const out = [];
    for (let d = 2; d < 200; d++) {
      s.world.beliefs = [];
      W.addBelief(s, { holder: 'piotr', subject: 'adam', pred: 'slow_on_the_uptake', c: 80, via: [], day: d - 3 });
      out.push(W.spread(s, 'adam', 'slow_on_the_uptake', 'piotr', 'ania', { day: d }).mutated ? 1 : 0);
    }
    return out.join('');
  };
  assert.equal(run('a'), run('a'));
  assert.notEqual(run('a'), run('b'));
});

test('a claim never moves beyond the end of its path', () => {
  const { s, W } = fresh(1);
  let seen = new Set();
  for (let d = 2; d < 400; d++) {
    s.day = d; s.world.beliefs = [];
    W.addBelief(s, { holder: 'piotr', subject: 'adam', pred: 'useless_ruins_things', c: 90, via: [], day: d - 3 });
    const r = W.spread(s, 'adam', 'useless_ruins_things', 'piotr', 'ania');
    assert.equal(r.mutated, false);
    seen.add(r.pred);
  }
  assert.deepEqual([...seen], ['useless_ruins_things']);
  // walking a whole path: the label only ever rises one step at a time
  for (let d = 2; d < 600; d++) {
    s.day = d; s.world.beliefs = [];
    W.addBelief(s, { holder: 'piotr', subject: 'adam', pred: 'slow_on_the_uptake', c: 90, via: [], day: d - 3 });
    const r = W.spread(s, 'adam', 'slow_on_the_uptake', 'piotr', 'ania');
    assert.ok(['slow_on_the_uptake', 'idiot'].includes(r.pred));
  }
});

test('a listener with Awareness over 80 never mutates a claim, it questions it', () => {
  const { s, W } = fresh(1);
  assert.ok(W.paramsOf(s, 'ewa')[3] > 80);
  let mutated = 0;
  for (let d = 2; d < 700; d++) {
    s.day = d; s.world.beliefs = [];
    W.addBelief(s, { holder: 'kasia', subject: 'adam', pred: 'slow_on_the_uptake', c: 90, via: [], day: d - 3 });
    const r = W.spread(s, 'adam', 'slow_on_the_uptake', 'kasia', 'ewa');
    if (r.mutated) mutated++;
    assert.equal(r.questioned, true);
    assert.ok(r.belief.c < 90 * 0.9, 'questioned claims arrive weaker');
  }
  assert.equal(mutated, 0);
  const q = s.world.log.filter(e => e.type === 'question');
  assert.equal(q.length, 698);
  assert.deepEqual(J(q[0]), { type: 'question', day: 2, holder: 'ewa', from: 'kasia', subject: 'adam', pred: 'slow_on_the_uptake' });
});

test('retelling lowers confidence and builds a chain of sources back to It', () => {
  const { s, W } = fresh(10);
  const r0 = W.claim(s, 'it', 'piotr', 'adam', 'gossip');
  assert.equal(r0.ok, true);
  assert.deepEqual(J(r0.belief.via), ['it']);
  const c0 = r0.belief.c;
  s.day = 11;
  const r1 = W.spread(s, 'adam', 'gossip', 'piotr', 'tomek');
  assert.ok(r1.belief.c < c0);
  assert.deepEqual(J(W.trace(s, 'tomek', 'adam', 'gossip')), { chain: ['tomek', 'piotr', 'it'], origin: 'it', endsAtIt: true, ev: null });
  assert.equal(W.trace(s, 'ewa', 'adam', 'gossip'), null);
});

test('claims: an NPC retelling is a spread; evidence must exist and match the subject', () => {
  const { s, W } = fresh(10);
  assert.equal(W.claim(s, 'it', 'piotr', 'adam', 'gossip', { ev: 'nope' }).reason, 'no_such_capture');
  W.registerCapture(s, { id: 'c1', kind: 'snip', npc: 'marta', day: 9, messages: [], omitted: 0, partial: 0 });
  assert.equal(W.claim(s, 'it', 'piotr', 'adam', 'thief', { ev: 'c1' }).reason, 'capture_mismatch');
  assert.equal(W.claim(s, 'it', 'piotr', 'it', 'thief').reason, 'unknown_id');
  assert.equal(W.claim(s, 'it', 'piotr', 'adam', 'made_up').reason, 'unknown_predicate');
  assert.equal(W.claim(s, 'tomek', 'piotr', 'adam', 'gossip').reason, 'holder_lacks_belief');
  assert.equal(W.claim(s, 'it', 'piotr', 'marta', 'thief', { ev: 'c1' }).ok, true);
  assert.equal(W.holds(s, 'piotr', 'marta', 'thief').ev, 'c1');
  assert.ok(W.holds(s, 'piotr', 'marta', 'thief').c > W.claimConf(s, 'it', 'piotr', 'marta', 'gossip', null));
});

test('autoSpread helper hops each thread once a day, deterministically', () => {
  const run = () => {
    const { s, W } = fresh(10);
    seed(W, s, 'adam', 'gossip', ['piotr'], 90);
    const hops = [];
    for (let d = 11; d < 20; d++) { s.day = d; hops.push(...W.autoSpread(s)); }
    return J({ hops, beliefs: s.world.beliefs });
  };
  const a = run(), b = run();
  assert.deepEqual(a, b);
  assert.equal(a.hops.length, 9, 'one hop per day');
  for (const h of a.hops) assert.ok(a.beliefs.length > 1 && h.from && h.to);
});
