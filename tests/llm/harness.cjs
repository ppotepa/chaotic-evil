'use strict';
// Shared harness for the browser LLM client tests (not a test file): fake fetch, fake clock and timers, a real game.
const { fresh } = require('../world/helpers.cjs');
const { createLlmClient } = require('../../prototype/js/llm-client.js');

const GOOD = 'SAY adam "wiem coś o Tomku" mood:calm';
const HEALTH = { ok: true, provider: 'stub', configured: 'yes', reason: null };

function env({ route, location = { protocol: 'http:', host: 'localhost:8787', origin: 'http://localhost:8787' }, day = 12 } = {}) {
  const { g, s, W } = fresh(day);
  const calls = [];
  const clock = { t: 1000000, timers: [] };
  const hook = { reply: null, classify: null, director: null };
  const fetch = (path, init = {}) => {
    const body = init.body === undefined ? undefined : JSON.parse(init.body);
    calls.push({ path, method: init.method || 'GET', body, rawBody: init.body, init });
    return Promise.resolve().then(() => (route || (() => Response.json({ ok: true, raw: GOOD })))(path, body, init));
  };
  const deps = {
    fetch, WCL: g.WCL, WORLD: W, location, hook,
    now: () => clock.t,
    setTimeout: (fn, ms) => { const timer = { fn, at: clock.t + ms }; clock.timers.push(timer); return timer; },
    clearTimeout: timer => { clock.timers = clock.timers.filter(x => x !== timer); }
  };
  const advance = ms => {
    clock.t += ms;
    for (const timer of clock.timers.filter(x => x.at <= clock.t)) { clock.timers = clock.timers.filter(x => x !== timer); timer.fn(); }
  };
  const healthy = (path, body) => path === '/api/health' ? Response.json(HEALTH) : null;
  return { g, s, W, calls, clock, deps, hook, advance, healthy, create: () => createLlmClient(deps), apiCalls: () => calls.filter(c => c.path !== '/api/health') };
}

/** route() that answers health and delegates the rest. */
const withHealth = handler => (path, body, init) => path === '/api/health' ? Response.json(HEALTH) : handler(path, body, init);

async function ready(options = {}) {
  const e = env({ ...options, route: withHealth(options.handler || (() => Response.json({ ok: true, raw: GOOD }))) });
  const client = e.create();
  await client.enable(true);
  return { ...e, client };
}

module.exports = { env, ready, withHealth, GOOD, HEALTH, createLlmClient };
