import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { start, post } from './helpers.mjs';
import { handleWcl, cleanOutput, checkRequest, MAX_TOKENS, MAX_LINES, WCL_MAX_CHARS } from '../../ruin/lib/wcl-endpoints.mjs';
import { createStubProvider } from '../../ruin/providers/stub.mjs';

const require = createRequire(import.meta.url);
const WCL = require('../../prototype/js/game/wcl/wcl.js');
const { inputs } = require('../prompts/fixtures.cjs');
const IN = inputs();
const logLines = app => readFileSync(join(app.logs, readdirLog(app)), 'utf8').trim().split('\n').map(l => JSON.parse(l));
import { readdirSync } from 'node:fs';
const readdirLog = app => readdirSync(app.logs).filter(f => f.endsWith('.jsonl') || f.endsWith('.log') || f.endsWith('.ndjson'))[0] ?? readdirSync(app.logs)[0];

const CLEAN = 'SAY adam "no wlasnie nie wiem, ktos cos mowil" mood:down\nMEM adam "asked about files; unsure who talked"';

test('(a) clean ops pass through unchanged', async () => {
  const app = await start({ RUIN_LLM: 'stub', RUIN_STUB_TEXT: CLEAN });
  try {
    const res = await post(app, '/api/npc/reply', { wcl: IN.reply, task: 'reply', day: 34 });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, raw: CLEAN, dropped: 0 });
    // the browser's authoritative check accepts what the server returned
    const { accepted } = WCL.validate((await (await post(app, '/api/npc/reply', { wcl: IN.reply, task: 'reply', day: 34 })).json()).raw, { lang: 'pl', task: 'reply', addressed: 'adam', ids: WCL.NPC_IDS.concat('it') });
    assert.equal(accepted.length, 2);
  } finally { await app.stop(); }
});

test('(b) ops wrapped in prose or a code fence are extracted, prose counted as dropped', async () => {
  const wrapped = 'Sure! Here is the answer:\n```wcl\nSAY adam "hej, co tam" mood:calm\n```\nHope that helps.';
  const app = await start({ RUIN_LLM: 'stub', RUIN_STUB_TEXT: wrapped });
  try {
    const body = await (await post(app, '/api/npc/reply', { wcl: IN.reply, task: 'reply' })).json();
    assert.equal(body.ok, true);
    assert.equal(body.raw, 'SAY adam "hej, co tam" mood:calm');
    assert.equal(body.dropped, 2);
  } finally { await app.stop(); }
  const unfenced = cleanOutput('reply', 'I think so.\nSAY adam "ok"\nMore prose here.');
  assert.deepEqual(unfenced, { raw: 'SAY adam "ok"', kept: 1, dropped: 2 });
});

test('(c) an excluded-content SAY is dropped, the clean lines stay', async () => {
  const text = 'SAY adam "on jest gejem i wszyscy to wiedza"\nMEM adam "asked about files"';
  const app = await start({ RUIN_LLM: 'stub', RUIN_STUB_TEXT: text });
  try {
    const body = await (await post(app, '/api/npc/reply', { wcl: IN.reply, task: 'reply' })).json();
    assert.equal(body.raw, 'MEM adam "asked about files"');
    assert.equal(body.dropped, 1);
  } finally { await app.stop(); }
  assert.equal(cleanOutput('reply', 'SAY adam "he is gay"').kept, 0);
  assert.equal(cleanOutput('memory', 'MEM adam "nothing about self-harm please"').kept, 0);
});

test('(d) garbage and fully dropped output give the 502 fallback, with no retry', async () => {
  for (const text of ['I cannot help with that.', '{"kind":"chat","reply":"hej"}', '', 'SAY adam "he is gay"', 'EXPOSE adam cap_1 original:adam']) {
    const app = await start({ RUIN_LLM: 'stub', RUIN_STUB_TEXT: text });
    try {
      const task = text.startsWith('EXPOSE') ? 'classify' : 'reply';
      const res = await post(app, '/api/npc/reply', { wcl: IN[task], task });
      assert.equal(res.status, 502);
      assert.deepEqual(await res.json(), { error: 'bad_provider_response', fallback: true });
    } finally { await app.stop(); }
  }
});

test('(e) oversized input and a bad header are 400 before any provider call', async () => {
  const app = await start({ RUIN_LLM: 'stub', RUIN_STUB_TEXT: CLEAN });
  try {
    const big = '@WCL 0\n@TASK reply npc:adam\n' + '@MEM adam "' + 'x'.repeat(WCL_MAX_CHARS) + '"\n';
    let res = await post(app, '/api/npc/reply', { wcl: big, task: 'reply' });
    assert.equal(res.status, 400);
    assert.equal((await res.json()).reason, 'wcl_too_large');
    const exact = '@WCL 0\n@TASK reply npc:adam\n' + '#'.repeat(WCL_MAX_CHARS - 28);
    assert.equal(exact.length, WCL_MAX_CHARS);
    assert.equal(checkRequest('reply', exact), null);
    assert.equal(checkRequest('reply', exact + '#'), 'wcl_too_large');
    for (const wcl of ['@NPC adam F1', ' @WCL 0\n@TASK reply', '@WCL 1\n@TASK reply', 'SAY adam "x"']) {
      res = await post(app, '/api/npc/reply', { wcl, task: 'reply' });
      assert.equal(res.status, 400);
      assert.equal((await res.json()).reason, 'wcl_header');
    }
    res = await post(app, '/api/npc/reply', { wcl: IN.director, task: 'reply' });
    assert.equal((await res.json()).reason, 'task_mismatch');
    assert.equal(logLines(app).length === 0, true, 'no provider attempt was logged');
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  } finally { await app.stop(); }
});

