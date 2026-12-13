import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { start, post } from '../server/helpers.mjs';
import { serverArgs, createLocalProvider, stopLeftover } from '../../ruin/providers/local.mjs';
import { mkdtempSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { inputs } = require('../prompts/fixtures.cjs');
const IN = inputs();

/** A fake llama-server: /health answers 503 "Loading model" `loadingPolls` times, then 200; chat returns `text`. */
function fakeLlama({ loadingPolls = 2, text = '<think>\n</think>\nSAY adam "no nie wiem, serio" mood:down' } = {}) {
  const seen = [];
  let polls = 0;
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', c => { body += c; });
    req.on('end', () => {
      if (req.url === '/health') {
        polls++;
        res.writeHead(polls > loadingPolls ? 200 : 503, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(polls > loadingPolls ? { status: 'ok' } : { error: { message: 'Loading model' } }));
      }
      if (req.url === '/v1/chat/completions') {
        seen.push(JSON.parse(body));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { role: 'assistant', content: text } }] }));
      }
      res.writeHead(404); res.end();
    });
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({
    url: `http://127.0.0.1:${server.address().port}`, seen, close: () => new Promise(r => server.close(r))
  })));
}

const waitFor = async (fn, ms = 8000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { const v = await fn(); if (v) return v; await new Promise(r => setTimeout(r, 100)); }
  throw new Error('timeout');
};

test('local: health reports loading, then ready; replies fall back while loading and come from the model after', async () => {
  const llama = await fakeLlama({ loadingPolls: 2 });
  const app = await start({ RUIN_LLM: 'local', RUIN_LOCAL_URL: llama.url });
  try {
    const first = await (await fetch(app.base + '/api/health')).json();
    assert.equal(first.provider, 'local');
    assert.equal(first.configured, 'yes');
    assert.equal(first.state, 'loading');
    assert.equal(first.loading.mode, 'url');
    const early = await post(app, '/api/npc/reply', { wcl: IN.reply, task: 'reply', day: 3 });
    assert.equal(early.status, 503);
    assert.equal((await early.json()).fallback, true);

    await waitFor(async () => (await (await fetch(app.base + '/api/health')).json()).state === 'ready');
    const res = await post(app, '/api/npc/reply', { wcl: IN.reply, task: 'reply', day: 3 });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.match(body.raw, /^SAY adam "no nie wiem, serio" mood:down$/, 'thinking block stripped');
    const call = llama.seen.at(-1);
    assert.deepEqual(call.chat_template_kwargs, { enable_thinking: false });
    assert.equal(call.messages[0].role, 'system');
    assert.ok(llama.seen.length >= 2, 'a warm-up call came first');
  } finally { await app.stop(); await llama.close(); }
});

test('local: a missing model file is not configured and never starts anything', async () => {
  const app = await start({ RUIN_LLM: 'local', RUIN_LOCAL_MODEL: 'no/such/model.gguf' });
  try {
    const h = await (await fetch(app.base + '/api/health')).json();
    assert.equal(h.configured, 'no');
    assert.equal(h.reason, 'model_not_found');
    assert.equal(h.state, 'off');
    assert.ok(!JSON.stringify(h).includes('no/such'), 'no path in health');
  } finally { await app.stop(); }
});

test('local: llama-server arguments keep MoE experts in system memory only for big models', () => {
  const local = { modelPath: 'm.gguf', port: 8788, ctx: 8192, gpuLayers: 99, slots: 2, cpuMoe: 'auto' };
  const big = serverArgs(local, 22e9), small = serverArgs(local, 6e9);
  assert.ok(big.includes('--cpu-moe'));
  assert.ok(!small.includes('--cpu-moe'));
  assert.ok(big.includes('-ub') && !small.includes('-ub'), 'big batch only with experts in system memory');
  assert.deepEqual(big.slice(big.indexOf('--host'), big.indexOf('--host') + 2), ['--host', '127.0.0.1']);
  const n = serverArgs({ ...local, cpuMoe: '20' }, 22e9);
  assert.deepEqual(n.slice(n.indexOf('--n-cpu-moe'), n.indexOf('--n-cpu-moe') + 2), ['--n-cpu-moe', '20']);
});

