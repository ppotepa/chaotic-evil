// Local model through llama.cpp's llama-server (OpenAI-compatible API on loopback). No key, no network.
//
// Two modes:
//   - RUIN_LOCAL_MODEL=<path.gguf>: the game server starts llama-server itself, waits for the model to load,
//     sends one warm-up call, and stops it on exit. The model stays in memory for the whole session.
//   - RUIN_LOCAL_URL=http://127.0.0.1:<port>: an already running OpenAI-compatible server (llama-server, LM Studio).
//
// State, reported by /api/health and shown by the game while it lasts: loading -> ready, or error.
// complete() never waits for loading: it throws 'loading', the endpoint answers with fallback, the game plays scripted text.
import { spawn, execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, openSync, statSync, closeSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { createServer } from 'node:net';

/** True when nothing listens on 127.0.0.1:port (bind and release). */
export function portFree(port) {
  return new Promise(resolve => {
    const probe = createServer();
    probe.once('error', () => resolve(false));
    probe.listen(port, '127.0.0.1', () => probe.close(() => resolve(true)));
  });
}

export class LocalError extends Error {
  constructor(code, message = code) { super(message); this.name = 'LocalError'; this.code = code; }
}

const POLL_MS = 1000;
const LOAD_TIMEOUT_MS = 10 * 60 * 1000;
// A model file bigger than this does not fit 8 GB of video memory: its MoE experts stay in system memory.
// On an 8 GB card with Qwen3.5-35B-A3B, RUIN_LOCAL_CPU_MOE=34 keeps 6 layers of experts on the card (measured: replies ~5 s instead of ~9 s).
const EXPERTS_ON_CPU_ABOVE = 7e9;

/** Arguments for llama-server. Exported for tests. */
export function serverArgs(local, size) {
  const args = ['-m', local.modelPath, '--host', '127.0.0.1', '--port', String(local.port),
    '-c', String(local.ctx), '-ngl', String(local.gpuLayers), '--jinja', '-np', String(local.slots), '--no-webui'];
  const moe = local.cpuMoe === 'auto' ? (size > EXPERTS_ON_CPU_ABOVE ? 'all' : '0') : String(local.cpuMoe);
  if (moe === 'all') args.push('--cpu-moe');
  else if (/^[1-9]\d*$/.test(moe)) args.push('--n-cpu-moe', moe);
  // Experts in system memory: a big batch moves their weights to the card once per prompt, not per 512 tokens (about 2x faster prompts).
  if (moe !== '0') args.push('-b', '2048', '-ub', '2048');
  return args;
}

/** Name of the process with this pid, or '' (Windows: tasklist; elsewhere: ps). */
function processName(pid) {
  try {
    if (process.platform === 'win32') {
      const out = execFileSync('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], { encoding: 'utf8', windowsHide: true });
      return (/^"([^"]+)"/.exec(out.trim()) || [])[1] || '';
    }
    return execFileSync('ps', ['-p', String(pid), '-o', 'comm='], { encoding: 'utf8' }).trim();
  } catch { return ''; }
}

/**
 * A llama-server left behind by a game server that was killed hard (Task Manager) keeps the port and the memory.
 * Its pid is in the pid file: stop it, but only when that pid is still a llama-server.
 */
export function stopLeftover(pidFile, name = processName) {
  let pid;
  try { pid = Number(readFileSync(pidFile, 'utf8').trim()); } catch { return false; }
  try { rmSync(pidFile, { force: true }); } catch {}
  if (!Number.isInteger(pid) || pid <= 0 || !/llama-server/i.test(name(pid))) return false;
  try { process.kill(pid); return true; } catch { return false; }
}

export function createLocalProvider(config, deps = {}) {
  const local = config.local || {};
  const doFetch = deps.fetch || fetch;
  const spawnFn = deps.spawn || spawn;
  const isPortFree = deps.portFree || portFree;
  const external = Boolean(local.url);
  const base = (external ? local.url : `http://127.0.0.1:${local.port}`).replace(/\/+$/, '');
  const modelName = local.modelPath ? basename(local.modelPath).replace(/\.gguf$/i, '') : (config.model || 'local');

  let configured = true, reason;
  if (!external) {
    if (!local.modelPath) { configured = false; reason = 'model_not_set'; }
    else if (!existsSync(local.modelPath)) { configured = false; reason = 'model_not_found'; }
  }

  // A started llama-server answers only with this per-run token (env, never argv), so web pages in the browser cannot use it.
  let token = '';
  const auth = () => (token ? { Authorization: 'Bearer ' + token } : {});
  let state = configured ? 'idle' : 'off';
  let since = Date.now(), readyAt = 0, error = null, child = null, stopped = false, started = null, gen = 0;

  const setState = (s, e = null) => { state = s; error = e; if (s === 'ready') readyAt = Date.now(); };

  async function healthy() {
    try {
      const r = await doFetch(base + '/health', { headers: auth(), signal: AbortSignal.timeout(2000) });
      return r.status === 200;
    } catch { return false; }
  }

  async function chat({ system, user, maxTokens, signal }) {
    const body = {
      model: modelName, max_tokens: maxTokens, stream: false,
      // Qwen's recommended non-thinking settings; thinking off: the game needs short lines fast.
      temperature: 0.7, top_p: 0.8, top_k: 20, presence_penalty: 1.0,
      chat_template_kwargs: { enable_thinking: false },
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }]
    };
    let res;
    try {
      res = await doFetch(base + '/v1/chat/completions', {
        method: 'POST', signal, redirect: 'error',
        headers: { 'Content-Type': 'application/json', ...auth() }, body: JSON.stringify(body)
      });
    } catch (e) {
      if (e?.name === 'AbortError') throw e;
      throw new LocalError('network');
    }
    if (!res.ok) throw new LocalError('http_' + res.status);
    const data = await res.json().catch(() => null);
    const choice = data?.choices?.[0];
    const text = choice?.message?.content;
    if (typeof text !== 'string' || !['stop', 'length'].includes(choice.finish_reason)) throw new LocalError('bad_response');
    return text.replace(/<think>[\s\S]*?<\/think>\s*/g, '');
  }

  /** Start llama-server (or attach to the external one), wait until it answers, warm it up. Idempotent. */
  function start() {
    if (!configured) return Promise.resolve(false);
    if (started) return started;
    stopped = false;
    const my = ++gen, alive = () => !stopped && gen === my;
    since = Date.now();
    setState('loading');
    started = (async () => {
      if (!external) {
        let size = 0;
        try { size = statSync(local.modelPath).size; } catch {}
        let out = 'ignore';
        if (local.logFile) {
          try { mkdirSync(dirname(local.logFile), { recursive: true }); out = openSync(local.logFile, 'a'); } catch { out = 'ignore'; }
        }
        try {
          const pidFile = local.logFile ? local.logFile.replace(/\.log$/, '') + '.pid' : null;
          if (pidFile && stopLeftover(pidFile)) await new Promise(r => setTimeout(r, 1500));
          if (!(await isPortFree(local.port))) { if (alive()) setState('error', 'port_busy'); return false; }
          token = randomBytes(18).toString('hex');
          child = spawnFn(local.bin || 'llama-server', serverArgs(local, size), { stdio: ['ignore', out, out], windowsHide: true, env: { ...process.env, LLAMA_API_KEY: token } });
        } catch { setState('error', 'spawn_failed'); return false; }
        if (typeof out === 'number') try { closeSync(out); } catch {}
        const pidFile = local.logFile ? local.logFile.replace(/\.log$/, '') + '.pid' : null;
        if (pidFile && child.pid) try { writeFileSync(pidFile, String(child.pid)); } catch {}
        child.on?.('error', () => { if (alive()) setState('error', 'binary_not_found'); });
        const mine = child;
        child.on?.('exit', code => { if (child === mine) child = null; if (alive()) setState('error', 'exited_' + code); });
      }
      const deadline = Date.now() + (local.loadTimeoutMs || LOAD_TIMEOUT_MS);
      while (alive() && state === 'loading') {
        if (await healthy()) break;
        if (Date.now() > deadline) { if (alive()) setState('error', 'load_timeout'); return false; }
        await new Promise(r => setTimeout(r, local.pollMs || POLL_MS));
      }
      if (!alive() || state !== 'loading') return false;
      try { await chat({ system: 'Odpowiedz jednym słowem.', user: 'ok', maxTokens: 4, signal: AbortSignal.timeout(120000) }); } catch { /* warm-up only */ }
      if (alive() && state === 'loading') setState('ready');
      return alive() && state === 'ready';
    })();
    return started;
  }

  function stop() {
    // Stopped (the player chose another source): frees the memory; start() loads it again.
    stopped = true;
    started = null;
    if (configured) setState('idle');
    if (child) { try { child.kill(); } catch {} child = null; }
    if (local.logFile) try { rmSync(local.logFile.replace(/\.log$/, '') + '.pid', { force: true }); } catch {}
  }

  return {
    name: 'local', model: modelName, configured, reason, start, stop,
    status() {
      return { state, error, seconds: Math.round(((state === 'ready' ? readyAt : Date.now()) - since) / 1000), mode: external ? 'url' : 'spawn' };
    },
    async complete({ system, user, maxTokens = 160, signal }) {
      if (!configured) throw new LocalError('not_configured');
      if (state !== 'ready') throw new LocalError(state === 'error' ? 'local_' + error : 'loading');
      return { text: await chat({ system, user, maxTokens, signal }), model: modelName };
    }
  };
}

export const LOCAL_DEFAULTS = { port: 8788, ctx: 8192, gpuLayers: 99, slots: 2, cpuMoe: 'auto' };
export const defaultLogFile = root => join(root, 'ruin', 'logs', 'llama-server.log');
