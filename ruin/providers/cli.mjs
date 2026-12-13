// Shared helper for the CLI-backed providers (opencode, claude, codex).
// Safety rules, enforced here and not left to the adapters:
//  - the prompt never goes into argv: it goes through stdin or a file in the scratch directory;
//  - every call runs in a fresh, empty directory under os.tmpdir(), removed afterwards;
//  - the child gets an allowlisted environment only (no TOKENHARBOR_API_KEY, no other secrets);
//  - the whole process tree is killed on abort or timeout (taskkill /T /F on Windows);
//  - stdout and stderr are capped; no retries.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, isAbsolute, join, basename } from 'node:path';

export const MAX_OUTPUT_BYTES = 300 * 1024;
const FALLBACK_TIMEOUT_MS = 120000;
const WINDOWS = process.platform === 'win32';

export class CliError extends Error {
  constructor(code, message = code) { super(message); this.name = 'CliError'; this.code = code; }
}
const abortError = () => Object.assign(new Error('timeout'), { name: 'AbortError', code: 'timeout' });

/** Environment variables every CLI may see. Nothing else is passed on. */
export const BASE_ENV = [
  'PATH', 'PATHEXT', 'SystemRoot', 'SystemDrive', 'windir', 'ComSpec', 'HOME', 'USERPROFILE', 'HOMEDRIVE', 'HOMEPATH',
  'APPDATA', 'LOCALAPPDATA', 'ProgramData', 'ProgramFiles', 'ProgramFiles(x86)', 'ProgramW6432', 'TEMP', 'TMP', 'TMPDIR',
  'LANG', 'LC_ALL', 'TERM', 'XDG_CONFIG_HOME', 'XDG_DATA_HOME', 'XDG_CACHE_HOME', 'XDG_STATE_HOME',
  'HTTP_PROXY', 'HTTPS_PROXY', 'NO_PROXY', 'ALL_PROXY', 'SSL_CERT_FILE', 'NODE_EXTRA_CA_CERTS'
];

/** Build the child environment: BASE_ENV plus the CLI's own auth variables plus fixed overrides. */
export function buildEnv(authEnv = [], fixed = {}, source = process.env) {
  const env = {};
  for (const name of [...BASE_ENV, ...authEnv]) if (source[name] !== undefined && source[name] !== '') env[name] = source[name];
  return { ...env, ...fixed, NO_COLOR: '1' };
}

const isFile = path => { try { return statSync(path).isFile(); } catch { return false; } };

/** PATH lookup without executing anything. Returns the full path or null. */
export function resolveBinary(name, { env = process.env } = {}) {
  if (!name) return null;
  const hasDir = /[\\/]/.test(name);
  const dirs = hasDir ? [''] : String(env.PATH ?? env.Path ?? '').split(delimiter).filter(Boolean);
  const exts = WINDOWS ? ['', ...String(env.PATHEXT || '.COM;.EXE;.BAT;.CMD').toLowerCase().split(';').filter(Boolean)] : [''];
  const known = WINDOWS ? ['.exe', '.cmd', '.bat', '.com'] : [''];
  const order = WINDOWS ? [...known, ...exts.filter(e => e && !known.includes(e))] : [''];
  for (const dir of dirs) {
    // On Windows a bare name is only found with a known executable extension (the extensionless npm shim is a sh script).
    for (const ext of (WINDOWS && /\.[a-z]+$/i.test(name) ? [''] : order)) {
      const candidate = (dir ? join(dir, name) : name) + ext;
      if (isFile(candidate)) return isAbsolute(candidate) || !dir ? candidate : join(process.cwd(), candidate);
    }
  }
  return null;
}

const UNSAFE_CMD = /["%^&|<>!\r\n\0]/;
function cmdQuote(arg) {
  if (UNSAFE_CMD.test(arg)) throw new CliError('bad_argument', 'argument not allowed on a cmd.exe command line');
  return arg === '' || /[\s()]/.test(arg) ? `"${arg}"` : arg;
}

/** Spawn plan: .cmd/.bat shims go through cmd.exe with a verbatim, validated command line. */
export function spawnPlan(bin, args) {
  if (WINDOWS && /\.(cmd|bat)$/i.test(bin)) {
    const line = [bin, ...args].map(cmdQuote).join(' ');
    return { file: process.env.ComSpec || 'cmd.exe', args: ['/d', '/s', '/c', `"${line}"`], options: { windowsVerbatimArguments: true } };
  }
  return { file: bin, args, options: {} };
}

export function killTree(child) {
  if (!child?.pid) return;
  try {
    if (WINDOWS) spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }).on('error', () => {});
    else process.kill(-child.pid, 'SIGKILL');
  } catch { try { child.kill('SIGKILL'); } catch { /* already gone */ } }
}

/**
 * runCli({bin, args, stdin, files, env, signal, timeoutMs, maxBytes}) -> {stdout, stderr, code, dir, read(name)}
 * `args` may be a function of the scratch directory. `files` are written into it before the spawn.
 * Rejects with AbortError (code timeout) on abort, CliError('unavailable') when the binary cannot start,
 * CliError('output_too_large'), CliError('cli_failed') on a non-zero exit. The scratch directory is
 * removed once the process is gone; `onDone(dir)` runs just before that (used to read result files).
 */
