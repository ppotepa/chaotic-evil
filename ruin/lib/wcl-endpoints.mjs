// WCL endpoints: /api/npc/reply, /api/director/day, /api/memory/compress.
// Request: JSON {wcl: "<text>", task: "<name>", day?: <in-game day>}.
// The server owns limits, timeout and logging; the single hook below owns what happens to the text.
import { guardedCall } from './guard.mjs';
import { dayKey } from './limits.mjs';

export const ENDPOINTS = {
  '/api/npc/reply': ['reply', 'classify'],
  '/api/director/day': ['director'],
  '/api/memory/compress': ['memory']
};

const SYSTEM = 'You are the Overmind of a fictional desktop story set in Poland in autumn 2006. ' +
  'Read the WCL records and answer with WCL lines only. No prose, no markdown.';

/**
 * THE HOOK. `provider` is already bound to the call's timeout and counted against the limits.
 * Currently returns the raw provider text. WCL validation plugs in here: parse `text`, return
 * {ok:true, raw, ops, rejected:[...]} and the counts below are logged. Return null for "not
 * implemented" (the endpoint then answers 501).
 */
export async function handleWcl(task, wcl, provider) {
  const { text, model } = await provider.complete({ system: SYSTEM + ' Task: ' + task + '.', user: wcl, json: false, maxTokens: 400 });
  return { ok: true, raw: text, model };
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
  if (!ctx.provider.configured) return reply(503, { error: 'provider_off', reason: ctx.provider.reason ?? 'provider_off' });

  const day = body.day ?? request.headers.get('X-Ruin-Day');
  const call = await guardedCall(ctx, { endpoint: pathname, day: dayKey(day) === 'none' ? undefined : Number(day), wclIn: body.wcl.length, wclText: body.wcl }, async provider => {
    const result = await handleWcl(body.task, body.wcl, provider);
    return {
      value: result, model: result?.model, wclOut: result?.raw?.length ?? 0, wclText: result?.raw,
      accepted: result?.accepted?.length ?? result?.accepted, rejected: result?.rejected?.length ?? result?.rejected
    };
  });
  if (call.outcome === 'limited') return reply(429, { error: 'call_limit' });
  if (call.outcome !== 'ok') return reply(call.status, { error: call.outcome === 'unavailable' ? 'unavailable' : 'bad_provider_response', fallback: true });
  if (!call.value) return reply(501, { error: 'not_implemented' });
  const { model, ...publicResult } = call.value;
  return reply(200, publicResult);
}
