// Overmind lab: one entry point over the parts (docs/overmind-policy.md).
// Browser: load vocab.js, features.js, rules.js, net.js, then this file.
(function (root) {
  const node = typeof module !== 'undefined';
  const V = node ? require('./vocab.js') : root.VOCAB;
  const F = node ? require('./features.js') : root.FEATURES;
  const R = node ? require('./rules.js') : root.RULES;
  const N = node ? require('./net.js') : root.NET;

  const POLICY_LAB = {
    situation: F.situation, features: F.features, FEATURE_NAMES: F.FEATURE_NAMES, SCHEMA: F.SCHEMA,
    rules: R.rules, net: N.net, forward: N.forward, HEADS: V.HEADS,
    // mode: 'rules' | 'net' | 'compare'; the net falls back to the rules when its weights do not fit
    decide(s, mode, weights) {
      const r = R.rules(s);
      if (mode === 'rules') return r;
      const n = N.net(weights, s);
      if (mode === 'net') return n || r;
      return { rules: r, net: n };
    }
  };
  if (node) module.exports = POLICY_LAB;
  else root.POLICY_LAB = POLICY_LAB;
})(typeof globalThis !== 'undefined' ? globalThis : this);
