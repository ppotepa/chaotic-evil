// Settings-screen helpers: write the API key into .env, and run one real reply through the full path.
// The key is never read back, logged or returned. Other lines of .env are kept as they are and never inspected.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { guardedCall } from './guard.mjs';
import { handleWcl } from './wcl-endpoints.mjs';

const WCL = createRequire(import.meta.url)('../../prototype/js/game/wcl/wcl.js');

export const KEY_PATTERN = /^[A-Za-z0-9_\-.]{16,200}$/;

/** Put TOKENHARBOR_API_KEY=<key> into <root>/.env: replaces that line, else appends. Returns true when written. */
export function writeEnvKey(root, key) {
  if (!KEY_PATTERN.test(key)) return false;
  const path = join(root, '.env');
  let text = '';
  try { text = readFileSync(path, 'utf8'); } catch { /* new file */ }
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text === '' ? [] : text.split(/\r?\n/);
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  const line = 'TOKENHARBOR_API_KEY=' + key;
  const at = lines.findIndex(l => /^\s*(?:export\s+)?TOKENHARBOR_API_KEY\s*=/.test(l));
  if (at >= 0) lines[at] = line; else lines.push(line);
  try { writeFileSync(path, lines.join(eol) + eol, { mode: 0o600 }); } catch { return false; }
  return true;
}

// A small fixed reply input: a friend (Adam) answers one message from It.
const VIEW = {
  day: 34, date: '2006-10-04', weekday: 'wed', time: '19:40', lang: 'pl',
  npc: { id: 'adam', params: [76, 66, 79, 63, 67, 65], mood: 'tense', style: 'casual' },
  neighbours: ['tomek', 'piotr'], life: { home: 1, work: 2, friends: 1 },
  knows: [], beliefs: [], beliefs2: [], img: { trust: 72, clean_hands: 90, usefulness: 55, closeness: 60 },
  caps: [], threads: [], mem: 'left the firm, still has his own notes, trusts It',
  last: [{ who: 'npc', time: '19:34', text: 'no hej, co tam?' }, { who: 'it', time: '19:35', text: 'cześć, co u ciebie?' }]
};
const CTX = { task: 'reply', addressed: 'adam', lang: 'pl', day: 34, ids: [...WCL.NPC_IDS, 'it'] };

/** One call through buildPrompt, the provider, cleanOutput and WCL.validate. Resolves {ok, ms, line, valid, error?}. */
export async function engineTest(ctx) {
  const started = performance.now();
  let wcl;
  try { wcl = WCL.encode(VIEW, 'reply'); } catch { return { ok: false, ms: 0, line: '', valid: false, error: 'internal' }; }
  const call = await guardedCall(ctx, { endpoint: '/api/provider/test', wclIn: wcl.length }, async provider => {
    const result = await handleWcl('reply', wcl, provider);
    return { value: result, model: result.model, wclOut: result.raw.length, accepted: result.accepted, rejected: result.rejected };
  });
  const ms = Math.round(performance.now() - started);
  if (call.outcome !== 'ok') return { ok: false, ms, line: '', valid: false, error: call.outcome };
  const check = WCL.validate(call.value.raw, CTX);
  const say = (check.accepted.find(o => o.kind === 'SAY') || {}).data;
  const raw = /^SAY\s+\S+\s+"(.*)"/m.exec(call.value.raw);
  const line = String(say?.text ?? raw?.[1] ?? '').slice(0, 120);
  return { ok: true, ms, line, valid: !check.fallback && check.rejected.length === 0 };
}
