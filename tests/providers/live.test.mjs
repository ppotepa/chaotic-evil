// Opt-in live smoke tests: one real call per installed CLI. Skipped unless RUIN_LIVE=1.
// Run: RUIN_LIVE=1 node --test tests/providers/live.test.mjs   (uses your logged-in CLIs; costs a request each)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProvider } from '../../ruin/providers/index.mjs';

const live = process.env.RUIN_LIVE === '1';
for (const name of ['opencode', 'claude', 'codex']) {
  test(`live: ${name} answers a tiny prompt`, { skip: live ? false : 'set RUIN_LIVE=1 to run live provider tests', timeout: 120000 }, async t => {
    const provider = createProvider({ provider: name, model: process.env.RUIN_MODEL || '', cliBin: {} });
    if (!provider.configured) return t.skip(`${name} is not installed (${provider.reason})`);
    const { text } = await provider.complete({
      system: 'Answer with a JSON object only.', user: 'Return {"kind":"chat","reply":"ok"}.', json: true, maxTokens: 30,
      signal: AbortSignal.timeout(110000)
    });
    assert.equal(typeof JSON.parse(text), 'object');
  });
}