test('local: a llama-server that exits during loading turns into an error state', async () => {
  const handlers = {};
  const fakeChild = { on: (ev, fn) => { handlers[ev] = fn; }, kill() {} };
  const p = createLocalProvider({ local: { modelPath: process.execPath, port: 1, ctx: 512, gpuLayers: 0, slots: 1, cpuMoe: '0', pollMs: 20 } },
    { spawn: () => fakeChild, portFree: async () => true, fetch: () => Promise.reject(new Error('refused')) });
  assert.equal(p.configured, true);
  const run = p.start();
  assert.equal(p.status().state, 'loading');
  await new Promise(r => setTimeout(r, 50));
  handlers.exit(1);
  assert.equal(await run, false);
  assert.deepEqual([p.status().state, p.status().error], ['error', 'exited_1']);
  await assert.rejects(p.complete({ system: 's', user: 'u' }), { code: 'local_exited_1' });
  p.stop();
});

test('local: the player switches between the API and the local model; the local one loads only while chosen', async () => {
  const llama = await fakeLlama({ loadingPolls: 1 });
  const app = await start({ RUIN_LLM: 'stub', RUIN_STUB_TEXT: 'SAY adam "z api" mood:calm', RUIN_LOCAL_URL: llama.url });
  try {
    let h = await (await fetch(app.base + '/api/health')).json();
    assert.equal(h.provider, 'stub');
    assert.deepEqual(h.choices.map(c => [c.name, c.state]), [['stub', 'ready'], ['local', 'idle']]);
    const sw = await post(app, '/api/provider', { name: 'local' });
    assert.equal(sw.status, 200);
    assert.equal((await sw.json()).state, 'loading');
    await waitFor(async () => (await (await fetch(app.base + '/api/health')).json()).state === 'ready');
    const body = await (await post(app, '/api/npc/reply', { wcl: IN.reply, task: 'reply', day: 3 })).json();
    assert.match(body.raw, /no nie wiem, serio/);

    await post(app, '/api/provider', { name: 'stub' });
    h = await (await fetch(app.base + '/api/health')).json();
    assert.equal(h.provider, 'stub');
    assert.equal(h.choices.find(c => c.name === 'local').state, 'idle', 'left local model is stopped');
    assert.equal((await post(app, '/api/provider', { name: 'codex' })).status, 400);
    const bad = await fetch(app.base + '/api/provider', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://evil.example' }, body: '{"name":"local"}' });
    assert.equal(bad.status, 403);
  } finally { await app.stop(); await llama.close(); }
});

test('local: with a key, the API stays a configured choice next to the local model, and the key never shows', async () => {
  const llama = await fakeLlama();
  const app = await start({ RUIN_LLM: 'local', RUIN_LOCAL_URL: llama.url, TOKENHARBOR_API_KEY: 'thk_live_leak_check' });
  try {
    const text = await (await fetch(app.base + '/api/health')).text();
    const h = JSON.parse(text);
    assert.deepEqual(h.choices.map(c => [c.name, c.configured]), [['local', 'yes'], ['tokenharbor', 'yes']]);
    assert.ok(!text.includes('thk_live_leak_check'));
  } finally { await app.stop(); await llama.close(); }
});

test('local: a leftover pid is stopped only when it is still a llama-server', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ruin-pid-'));
  const file = join(dir, 'llama-server.pid');
  writeFileSync(file, String(process.pid));
  assert.equal(stopLeftover(file, () => 'node.exe'), false, 'another program with that pid is left alone');
  assert.equal(existsSync(file), false, 'the stale pid file is removed');
  assert.equal(stopLeftover(file), false, 'no pid file: nothing to do');
  writeFileSync(file, 'garbage');
  assert.equal(stopLeftover(file, () => 'llama-server.exe'), false);
});

test('local: a busy port is reported as port_busy and nothing is spawned', async () => {
  const blocker = http.createServer(() => {});
  await new Promise(r => blocker.listen(0, '127.0.0.1', r));
  const port = blocker.address().port;
  let spawned = 0;
  const p = createLocalProvider({ local: { modelPath: process.execPath, port, ctx: 512, gpuLayers: 0, slots: 1, cpuMoe: '0', pollMs: 20 } },
    { spawn: () => { spawned++; return { on() {}, kill() {} }; }, fetch: () => Promise.reject(new Error('refused')) });
  try {
    assert.equal(await p.start(), false);
    assert.deepEqual([p.status().state, p.status().error], ['error', 'port_busy']);
    assert.equal(spawned, 0);
    await assert.rejects(p.complete({ system: 's', user: 'u' }), { code: 'local_port_busy' });
  } finally { p.stop(); await new Promise(r => blocker.close(r)); }
});
