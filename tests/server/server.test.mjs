import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { connect } from 'node:net';
import { start, post, turn, tempRoot } from './helpers.mjs';
import { injectClient } from '../../ruin/lib/static.mjs';
import { createApp } from '../../ruin/server.mjs';
import { loadConfig, parseEnvFile } from '../../ruin/lib/config.mjs';

const KEY = 'thk_live_SECRET_VALUE_123';
const logText = app => readdirSync(app.logs).map(f => readFileSync(join(app.logs, f), 'utf8')).join('');

test('health reports provider state and never a secret', async () => {
  const app = await start({ RUIN_LLM: 'stub', TOKENHARBOR_API_KEY: KEY });
  try {
    const res = await fetch(app.base + '/api/health');
    const text = await res.text();
    const body = JSON.parse(text);
    assert.equal(res.status, 200);
    assert.equal(body.provider, 'stub');
    assert.equal(body.configured, 'yes');
    assert.equal(body.reachable, 'not_probed');
    assert.equal(body.calls.total, 0);
    assert.ok(!text.includes(KEY) && !text.includes('SECRET'));
    assert.ok(!app.output.includes(KEY));
  } finally { await app.stop(); }
});

test('the key never appears in responses or log lines, even when set', async () => {
  const app = await start({ RUIN_LLM: 'stub', TOKENHARBOR_API_KEY: KEY, RUIN_STUB_TEXT: '{"kind":"chat","reply":"ok"}' });
  try {
    const res = await post(app, '/api/npc-dialogue', turn({ day: 3 }));
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { reply: 'ok' });
    const wcl = await post(app, '/api/director/day', { wcl: '@WCL 0\n@TASK director\n@TOWN x', task: 'director', day: 3 });
    assert.equal(wcl.status, 502, 'chat JSON is not WCL: fallback');
    const body = await wcl.text();
    assert.ok(!body.includes(KEY));
    const log = logText(app);
    assert.ok(!log.includes(KEY) && !log.toLowerCase().includes('authorization'));
    const lines = log.trim().split('\n').map(l => JSON.parse(l));
    assert.equal(lines.length, 2);
    assert.equal(lines[0].endpoint, '/api/npc-dialogue');
    assert.equal(lines[0].provider, 'stub');
    assert.equal(lines[0].status, 200);
    assert.ok('ms' in lines[0] && 'ts' in lines[0]);
    assert.equal(lines[1].wcl, undefined, 'WCL text only with RUIN_LOG_WCL=1');
    assert.ok(!app.output.includes(KEY));
  } finally { await app.stop(); }
});

test('RUIN_LOG_WCL=1 adds the WCL text to the log', async () => {
  const app = await start({ RUIN_LLM: 'stub', RUIN_LOG_WCL: '1', RUIN_STUB_TEXT: 'MEM adam "x"' });
  try {
    await post(app, '/api/memory/compress', { wcl: '@WCL 0\n@TASK memory npc:adam\n@MEM adam "old"', task: 'memory' });
    const [line] = logText(app).trim().split('\n').map(l => JSON.parse(l));
    assert.deepEqual(line.wcl, { in: '@WCL 0\n@TASK memory npc:adam\n@MEM adam "old"', out: 'MEM adam "x"' });
  } finally { await app.stop(); }
});

test('the per-day limit returns 429 on the next call and resets with a new day', async () => {
  const app = await start({ RUIN_LLM: 'stub', RUIN_CALL_LIMIT_DAY: '2' });
  try {
    for (let i = 0; i < 2; i++) assert.equal((await post(app, '/api/npc-dialogue', turn({ day: 5 }))).status, 200);
    const limited = await post(app, '/api/npc-dialogue', turn({ day: 5 }));
    assert.equal(limited.status, 429);
    assert.equal((await post(app, '/api/director/day', { wcl: '@WCL 0\n@TASK director', task: 'director', day: 5 })).status, 429);
    assert.equal((await post(app, '/api/npc-dialogue', turn({ day: 6 }))).status, 200);
    const health = await (await fetch(app.base + '/api/health')).json();
    assert.deepEqual(health.calls.byDay, { 5: 2, 6: 1 });
  } finally { await app.stop(); }
});

