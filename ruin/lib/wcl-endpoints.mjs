// WCL endpoints: /api/npc/reply, /api/director/day, /api/memory/compress.
// Request: JSON {wcl: "<text>", task: "<name>", day?: <in-game day>}.
// The server owns limits, timeout and logging; the single hook below owns what happens to the text.
import { guardedCall } from './guard.mjs';
import { createRequire } from 'node:module';
import { dayKey } from './limits.mjs';
import { buildPrompt } from '../prompts/build.mjs';

const WCL = createRequire(import.meta.url)('../../prototype/js/game/wcl/wcl.js');

export const ENDPOINTS = {
  '/api/npc/reply': ['reply', 'classify'],
  '/api/director/day': ['director'],
  '/api/memory/compress': ['memory']
};

export const WCL_MAX_CHARS = 12000;
export const MAX_TOKENS = { reply: 220, classify: 120, director: 600, memory: 160 };
// Most lines kept per task by the server safety net (the browser validates again, authoritatively).
const OUTCOME_OPS = ['AGREE', 'GIVE', 'PROMISE', 'END'];
export const MAX_LINES = { reply: 4, classify: 2, director: 12, memory: 1 };

/** Request-level checks: null if fine, else a short reason for the 400. */
export function checkRequest(task, wcl) {
  if (wcl.length > WCL_MAX_CHARS) return 'wcl_too_large';
  if (!/^@WCL 0(?:\s|$)/.test(wcl)) return 'wcl_header';
  const declared = /^@TASK\s+(\w+)/m.exec(wcl)?.[1];
  if (declared && declared !== task) return 'task_mismatch';
  return null;
}

/**
 * Server-side safety net on raw model text: keep only well-formed op lines allowed for the task,
 * without excluded content, at most MAX_LINES[task]. Prose and fences around them are discarded.
 * Returns {raw, kept, dropped}. The browser still runs WCL.validate on `raw`.
 */
export function cleanOutput(task, text) {
  const { records, errors, ignored } = WCL.parse(typeof text === 'string' ? text : '');
  const allowed = WCL.TASK_OPS[task] ?? [];
  const ok = [];
  let dropped = errors.length + ignored.length;
  for (const rec of records) {
    if (!allowed.includes(rec.kind) || WCL.excludedContent(rec.raw, 'pl')) dropped++;
    else ok.push(rec);
  }
  // Over the cap, keep by priority (SAY, outcome ops, MEM, the rest); the original order stays inside the result.
  const rank = rec => (rec.kind === 'SAY' ? 0 : OUTCOME_OPS.includes(rec.kind) ? 1 : rec.kind === 'MEM' ? 2 : 3);
  const cap = MAX_LINES[task];
  const chosen = new Set(ok.map((rec, i) => ({ rec, i })).sort((x, y) => rank(x.rec) - rank(y.rec) || x.i - y.i).slice(0, cap).map(x => x.rec));
  dropped += ok.length - chosen.size;
  const kept = ok.filter(rec => chosen.has(rec)).map(rec => rec.raw);
  return { raw: kept.join('\n'), kept: kept.length, dropped };
}

/**
 * THE HOOK. `provider` is already bound to the call's timeout and counted against the limits.
 * Builds the prompt from the WCL input, calls the model once and returns {ok:true, raw, dropped}
 * with the cleaned ops. Throws code 'bad_output' when no line survives (the endpoint answers 502
 * {fallback:true}, like the dialogue endpoint, and the browser plays scripted content).
 */
export async function handleWcl(task, wcl, provider) {
  const { system, user } = buildPrompt(task, wcl, { lang: /^@D\s.*\blang:(en)\b/m.test(wcl) ? 'en' : 'pl' });
  const { text, model } = await provider.complete({ system, user, json: false, maxTokens: MAX_TOKENS[task] ?? 200 });
  const { raw, kept, dropped } = cleanOutput(task, text);
  if (!kept) throw Object.assign(new Error('bad_output'), { code: 'bad_output', dropped });
  return { ok: true, raw, dropped, model, accepted: kept, rejected: dropped };
}

const reply = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function wclEndpoint(request, ctx, pathname) {
  const tasks = ENDPOINTS[pathname];
  if (request.method !== 'POST') return reply(405, { error: 'method_not_allowed' });
  const origin = request.headers.get('Origin');
  if (origin !== null && origin !== new URL(request.url).origin) return reply(403, { error: 'forbidden_origin' });
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return reply(415, { error: 'unsupported_media_type' });
  const length = Number(request.headers.get('Content-Length'));
  if (!length || length > 65536) return reply(413, { error: 'too_large' });
  const body = await request.json().catch(() => null);
  if (!body || typeof body.wcl !== 'string' || !body.wcl.trim() || typeof body.task !== 'string' || !tasks.includes(body.task)) {
    return reply(400, { error: 'bad_request', tasks });
  }
  const problem = checkRequest(body.task, body.wcl);
  if (problem) return reply(400, { error: 'bad_request', reason: problem, tasks });
  if (!ctx.provider.configured) return reply(503, { error: 'provider_off', reason: ctx.provider.reason ?? 'provider_off' });

  const day = body.day ?? request.headers.get('X-Ruin-Day');
  const call = await guardedCall(ctx, { endpoint: pathname, day: dayKey(day) === 'none' ? undefined : Number(day), wclIn: body.wcl.length, wclText: body.wcl }, async provider => {
    const result = await handleWcl(body.task, body.wcl, provider);
    return {
      task: body.task, value: result, model: result?.model, wclOut: result?.raw?.length ?? 0, wclText: result?.raw,
      accepted: result?.accepted, rejected: result?.rejected
    };
  });
  if (call.outcome === 'limited') return reply(429, { error: 'call_limit' });
  if (call.outcome !== 'ok') return reply(call.status, { error: call.outcome === 'unavailable' ? 'unavailable' : 'bad_provider_response', fallback: true });
  if (!call.value) return reply(501, { error: 'not_implemented' });
  const { model, accepted, rejected, ...publicResult } = call.value;
  return reply(200, { ...publicResult, ...(call.callId ? { callId: call.callId } : {}) });
}
