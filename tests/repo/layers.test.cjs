'use strict';
// Layer checks as counts that may only go down (docs/architecture-review.md section 3).
// Baseline: tests/repo/layers-baseline.json. UPDATE_BASELINE=1 rewrites it. Lower it whenever a count drops.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { scan, LAYERS } = require('./layers-lib.cjs');

const BASE_FILE = path.join(__dirname, 'layers-baseline.json');
const KEYS = ['page', 'time', 'guards', 'reassign', 'escaper', 'twoLang', 'big'];
const NAMES = { page: 'page access in kernel/game', time: 'real time or chance in kernel/game', guards: "typeof guards", reassign: "reassigned functions of other files", escaper: 'second HTML escapers', twoLang: 'second two-language helpers', big: 'code files over 25 KB' };
const VALID = new Set(['kernel', 'game', 'shell', 'apps', 'adapters', 'data', 'dev']);

test('every file in prototype/js has a valid layer in layers.json', () => {
  const r = scan();
  const missing = r.files.filter(f => !LAYERS.layers[f]);
  assert.deepEqual(missing, [], 'add these files to tests/repo/layers.json: ' + missing.join(', '));
  const gone = Object.keys(LAYERS.layers).filter(f => !r.files.includes(f));
  assert.deepEqual(gone, [], 'layers.json lists files that do not exist: ' + gone.join(', '));
  for (const [f, l] of Object.entries(LAYERS.layers)) assert.ok(VALID.has(l), f + ': unknown layer ' + l);
});

test('layer counts never go up', () => {
  const r = scan();
  const now = { totals: r.totals, files: Object.fromEntries(r.files.map(f => [f, Object.fromEntries(KEYS.map(k => [k, r.per[f][k]]).filter(([, v]) => v))])) };
  if (process.env.UPDATE_BASELINE || !fs.existsSync(BASE_FILE)) { fs.writeFileSync(BASE_FILE, JSON.stringify(now, null, 1) + '\n'); return; }
  const base = JSON.parse(fs.readFileSync(BASE_FILE, 'utf8'));
  const up = [], down = [];
  for (const k of KEYS) {
    if (now.totals[k] > (base.totals[k] || 0)) up.push(`${NAMES[k]}: ${base.totals[k] || 0} -> ${now.totals[k]}`);
    else if (now.totals[k] < (base.totals[k] || 0)) down.push(`${NAMES[k]}: ${base.totals[k]} -> ${now.totals[k]}`);
  }
  for (const f of r.files) for (const k of KEYS) {
    const was = (base.files[f] || {})[k] || 0, is = r.per[f][k];
    if (is > was) up.push(`  ${f}: ${NAMES[k]} ${was} -> ${is}`);
  }
  if (down.length && !up.length) console.log('# counts went down; lower the baseline with UPDATE_BASELINE=1 npm run test:one tests/repo/layers.test.cjs\n# ' + down.join('\n# '));
  assert.deepEqual(up, [], 'a layer count went up (UPDATE_BASELINE=1 only if the owner agreed):\n' + up.join('\n'));
});
