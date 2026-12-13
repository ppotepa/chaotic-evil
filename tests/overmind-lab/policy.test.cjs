// Overmind lab: the rules policy, features and the net (docs/overmind-policy.md).
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../../prototype/overmind-lab/policy.js');
const V = require('../../prototype/overmind-lab/vocab.js');
const GOLDEN = require('../../prototype/overmind-lab/golden.js');

for (const [name, s, want] of GOLDEN) {
  test('golden: ' + name, () => {
    const got = P.rules(s).plan;
    for (const k of Object.keys(want)) assert.equal(got[k], want[k], k + ' in ' + JSON.stringify(got));
  });
}

test('the default matrix holds for single-type people on a personal topic', () => {
  for (const [id, type] of Object.entries({ robert: 'perceptive', piotr: 'avoidant' })) {
    for (const t of Object.keys(V.MATRIX)) {
      if (t === 'pressing' || t === 'insinuation' || t === 'claim' || t === 'show_capture') continue; // belief paths
      const want = V.STANCES[V.MATRIX[t][type]];
      assert.equal(P.rules({ person: id, tactic: t, topic: 'plans', privacy: 'personal' }).plan.stance, want, id + ' ' + t);
    }
  }
});

test('every tactic gives a valid plan for every person of the test cast', () => {
  for (const id of Object.keys(V.PEOPLE)) for (const t of V.TACTICS) {
    const { plan, probs } = P.rules({ person: id, tactic: t, topic: 'club' });
    for (const h of Object.keys(V.HEADS)) {
      assert.ok(V.HEADS[h].includes(plan[h]), h + '=' + plan[h] + ' ' + id + ' ' + t);
      assert.ok(Math.abs(probs[h].reduce((a, b) => a + b, 0) - 1) < 1e-9, 'probs ' + h);
    }
  }
});

test('a move given as a distribution blends the base openness', () => {
  const a = P.rules({ person: 'kasia', tactic: 'small_talk', topic: 'plans' }).plan.stance;
  const b = P.rules({ person: 'kasia', tacticProbs: { small_talk: 0.3, fishing: 0.7 }, topic: 'plans' }).plan.stance;
  assert.ok(V.STANCES.indexOf(b) < V.STANCES.indexOf(a), a + ' vs ' + b);
});

test('features: fixed length, all in 0..1, stable schema; a full person object works', () => {
  assert.equal(P.features({}).length, P.FEATURE_NAMES.length);
  for (const x of P.features({ person: 'kasia', suspicion: 9, pried: 5, daysSince: 30, grudge: 12 })) assert.ok(x >= 0 && x <= 1, x);
  assert.match(P.SCHEMA, /^[0-9a-f]+$/);
  const person = Object.assign({}, V.PEOPLE.ania, { needs: { money: 0.9 } });
  assert.equal(P.rules({ person, tactic: 'fishing', topic: 'money' }).plan.act, 'answer');
});

test('ignore carries no effects; the net refuses weights of another schema', () => {
  assert.deepEqual(P.rules({ person: 'ania', left: true }).plan.effects, []);
  assert.equal(P.net({ schema: 'other' }, {}), null);
});

test('trained weights, if present and current, match the golden scenarios on reaction and act', () => {
  let W; try { W = require('../../prototype/overmind-lab/weights.js'); } catch { return; }
  if (W.schema !== P.SCHEMA) return; // stale weights: npm run overmind:train
  for (const [name, s] of GOLDEN) {
    const n = P.net(W, s).plan, r = P.rules(s).plan;
    assert.equal(n.reaction, r.reaction, name);
    assert.equal(n.act, r.act, name);
  }
});
