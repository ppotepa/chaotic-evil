'use strict';
// A local model loads for tens of seconds: the client waits, re-probes, and turns on by itself when ready.
const test = require('node:test');
const assert = require('node:assert/strict');
const { env, GOOD } = require('./harness.cjs');

const tick = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise(r => setImmediate(r)); };

test('while the server loads the model the client stays off, then turns on and answers', async () => {
  let state = 'loading';
  const e = env({ route: path => path === '/api/health'
    ? Response.json({ ok: true, provider: 'local', model: 'm', configured: 'yes', state, loading: { state, seconds: 7 } })
    : Response.json({ ok: true, raw: GOOD }) });
  const client = e.create();
  const seen = [];
  client.onChange(st => seen.push(st.enabled));
  const st = await client.enable(true);
  assert.equal(st.enabled, false);
  assert.deepEqual(st.loading, { seconds: 7, model: 'm' });
  assert.equal(st.lastError, 'loading');
  assert.equal(await client.reply(e.s, 'adam', 'hej'), null);
  assert.equal(e.apiCalls().length, 0, 'no model call while loading');

  e.advance(2000); await tick();
  assert.equal(client.status().enabled, false, 'still loading after one re-probe');
  state = 'ready';
  e.advance(2000); await tick();
  assert.equal(client.status().enabled, true);
  assert.equal(client.status().loading, null);
  assert.equal(seen.at(-1), true);
  const out = await client.reply(e.s, 'adam', 'hej');
  assert.equal(out.ops[0].kind, 'SAY');
});

test('turning the model off while it loads keeps it off when loading ends', async () => {
  let state = 'loading';
  const e = env({ route: path => path === '/api/health'
    ? Response.json({ ok: true, provider: 'local', configured: 'yes', state }) : Response.json({ ok: true, raw: GOOD }) });
  const client = e.create();
  await client.enable(true);
  await client.enable(false);
  state = 'ready';
  e.advance(2000); await tick();
  assert.equal(client.status().enabled, false);
});

test('a failed local model is reported, not retried', async () => {
  const e = env({ route: () => Response.json({ ok: true, provider: 'local', configured: 'yes', state: 'error' }) });
  const client = e.create();
  const st = await client.enable(true);
  assert.equal(st.enabled, false);
  assert.equal(st.lastError, 'local_error');
  assert.equal(st.loading, null);
  e.advance(10000); await tick();
  assert.equal(e.calls.length, 1);
});

test('choose() asks the server for another source and follows its loading', async () => {
  let active = 'tokenharbor', state = 'ready';
  const health = () => Response.json({ ok: true, provider: active, configured: 'yes', state,
    choices: [{ name: 'tokenharbor', configured: 'yes', state: 'ready' }, { name: 'local', configured: 'yes', state: active === 'local' ? state : 'idle' }] });
  const e = env({ route: (path, body) => {
    if (path === '/api/health') return health();
    if (path === '/api/provider') { active = body.name; state = 'loading'; return Response.json({ ok: true }); }
    return Response.json({ ok: true, raw: GOOD });
  } });
  const client = e.create();
  assert.equal((await client.enable(true)).enabled, true);
  assert.equal(client.status().active, 'tokenharbor');
  const st = await client.choose('local');
  assert.equal(st.active, 'local');
  assert.equal(st.enabled, false);
  assert.ok(st.loading);
  state = 'ready';
  e.advance(2000); await tick();
  assert.equal(client.status().enabled, true);
  assert.equal(client.status().active, 'local');
});
