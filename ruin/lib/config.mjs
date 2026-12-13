// Configuration for the local server. Built-in modules only.
// Values come from the process environment first, then `.env` in the repository
// root, then (for TOKENHARBOR_API_KEY only) the legacy `online/.dev.vars`.
// Secrets are never logged or enumerable on the returned object.
import { readFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOCAL_DEFAULTS, defaultLogFile } from '../providers/local.mjs';

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Parse KEY=VALUE lines. Comments (#) and blank lines are ignored. */
export function parseEnvFile(text) {
  const out = {};
  for (let line of String(text).replace(/^﻿/, '').split(/\r?\n/)) {
    line = line.trim();
    if (!line || line.startsWith('#')) continue;
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    let value = match[2].trim();
    const quote = value[0];
    if ((quote === '"' || quote === "'") && value.length > 1 && value.endsWith(quote)) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, '');
    out[match[1]] = value;
  }
  return out;
}

function readIfPresent(path) {
  try { return readFileSync(path, 'utf8'); } catch { return null; }
}

const int = (value, fallback, min = 0) => {
  const n = Number(value);
  return value !== undefined && value !== '' && Number.isInteger(n) && n >= min ? n : fallback;
};

/**
 * loadConfig({ root, env }) -> config. `root` is the repository root (RUIN_ROOT overrides it,
 * mainly for tests). `env` defaults to process.env and is never modified.
 */
export function loadConfig({ root, env = process.env } = {}) {
  root = resolve(root || env.RUIN_ROOT || REPO_ROOT);
  const fileEnv = parseEnvFile(readIfPresent(join(root, '.env')) ?? '');
  const get = name => (env[name] !== undefined && env[name] !== '' ? env[name] : fileEnv[name]);

  let key = get('TOKENHARBOR_API_KEY');
  let keySource = key ? (env.TOKENHARBOR_API_KEY ? 'env' : '.env') : 'none';
  if (!key) {
    const legacy = readIfPresent(join(root, 'online', '.dev.vars'));
    const legacyKey = legacy ? parseEnvFile(legacy).TOKENHARBOR_API_KEY : '';
    if (legacyKey) { key = legacyKey; keySource = 'online/.dev.vars'; }
  }

  const logSetting = get('RUIN_LOG') || 'ruin/logs';
  const provider = (get('RUIN_LLM') || (key ? 'tokenharbor' : 'off')).toLowerCase();
  // A local model costs nothing per call: its limits only stop runaway loops.
  const isLocal = provider === 'local';
  const path = s => (s ? (isAbsolute(s) ? s : join(root, s)) : '');
  const config = {
    root,
    provider,
    model: get('RUIN_MODEL') || '',
    port: int(get('RUIN_PORT'), 8787),
    callLimitDay: int(get('RUIN_CALL_LIMIT_DAY'), isLocal ? 1000 : 60),
    callLimitTotal: int(get('RUIN_CALL_LIMIT_TOTAL'), isLocal ? 100000 : 5000),
    timeoutMs: int(get('RUIN_TIMEOUT_MS'), isLocal ? 45000 : 20000, 1),
    // Local model (ruin/providers/local.mjs, docs/run-local.md "Local model").
    local: {
      modelPath: path(get('RUIN_LOCAL_MODEL')), url: get('RUIN_LOCAL_URL') || '',
      port: int(get('RUIN_LOCAL_PORT'), LOCAL_DEFAULTS.port, 1), ctx: int(get('RUIN_LOCAL_CTX'), LOCAL_DEFAULTS.ctx, 512),
      gpuLayers: int(get('RUIN_LOCAL_GPU_LAYERS'), LOCAL_DEFAULTS.gpuLayers), slots: int(get('RUIN_LOCAL_SLOTS'), LOCAL_DEFAULTS.slots, 1),
      cpuMoe: get('RUIN_LOCAL_CPU_MOE') || LOCAL_DEFAULTS.cpuMoe, bin: get('RUIN_LLAMA_BIN') || 'llama-server',
      logFile: defaultLogFile(root)
    },
    logDir: isAbsolute(logSetting) ? logSetting : join(root, logSetting),
    logWcl: get('RUIN_LOG_WCL') === '1',
    noOpen: get('RUIN_NO_OPEN') === '1',
    dev: get('RUIN_DEV') === '1',
    // Training data for the future offline model: on unless RUIN_DATASET=0 (docs/run-local.md, "Dataset").
    dataset: get('RUIN_DATASET') !== '0',
    datasetDir: (s => isAbsolute(s) ? s : join(root, s))(get('RUIN_DATASET_DIR') || 'ruin/data/dataset'),
    staticDir: resolve(get('RUIN_STATIC_DIR') || join(root, 'prototype')),
    clientFile: resolve(get('RUIN_CLIENT_FILE') || join(root, 'ruin', 'client', 'marek.client.js')),
    // Provider-specific knobs read by the stub provider (tests).
    stub: { text: get('RUIN_STUB_TEXT'), delayMs: int(get('RUIN_STUB_DELAY_MS'), 0) },
    // Binary overrides for the CLI-backed providers (tests point these at fake CLIs). Empty: found on PATH.
    cliBin: { opencode: get('RUIN_OPENCODE_BIN') || '', claude: get('RUIN_CLAUDE_BIN') || '', codex: get('RUIN_CODEX_BIN') || '' },
    keyPresent: Boolean(key),
    keySource
  };
  // Non-enumerable: JSON.stringify, console.log and spreads never see it.
  Object.defineProperty(config, 'tokenharborKey', { value: key || '', enumerable: false });
  return config;
}

/** One-line description that is safe to print. Never contains a secret. */
export function summarize(config, provider) {
  const p = provider ?? { name: config.provider, configured: false };
  return `provider=${p.name} model=${p.model || '-'} configured=${p.configured ? 'yes' : 'no'}` +
    ` key=${config.keyPresent ? 'present' : 'absent'} day-limit=${config.callLimitDay} timeout=${config.timeoutMs}ms` +
    ` dataset=${config.dataset ? 'on' : 'off'}`;
}
