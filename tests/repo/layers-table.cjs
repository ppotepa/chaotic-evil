'use strict';
// npm run layers: prints the per-file layer counts and the totals.
const { scan } = require('./layers-lib.cjs');
const r = scan();
const cols = ['page', 'time', 'guards', 'reassign', 'escaper', 'twoLang', 'big'];
const pad = (s, n) => String(s).padEnd(n);
console.log(pad('file', 24) + pad('layer', 10) + pad('KB', 7) + cols.map(c => pad(c, 9)).join(''));
for (const f of r.files) {
  const p = r.per[f];
  console.log(pad(f, 24) + pad(p.layer, 10) + pad((p.bytes / 1024).toFixed(1), 7) + cols.map(c => pad(p[c] || '.', 9)).join(''));
}
console.log(pad('TOTAL', 41) + cols.map(c => pad(r.totals[c], 9)).join(''));
console.log('\nreassignments of another file\'s functions:\n  ' + r.reassigns.join('\n  '));
