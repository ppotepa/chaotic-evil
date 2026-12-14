/* Browser-side LLM client for the Overmind (docs/overmind-llm.md, "Browser client").
 * UMD classic script: module.exports under Node (tests), globals LLM and createLlmClient in a page.
 * Headless-safe: no DOM at load, fetch / clock / timers / WCL / WORLD / location are injectable.
 *
 * The client only POSTs WCL input built by WORLD.buildView + WCL.encode, then validates the raw reply with
 * WCL.validate(raw, WORLD.buildCtx(...)). Hooks resolve to {ops:[acceptedOp,...]} or null (= use the offline driver).
 * Opt-in per tab: off on every load, never persisted, never saved. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.createLlmClient = api.createLlmClient; root.LLM = api.LLM; }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {   // UMD client: runs under Node and in a page, so every global is optional
  'use strict';

  const ENDPOINT = { reply: '/api/npc/reply', classify: '/api/npc/reply', director: '/api/director/day' };
  const TIMEOUT_MS = 25000;          // a little above the server's RUIN_TIMEOUT_MS (20 s)
  const PROBE_TIMEOUT_MS = 4000;
  const FAIL_LIMIT = 3;              // consecutive failures that start the cooldown
  const COOLDOWN_MS = 5 * 60 * 1000; // wall clock

  // Cheap offline gate for classify: a person's name or a claim-like word (PL/EN). No model call otherwise.
  const CLAIM_CUES = /ukrad|okrad|kradn|oszuk|k[łl]am|zdrad|donos|wyda[łl]|pije|pijany|alkohol|d[łl]ug|zwolni|wyrzuc|romans|plotk|s[łl]ysz|podobno|pono[ćc]|zrzut|stole|steal|\blies?\b|\blied\b|lying|cheat|betray|snitch|fired|\bdebts?\b|drunk|affair|rumou?r|heard|apparently|supposedly|screenshot/i;

  function pickLocation(deps) {
    if (deps.location !== undefined) return deps.location;
    return typeof root.location !== 'undefined' ? root.location : null;   // UMD client: runs under Node and in a page, so every global is optional
  }

  function createLlmClient(deps = {}) {
    const getFetch = () => deps.fetch || (typeof root.fetch === 'function' ? root.fetch.bind(root) : null);   // UMD client: runs under Node and in a page, so every global is optional
    const now = () => (deps.now || Date.now)();
    const setT = (fn, ms) => (deps.setTimeout || root.setTimeout)(fn, ms);
    const clearT = id => (deps.clearTimeout || root.clearTimeout)(id);
    const getWCL = () => deps.WCL || (typeof WCL !== 'undefined' ? WCL : root.WCL) || null;   // UMD client: runs under Node and in a page, so every global is optional
    const getWORLD = () => deps.WORLD || (typeof WORLD !== 'undefined' ? WORLD : root.WORLD) || null;   // UMD client: runs under Node and in a page, so every global is optional
    const timeoutMs = deps.timeoutMs || TIMEOUT_MS;
    const failLimit = deps.failLimit || FAIL_LIMIT;
    const cooldownMs = deps.cooldownMs || COOLDOWN_MS;

    let enabled = false, available = false, probed = false, probePromise = null;
    // A local model loads for tens of seconds: while the server says 'loading', the client re-probes and turns on when ready.
    let loading = null, wanted = false, repoll = null, choices = [], active = null, engineError = null, calls_ = null;
    const listeners = new Set();
    const notify = () => { for (const fn of listeners) { try { fn(status()); } catch {} } };
    const repollMs = deps.repollMs || 2000;
    let session = 0, calls = 0, fallbacks = 0, lastError = null;
    let failures = 0, coolUntil = 0, busy = 0;
    const controllers = new Set();
    let directorDay = -1, directorFlight = false;

    const secureContext = () => {
      const loc = pickLocation(deps);
      return !!loc && (loc.protocol === 'http:' || loc.protocol === 'https:') && !!loc.host;
    };
    const cooling = () => coolUntil > now();

    function abortAll() {
      for (const c of controllers) c.abort();
      controllers.clear();
    }

    /** One fetch with timeout; resolves {ok, status, body, error}. Never throws. */
    async function send(path, init, token, ms) {
      const f = getFetch();
      if (!f) return { error: 'network' };
      const controller = new AbortController();
      controllers.add(controller);
      let timedOut = false;
      const timer = setT(() => { timedOut = true; controller.abort(); }, ms);
      try {
        const res = await f(path, { ...init, credentials: 'omit', redirect: 'error', signal: controller.signal });
        if (res.status === 204) return { status: 204, error: 'empty' };
        let body = null;
        try { body = await res.json(); } catch { /* not JSON */ }
        if (token !== undefined && token !== session) return { stale: true, body };   // the body keeps the call id: the late call still gets its verdict
        if (!res.ok) return { status: res.status, body, error: 'http_' + res.status };
        return { status: res.status, body };
      } catch {
        if (token !== undefined && token !== session) return { stale: true };
        return { error: timedOut ? 'timeout' : 'network' };
      } finally {
        clearT(timer);
        controllers.delete(controller);
      }
    }

    /** GET /api/health once per tab; retried only when the user toggles after a failure. */
    function probe(force) {
      if (!secureContext()) { probed = true; available = false; return Promise.resolve(false); }
      if (probePromise && !force) return probePromise;
      probePromise = (async () => {
        const r = await send('/api/health', { method: 'GET', headers: { Accept: 'application/json' } }, undefined, PROBE_TIMEOUT_MS);
        const b = r.body;
        const ok = !!(b && !r.error && b.configured === 'yes' && b.provider && String(b.provider).toLowerCase() !== 'off');
        const st = b && b.state;
        choices = (b && Array.isArray(b.choices)) ? b.choices : [];
        active = (b && b.provider) || null;
        engineError = (b && b.loading && b.loading.error) || null;
        calls_ = (b && b.calls) || null;
        loading = ok && st === 'loading' ? { seconds: (b.loading && b.loading.seconds) || 0, model: b.model || null } : null;
        available = ok && (!st || st === 'ready');
        probed = true;
        if (!available) lastError = loading ? 'loading' : (st === 'error' ? 'local_error' : (r.error || 'provider_off'));
        if (loading && !repoll) repoll = setT(() => { repoll = null; probePromise = null; probe(true).then(() => { if (available && wanted && !enabled) { enabled = true; lastError = null; failures = 0; coolUntil = 0; install(); } notify(); }); }, repollMs);
        return available;
      })();
      return probePromise;
    }

    function status() {
      return { available, enabled, lastError, calls, fallbacks, busy: busy > 0, cooling: cooling(), coolUntil: cooling() ? coolUntil : 0, probed, loading, choices, active, engineError, usage: calls_ };
    }

    /** Toggle the opt-in. Resolves to status(). Disabling aborts outstanding requests and discards late replies. */
    async function enable(on) {
      session++;
      abortAll();
      busy = 0;
      resetContext();
      wanted = !!on;
      if (!on) { enabled = false; return status(); }
      if (!secureContext()) { enabled = false; available = false; lastError = 'unavailable'; return status(); }
      const token = session;
      if (!probed || !available) await probe(true); else await probe();
      if (token !== session) return status();    // toggled again while probing
      enabled = available;
      if (enabled) { lastError = null; failures = 0; coolUntil = 0; install(); }
      return status();
    }

    /** Settings: make `name` ('tokenharbor' = API, 'local') the server's source, then turn on (a local model may load first). */
    async function choose(name) {
      if (!secureContext()) return status();
      const r = await send('/api/provider', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) }, undefined, PROBE_TIMEOUT_MS);
      if (r.error) { lastError = r.error === 'http_400' ? 'unknown_choice' : r.error; notify(); return status(); }
      probePromise = null; probed = false; available = false; enabled = false;
      const st = await enable(true);
      notify();
      return st;
    }

    function resetContext() {
      directorDay = -1;
      directorFlight = false;
    }

    /** New Game / load: forget per-game context and drop in-flight replies (the opt-in stays). */
    function reset() {
      session++;
      abortAll();
      busy = 0;
      resetContext();
    }

    // A reply that did not come is {failed: code}, never a bare null: the pipeline then sends the person's neutral line (reply.fallback) and
    // announces model.failed. null stays for "the model was not asked" (off, gated) and for classify and director, which fall back silently.
    const failure = (task, code) => (task === 'reply' ? { ops: null, failed: code || 'error' } : null);
    function fail(code, task) {
      lastError = code;
      fallbacks++;
      if (++failures >= failLimit) { coolUntil = now() + cooldownMs; failures = 0; lastError = 'cooldown'; }
      return failure(task, code);
    }
    function skip(code, task) { if (code) lastError = code; fallbacks++; return failure(task, code); }

    /** Shared pipeline for the three tasks. `view`/`ctx` are built from the live state. */
    // Dataset labels (ruin/lib/dataset.mjs): for every recorded call the browser reports what WCL.validate accepted and rejected and,
    // through LLMHOOK.done (called by PIPE after applying), what the engine applied. Fire-and-forget; never blocks or breaks the game.
    const pendingVerdicts = new Map();
    function verdict(t, res) {
      if (!t || !t.callId) return;
      pendingVerdicts.delete(t.callId);
      const f = getFetch();
      if (!f) return;
      const body = { id: t.callId, accepted: t.accepted, rejected: t.rejected,
        applied: res ? (res.applied || []).map(a => a.op) : [], dropped: res ? (res.dropped || []).map(d => ({ op: d.op || d.kind, reason: d.reason })) : [],
        via: res ? (res.via || 'model') : 'rejected' };
      try { Promise.resolve(f('/api/dataset/verdict', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).catch(() => {}); } catch {}
    }
    function done(callId, res) {
      const t = pendingVerdicts.get(callId);
      if (t) verdict(t, res);
      if (pendingVerdicts.size > 50) pendingVerdicts.delete(pendingVerdicts.keys().next().value);
    }
    const trace = [];   // last model calls, for the dev panel (devpanel.js); nothing here reaches the player
    async function run(task, state, npc, opts) {
      if (!enabled || !available) return null;
      const early = code => { trace.push({ task, npc, day: state && state.day, wcl: null, raw: null, accepted: [], rejected: [], error: code, started: now(), ms: 0 }); if (trace.length > 40) trace.shift(); return skip(code, task); };
      if (cooling()) return early('cooldown');
      const W = getWORLD(), C = getWCL();
      if (!W || !C || !state) return early('unavailable');
      let wcl;
      try {
        const view = W.buildView(state, task === 'director' ? null : npc, task);
        if (task === 'reply' && opts && opts.channel === 'mail' && view.chan) view.chan = { ...view.chan, channel: 'mail' };
        wcl = C.encode(view, task === 'director' ? 'director' : { kind: task, npc });
      } catch { return early('encode'); }
      const token = session;
      const day = state.day;
      const t = { task, npc, day, wcl, raw: null, accepted: [], rejected: [], error: null, started: now() };
      calls++; busy++;
      try {
        const r = await send(ENDPOINT[task], {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ task, wcl, day })
        }, token, timeoutMs);
        if (r.stale) {   // late reply of an old session: discarded, but its recorded call is told so
          t.error = 'stale';
          if (r.body && typeof r.body.callId === 'string') { t.callId = r.body.callId; verdict(t, { via: 'stale' }); }
          return null;
        }
        if (r.error) { t.error = r.error; return fail(r.error, task); }
        const raw = r.body && r.body.ok === true && typeof r.body.raw === 'string' ? r.body.raw : null;
        if (!raw) { t.error = 'bad_response'; return fail('bad_response', task); }
        t.raw = raw;
        t.callId = typeof r.body.callId === 'string' ? r.body.callId : null;
        if (token !== session) { t.error = 'stale'; verdict(t, { via: 'stale' }); return null; }
        let result;
        try { result = C.validate(raw, W.buildCtx(state, task, task === 'director' ? null : npc)); }
        catch { t.error = 'validate_threw'; return fail('bad_response', task); }
        if (result) { t.accepted = (result.accepted || []).map(o => o.kind); t.rejected = (result.rejected || []).map(x => ({ raw: x.raw, reason: x.reason })); }
        if (token !== session) { t.error = 'stale'; verdict(t, { via: 'stale' }); return null; }
        if (!result || !result.accepted || !result.accepted.length) { t.error = 'no_valid_ops'; verdict(t, null); return fail('no_valid_ops', task); }
        failures = 0; lastError = null;
        if (t.callId) pendingVerdicts.set(t.callId, t);
        return { ops: result.accepted, callId: t.callId };
      } finally {
        busy = Math.max(0, busy - 1);
        t.ms = now() - t.started;
        trace.push(t); if (trace.length > 40) trace.shift();
      }
    }

    function messageText(args) {
      for (const a of args) {
        if (typeof a === 'string') return a;
        if (a && typeof a === 'object' && typeof a.text === 'string') return a.text;
      }
      return '';
    }

    /** True when the message might hold a claim about a person: a known name or a claim-like word. */
    function mayClaim(state, npc, text) {
      if (!text || text.length > 600) return false;
      if (CLAIM_CUES.test(text)) return true;
      const W = getWORLD();
      if (!W) return false;
      let names = [];
      try { names = W.buildCtx(state, 'classify', npc).names || []; } catch { return false; }
      const low = text.toLowerCase();
      return names.some(n => typeof n === 'string' && n.length >= 3 && low.includes(n.toLowerCase()));
    }

    // Hook signatures (state first, as G1 calls them): reply(state, npc, text?), classify(state, npc, text), director(state).
    async function reply(state, npc, ...rest) {
      if (!enabled || !available) return null;
      const W = getWORLD();
      if (W && W.endedToday && W.endedToday(state, npc)) return null;   // the person ended the talk today: no call
      const opts = rest.find(x => x && typeof x === 'object' && !Array.isArray(x));
      // No budget on a repeated line: the same words from the player still go to the model (docs/game-model.md 14b item 15).
      return run('reply', state, npc, opts);
    }
    async function classify(state, npc, ...rest) {
      if (!enabled || !available) return null;
      const text = messageText(rest);
      if (!mayClaim(state, npc, text)) return null;      // gate: no call, not a failure
      return run('classify', state, npc);
    }
    /** Once per in-game day, for the landing day only. Earlier or equal days, or an overlapping call, fall back. */
    async function director(state) {
      if (!enabled || !available || !state) return null;
      if (state.day <= directorDay || directorFlight) return null;
      directorDay = state.day;
      directorFlight = true;
      try { return await run('director', state, null); }
      finally { directorFlight = false; }
    }

    /** Dev panel feed (devpanel.js, RUIN_DEV=1): the server's recent model calls after `since`. {status:404} when the server has it off. */
    async function devTrace(since) {
      const f = getFetch();
      if (!f || !secureContext()) return { status: 0 };
      try {
        const r = await f('/api/dev/trace?since=' + (Number(since) || 0), { cache: 'no-store' });
        return r.ok ? { status: r.status, body: await r.json() } : { status: r.status };
      } catch { return { status: 0 }; }
    }

    /** Settings "Test": one real reply through the active source. Resolves {ok, ms, line, valid, error?}; never throws. */
    async function testEngine() {
      if (!secureContext()) return { ok: false, ms: 0, line: '', valid: false, error: 'unavailable' };
      const r = await send('/api/provider/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }, undefined, timeoutMs + 5000);
      if (r.error || !r.body) return { ok: false, ms: 0, line: '', valid: false, error: r.error || 'network' };
      return r.body;
    }

    /** Settings: send the API key to the local server (it is written to .env and never returned). Resolves true when saved. */
    async function saveKey(key) {
      if (!secureContext()) return false;
      const r = await send('/api/engine/key', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: 'tokenharbor', key }) }, undefined, PROBE_TIMEOUT_MS);
      if (r.error || !r.body || !r.body.ok) return false;
      probePromise = null; await probe(true); notify();
      return true;
    }

    /** Sets LLMHOOK.reply / classify / director (creating LLMHOOK when the engine has not). Idempotent. */
    function install() {
      const hook = deps.hook || (typeof LLMHOOK !== 'undefined' ? LLMHOOK : (root.LLMHOOK = { reply: null, classify: null, director: null }));   // UMD client: runs under Node and in a page, so every global is optional
      hook.reply = reply; hook.classify = classify; hook.director = director; hook.done = done;
      hook.enabled = () => enabled && available;
      return hook;
    }

    return {
      enable, choose, status, testEngine, saveKey, install, reset, probe, onChange: fn => { listeners.add(fn); return () => listeners.delete(fn); }, traces: () => trace.slice(), devTrace, done,
      reply, classify, director, mayClaim,
      get busy() { return busy > 0; },
      get enabled() { return enabled; }
    };
  }

  const LLM = createLlmClient();
  return { createLlmClient, LLM, ENDPOINT, TIMEOUT_MS, FAIL_LIMIT, COOLDOWN_MS };
});
