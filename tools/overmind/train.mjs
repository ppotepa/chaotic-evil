// Overmind lab, step P2: train the micro-net to imitate the rules policy (docs/overmind-policy.md section 5).
// No dependencies. Deterministic from --seed. Writes prototype/overmind-lab/weights.js and a report.
//   node tools/overmind/train.mjs [--seed 1] [--n 40000] [--epochs 12] [--hidden 64]
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LAB = join(ROOT, 'prototype', 'overmind-lab');
const V = require(join(LAB, 'vocab.js'));
const P = require(join(LAB, 'policy.js'));
const GOLDEN = require(join(LAB, 'golden.js'));

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? Number(process.argv[i + 1]) : d; };
const SEED = arg('seed', 1), N = arg('n', 40000), EPOCHS = arg('epochs', 12), H = arg('hidden', 64), BATCH = 64;
let LR = 0.002;

// ---- seeded random ----
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rnd = mulberry32(SEED);
const pickOf = (a) => a[Math.floor(rnd() * a.length)];
const chance = (p) => rnd() < p;
const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

// ---- situation generator: the whole space, weighted towards ordinary play ----
function sample() {
  return {
    person: pickOf(Object.keys(V.PEOPLE)), tactic: pickOf(V.TACTICS), topic: pickOf(V.TOPICS),
    privacy: chance(0.15) ? pickOf(V.PRIVACY) : null,
    hasFact: chance(0.7), knownShare: chance(0.6) ? 0 : rnd(),
    image: { trust: Math.round(rnd() * 100), clean_hands: Math.round(rnd() * 100), usefulness: Math.round(rnd() * 100), closeness: Math.round(rnd() * 100) },
    suspicion: chance(0.6) ? 0 : Math.floor(rnd() * 5),
    pried: chance(0.7) ? 0 : 1 + Math.floor(rnd() * 3), caught: chance(0.05), closed: chance(0.08),
    lastStance: chance(0.5) ? null : pickOf(V.STANCES),
    mood: pickOf(V.MOODS), life: chance(0.7) ? 0 : rnd(), left: chance(0.03),
    status: pickOf(V.STATUSES), hour: rnd(), daysSince: Math.floor(rnd() * 15), msgsToday: Math.floor(rnd() * 6)
  };
}
const HEADS = Object.keys(V.HEADS);
function dataset(n) {
  const X = [], Y = [];
  for (let i = 0; i < n; i++) { const s = sample(); X.push(Float64Array.from(P.features(s))); Y.push(P.rules(s).probs); }
  return { X, Y };
}

// ---- the net: flat row-major weights ----
const D = P.FEATURE_NAMES.length;
function layer(out, inp) { const s = Math.sqrt(2 / inp); const W = new Float64Array(out * inp); for (let i = 0; i < W.length; i++) W[i] = gauss() * s; return { W, b: new Float64Array(out), out, inp }; }
const net = { l1: layer(H, D), l2: layer(H, H), heads: Object.fromEntries(HEADS.map((h) => [h, layer(V.HEADS[h].length, H)])) };
const params = [net.l1, net.l2, ...Object.values(net.heads)];
for (const L of params) { L.gW = new Float64Array(L.W.length); L.gb = new Float64Array(L.b.length); L.mW = new Float64Array(L.W.length); L.vW = new Float64Array(L.W.length); L.mb = new Float64Array(L.b.length); L.vb = new Float64Array(L.b.length); }

function affine(L, x, z) { for (let i = 0; i < L.out; i++) { let a = L.b[i]; const o = i * L.inp; for (let j = 0; j < L.inp; j++) a += L.W[o + j] * x[j]; z[i] = a; } return z; }
function softmaxInto(z, p) { let m = -Infinity; for (const v of z) m = Math.max(m, v); let s = 0; for (let i = 0; i < z.length; i++) { p[i] = Math.exp(z[i] - m); s += p[i]; } for (let i = 0; i < z.length; i++) p[i] /= s; return p; }

