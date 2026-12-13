// Turns the recorded calls (ruin/data/dataset/calls-*.jsonl) into training pairs for an offline game model.
// Usage: npm run dataset:export [-- --all]   (default keeps only answers the engine applied)
// Output: train.jsonl next to the dataset folder (ruin/data/train.jsonl), one {id, task, lang, system, input, output, applied, rejected} per line, and a summary.
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const dir = process.env.RUIN_DATASET_DIR || join(root, 'ruin/data/dataset');
const all = process.argv.includes('--all');
if (!existsSync(dir)) { console.log('dataset: nothing recorded yet in ' + dir); process.exit(0); }
const calls = new Map(), verdicts = new Map();
for (const f of readdirSync(dir).filter(f => f.endsWith('.jsonl')).sort())
  for (const line of readFileSync(join(dir, f), 'utf8').split('\n')) {
    if (!line.trim()) continue;
    let r; try { r = JSON.parse(line); } catch { continue; }
    (r.type === 'call' ? calls : r.type === 'verdict' ? verdicts : new Map()).set(r.id, r);
  }
const systems = new Map();
const system = id => { if (!id) return null; if (!systems.has(id)) { try { systems.set(id, readFileSync(join(dir, 'system', id + '.txt'), 'utf8')); } catch { systems.set(id, null); } } return systems.get(id); };
const out = [], stats = { calls: calls.size, ok: 0, applied: 0, rejected: 0, noVerdict: 0, byTask: {} };
for (const c of calls.values()) {
  const v = verdicts.get(c.id);
  if (c.outcome === 'ok') stats.ok++;
  if (!v) stats.noVerdict++;
  const applied = v?.applied?.length > 0;
  if (applied) stats.applied++; else if (v) stats.rejected++;
  stats.byTask[c.task || c.endpoint] = (stats.byTask[c.task || c.endpoint] || 0) + 1;
  if (!all && !applied) continue;
  out.push({ id: c.id, task: c.task, lang: c.lang, day: c.day, model: c.model, system: system(c.systemId), input: c.user ?? c.wclIn,
    output: c.kept ?? c.answer, raw: c.answer, applied: v?.applied ?? [], rejected: v?.rejected ?? [] });
}
const outFile = join(dir, '..', 'train.jsonl');
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, out.map(o => JSON.stringify(o)).join('\n') + (out.length ? '\n' : ''));
console.log(`dataset: ${stats.calls} calls (${stats.ok} ok) · applied ${stats.applied} · rejected ${stats.rejected} · no verdict ${stats.noVerdict} · ${JSON.stringify(stats.byTask)}`);
console.log(`wrote ${out.length} pairs to ${outFile}${all ? ' (all)' : ' (applied only)'}`);
