// Debug panels: the per-layer activations match the lab net's forward pass.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const proto = path.join(__dirname, '../../prototype');
const ctx = vm.createContext({ console });
ctx.globalThis = ctx;
for (const f of ['vocab', 'features', 'rules', 'net', 'policy', 'weights'])
  vm.runInContext(fs.readFileSync(path.join(proto, 'overmind-lab', f + '.js'), 'utf8'), ctx, { filename: f });
vm.runInContext(fs.readFileSync(path.join(proto, 'js/game/tactics.js'), 'utf8'), ctx, { filename: 'tactics' });
const B = vm.runInContext(fs.readFileSync(path.join(proto, 'js/overmind-bridge.js'), 'utf8') + '\n;OVERMIND_BRIDGE', ctx);
const W = vm.runInContext('OVERMIND_WEIGHTS', ctx), NET = vm.runInContext('NET', ctx);
const sit = (text) => B.situationFor({ day: 3, minute: 800, region: 'PL', world: { img: {}, suspect: {}, departed: {} }, contacts: {}, chats: {} }, 'marta', text);

test('activations: layer sizes (input = feature count, 96, 96) and 10 heads', () => {
  const a = B.activations(sit('co u twojej mamy, martwie sie'));
  assert.deepEqual(a.layers.map((l) => l.length), [vm.runInContext('FEATURES.FEATURE_NAMES.length', ctx), 96, 96]);
  assert.equal(a.names.length, a.layers[0].length);
  assert.equal(Object.keys(a.heads).length, 10);
});

test('activations: head outputs equal the lab net forward on the same input', () => {
  for (const text of ['ile zarabiasz?', 'przepraszam, moja wina', 'hej co tam']) {
    const s = sit(text), a = B.activations(s);
    const x = vm.runInContext('FEATURES', ctx).features(vm.runInContext('FEATURES', ctx).situation(s));
    const ref = NET.forward(W, x);
    for (const h of Object.keys(ref)) {
      assert.equal(a.heads[h].probs.length, ref[h].length);
      a.heads[h].probs.forEach((p, i) => assert.ok(Math.abs(p - ref[h][i]) < 1e-12, h));
    }
  }
});

test('activations: top edges are bounded by k and a schema mismatch gives null', () => {
  const a = B.activations(sit('hej'));
  const e = B.topEdges(a, null, 1, 6);
  assert.equal(e.length, 96);
  assert.ok(e.every((l) => l.length <= 6));
  assert.equal(B.activations(sit('hej'), { schema: 'x', layers: [], heads: {} }), null);
});
