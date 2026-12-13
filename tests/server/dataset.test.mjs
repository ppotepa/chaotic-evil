// Dataset recording (ruin/lib/dataset.mjs): every model call is a line with the prompt and the answer,
// the browser's verdict is a second line with the same id; RUIN_DATASET=0 turns it off.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { start, post } from './helpers.mjs';

const { inputs } = createRequire(import.meta.url)('../prompts/fixtures.cjs');
const IN = inputs();
const CLEAN = 'SAY adam "no nie wiem" mood:down';
const lines = dir => readdirSync(dir).filter(f => f.endsWith('.jsonl')).flatMap(f => readFileSync(join(dir, f), 'utf8').trim().split('\n')).map(l => JSON.parse(l));

test('a model call is recorded with prompt and answer, and the verdict joins it by id', async () => {
  const app = await start({ RUIN_LLM: 'stub', RUIN_STUB_TEXT: CLEAN, RUIN_DATASET: '1', RUIN_DATASET_DIR: 'ds' });
  try {
    const body = await (await post(app, '/api/npc/reply', { wcl: IN.reply, task: 'reply', day: 3 })).json();
    assert.equal(typeof body.callId, 'string');
    const v = await post(app, '/api/dataset/verdict', { id: body.callId, accepted: ['SAY'], rejected: [], applied: ['SAY'], dropped: [], via: 'model' });
    assert.equal(v.status, 200);
    assert.equal((await post(app, '/api/dataset/verdict', { id: 'nope-1', accepted: [] })).status, 404);
    const dir = join(app.root, 'ds'), all = lines(dir);
    const call = all.find(l => l.type === 'call'), verdict = all.find(l => l.type === 'verdict');
    assert.equal(call.id, body.callId);
    assert.equal(call.task, 'reply');
    assert.equal(call.wclIn, IN.reply);
    assert.equal(call.answer, CLEAN);
    assert.ok(call.user && call.user.includes('@TASK'));
    assert.ok(existsSync(join(dir, 'system', call.systemId + '.txt')));
    assert.deepEqual(verdict.applied, ['SAY']);
    assert.equal(verdict.id, call.id);
    assert.doesNotMatch(JSON.stringify(all), /Authorization|Bearer|API_KEY/);
  } finally { await app.stop(); }
});

test('RUIN_DATASET=0 records nothing and has no verdict endpoint', async () => {
  const app = await start({ RUIN_LLM: 'stub', RUIN_STUB_TEXT: CLEAN, RUIN_DATASET: '0', RUIN_DATASET_DIR: 'ds' });
  try {
    const body = await (await post(app, '/api/npc/reply', { wcl: IN.reply, task: 'reply', day: 3 })).json();
    assert.equal(body.callId, undefined);
    assert.equal((await post(app, '/api/dataset/verdict', { id: 'x-1' })).status, 404);
    assert.equal(existsSync(join(app.root, 'ds')), false);
  } finally { await app.stop(); }
});
