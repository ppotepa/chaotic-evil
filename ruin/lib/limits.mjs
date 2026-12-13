// Per in-game-day call counters plus a hard per-process total.
// The server enforces these, never the browser.
export function dayKey(value) {
  if (value == null || value === '') return 'none';
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 366 ? String(n) : 'none';
}

export function createLimits({ perDay = 60, total = 5000 } = {}) {
  const byDay = new Map();
  let used = 0;
  return {
    /** Count one model call for the in-game day. Returns {ok:true} or {ok:false, reason}. */
    take(day) {
      const key = dayKey(day);
      if (used >= total) return { ok: false, reason: 'total' };
      if ((byDay.get(key) ?? 0) >= perDay) return { ok: false, reason: 'day' };
      byDay.set(key, (byDay.get(key) ?? 0) + 1);
      used += 1;
      return { ok: true };
    },
    snapshot() {
      return { total: used, totalLimit: total, perDayLimit: perDay, byDay: Object.fromEntries(byDay) };
    }
  };
}
