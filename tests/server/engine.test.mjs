import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { start, post } from './helpers.mjs';
import { makeFake } from '../providers/helpers.mjs';

const KEY = 'thk_live_SECRET_KEY_ABCDEF1234567890';
const health = async app => (await fetch(app.base + '/api/health')).json();
const everything = app => [app.output, existsSync(app.logs) ? readdirSync(app.logs).map(f => readFileSync(join(app.logs, f), 'utf8')).join('') : ''].join('\n');

test('choices list every usable source with a tier', async () => {
  const claude = makeFake('claude'), codex = makeFake('codex');
  const app = await start({ RUIN_LLM: 'stub', TOKENHARBOR_API_KEY: KEY, RUIN_LOCAL_URL: 'http://127.0.0.1:9', RUIN_CLAUDE_BIN: claude.bin, RUIN_CODEX_BIN: codex.bin });
  try {
    const h = await health(app);
    assert.deepEqual(h.choices.map(c => [c.name, c.tier]), [
      ['stub', 'recommended'], ['tokenharbor', 'recommended'], ['local', 'hardware'], ['claude', 'recommended'], ['codex', 'recommended']]);
    assert.ok(!JSON.stringify(h).includes(KEY));
  } finally { await app.stop(); }
});

test('without binaries or keys only the configured source is listed', async () => {
  const app = await start({ RUIN_LLM: 'stub' });
  try { assert.deepEqual((await health(app)).choices.map(c => c.name), ['stub']); } finally { await app.stop(); }
});

test('the test endpoint runs one reply through the full path and counts as a call', async () => {
  const app = await start({ RUIN_LLM: 'stub', RUIN_STUB_TEXT: 'SAY adam "no hej, wszystko dobrze" mood:calm' });
  try {
    const res = await post(app, '/api/provider/test', {});
    assert.equal(res.status, 200);
    const b = await res.json();
    assert.equal(b.ok, true);
    assert.equal(b.valid, true);
    assert.equal(b.line, 'no hej, wszystko dobrze');
    assert.ok(Number.isInteger(b.ms));
    assert.equal((await health(app)).calls.total, 1);
    assert.equal((await post(app, '/api/provider/test', {}, { Origin: 'http://evil.example' })).status, 403);
    assert.equal((await fetch(app.base + '/api/provider/test')).status, 405);
  } finally { await app.stop(); }
});

test('the test endpoint reports invalid output and a failing engine in plain fields', async () => {
  let app = await start({ RUIN_LLM: 'stub', RUIN_STUB_TEXT: 'to nie jest WCL' });
  try {
    const b = await (await post(app, '/api/provider/test', {})).json();
    assert.deepEqual([b.ok, b.valid], [false, false]);
  } finally { await app.stop(); }
  app = await start({ RUIN_LLM: 'off' });
  try {
    const b = await (await post(app, '/api/provider/test', {})).json();
    assert.deepEqual([b.ok, b.valid, b.error], [false, false, 'not_configured']);
  } finally { await app.stop(); }
});

test('an API key typed in the game goes into .env only and the API source appears', async () => {
  const app = await start({ RUIN_LLM: 'stub' }, { '.env': 'RUIN_PORT=0\r\nOTHER_SECRET=keepme\r\nTOKENHARBOR_API_KEY=old_old_old_old_old_old\r\n' });
  try {
    const bad = await post(app, '/api/engine/key', { provider: 'tokenharbor', key: 'short' });
    assert.equal(bad.status, 400);
    assert.equal((await post(app, '/api/engine/key', { provider: 'tokenharbor', key: 'has space in it 1234567890' })).status, 400);
    assert.equal((await post(app, '/api/engine/key', { provider: 'tokenharbor', key: KEY }, { Origin: 'http://evil.example' })).status, 403);
    const res = await post(app, '/api/engine/key', { provider: 'tokenharbor', key: KEY });
    assert.equal(res.status, 200);
    const text = await res.text();
    assert.ok(!text.includes(KEY));
    assert.ok(JSON.parse(text).choices.some(c => c.name === 'tokenharbor' && c.tier === 'recommended'));
    const h = JSON.stringify(await health(app));
    assert.ok(!h.includes(KEY) && h.includes('tokenharbor'));
    const env = readFileSync(join(app.root, '.env'), 'utf8');
    assert.equal(env, `RUIN_PORT=0\r\nOTHER_SECRET=keepme\r\nTOKENHARBOR_API_KEY=${KEY}\r\n`);
    // a second save replaces, never duplicates
    assert.equal((await post(app, '/api/engine/key', { provider: 'tokenharbor', key: KEY.toLowerCase() })).status, 200);
    assert.equal(readFileSync(join(app.root, '.env'), 'utf8').match(/TOKENHARBOR_API_KEY/g).length, 1);
    assert.ok(!everything(app).includes(KEY));
    assert.ok(!app.output.includes(KEY.toLowerCase()));
  } finally { await app.stop(); }
});

test('a key is appended when .env has none, and the file is created when missing', async () => {
  const app = await start({ RUIN_LLM: 'stub' }, { '.env': 'RUIN_PORT=0' });
  try {
    assert.ok(!(await health(app)).choices.some(c => c.name === 'tokenharbor'));
    await post(app, '/api/engine/key', { provider: 'tokenharbor', key: KEY });
    assert.ok((await health(app)).choices.some(c => c.name === 'tokenharbor' && c.configured === 'yes'));
    assert.equal(readFileSync(join(app.root, '.env'), 'utf8'), `RUIN_PORT=0\nTOKENHARBOR_API_KEY=${KEY}\n`);
  } finally { await app.stop(); }
  const fresh = await start({ RUIN_LLM: 'stub' });
  try {
    assert.equal(existsSync(join(fresh.root, '.env')), false);
    await post(fresh, '/api/engine/key', { provider: 'tokenharbor', key: KEY });
    assert.equal(readFileSync(join(fresh.root, '.env'), 'utf8'), `TOKENHARBOR_API_KEY=${KEY}\n`);
  } finally { await fresh.stop(); }
});
