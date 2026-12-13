// Training data for a future offline game model. On by default (RUIN_DATASET=0 turns it off).
// Every model call is one JSON line in <dir>/calls-YYYY-MM-DD.jsonl:
//   {type:'call', id, session, ts, endpoint, task, provider, model, day, lang, outcome, ms,
//    wclIn, systemId, user, answer, kept}
// and the browser's verdict on it, when it sends one, is a second line with the same id:
//   {type:'verdict', id, ts, accepted:[kinds], rejected:[{reason, raw}], applied:[kinds], dropped:[{op, reason}], via}
// System prompts repeat for every call, so each distinct one is stored once as <dir>/system/<systemId>.txt.
// Holds game state and the player's own messages; it stays on this machine (ruin/data/ is git-ignored).
// Keys never reach this module: it sees only the prompt text and the answer.
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { join } from 'node:path';

export function createDataset({ dir, now = () => new Date() }) {
  const session = randomUUID().slice(0, 8);
  const ids = new Set();
  let n = 0, ready = false;
  const file = () => join(dir, 'calls-' + now().toISOString().slice(0, 10) + '.jsonl');
  const append = line => {
    try {
      if (!ready) { mkdirSync(join(dir, 'system'), { recursive: true }); ready = true; }
      appendFileSync(file(), JSON.stringify(line) + '\n');
      return true;
    } catch { return false; }   // recording must never break a game request
  };
  const systemId = text => {
    const id = createHash('sha256').update(text).digest('hex').slice(0, 12);
    try { const p = join(dir, 'system', id + '.txt'); if (!existsSync(p)) { mkdirSync(join(dir, 'system'), { recursive: true }); writeFileSync(p, text); } } catch {}
    return id;
  };
  return {
    dir, session,
    /** Records a call; returns its id (sent back to the browser for the verdict). */
    call(entry) {
      const id = `${session}-${++n}`;
      const { prompt, ...rest } = entry;
      const lang = /^@D\s.*\blang:(\w+)/m.exec(entry.wclIn || '')?.[1] ?? null;
      if (append({ type: 'call', id, session, ts: now().toISOString(), lang, ...rest,
        systemId: prompt?.system ? systemId(prompt.system) : null, user: prompt?.user ?? null })) ids.add(id);
      if (ids.size > 5000) ids.delete(ids.values().next().value);
      return id;
    },
    /** Records the browser's verdict for a call id this server issued. False for an unknown id. */
    verdict(id, v) {
      if (!ids.has(id)) return false;
      const list = (a, f) => (Array.isArray(a) ? a.slice(0, 40).map(f) : []);
      const str = (s, n) => String(s ?? '').slice(0, n);
      return append({
        type: 'verdict', id, ts: now().toISOString(),
        accepted: list(v.accepted, k => str(k, 12)), applied: list(v.applied, k => str(k, 12)),
        rejected: list(v.rejected, r => ({ reason: str(r?.reason, 40), raw: str(r?.raw, 400) })),
        dropped: list(v.dropped, r => ({ op: str(r?.op, 12), reason: str(r?.reason, 40) })),
        via: str(v.via, 12)
      });
    }
  };
}