test('the hard per-process cap stops calls across days', async () => {
  const app = await start({ RUIN_LLM: 'stub', RUIN_CALL_LIMIT_TOTAL: '2' });
  try {
    assert.equal((await post(app, '/api/npc-dialogue', turn({ day: 1 }))).status, 200);
    assert.equal((await post(app, '/api/npc-dialogue', turn({ day: 2 }))).status, 200);
    assert.equal((await post(app, '/api/npc-dialogue', turn({ day: 3 }))).status, 429);
  } finally { await app.stop(); }
});

test('a slow provider times out into a fallback status without a retry', async () => {
  const app = await start({ RUIN_LLM: 'stub', RUIN_TIMEOUT_MS: '100', RUIN_STUB_DELAY_MS: '3000' });
  try {
    const started = Date.now();
    const res = await post(app, '/api/npc-dialogue', turn());
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { fallback: true });
    assert.ok(Date.now() - started < 2000);
    const lines = logText(app).trim().split('\n').map(l => JSON.parse(l));
    assert.equal(lines.length, 1, 'exactly one provider attempt');
    assert.equal(lines[0].outcome, 'unavailable');
    const wcl = await post(app, '/api/npc/reply', { wcl: '@WCL 0\n@TASK reply npc:adam', task: 'reply' });
    assert.equal(wcl.status, 503);
  } finally { await app.stop(); }
});

test('off mode serves the game and answers API calls with 503 and a reason', async () => {
  const app = await start({ RUIN_LLM: 'off' });
  try {
    assert.equal((await fetch(app.base + '/')).status, 200);
    const dialogue = await post(app, '/api/npc-dialogue', turn());
    assert.equal(dialogue.status, 503);
    assert.equal((await dialogue.json()).reason, 'provider_off');
    const wcl = await post(app, '/api/npc/reply', { wcl: '@WCL 0\n@TASK reply npc:adam', task: 'reply' });
    assert.equal(wcl.status, 503);
    assert.equal((await wcl.json()).error, 'provider_off');
    const health = await (await fetch(app.base + '/api/health')).json();
    assert.equal(health.configured, 'no');
  } finally { await app.stop(); }
});

test('without any key or RUIN_LLM the default provider is off', async () => {
  const app = await start({});
  try {
    const health = await (await fetch(app.base + '/api/health')).json();
    assert.equal(health.provider, 'off');
  } finally { await app.stop(); }
});

test('an unregistered provider name is reported, not guessed', async () => {
  const app = await start({ RUIN_LLM: 'nonesuch' });
  try {
    const health = await (await fetch(app.base + '/api/health')).json();
    assert.equal(health.provider, 'nonesuch');
    assert.equal(health.configured, 'no');
    assert.equal(health.reason, 'adapter_not_installed');
  } finally { await app.stop(); }
});

test('path traversal and unlisted files are not served', async () => {
  const app = await start({ RUIN_LLM: 'off' });
  try {
    for (const path of ['/../outside.txt', '/%2e%2e/outside.txt', '/js/..%2f..%2foutside.txt', '/js/%2e%2e/%2e%2e/outside.txt',
      '/..%5coutside.txt', '/secret.md', '/js', '/.env', '/js/%00.js', '/C:/Windows/win.ini']) {
      const res = await fetch(app.base + path);
      assert.ok([400, 404].includes(res.status), path + ' -> ' + res.status);
      assert.ok(!(await res.text()).includes('outside'));
    }
    // raw, un-normalised request line
    const raw = await new Promise(resolve => {
      const socket = connect(app.port, '127.0.0.1', () => socket.write(`GET /../outside.txt HTTP/1.1\r\nHost: 127.0.0.1:${app.port}\r\nConnection: close\r\n\r\n`));
      let data = ''; socket.on('data', c => { data += c; }); socket.on('close', () => resolve(data));
    });
    assert.ok(!raw.includes('outside') || !raw.includes('200 OK'));
    assert.match(raw, /HTTP\/1.1 (400|404)/);
  } finally { await app.stop(); }
});

