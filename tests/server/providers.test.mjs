import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.mjs';

test('/api/providers lists every source with a plain reason and no secret', async () => {
  const KEY = 'thk_live_SECRET_VALUE_123';
  const app = await start({ RUIN_LLM: 'stub', TOKENHARBOR_API_KEY: KEY });
  try {
    const res = await fetch(app.base + '/api/providers');
    const text = await res.text();
    const list = JSON.parse(text);
    assert.equal(res.status, 200);
    assert.ok(!text.includes(KEY));
    const by = Object.fromEntries(list.map(p => [p.id, p]));
    assert.deepEqual(Object.keys(by).sort(), ['claude', 'codex', 'local', 'opencode', 'tokenharbor']);
    assert.equal(by.tokenharbor.ready, true);
    assert.equal(by.tokenharbor.needsKey, true);
    assert.equal(by.claude.ready, false);
    assert.equal(by.claude.why, 'binary_not_found');
    assert.equal(by.codex.why, 'binary_not_found');
    assert.equal(by.local.why, 'no_model');
    for (const p of list) assert.equal(typeof p.label, 'string');
    const post = await fetch(app.base + '/api/providers', { method: 'POST' });
    assert.equal(post.status, 405);
  } finally { await app.stop(); }
});

test('without a key the API source says no_key', async () => {
  const app = await start({ RUIN_LLM: 'stub' });
  try {
    const list = await (await fetch(app.base + '/api/providers')).json();
    assert.equal(list.find(p => p.id === 'tokenharbor').why, 'no_key');
  } finally { await app.stop(); }
});
