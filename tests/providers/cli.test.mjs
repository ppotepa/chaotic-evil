import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createProvider } from '../../ruin/providers/index.mjs';
import { extractJsonObject, stripAnsi, buildEnv, resolveBinary } from '../../ruin/providers/cli.mjs';
import { parseOpencode } from '../../ruin/providers/opencode.mjs';
import { parseClaude } from '../../ruin/providers/claude.mjs';
import { parseCodex } from '../../ruin/providers/codex.mjs';
import { makeFake, alive, waitFor } from './helpers.mjs';

const fx = name => readFileSync(new URL('./fixtures/' + name, import.meta.url), 'utf8');
const SECRET_PROMPT = 'SECRET-PROMPT-MARKER Ala ma kota';
const chat = '{"kind":"chat","reply":"hej, nie wiem :P"}';
const make = (name, bin, extra = {}) => createProvider({ provider: name, model: '', cliBin: { [name]: bin }, ...extra });
const ask = (provider, args = {}) => provider.complete({ system: 'sys', user: SECRET_PROMPT, json: true, maxTokens: 50, ...args });

// ---- contract tests on recorded raw output ----
test('contract: opencode banner and ANSI are stripped', () => {
  assert.equal(stripAnsi(parseOpencode({ stdout: fx('opencode-text.txt') })), 'hej, nie wiem :P');
  assert.equal(extractJsonObject(parseOpencode({ stdout: fx('opencode-json.txt') })), chat);
});
test('contract: claude result field is the text, errors throw', () => {
  assert.equal(extractJsonObject(parseClaude({ stdout: fx('claude-result.json') })), chat);
  assert.throws(() => parseClaude({ stdout: fx('claude-error.json') }), { code: 'cli_failed' });
  assert.equal(parseClaude({ stdout: JSON.stringify([{ type: 'system' }, { type: 'result', result: 'x' }]) }), 'x');
});
test('contract: codex prefers the last-message file, falls back to stdout', () => {
  assert.equal(parseCodex({ stdout: fx('codex-stdout.txt'), extra: fx('codex-last.txt') }).trim(), 'hej, nie wiem :P');
  assert.match(parseCodex({ stdout: 'abc', extra: undefined }), /abc/);
});
test('extractJsonObject handles braces in strings, nested objects and junk', () => {
  assert.equal(extractJsonObject('x {not json} {"a":"}{","b":{"c":1}} tail'), '{"a":"}{","b":{"c":1}}');
  assert.equal(extractJsonObject('no object here'), null);
});
test('buildEnv is an allowlist', () => {
  const env = buildEnv(['CODEX_HOME'], { X: '1' }, { PATH: 'p', TOKENHARBOR_API_KEY: 's', CODEX_HOME: 'c', FOO_SECRET: 'z', APPDATA: 'a' });
  assert.deepEqual(Object.keys(env).sort(), ['APPDATA', 'CODEX_HOME', 'NO_COLOR', 'PATH', 'X']);
});