function forward(x) {
  const z1 = affine(net.l1, x, new Float64Array(H)), h1 = z1.map((v) => (v > 0 ? v : 0));
  const z2 = affine(net.l2, h1, new Float64Array(H)), h2 = z2.map((v) => (v > 0 ? v : 0));
  const out = {};
  for (const h of HEADS) { const L = net.heads[h]; out[h] = softmaxInto(affine(L, h2, new Float64Array(L.out)), new Float64Array(L.out)); }
  return { z1, h1, z2, h2, out };
}

function backward(x, y, f) {
  let loss = 0;
  const dh2 = new Float64Array(H);
  for (const h of HEADS) {
    const L = net.heads[h], p = f.out[h], t = y[h];
    for (let i = 0; i < L.out; i++) {
      if (t[i] > 0) loss -= t[i] * Math.log(p[i] + 1e-12);
      const d = p[i] - t[i]; L.gb[i] += d; const o = i * L.inp;
      for (let j = 0; j < H; j++) { L.gW[o + j] += d * f.h2[j]; dh2[j] += L.W[o + j] * d; }
    }
  }
  const dz2 = dh2.map((v, j) => (f.z2[j] > 0 ? v : 0)), dh1 = new Float64Array(H);
  for (let i = 0; i < H; i++) { const d = dz2[i]; if (!d) continue; net.l2.gb[i] += d; const o = i * H; for (let j = 0; j < H; j++) { net.l2.gW[o + j] += d * f.h1[j]; dh1[j] += net.l2.W[o + j] * d; } }
  for (let i = 0; i < H; i++) { const d = f.z1[i] > 0 ? dh1[i] : 0; if (!d) continue; net.l1.gb[i] += d; const o = i * D; for (let j = 0; j < D; j++) net.l1.gW[o + j] += d * x[j]; }
  return loss;
}

let step = 0;
function adam(n) {
  step++; const b1 = 0.9, b2 = 0.999, c1 = 1 - b1 ** step, c2 = 1 - b2 ** step;
  const upd = (w, g, m, v) => { for (let i = 0; i < w.length; i++) { const gi = g[i] / n; m[i] = b1 * m[i] + (1 - b1) * gi; v[i] = b2 * v[i] + (1 - b2) * gi * gi; w[i] -= LR * (m[i] / c1) / (Math.sqrt(v[i] / c2) + 1e-8); g[i] = 0; } };
  for (const L of params) { upd(L.W, L.gW, L.mW, L.vW); upd(L.b, L.gb, L.mb, L.vb); }
}

const argmax = (a) => { let k = 0; for (let i = 1; i < a.length; i++) if (a[i] > a[k]) k = i; return k; };
function evaluate({ X, Y }) {
  const agree = Object.fromEntries(HEADS.map((h) => [h, 0])); const hist = new Array(4).fill(0); let loss = 0;
  for (let i = 0; i < X.length; i++) {
    const f = forward(X[i]);
    for (const h of HEADS) { if (argmax(f.out[h]) === argmax(Y[i][h])) agree[h]++; loss -= Math.log(f.out[h][argmax(Y[i][h])] + 1e-12); }
    hist[argmax(f.out.stance)]++;
  }
  for (const h of HEADS) agree[h] = +(agree[h] / X.length).toFixed(4);
  const q = hist.map((c) => c / X.length), entropy = -q.reduce((a, p) => a + (p ? p * Math.log2(p) : 0), 0);
  return { agree, loss: +(loss / X.length).toFixed(4), stanceShare: Object.fromEntries(V.STANCES.map((s, i) => [s, +q[i].toFixed(3)])), stanceEntropyBits: +entropy.toFixed(3) };
}

