import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { start, post, turn } from '../server/helpers.mjs';
import { makeFake } from './helpers.mjs';

for (const name of ['opencode', 'claude', 'codex']) {
  const bins = { opencode: 'RUIN_OPENCODE_BIN', claude: 'RUIN_CLAUDE_BIN', codex: 'RUIN_CODEX_BIN' };

  test(`${name}: /api/health reports configured only when the binary exists, without a path`, async () => {
    const fake = makeFake(name);
    const app = await start({ RUIN_LLM: name, [bins[name]]: fake.bin });
    try {
      const health = await (await fetch(app.base + '/api/health')).json();
      assert.equal(health.provider, name);
      assert.equal(health.configured, 'yes');
      assert.ok(!JSON.stringify(health).includes(fake.dir));
    } finally { await app.stop(); }
    const missing = await start({ RUIN_LLM: name, [bins[name]]: join(tmpdir(), 'no-such-dir', name) });
    try {
      const health = await (await fetch(missing.base + '/api/health')).json();
      assert.equal(health.configured, 'no');
      assert.equal(health.reason, 'binary_not_found:' + name);
    } finally { await missing.stop(); }
  });

  test(`${name}: /api/npc-dialogue returns the CLI text`, async () => {
    const fake = makeFake(name);
    const app = await start({ RUIN_LLM: name, [bins[name]]: fake.bin, RUIN_TIMEOUT_MS: '15000', TOKENHARBOR_API_KEY: 'thk_live_leak_check' });
    try {
      const res = await post(app, '/api/npc-dialogue', turn());
      assert.equal(res.status, 200);
      assert.deepEqual(await res.json(), { reply: 'hej, nie wiem :P' });
      const rec = fake.record();
      assert.ok(!Object.keys(rec.env).some(k => /TOKENHARBOR/i.test(k)));
      assert.ok(!JSON.stringify(rec.argv).includes('co teraz'));
    } finally { await app.stop(); }
  });

  test(`${name}: a hanging CLI becomes a 503 fallback at the timeout`, async () => {
    const fake = makeFake(name, 'hang');
    const app = await start({ RUIN_LLM: name, [bins[name]]: fake.bin, RUIN_TIMEOUT_MS: '600' });
    try {
      const res = await post(app, '/api/npc-dialogue', turn());
      assert.equal(res.status, 503);
      assert.deepEqual(await res.json(), { fallback: true });
    } finally { await app.stop(); }
  });
}
