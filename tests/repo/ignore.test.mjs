// Data safety: local data, keys and outputs must stay out of git (docs/core-review.md, "Data safety").
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const ignored = path => { try { execFileSync('git', ['check-ignore', '-q', '--no-index', path]); return true; } catch { return false; } };
const tracked = () => execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n');

test('keys, logs, recorded data and local databases are ignored', () => {
  for (const p of ['.env', '.env.local', 'online/.dev.vars', 'ruin/logs/2026-12-13.jsonl', 'ruin/data/dataset/calls-2026-12-13.jsonl',
    'ruin/data/dataset/system/abc.txt', 'ruin/data/train.jsonl', 'ruin/data/world.sqlite', 'ruin/data/facts-pending.jsonl',
    'some/where/game.db', 'x.db-wal', 'train-2027.jsonl', 'tests/browser/out/a.png'])
    assert.ok(ignored(p), p + ' must be ignored');
  for (const p of ['.env.example', 'ruin/lib/dataset.mjs', 'docs/core-review.md', 'prototype/js/world.js'])
    assert.ok(!ignored(p), p + ' must stay tracked');
});

test('nothing sensitive is tracked', () => {
  const bad = tracked().filter(f => /(^|\/)\.env($|\.(?!example$))|\.dev\.vars|^ruin\/(data|logs)\/|\.(sqlite3?|db)$/.test(f));
  assert.deepEqual(bad, []);
});