// ---- run ----
const t0 = Date.now();
const train = dataset(N), val = dataset(Math.round(N / 8));
// the golden scenarios are the spec: add exact copies so boundary cases are learned (about 1% of the data)
for (const [, s] of GOLDEN) for (let k = 0; k < Math.ceil(N / 100 / GOLDEN.length); k++) { train.X.push(Float64Array.from(P.features(s))); train.Y.push(P.rules(s).probs); }
const NT = train.X.length;
console.log(`data: ${N} train, ${val.X.length} val, ${D} features, schema ${P.SCHEMA}`);
let best = { loss: Infinity }, bestSnap = null, worse = 0;
const order = [...Array(NT).keys()];
for (let ep = 1; ep <= EPOCHS; ep++) {
  for (let i = NT - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  let loss = 0;
  for (let b = 0; b < NT; b += BATCH) {
    const end = Math.min(NT, b + BATCH);
    for (let k = b; k < end; k++) { const x = train.X[order[k]]; loss += backward(x, train.Y[order[k]], forward(x)); }
    adam(end - b);
  }
  const ev = evaluate(val);
  console.log(`epoch ${ep}: train ${(loss / NT).toFixed(4)} val ${ev.loss} stance ${ev.agree.stance} act ${ev.agree.act} reveal ${ev.agree.reveal} voice ${ev.agree.voice}`);
  if (ev.loss < best.loss - 1e-4) { best = ev; bestSnap = params.map((L) => [Float64Array.from(L.W), Float64Array.from(L.b)]); worse = 0; }
  else { LR /= 2; if (++worse >= 5) { console.log('early stop'); break; } }
}
params.forEach((L, i) => { L.W.set(bestSnap[i][0]); L.b.set(bestSnap[i][1]); });

// ---- export in the shape policy.js forward() reads ----
const r4 = (v) => Math.round(v * 1e4) / 1e4;
const rows = (L) => Array.from({ length: L.out }, (_, i) => Array.from(L.W.subarray(i * L.inp, (i + 1) * L.inp), r4));
const weights = {
  schema: P.SCHEMA, seed: SEED, hidden: [H, H],
  layers: [net.l1, net.l2].map((L) => ({ W: rows(L), b: Array.from(L.b, r4) })),
  heads: Object.fromEntries(HEADS.map((h) => [h, { W: rows(net.heads[h]), b: Array.from(net.heads[h].b, r4) }]))
};
const golden = GOLDEN.map(([name, s, want]) => {
  const n = P.net(weights, s).plan;
  const miss = Object.keys(want).filter((k) => n[k] !== want[k]);
  return { name, ok: miss.length === 0, miss };
});
const nParams = params.reduce((a, L) => a + L.W.length + L.b.length, 0);
const report = { seed: SEED, n: N, schema: P.SCHEMA, params: nParams, seconds: Math.round((Date.now() - t0) / 1000), val: best, golden: { pass: golden.filter((g) => g.ok).length, of: golden.length, failed: golden.filter((g) => !g.ok) } };

writeFileSync(join(LAB, 'weights.js'),
  '// Generated by tools/overmind/train.mjs; do not edit. ' + JSON.stringify({ seed: SEED, n: N, params: nParams }) + '\n' +
  '(function (root) { const W = ' + JSON.stringify(weights) + ';\n' +
  "if (typeof module !== 'undefined') module.exports = W; else root.OVERMIND_WEIGHTS = W; })(typeof globalThis !== 'undefined' ? globalThis : this);\n");
const outDir = join(ROOT, 'ruin', 'data', 'overmind'); mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'report.json'), JSON.stringify(report, null, 2));
writeFileSync(join(LAB, 'report.json'), JSON.stringify(report, null, 2));
console.log(`params ${nParams}; golden ${report.golden.pass}/${report.golden.of}; stance entropy ${best.stanceEntropyBits} bits; ${report.seconds}s`);
if (report.golden.failed.length) console.log('golden failed:', report.golden.failed.map((g) => g.name + ' [' + g.miss + ']').join('; '));
