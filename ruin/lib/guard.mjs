// One model call: per-day/total limit, timeout (AbortController), no retry, one log line.
// Both the Marek chat and the WCL endpoints go through here.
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
  let prompt = null, answer = null;
  const done = (outcome, extra = {}) => {
    const status = OUTCOME_STATUS[outcome];
    ctx.log?.write({
      endpoint, provider: ctx.provider.name, model: extra.model ?? ctx.provider.model, day, status, outcome,
      ms: Math.round(performance.now() - started), wclIn, wclOut: extra.wclOut ?? 0,
      accepted: extra.accepted, rejected: extra.rejected,
      wcl: wclText === undefined ? undefined : { in: wclText, out: extra.wclText ?? '' }
    });
    ctx.trace?.push({
      endpoint, outcome, status, day, ms: Math.round(performance.now() - started), provider: ctx.provider.name,
      model: extra.model ?? ctx.provider.model, wclIn: wclText ?? null, prompt, answer, wclOut: extra.wclText ?? null,
      accepted: extra.accepted, rejected: extra.rejected
    });
    const callId = outcome === 'limited' ? null : ctx.dataset?.call({
      endpoint, task: extra.task ?? null, provider: ctx.provider.name, model: extra.model ?? ctx.provider.model, day, outcome,
      ms: Math.round(performance.now() - started), wclIn: wclText ?? null, prompt, answer, kept: extra.wclText ?? null
    }) ?? null;
    return { outcome, status, value: extra.value, callId };
  };
  const permit = ctx.limits.take(day);
  if (!permit.ok) return done('limited');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ctx.timeoutMs);
  const bound = {
    name: ctx.provider.name, model: ctx.provider.model,
    complete: async args => {
      if (ctx.trace || ctx.dataset) prompt = { system: args.system ?? '', user: args.user ?? '', maxTokens: args.maxTokens };
      const r = await ctx.provider.complete({ ...args, signal: controller.signal });
      if (ctx.trace || ctx.dataset) answer = r?.text ?? null;
      return r;
    }
  };
  try {
    const result = await fn(bound);
    return done('ok', result);
  } catch (error) {
    const unavailable = error?.name === 'AbortError' || error?.code === 'timeout' || error?.code === 'network' || error?.code === 'loading';
    return done(unavailable ? 'unavailable' : 'error');
  } finally {
    clearTimeout(timer);
  }
}
