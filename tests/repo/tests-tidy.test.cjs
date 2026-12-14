'use strict';
// Rules for the tests themselves, as counts that may only go down (docs/architecture-review.md section 3). Lower a baseline when a count drops.
//   - the browser suite waits for events (waitFor, settle, offered in tests/browser/run.mjs), not for time: a sleep( is left only where a real
//     animation is photographed or nothing on the bus announces the thing (the comment on the line says which)
//   - a headless game is built in one way (tests/helpers/game.cjs: newGame and sandbox()): no copy of the standing stubs in a test file
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const TESTS = path.join(__dirname, '..');
const BASE = {
  browserSleeps: 29,   // sleep( calls in tests/browser (run.mjs 15, tour.mjs 14; the definitions are not calls)
  copiedStubs: 4       // getItem: () => ... in a test file outside tests/helpers: the four tests that need a saved game in storage (audio, overmind, world/helpers, llm/privacy)
};

const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'out' || e.name === 'node_modules') continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f, out); else out.push(f);
  }
  return out;
};
const read = f => fs.readFileSync(f, 'utf8');

test('the browser suite sleeps only where the bus cannot say', () => {
  let n = 0;
  for (const f of walk(path.join(TESTS, 'browser')).filter(f => /\.mjs$/.test(f))) n += (read(f).match(/(?<![\w$.])sleep\(/g) || []).length - (read(f).match(/const sleep = /g) || []).length;
  if (n < BASE.browserSleeps) console.log(`# browserSleeps went down to ${n}; lower the baseline in tests/repo/tests-tidy.test.cjs`);
  assert.ok(n <= BASE.browserSleeps, `sleep( calls in tests/browser: ${n} (baseline ${BASE.browserSleeps}); wait on the bus with waitFor or settle`);
});

test('no test copies the standing stubs of a headless game', () => {
  const files = walk(TESTS).filter(f => /\.(cjs|mjs)$/.test(f) && !f.includes(path.join('tests', 'helpers')) && !f.includes(path.join('tests', 'repo')));
  const stub = files.filter(f => /getItem:\s*\(\)\s*=>/.test(read(f)));
  const old = files.filter(f => /refreshAll\s*=\s*save|renderApp\s*=\s*refreshIcons/.test(read(f)));
  assert.deepEqual(old, [], 'the old stubs of refreshAll and renderApp are gone: OS is the recording shell');
  if (stub.length < BASE.copiedStubs) console.log(`# copiedStubs went down to ${stub.length}; lower the baseline in tests/repo/tests-tidy.test.cjs`);
  assert.ok(stub.length <= BASE.copiedStubs, `test files with a copied localStorage stub: ${stub.length} (baseline ${BASE.copiedStubs}); use sandbox() from tests/helpers/game.cjs\n` + stub.join('\n'));
});