test('static serving: content types, HEAD, and 405 for other methods', async () => {
  const app = await start({ RUIN_LLM: 'off' });
  try {
    const html = await fetch(app.base + '/index.html');
    assert.match(html.headers.get('content-type'), /^text\/html/);
    assert.match(html.headers.get('content-security-policy'), /script-src 'self' 'unsafe-inline'.*connect-src 'self'/);
    assert.equal(html.headers.get('x-content-type-options'), 'nosniff');
    const js = await fetch(app.base + '/js/plain.js');
    assert.match(js.headers.get('content-type'), /^text\/javascript/);
    assert.equal(await js.text(), 'let c = 3;\n');
    const head = await fetch(app.base + '/', { method: 'HEAD' });
    assert.equal(head.status, 200);
    assert.equal(await head.text(), '');
    for (const method of ['POST', 'PUT', 'DELETE', 'PATCH']) {
      const res = await fetch(app.base + '/index.html', { method, body: '{}' });
      assert.equal(res.status, 405, method);
      assert.equal(res.headers.get('allow'), 'GET, HEAD');
    }
    assert.equal((await fetch(app.base + '/js/plain.js', { method: 'POST', body: 'x' })).status, 405);
    assert.equal((await fetch(app.base + '/nope.js')).status, 404);
  } finally { await app.stop(); }
});

test('the hosted client is injected only when a provider is configured', async () => {
  const files = { 'client.js': '/* CLIENT */' };
  const on = await start({ RUIN_LLM: 'stub' }, files);
  const off = await start({ RUIN_LLM: 'off' }, files);
  try {
    const injected = await (await fetch(on.base + '/js/state.js')).text();
    assert.equal(injected, 'let a = 1;\n/* CLIENT */\nlet b = 2;\n');
    assert.equal(await (await fetch(on.base + '/js/plain.js')).text(), 'let c = 3;\n');
    assert.match(await (await fetch(off.base + '/js/state.js')).text(), /\/\/ HOSTED_MAREK/);
  } finally { await on.stop(); await off.stop(); }
});

test('injectClient replaces only the exact marker line', () => {
  assert.equal(injectClient('a\n// HOSTED_MAREK\nb', 'X'), 'a\nX\nb');
  assert.equal(injectClient('a\r\n// HOSTED_MAREK\r\nb', 'X$&'), 'a\r\nX$&\r\nb');
  assert.equal(injectClient('x // HOSTED_MAREK y', 'X'), 'x // HOSTED_MAREK y');
  assert.equal(injectClient('none', 'X'), 'none');
});