export async function runCli({ bin, args = [], stdin = '', files = {}, env, signal, timeoutMs = FALLBACK_TIMEOUT_MS, maxBytes = MAX_OUTPUT_BYTES, collect }) {
  signal?.throwIfAborted?.();
  const dir = mkdtempSync(join(tmpdir(), 'ruin-cli-'));
  let child; let result;
  try {
    for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content);
    const plan = spawnPlan(bin, typeof args === 'function' ? args(dir) : args);
    result = await new Promise((resolve, reject) => {
      let settled = false; let size = 0;
      const out = []; const err = [];
      const finish = (fn, value) => {
        if (settled) return; settled = true;
        clearTimeout(timer); signal?.removeEventListener('abort', onAbort);
        if (fn === reject) killTree(child);
        fn(value);
      };
      const onAbort = () => finish(reject, abortError());
      const timer = setTimeout(onAbort, timeoutMs);
      signal?.addEventListener('abort', onAbort, { once: true });
      try {
        child = spawn(plan.file, plan.args, {
          ...plan.options, cwd: dir, env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, detached: !WINDOWS
        });
      } catch { return finish(reject, new CliError('unavailable', 'spawn_failed')); }
      child.on('error', () => finish(reject, new CliError('unavailable', 'spawn_failed')));
      const take = (sink, keep) => chunk => {
        size += chunk.length;
        if (size > maxBytes) return finish(reject, new CliError('output_too_large'));
        if (keep) sink.push(chunk);
      };
      child.stdout.on('data', take(out, true));
      child.stderr.on('data', take(err, true));
      child.stdin.on('error', () => {});
      child.stdin.end(stdin);
      child.on('close', code => {
        const stdout = Buffer.concat(out).toString('utf8'); const stderr = Buffer.concat(err).toString('utf8');
        let extra;
        try { extra = collect?.(dir); } catch { extra = undefined; }
        if (code !== 0) return finish(reject, new CliError('cli_failed', 'exit_' + code));
        finish(resolve, { stdout, stderr, code, dir, extra });
      });
    });
    return result;
  } finally {
    const done = () => { try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* best effort */ } };
    if (child && child.exitCode === null && child.signalCode === null) child.once('close', done); else done();
  }
}

const ANSI = /\u001b\[[0-9;?]*[ -\/]*[@-~]|\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)|\u001b[()][A-Z0-9]|\u001b[=>78]/g;
export const stripAnsi = text => String(text).replace(ANSI, '').replace(/\r\n?/g, '\n');

/** First balanced top-level JSON object in `text` that parses, or null. Ignores ``` fences and chatter. */
export function extractJsonObject(text) {
  const s = String(text);
  for (let start = s.indexOf('{'); start !== -1; start = s.indexOf('{', start + 1)) {
    let depth = 0; let inString = false; let escaped = false;
    for (let i = start; i < s.length; i++) {
      const c = s[i];
      if (inString) { if (escaped) escaped = false; else if (c === '\\') escaped = true; else if (c === '"') inString = false; continue; }
      if (c === '"') inString = true;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) {
        const candidate = s.slice(start, i + 1);
        try { if (JSON.parse(candidate) && typeof JSON.parse(candidate) === 'object') return candidate; } catch { /* try the next brace */ }
        break;
      }
    }
  }
  return null;
}

/** Prompt text for CLIs that only take one message: system, a divider, user, and a format reminder. */
export function buildPrompt({ system = '', user = '', json = false }) {
  const tail = json ? 'Reply with a single JSON object and nothing else.' : 'Reply with the final answer text only.';
  return [String(system).trim(), String(user).trim(), tail].filter(Boolean).join('\n\n---\n\n') + '\n';
}

const SAFE_MODEL = /^[A-Za-z0-9][A-Za-z0-9._:\/#@+-]{0,100}$/;

/**
 * createCliProvider(spec, config). spec = {name, binary, binEnv, defaultModel, authEnv, fixedEnv, invoke, parse}
 *  invoke({model, json, prompt}) -> {args(dir)|args[], stdin?, files?, env?}
 *  parse({stdout, stderr, extra}) -> raw final text (banners and ANSI already removed by the adapter or here)
 */
export function createCliProvider(spec, config = {}) {
  const override = config.cliBin?.[spec.name] || '';
  const bin = resolveBinary(override || spec.binary);
  const model = config.model || spec.defaultModel || '';
  const badModel = model && !SAFE_MODEL.test(model);
  return {
    name: spec.name, model: model || 'default',
    configured: Boolean(bin) && !badModel,
    reason: badModel ? 'bad_model_name' : bin ? undefined : 'binary_not_found:' + basename(override || spec.binary),
    async complete({ system, user, json = false, signal } = {}) {
      if (!bin || badModel) throw new CliError('unavailable', 'not_configured');
      const prompt = buildPrompt({ system, user, json });
      const plan = spec.invoke({ model, json, prompt });
      const { stdout, stderr, extra } = await runCli({
        bin, args: plan.args, stdin: plan.stdin ?? '', files: plan.files, collect: plan.collect, signal,
        env: buildEnv(spec.authEnv, { ...spec.fixedEnv, ...plan.env })
      });
      let text = stripAnsi(spec.parse({ stdout: stripAnsi(stdout), stderr: stripAnsi(stderr), extra })).trim();
      if (json) text = extractJsonObject(text) ?? '';
      if (!text) throw new CliError('bad_output');
      return { text, model: model || 'default' };
    }
  };
}
