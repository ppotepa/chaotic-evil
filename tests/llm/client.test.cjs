'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { env, ready, withHealth, GOOD, createLlmClient } = require('./harness.cjs');

const ok = raw => () => Response.json({ ok: true, raw });
const tick = () => new Promise(r => setImmediate(r));

test('good response: reply hook returns validated ops and posts only task, wcl and day', async () => {
  const { client, s, apiCalls } = await ready();
  const out = await client.reply(s, 'adam', 'hej');
  assert.equal(out.ops.length, 1);
  assert.equal(out.ops[0].kind, 'SAY');
  const [call] = apiCalls();
  assert.equal(call.path, '/api/npc/reply');
  assert.deepEqual(Object.keys(call.body).sort(), ['day', 'task', 'wcl']);
  assert.equal(call.body.task, 'reply');
  assert.equal(call.body.day, s.day);
  assert.match(call.body.wcl, /^@WCL 0\n/);
  assert.match(call.body.wcl, /@TASK reply npc:adam/);
  assert.equal(call.init.credentials, 'omit');
  assert.equal(client.status().calls, 1);
  assert.equal(client.status().fallbacks, 0);
});

test('classify hook posts task classify to the npc endpoint and returns the CLAIM op', async () => {
  const { client, s, apiCalls } = await ready({ handler: ok('CLAIM it>adam adam liar') });
  const out = await client.classify(s, 'adam', 'Tomek mówi że Marek kłamie');
  assert.equal(apiCalls()[0].body.task, 'classify');
  assert.equal(apiCalls()[0].path, '/api/npc/reply');
  assert.equal(out.ops.map(o => o.kind).join(), 'CLAIM');
});

test('director posts to the director endpoint with the day', async () => {
  const { client, s, apiCalls } = await ready({ handler: ok(GOOD) });
  const out = await client.director(s);
  assert.equal(out.ops[0].kind, 'SAY');
  const [c] = apiCalls();
  assert.equal(c.path, '/api/director/day');
  assert.equal(c.body.task, 'director');
  assert.equal(c.body.day, s.day);
});

for (const [name, response] of [
  ['HTTP 429', () => Response.json({ error: 'call_limit' }, { status: 429 })],
  ['502 fallback body', () => Response.json({ error: 'bad_provider_response', fallback: true }, { status: 502 })],
  ['503', () => Response.json({ error: 'provider_off' }, { status: 503 })],
  ['204', () => new Response(null, { status: 204 })],
  ['malformed WCL', ok('this is not wcl at all {{{')],
  ['non-JSON body', () => new Response('<html>', { status: 200 })],
  ['ok without raw', () => Response.json({ ok: true })],
  ['all lines rejected: unknown id', ok('SAY nobody "hej" mood:calm')],
  ['all lines rejected: excluded content', ok('SAY adam "Tomek jest gejem" mood:calm')],
  ['all lines rejected: stage skip', ok('LIFE adam work:3')]
]) {
  test('a failed reply is {failed} (the person sends a neutral line): ' + name, async () => {
    const { client, s } = await ready({ handler: response });
    const r = await client.reply(s, 'adam', 'hej');
    assert.equal(r.ops, null);
    assert.equal(typeof r.failed, 'string');
    assert.equal(await client.classify(s, 'adam', 'Tomek ukradł pliki'), null, 'classify and director fall back silently with null');
    const st = client.status();
    assert.equal(st.fallbacks, 2);
    assert.ok(st.lastError);
    if (/^all lines/.test(name)) assert.equal(st.lastError, 'no_valid_ops');
  });
}

test('network error and timeout fall back; timeout uses the injected clock', async () => {
  const net = await ready({ handler: () => { throw new TypeError('fetch failed'); } });
  assert.deepEqual(await net.client.reply(net.s, 'adam', 'a'), { ops: null, failed: 'network' });
  assert.equal(net.client.status().lastError, 'network');

  const hang = await ready({ handler: (p, b, init) => new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(new DOMException('x', 'AbortError')))) });
  const pending = hang.client.reply(hang.s, 'adam', 'a');
  await tick();
  assert.equal(hang.client.busy, true);
  hang.advance(30000);
  assert.deepEqual(await pending, { ops: null, failed: 'timeout' });
  assert.equal(hang.client.status().lastError, 'timeout');
  assert.equal(hang.client.busy, false);
});