test('the shipped client and the real prototype are served', async () => {
  const app = createApp(loadConfig({ env: { RUIN_LLM: 'off', RUIN_ROOT: tempRoot().root, RUIN_STATIC_DIR: new URL('../../prototype', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1') } }));
  const port = await app.listen(0);
  try {
    const res = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(res.status, 200);
    assert.match(await res.text(), /<html/i);
  } finally { await app.close(); }
});

test('the server listens on 127.0.0.1 only and rejects foreign Host headers', async () => {
  const app = createApp(loadConfig({ env: { RUIN_LLM: 'off', RUIN_ROOT: tempRoot().root } }));
  const port = await app.listen(0);
  try {
    assert.equal(app.server.address().address, '127.0.0.1');
    const raw = await new Promise(resolve => {
      const socket = connect(port, '127.0.0.1', () => socket.write('GET /api/health HTTP/1.1\r\nHost: evil.example\r\nConnection: close\r\n\r\n'));
      let data = ''; socket.on('data', c => { data += c; }); socket.on('close', () => resolve(data));
    });
    assert.match(raw, /^HTTP\/1.1 421/);
  } finally { await app.close(); }
});

test('Mark chat validation still applies and other origins are refused', async () => {
  const app = await start({ RUIN_LLM: 'stub' });
  try {
    assert.equal((await post(app, '/api/npc-dialogue', turn({ actor: 'marta' }))).status, 400);
    assert.equal((await post(app, '/api/npc-dialogue', turn({ message: 'a@b.c' }))).status, 400);
    assert.equal((await post(app, '/api/npc-dialogue', turn(), { Origin: 'https://other.example' })).status, 403);
    assert.equal((await fetch(app.base + '/api/npc-dialogue')).status, 405);
  } finally { await app.stop(); }
});

test('WCL endpoints validate the body and return the cleaned provider ops', async () => {
  const cases = [['/api/npc/reply', 'reply', 'SAY adam "hej"'], ['/api/npc/reply', 'classify', 'NONE'], ['/api/director/day', 'director', 'SPREAD adam gossip tomek>piotr'], ['/api/memory/compress', 'memory', 'MEM adam "x"']];
  for (const [path, task, text] of cases) {
    const app = await start({ RUIN_LLM: 'stub', RUIN_STUB_TEXT: text });
    try {
      const res = await post(app, path, { wcl: `@WCL 0\n@TASK ${task} npc:adam\n@NPC adam`, task });
      assert.equal(res.status, 200);
      assert.deepEqual(await res.json(), { ok: true, raw: text, dropped: 0 });
    } finally { await app.stop(); }
  }
  const app = await start({ RUIN_LLM: 'stub', RUIN_STUB_TEXT: 'SAY adam "hej"' });
  try {
    assert.equal((await post(app, '/api/npc/reply', { wcl: 'x', task: 'director' })).status, 400);
    assert.equal((await post(app, '/api/npc/reply', { task: 'reply' })).status, 400);
    assert.equal((await post(app, '/api/npc/reply', { wcl: '@WCL 0\n@TASK reply npc:adam', task: 'reply' }, { Origin: 'https://other.example' })).status, 403);
    assert.equal((await fetch(app.base + '/api/npc/reply')).status, 405);
  } finally { await app.stop(); }
});

test('config: .env parsing, process env wins, legacy .dev.vars only for the Token Harbor key', () => {
  assert.deepEqual(parseEnvFile('\uFEFF# c\nA=1\nexport B="two words"\nC=x # tail\nbad line\n'), { A: '1', B: 'two words', C: 'x' });
  const { root } = tempRoot();
  const config = loadConfig({ root, env: { RUIN_ROOT: root, RUIN_LLM: 'stub', RUIN_PORT: '9', RUIN_CALL_LIMIT_DAY: 'x' } });
  assert.equal(config.provider, 'stub');
  assert.equal(config.port, 9);
  assert.equal(config.callLimitDay, 60);
  assert.equal(config.timeoutMs, 20000);
  const withKey = loadConfig({ root, env: { TOKENHARBOR_API_KEY: KEY } });
  assert.equal(withKey.provider, 'tokenharbor');
  assert.ok(!JSON.stringify(withKey).includes(KEY));
});

test('config reads .env and the legacy dev vars from the given root', async () => {
  const a = tempRoot({ '.env': 'RUIN_LLM=stub\nTOKENHARBOR_API_KEY=from-env-file\n' });
  const b = tempRoot({ 'online/.dev.vars': 'TOKENHARBOR_API_KEY=legacy-key\n' });
  const c = tempRoot({ 'online/.dev.vars': 'RUIN_LLM=stub\nOTHER=1\n' });
  const ca = loadConfig({ root: a.root, env: {} }), cb = loadConfig({ root: b.root, env: {} }), cc = loadConfig({ root: c.root, env: {} });
  assert.equal(ca.provider, 'stub'); assert.equal(ca.keySource, '.env'); assert.equal(ca.tokenharborKey, 'from-env-file');
  assert.equal(cb.provider, 'tokenharbor'); assert.equal(cb.keySource, 'online/.dev.vars'); assert.equal(cb.tokenharborKey, 'legacy-key');
  assert.equal(cc.provider, 'off'); assert.equal(cc.keyPresent, false);
});