// ---- end to end through fake CLIs ----
for (const name of ['opencode', 'claude', 'codex']) {
  test(`${name}: returns the extracted text, JSON and plain`, async () => {
    const fake = makeFake(name);
    const provider = make(name, fake.bin);
    assert.equal(provider.configured, true);
    assert.equal((await ask(provider)).text, chat);
    const plain = await ask(provider, { json: false });
    assert.match(plain.text, name === 'claude' ? /hej, nie wiem/ : /^(?:[\s\S]*\n)?hej, nie wiem :P$/);
    assert.ok(!/\u001b|build ·/.test(plain.text), 'no ANSI or banner: ' + JSON.stringify(plain.text));
  });

  test(`${name}: prompt is not in argv, cwd is a fresh empty temp dir, env is allowlisted`, async () => {
    const fake = makeFake(name);
    process.env.TOKENHARBOR_API_KEY = 'thk_live_SHOULD_NOT_LEAK';
    process.env.SOME_OTHER_SECRET = 'nope';
    try { await ask(make(name, fake.bin)); } finally { delete process.env.TOKENHARBOR_API_KEY; delete process.env.SOME_OTHER_SECRET; }
    const rec = fake.record();
    assert.ok(!JSON.stringify(rec.argv).includes('SECRET-PROMPT-MARKER'));
    assert.ok(!rec.argv.some(a => a.length > 200));
    const carrier = rec.stdin + (rec.promptFile ?? '');
    assert.ok(carrier.includes('SECRET-PROMPT-MARKER') && carrier.includes('sys'), 'prompt reaches the CLI via stdin or file');
    if (name === 'opencode') assert.ok(rec.promptFile.includes('SECRET-PROMPT-MARKER'));
    else assert.ok(rec.stdin.includes('SECRET-PROMPT-MARKER'));
    assert.ok(rec.cwd.toLowerCase().startsWith(tmpdir().toLowerCase().replace(/\\$/, '')), rec.cwd);
    assert.ok(rec.cwd.includes('ruin-cli-'));
    assert.ok(rec.listing.every(f => ['prompt.txt'].includes(f)), 'empty apart from the prompt file: ' + rec.listing);
    assert.ok(!existsSync(rec.cwd), 'scratch dir removed afterwards');
    const keys = Object.keys(rec.env).map(k => k.toUpperCase());
    assert.ok(!keys.includes('TOKENHARBOR_API_KEY') && !keys.includes('SOME_OTHER_SECRET'));
    assert.ok(keys.includes('PATH'));
  });

  test(`${name}: auth variables of this CLI pass, others do not`, async () => {
    const fake = makeFake(name);
    const mine = { opencode: 'OPENCODE_API_KEY', claude: 'ANTHROPIC_API_KEY', codex: 'OPENAI_API_KEY' };
    const set = ['OPENCODE_API_KEY', 'ANTHROPIC_API_KEY', 'OPENAI_API_KEY'];
    for (const k of set) process.env[k] = 'v';
    try { await ask(make(name, fake.bin)); } finally { for (const k of set) delete process.env[k]; }
    const keys = Object.keys(fake.record().env);
    assert.ok(keys.includes(mine[name]), 'own auth variable passes');
    for (const k of set.filter(k => k !== mine[name])) assert.ok(!keys.includes(k), k + ' must not pass');
  });

  test(`${name}: non-zero exit is cli_failed, stderr chatter is ignored`, async () => {
    await assert.rejects(ask(make(name, makeFake(name, 'fail').bin)), { code: 'cli_failed' });
    assert.equal((await ask(make(name, makeFake(name, 'chatter').bin))).text, chat);
  });

  test(`${name}: huge output is cut off`, async () => {
    await assert.rejects(ask(make(name, makeFake(name, 'huge').bin)), { code: 'output_too_large' });
  });

  test(`${name}: JSON mode without a JSON object is bad_output`, async () => {
    await assert.rejects(ask(make(name, makeFake(name, 'prose').bin)), { code: 'bad_output' });
    assert.match((await ask(make(name, makeFake(name, 'prose').bin), { json: false })).text, /\S/);
  });

  test(`${name}: abort kills the process tree`, async () => {
    const fake = makeFake(name, 'child');
    const controller = new AbortController();
    const started = Date.now();
    const pending = ask(make(name, fake.bin), { signal: controller.signal });
    const pid = await waitFor(() => fake.childPid(), 8000);
    assert.ok(pid, 'grandchild started');
    controller.abort();
    await assert.rejects(pending, { name: 'AbortError', code: 'timeout' });
    assert.ok(await waitFor(() => !alive(pid), 5000), 'grandchild is dead');
    assert.ok(Date.now() - started < 15000);
  });

  test(`${name}: a hanging CLI ends with the timeout signal`, async () => {
    const fake = makeFake(name, 'hang');
    await assert.rejects(ask(make(name, fake.bin), { signal: AbortSignal.timeout(500) }), { code: 'timeout' });
  });

  test(`${name}: missing binary is unconfigured, never exposes a path`, async () => {
    const provider = make(name, join(tmpdir(), 'definitely-missing', name + '-x'));
    assert.equal(provider.configured, false);
    assert.match(provider.reason, /^binary_not_found:/);
    assert.ok(!/[\\/]/.test(provider.reason));
    await assert.rejects(ask(provider), { code: 'unavailable' });
  });
}

test('a model name with shell characters is refused', () => {
  const p = createProvider({ provider: 'claude', model: 'x" & calc', cliBin: { claude: makeFake('claude').bin } });
  assert.equal(p.configured, false);
  assert.equal(p.reason, 'bad_model_name');
});

test('verified flags are used', async () => {
  const o = makeFake('opencode'); await ask(make('opencode', o.bin));
  const ra = o.record().argv;
  assert.deepEqual([ra[0], ra[1], ra[2], ra[3]], ['run', '--standalone', '-m', 'opencode/deepseek-v4.1-flash-free']);
  assert.ok(!ra.includes('--auto'));
  const c = makeFake('claude'); await ask(make('claude', c.bin));
  const ca = c.record().argv;
  for (const f of ['-p', '--no-session-persistence', '--safe-mode', '--strict-mcp-config']) assert.ok(ca.includes(f), f);
  assert.equal(ca[ca.indexOf('--tools') + 1], '');
  assert.ok(!ca.includes('--model'), 'no model unless configured');
  const x = makeFake('codex'); await ask(make('codex', x.bin, { model: 'gpt-5' }));
  const xa = x.record().argv;
  assert.equal(xa[xa.indexOf('-s') + 1], 'read-only');
  assert.equal(xa[xa.indexOf('-m') + 1], 'gpt-5');
  assert.equal(xa.at(-1), '-');
  assert.ok(xa.includes('--ephemeral'));
});

test('resolveBinary finds a file on PATH and never runs it', () => {
  const fake = makeFake('opencode');
  assert.equal(resolveBinary(fake.bin), fake.bin);
  assert.equal(resolveBinary('no-such-binary-xyz'), null);
});