test('a late reply for an old session is discarded, and disable mid-request cancels', async () => {
  let release;
  const gate = new Promise(r => { release = r; });
  const e = await ready({ handler: async () => { await gate; return Response.json({ ok: true, raw: GOOD }); } });
  const late = e.client.reply(e.s, 'adam', 'a');
  await tick();
  e.client.reset();                         // New Game
  release();
  assert.equal(await late, null);
  assert.equal(e.client.status().fallbacks, 0);

  const e2 = await ready({ handler: (p, b, init) => new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(new DOMException('x', 'AbortError')))) });
  const pending = e2.client.reply(e2.s, 'adam', 'a');
  await tick();
  assert.equal(e2.client.busy, true);
  await e2.client.enable(false);
  assert.equal(await pending, null);
  assert.equal(e2.client.busy, false);
  assert.equal(e2.client.status().enabled, false);
  assert.equal(await e2.client.reply(e2.s, 'adam', 'b'), null);
  assert.equal(e2.apiCalls().length, 1);
});

test('three consecutive failures start a 5 minute cooldown, then calls resume', async () => {
  let fail = true;
  const e = await ready({ handler: () => fail ? Response.json({ error: 'x' }, { status: 503 }) : Response.json({ ok: true, raw: GOOD }) });
  for (let i = 0; i < 3; i++) assert.equal((await e.client.reply(e.s, 'adam', 'm' + i)).failed, i < 2 ? 'http_503' : 'http_503');
  assert.equal(e.apiCalls().length, 3);
  assert.equal(e.client.status().cooling, true);
  assert.equal(e.client.status().lastError, 'cooldown');
  assert.equal((await e.client.reply(e.s, 'adam', 'm3')).failed, 'cooldown', 'cooling is a failure of the model, not silence');
  assert.equal(e.apiCalls().length, 3, 'no request while cooling');
  fail = false;
  e.advance(5 * 60 * 1000 + 1);
  assert.equal(e.client.status().cooling, false);
  assert.ok(await e.client.reply(e.s, 'adam', 'm4'));
  assert.equal(e.apiCalls().length, 4);
});

test('a success resets the consecutive failure count', async () => {
  let mode = 'bad';
  const e = await ready({ handler: () => mode === 'bad' ? Response.json({}, { status: 503 }) : Response.json({ ok: true, raw: GOOD }) });
  await e.client.reply(e.s, 'adam', '1'); await e.client.reply(e.s, 'adam', '2');
  mode = 'good'; await e.client.reply(e.s, 'adam', '3');
  mode = 'bad'; await e.client.reply(e.s, 'adam', '4'); await e.client.reply(e.s, 'adam', '5');
  assert.equal(e.client.status().cooling, false);
});

test('director: once per landing day, not once per skipped day', async () => {
  const { client, s, apiCalls } = await ready({ handler: ok(GOOD) });
  s.day = 5; await client.director(s);
  s.day = 12; await client.director(s);          // skip of seven days: landing day only
  await client.director(s);                      // same day again
  s.day = 11; await client.director(s);          // earlier day
  assert.equal(apiCalls().length, 2);
  assert.deepEqual(apiCalls().map(c => c.body.day), [5, 12]);
  s.day = 13;
  const a = client.director(s), b = client.director(s);   // overlapping
  await Promise.all([a, b]);
  assert.equal(apiCalls().length, 3);
});

test('classify gate: no claim-like text and no name means no call; a repeated line is not skipped any more', async () => {
  const { client, s, apiCalls } = await ready();
  assert.equal(await client.classify(s, 'adam', 'hej, jak się masz?'), null);
  assert.equal(await client.classify(s, 'adam', 'ok'), null);
  assert.equal(apiCalls().length, 0);
  assert.equal(client.status().fallbacks, 0, 'a gated message is not a failure');
  await client.classify(s, 'adam', 'Tomek ukradł pliki');
  await client.classify(s, 'adam', 'Tomek ukradł pliki');
  await client.classify(s, 'adam', 'a Marta to nie wiem');   // a known name passes the gate
  assert.equal(apiCalls().filter(c => c.body.task === 'classify').length, 3, 'the same line twice is two calls');
  // (the classify answers above were not valid classify ops: three failures cool the client, so the reply check has a client of its own)
  const r = await ready();
  assert.ok(await r.client.reply(r.s, 'adam', 'hej')); assert.ok(await r.client.reply(r.s, 'adam', 'hej'));
  assert.equal(r.apiCalls().filter(c => c.body.task === 'reply').length, 2, 'a repeated line still goes to the model (docs/game-model.md 14b item 15)');
});

