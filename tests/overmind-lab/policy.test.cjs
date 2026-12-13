// Overmind lab: golden scenarios for the rules policy (docs/overmind-policy.md section 6).
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../../prototype/overmind-lab/policy.js');
const V = require('../../prototype/overmind-lab/vocab.js');

const plan = (s) => P.rules(s).plan;

const GOLDEN = require('../../prototype/overmind-lab/golden.js');

for (const [name, s, want] of GOLDEN) {
  test(name, () => {
    const got = plan(s);
    for (const k of Object.keys(want)) assert.equal(got[k], want[k], k + ' in ' + JSON.stringify(got));
  });
}

test('the default matrix holds on a personal topic with a neutral relation', () => {
  // single-type people only, so the matrix cell is the whole base
  const single = { robert: 'perceptive', piotr: 'avoidant' };
  for (const [id, type] of Object.entries(single)) {
    for (const t of V.TACTICS) {
      if (t === 'pressing') continue;
      const want = V.STANCES[V.MATRIX[t][type]];
      assert.equal(plan({ person: id, tactic: t, topic: 'plans', privacy: 'personal' }).stance, want, id + ' ' + t);
    }
  }
});

test('features: fixed length matching the names; schema hash is stable', () => {
  assert.equal(P.features({}).length, P.FEATURE_NAMES.length);
  assert.equal(P.FEATURE_NAMES.length, 75);
  assert.match(P.SCHEMA, /^[0-9a-f]+$/);
  for (const x of P.features({ person: 'kasia', suspicion: 9, pried: 5, daysSince: 30 })) assert.ok(x >= 0 && x <= 1);
});

test('stance probabilities sum to 1 and respect caps', () => {
  const r = P.rules({ person: 'kasia', tactic: 'fake_concern', topic: 'money' });
  assert.ok(Math.abs(r.probs.stance.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  assert.equal(r.probs.stance[3], 0, 'private without closeness cannot open');
});

test('trained weights, if present, match every golden scenario on stance and act', () => {
  let W; try { W = require('../../prototype/overmind-lab/weights.js'); } catch { return; }
  for (const [name, s] of GOLDEN) {
    const n = P.net(W, s), r = P.rules(s);
    assert.ok(n, 'schema mismatch: retrain with npm run overmind:train');
    assert.equal(n.plan.stance, r.plan.stance, name);
    assert.equal(n.plan.act, r.plan.act, name);
  }
});

test('ignore carries no effects; the net refuses weights of another schema', () => {
  assert.deepEqual(P.rules({ person: 'ania', suspicion: 4 }).plan.effects, []);
  assert.equal(P.net({ schema: 'other' }, {}), null);
});
