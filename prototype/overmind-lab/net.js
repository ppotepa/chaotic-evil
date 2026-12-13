// Overmind lab: the micro-net forward pass. Heads and feature order come from the weights,
// which carry the schema hash; a mismatch means the rules decide.
(function (root) {
  const node = typeof module !== 'undefined';
  const V = node ? require('./vocab.js') : root.VOCAB;
  const F = node ? require('./features.js') : root.FEATURES;

  function matvec(W, b, x) { const y = new Array(b.length); for (let i = 0; i < b.length; i++) { let a = b[i]; const r = W[i]; for (let j = 0; j < x.length; j++) a += r[j] * x[j]; y[i] = a; } return y; }
  const relu = (v) => v.map((x) => (x > 0 ? x : 0));
  function softmax(v) { const m = Math.max(...v); const e = v.map((x) => Math.exp(x - m)); const z = e.reduce((a, b) => a + b, 0); return e.map((x) => x / z); }

  function forward(weights, x) {
    let h = x;
    for (const L of weights.layers) h = relu(matvec(L.W, L.b, h));
    const out = {};
    for (const name of Object.keys(weights.heads)) out[name] = softmax(matvec(weights.heads[name].W, weights.heads[name].b, h));
    return out;
  }

  function net(weights, raw) {
    if (!weights || weights.schema !== F.SCHEMA) return null;
    const s = F.situation(raw);
    const probs = forward(weights, F.features(s));
    const plan = {};
    for (const h of Object.keys(V.HEADS)) plan[h] = V.HEADS[h][probs[h].indexOf(Math.max(...probs[h]))];
    return { plan, probs, why: [] };
  }

  const NET = { forward, net };
  if (node) module.exports = NET;
  else root.NET = NET;
})(typeof globalThis !== 'undefined' ? globalThis : this);