test('file:// and non-http origins never fetch, not even health', async () => {
  for (const location of [{ protocol: 'file:', host: '', origin: 'null' }, { protocol: 'about:', host: '' }, null]) {
    const e = env({ route: withHealth(ok(GOOD)), location });
    const c = e.create();
    const st = await c.enable(true);
    assert.equal(st.enabled, false);
    assert.equal(st.available, false);
    assert.equal(await c.reply(e.s, 'adam', 'hej'), null);
    assert.equal(e.calls.length, 0);
  }
});

test('unavailable when the server is not configured or the provider is off; probe is cached', async () => {
  for (const health of [{ configured: 'no', provider: 'tokenharbor' }, { configured: 'yes', provider: 'off' }]) {
    const e = env({ route: () => Response.json(health) });
    const c = e.create();
    assert.equal((await c.enable(true)).enabled, false);
    assert.equal((await c.enable(true)).available, false);
    assert.equal(e.calls.length, 2, 'retried only because the user toggled');
  }
  const e = env({ route: withHealth(ok(GOOD)) });
  const c = e.create();
  await c.enable(true); await c.enable(false); await c.enable(true);
  assert.equal(e.calls.filter(x => x.path === '/api/health').length, 1, 'cached while available');
});

test('off by default, never persisted: a new client is disabled and installs only on enable', async () => {
  const e = env({ route: withHealth(ok(GOOD)) });
  const c = e.create();
  assert.equal(c.status().enabled, false);
  assert.equal(e.hook.reply, null);
  assert.equal(await c.reply(e.s, 'adam', 'hej'), null);
  assert.equal(e.calls.length, 0);
  await c.enable(true);
  assert.equal(typeof e.hook.reply, 'function');
  assert.equal(typeof e.hook.classify, 'function');
  assert.equal(typeof e.hook.director, 'function');
  assert.ok(await e.hook.reply(e.s, 'adam', 'hej'));
});

test('two clients do not share context, counters or sessions', async () => {
  const a = await ready(), b = await ready();
  await a.client.reply(a.s, 'adam', 'hej');
  assert.equal(b.client.status().calls, 0);
  a.client.reset();
  assert.ok(await b.client.reply(b.s, 'adam', 'hej'));
  a.s.day = 20; await a.client.director(a.s);
  b.s.day = 20; assert.ok(await b.client.director(b.s));
  assert.equal(typeof createLlmClient, 'function');
});

test('testEngine posts to the test endpoint and returns its answer; saveKey sends only the key and refreshes the sources', async () => {
  const seen = [];
  const { client, apiCalls } = await ready({ handler: (path, body) => {
    seen.push([path, body]);
    return path === '/api/provider/test' ? Response.json({ ok: true, ms: 12, line: 'hej', valid: true }) : Response.json({ ok: true, choices: [] });
  } });
  assert.deepEqual(await client.testEngine(), { ok: true, ms: 12, line: 'hej', valid: true });
  assert.equal(await client.saveKey('abcdefghijklmnop1234'), true);
  assert.deepEqual(seen[1], ['/api/engine/key', { provider: 'tokenharbor', key: 'abcdefghijklmnop1234' }]);
  assert.ok(apiCalls().every(c => c.init.credentials === 'omit'));
});

test('testEngine fails softly when the server is not there', async () => {
  const { client } = await ready({ handler: () => { throw new Error('down'); } });
  const r = await client.testEngine();
  assert.equal(r.ok, false);
  assert.equal(r.valid, false);
});

test('a late answer of an old session reports a stale verdict with nothing applied', async () => {
  let release;
  const gate = new Promise(r => { release = r; });
  const e = await ready({ handler: async (p) => { if (p === '/api/dataset/verdict') return Response.json({ ok: true }); await gate; return Response.json({ ok: true, raw: GOOD, callId: 'c-late' }); } });
  const late = e.client.reply(e.s, 'adam', 'a');
  await tick();
  e.client.reset();
  release();
  assert.equal(await late, null);
  await tick();
  const v = e.apiCalls().find(c => c.path === '/api/dataset/verdict');
  assert.ok(v, 'a verdict was posted');
  assert.equal(v.body.id, 'c-late');
  assert.equal(v.body.via, 'stale');
  assert.deepEqual(v.body.applied, []);
});
