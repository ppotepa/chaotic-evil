// JSON lines in <dir>/YYYY-MM-DD.jsonl. Only an allow-list of fields is written, so a key,
// a header or a request object can never end up in the log. WCL text only with RUIN_LOG_WCL=1.
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const FIELDS = ['endpoint', 'provider', 'model', 'day', 'status', 'outcome', 'ms', 'wclIn', 'wclOut', 'accepted', 'rejected'];

export function createLogger({ dir, logWcl = false, now = () => new Date() }) {
  let ready = false;
  return {
    write(entry) {
      try {
        const time = now();
        const line = { ts: time.toISOString() };
        for (const name of FIELDS) if (entry[name] !== undefined) line[name] = entry[name];
        if (logWcl && entry.wcl) line.wcl = { in: String(entry.wcl.in ?? ''), out: String(entry.wcl.out ?? '') };
        if (!ready) { mkdirSync(dir, { recursive: true }); ready = true; }
        appendFileSync(join(dir, time.toISOString().slice(0, 10) + '.jsonl'), JSON.stringify(line) + '\n');
      } catch { /* logging must never break a game request */ }
    }
  };
}
