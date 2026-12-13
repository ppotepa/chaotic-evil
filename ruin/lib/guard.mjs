// One model call: per-day/total limit, timeout (AbortController), no retry, one log line.
// Both the Mark chat and the WCL endpoints go through here.
import { performance } from 'node:perf_hooks';

export const OUTCOME_STATUS = { ok: 200, limited: 429, unavailable: 503, error: 502 };

/**
 * ctx = {provider, limits, log, timeoutMs}
 * fn(provider) receives a provider whose complete() already carries the abort signal and
 * returns {value, wclOut?, accepted?, rejected?, wcl?}. It may throw.
 * Resolves {outcome, status, value?}.
 */
export async function guardedCall(ctx, { endpoint, day, wclIn = 0, wclText }, fn) {
  const started = performance.now();
  const done = (outcome, extra = {}) => {
    const status = OUTCOME_STATUS[outcome];
    ctx.log?.write({
      endpoint, provider: ctx.provider.name, model: extra.model ?? ctx.provider.model, day, status, outcome,
      ms: Math.round(performance.now() - started), wclIn, wclOut: extra.wclOut ?? 0,
      accepted: extra.accepted, rejected: extra.rejected,
      wcl: wclText === undefined ? undefined : { in: wclText, out: extra.wclText ?? '' }
    });
    return { outcome, status, value: extra.value };
  };
  const permit = ctx.limits.take(day);
  if (!permit.ok) return done('limited');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ctx.timeoutMs);
  const bound = {
    name: ctx.provider.name, model: ctx.provider.model,
    complete: args => ctx.provider.complete({ ...args, signal: controller.signal })
  };
  try {
    const result = await fn(bound);
    return done('ok', result);
  } catch (error) {
    const unavailable = error?.name === 'AbortError' || error?.code === 'timeout' || error?.code === 'network';
    return done(unavailable ? 'unavailable' : 'error');
  } finally {
    clearTimeout(timer);
  }
}