test('(f) the wrong task for an endpoint is 400', async () => {
  const app = await start({ RUIN_LLM: 'stub', RUIN_STUB_TEXT: CLEAN });
  try {
    for (const [path, task] of [['/api/npc/reply', 'director'], ['/api/npc/reply', 'memory'], ['/api/director/day', 'reply'], ['/api/director/day', 'classify'], ['/api/memory/compress', 'reply'], ['/api/memory/compress', 'director'], ['/api/npc/reply', 'bogus']]) {
      const res = await post(app, path, { wcl: IN[task] ?? IN.reply, task });
      assert.equal(res.status, 400, `${path} ${task}`);
      assert.equal((await res.json()).error, 'bad_request');
    }
  } finally { await app.stop(); }
});

test('(g) limits and the timeout are still enforced', async () => {
  let app = await start({ RUIN_LLM: 'stub', RUIN_CALL_LIMIT_DAY: '1', RUIN_STUB_TEXT: CLEAN });
  try {
    assert.equal((await post(app, '/api/npc/reply', { wcl: IN.reply, task: 'reply', day: 4 })).status, 200);
    assert.equal((await post(app, '/api/npc/reply', { wcl: IN.reply, task: 'reply', day: 4 })).status, 429);
    assert.equal((await post(app, '/api/npc/reply', { wcl: IN.reply, task: 'reply', day: 5 })).status, 200);
  } finally { await app.stop(); }
  app = await start({ RUIN_LLM: 'stub', RUIN_TIMEOUT_MS: '100', RUIN_STUB_DELAY_MS: '3000', RUIN_STUB_TEXT: CLEAN });
  try {
    const started = Date.now();
    const res = await post(app, '/api/npc/reply', { wcl: IN.reply, task: 'reply' });
    assert.equal(res.status, 503);
    assert.equal((await res.json()).fallback, true);
    assert.ok(Date.now() - started < 2500);
  } finally { await app.stop(); }
});

test('logs hold counts only unless RUIN_LOG_WCL=1', async () => {
  const app = await start({ RUIN_LLM: 'stub', RUIN_STUB_TEXT: 'prose\n' + CLEAN });
  try {
    await post(app, '/api/npc/reply', { wcl: IN.reply, task: 'reply', day: 34 });
    const [line] = logLines(app);
    assert.equal(line.wclIn, IN.reply.length);
    assert.equal(line.wclOut, CLEAN.length);
    assert.equal(line.accepted, 2);
    assert.equal(line.rejected, 1);
    assert.equal(line.wcl, undefined);
    assert.ok(!JSON.stringify(line).includes('slyszales'));
  } finally { await app.stop(); }
});

test('handleWcl: prompt reaches the provider unchanged, with per-task token caps and ops filtering', async () => {
  assert.deepEqual(MAX_TOKENS, { reply: 220, classify: 120, director: 600, memory: 160 });
  const outputs = {
    reply: CLEAN, classify: 'CLAIM it>adam adam took_files ev:cap_034', memory: 'MEM adam "x"',
    director: 'SPREAD adam took_files tomek>piotr\nPOST forum "t" "b" re:adam:took_files'
  };
  for (const task of ['reply', 'classify', 'director', 'memory']) {
    const provider = createStubProvider({ text: outputs[task] });
    const result = await handleWcl(task, IN[task], provider);
    assert.equal(result.ok, true);
    assert.equal(result.raw, outputs[task]);
    const [call] = provider.calls;
    assert.equal(call.user, IN[task], 'user text is the WCL input byte for byte');
    assert.equal(call.maxTokens, MAX_TOKENS[task]);
    assert.equal(call.json, false);
    assert.ok(call.system.includes('Wierzbin'));
  }
  // an op that the task does not allow is dropped
  const provider = createStubProvider({ text: 'SAY adam "hej"\nCLAIM it>adam adam thief' });
  assert.equal((await handleWcl('reply', IN.reply, provider)).raw, 'SAY adam "hej"');
  // the classify NONE answer is kept as is
  assert.equal((await handleWcl('classify', IN.classify, createStubProvider({ text: 'NONE' }))).raw, 'NONE');
  await assert.rejects(handleWcl('classify', IN.classify, createStubProvider({ text: 'SAY adam "hej"' })), { code: 'bad_output' });
});

test('line caps per task', () => {
  const sayN = n => Array.from({ length: n }, (_, i) => `SAY adam "l${i}"`).join('\n');
  assert.equal(cleanOutput('reply', sayN(9)).kept, MAX_LINES.reply);
  assert.equal(cleanOutput('reply', sayN(9)).dropped, 9 - MAX_LINES.reply);
  assert.equal(cleanOutput('memory', 'MEM adam "a"\nMEM adam "b"').raw, 'MEM adam "a"');
  const pr = cleanOutput('reply', 'SAY adam "a"\nMEM adam "m"\nIMG adam>it trust 1\nIMG adam>it closeness 1\nPROMISE adam "x" day:3');
  assert.equal(pr.kept, 4); assert.match(pr.raw, /PROMISE/); assert.match(pr.raw, /^SAY[^]*MEM[^]*PROMISE/); assert.ok(!/closeness/.test(pr.raw));
  assert.equal(cleanOutput('director', Array.from({ length: 20 }, () => 'SPREAD a b c>d').join('\n')).kept, MAX_LINES.director);
  assert.equal(cleanOutput('classify', 'NONE\nNONE\nNONE').kept, MAX_LINES.classify);
});

test('the English language flag selects the English prompt', async () => {
  const en = IN.reply.replace('lang:pl', 'lang:en');
  const provider = createStubProvider({ text: 'SAY adam "hi"' });
  await handleWcl('reply', en, provider);
  assert.match(provider.calls[0].system, /in English \(lang:en\)/);
});
