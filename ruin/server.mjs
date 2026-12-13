// Local server for Chaotic Evil: serves prototype/ and the /api endpoints. Loopback only.
// Built-in modules only. Start with `node ruin/server.mjs` (or ruin.ps1 / ruin.sh).
import http from 'node:http';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { loadConfig, summarize } from './lib/config.mjs';
import { createLimits } from './lib/limits.mjs';
import { createLogger } from './lib/log.mjs';
import { createTrace } from './lib/dev-trace.mjs';
import { createDataset } from './lib/dataset.mjs';
import { dialogue } from './lib/dialogue.mjs';
import { ENDPOINTS, wclEndpoint } from './lib/wcl-endpoints.mjs';
import { serveStatic } from './lib/static.mjs';
import { createProvider } from './providers/index.mjs';
import { writeEnvKey, engineTest, KEY_PATTERN } from './lib/engine-admin.mjs';

const HOST = '127.0.0.1';
const BASE_HEADERS = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };

function readBody(req, max) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > max) { reject(Object.assign(new Error('too_large'), { code: 'too_large' })); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function send(res, response, head) {
  const headers = { ...BASE_HEADERS };
  response.headers.forEach((value, name) => { headers[name] = value; });
  const body = Buffer.from(await response.arrayBuffer());
  headers['content-length'] = body.length;
  res.writeHead(response.status, headers);
  res.end(head ? undefined : body);
}

const json = (res, status, body, head) =>
  send(res, Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } }), head);

/** createApp(config) -> {server, provider, limits, listen(), close()}. Does not listen until asked. */
export function createApp(config = loadConfig()) {
  // Every source the player may pick in Settings: the configured one, the API when a key exists, the local model when set,
  // and each CLI (claude, codex) whose binary is found. Only the active one is used; a local model is loaded only while it is active.
  let apiKey = config.tokenharborKey;
  // The key is non-enumerable on config (never printed): a spread would drop it, so each source gets it back the same way.
  const configFor = name => Object.defineProperty({ ...config, provider: name }, 'tokenharborKey', { value: apiKey, enumerable: false });
  const providers = {};
  const names = [];
  const add = (name, onlyIfFound) => {
    if (!name || providers[name]) return;
    const p = createProvider(configFor(name));
    if (onlyIfFound && !p.configured) return;
    providers[name] = p; names.push(name);
  };
  add(config.provider);
  if (config.keyPresent) add('tokenharbor');
  if (config.local?.modelPath || config.local?.url) add('local');
  add('claude', true); add('codex', true);
  let provider = providers[config.provider];
  const limits = createLimits({ perDay: config.callLimitDay, total: config.callLimitTotal });
  const log = createLogger({ dir: config.logDir, logWcl: config.logWcl });
  const trace = config.dev ? createTrace() : null;
  const dataset = config.dataset ? createDataset({ dir: config.datasetDir }) : null;
  const ctx = { provider, limits, log, timeoutMs: config.timeoutMs, trace, dataset };
  const tierOf = n => (n === 'local' ? 'hardware' : 'recommended');
  const choices = () => names.filter(n => n !== 'off').map(n => {
    const p = providers[n];
    return { name: n, tier: tierOf(n), model: p.model || null, configured: p.configured ? 'yes' : 'no', state: p.status ? p.status().state : (p.configured ? 'ready' : 'off') };
  });
  /** A thin, secret-free view for the first-run screen: every source the player could use, with a plain reason. */
  const LABELS = { tokenharbor: 'API (klucz)', claude: 'Claude (program claude)', codex: 'Codex (program codex)', opencode: 'OpenCode', local: 'Model lokalny' };
  const whyOf = (n, p) => {
    if (p.configured) return p.status && p.status().state === 'error' ? ((p.status().error || p.status().reason) === 'port_busy' ? 'port_busy' : 'error') : 'ready';
    const r = String(p.reason || '');
    if (n === 'tokenharbor') return 'no_key';
    if (r.startsWith('binary_not_found')) return 'binary_not_found';
    if (r.startsWith('model_')) return 'no_model';
    return r || 'not_configured';
  };
  const providersView = () => ['tokenharbor', 'claude', 'codex', 'opencode', 'local'].map(n => {
    let p = providers[n];
    try { p = p || createProvider(configFor(n)); } catch { p = { configured: false, reason: 'error' }; }
    const why = whyOf(n, p);
    return { id: n, label: LABELS[n], ready: why === 'ready', why, needsKey: n === 'tokenharbor', active: providers[n] === provider };
  });
  /** The player typed an API key: it is saved to .env and the API source appears (never echoed back). */
  function setKey(key) {
    if (!writeEnvKey(config.root, key)) return false;
    apiKey = key;
    const wasActive = providers.tokenharbor === provider;
    providers.tokenharbor = createProvider(configFor('tokenharbor'));
    if (!names.includes('tokenharbor')) names.push('tokenharbor');
    if (wasActive) provider = ctx.provider = providers.tokenharbor;
    return true;
  }
  /** Switch the active source. Stops a local model that is left (frees its memory), starts the chosen one. */
  function choose(name) {
    const next = providers[name];
    if (!next || !next.configured) return false;
    if (next !== provider) { provider.stop?.(); provider = ctx.provider = next; }
    provider.start?.();
    return true;
  }
  let client = '';
  try { client = readFileSync(config.clientFile, 'utf8'); } catch { /* no client: injection stays off */ }
  const allowedHosts = new Set();

  const server = http.createServer(async (req, res) => {
    try {
      // Only loopback names are accepted as Host. This blocks DNS rebinding.
      if (!allowedHosts.has((req.headers.host ?? '').toLowerCase())) return json(res, 421, { error: 'bad_host' });
      const url = new URL(req.url, 'http://' + req.headers.host);
      const { pathname } = url;
      const head = req.method === 'HEAD';

      if (pathname === '/api/health') {
        if (req.method !== 'GET' && !head) return json(res, 405, { error: 'method_not_allowed' });
        return json(res, 200, {
          ok: true, provider: provider.name, model: provider.model || null,
          configured: provider.configured ? 'yes' : 'no', reason: provider.reason ?? null,
          // loading | ready | error for a local model; ready for a remote one that is configured.
          state: provider.status ? provider.status().state : (provider.configured ? 'ready' : 'off'),
          ...(provider.status ? { loading: provider.status() } : {}),
          reachable: 'not_probed', calls: limits.snapshot(), choices: choices()
        }, head);
      }
      if (pathname === '/api/providers') {
        if (req.method !== 'GET' && !head) return json(res, 405, { error: 'method_not_allowed' });
        return json(res, 200, providersView(), head);
      }
      // Settings: the player picks the source of character replies (API or local model). Loopback and same origin only.
      if (pathname === '/api/provider') {
        if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });
        const origin = req.headers.origin;
        if (origin && origin !== 'http://' + req.headers.host) return json(res, 403, { error: 'forbidden_origin' });
        let v;
        try { v = JSON.parse(String(await readBody(req, 1024))); } catch { return json(res, 400, { error: 'bad_request' }); }
        if (!v || typeof v.name !== 'string' || !choose(v.name)) return json(res, 400, { error: 'unknown_choice', choices: choices() });
        return json(res, 200, { ok: true, provider: provider.name, model: provider.model || null, state: provider.status ? provider.status().state : 'ready', choices: choices() });
      }
      // Settings: one real reply through the whole path for the active source. Counts against the limits.
      if (pathname === '/api/provider/test') {
        if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });
        const origin = req.headers.origin;
        if (origin && origin !== 'http://' + req.headers.host) return json(res, 403, { error: 'forbidden_origin' });
        if (!provider.configured) return json(res, 200, { ok: false, ms: 0, line: '', valid: false, error: 'not_configured' });
        return json(res, 200, await engineTest(ctx));
      }
      // Settings: the player pastes an API key. It goes into .env and is never sent back.
      if (pathname === '/api/engine/key') {
        if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });
        const origin = req.headers.origin;
        if (origin && origin !== 'http://' + req.headers.host) return json(res, 403, { error: 'forbidden_origin' });
        let v;
        try { v = JSON.parse(String(await readBody(req, 1024))); } catch { return json(res, 400, { error: 'bad_request' }); }
        if (!v || v.provider !== 'tokenharbor' || typeof v.key !== 'string' || !KEY_PATTERN.test(v.key)) return json(res, 400, { error: 'bad_key' });
        if (!setKey(v.key)) return json(res, 500, { error: 'not_saved' });
        return json(res, 200, { ok: true, choices: choices() });
      }
      // Dev panel feed (RUIN_DEV=1): recent model calls with prompt and raw answer. Loopback only, like everything here.
      if (pathname === '/api/dev/trace') {
        if (!trace) return json(res, 404, { error: 'not_found' }, head);
        return json(res, 200, { ok: true, provider: provider.name, model: provider.model || null, calls: limits.snapshot(), ...trace.since(Number(url.searchParams.get('since')) || 0) }, head);
      }
      // The browser's verdict on a model call (what WCL.validate accepted, what the engine applied): the label of the dataset line.
      if (pathname === '/api/dataset/verdict') {
        if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });
        if (!dataset) return json(res, 404, { error: 'not_found' });
        const origin = req.headers.origin;
        if (origin && origin !== 'http://' + req.headers.host) return json(res, 403, { error: 'forbidden_origin' });
        let v;
        try { v = JSON.parse(String(await readBody(req, 16384))); } catch { return json(res, 400, { error: 'bad_request' }); }
        if (!v || typeof v.id !== 'string') return json(res, 400, { error: 'bad_request' });
        return json(res, dataset.verdict(v.id, v) ? 200 : 404, { ok: true });
      }
      const isDialogue = pathname === '/api/npc-dialogue';
      if (isDialogue || pathname in ENDPOINTS) {
        if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });
        let body;
        try { body = await readBody(req, isDialogue ? 8192 : 65536); }
        catch { return json(res, 413, isDialogue ? { fallback: true } : { error: 'too_large' }); }
        const headers = new Headers();
        for (const [name, value] of Object.entries(req.headers)) if (typeof value === 'string') headers.set(name, value);
        headers.set('Content-Length', String(body.length));
        const request = new Request(url, { method: 'POST', headers, body });
        const response = isDialogue ? await dialogue(request, ctx) : await wclEndpoint(request, ctx, pathname);
        return send(res, response);
      }
      if (pathname.startsWith('/api/')) return json(res, 404, { error: 'not_found' }, head);
      if (req.method !== 'GET' && !head) {
        res.writeHead(405, { ...BASE_HEADERS, Allow: 'GET, HEAD' });
        return res.end();
      }
      const file = await serveStatic({ root: config.staticDir, pathname, client, injectEnabled: provider.configured });
      res.writeHead(file.status, { ...BASE_HEADERS, ...file.headers });
      res.end(head ? undefined : file.body);
    } catch {
      if (!res.headersSent) res.writeHead(500, BASE_HEADERS);
      res.end();
    }
  });

  return {
    server, limits, config, choose, choices,
    get provider() { return provider; },
    listen(port = config.port) {
      return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, HOST, () => {
          const actual = server.address().port;
          for (const name of ['127.0.0.1', 'localhost']) allowedHosts.add(`${name}:${actual}`);
          provider.start?.();
          resolve(actual);
        });
      });
    },
    close: () => new Promise(resolve => { for (const p of Object.values(providers)) p.stop?.(); server.close(resolve); server.closeAllConnections(); })
  };
}

function openBrowser(url) {
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
    : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  try { spawn(cmd, args, { detached: true, stdio: 'ignore' }).on('error', () => {}).unref(); } catch { /* no browser */ }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = loadConfig();
  const app = createApp(config);
  try {
    const port = await app.listen();
    const url = `http://${HOST}:${port}/`;
    console.log('ruin: ' + summarize(config, app.provider));
    console.log('ruin: listening on ' + url + '  (Ctrl+C stops)');
    if (!config.noOpen) openBrowser(config.dev ? url + '?dev' : url);
  } catch (error) {
    console.error(error.code === 'EADDRINUSE'
      ? `ruin: port ${config.port} is in use. Set RUIN_PORT to another port.` : 'ruin: cannot start: ' + error.message);
    process.exit(1);
  }
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => app.close().then(() => process.exit(0)));
  process.on('exit', () => app.provider.stop?.());
  console.log('ruin: sources ' + JSON.stringify(app.choices?.() ?? []));
  const local = app.provider;
  if (local.name === 'local' && local.configured) {
    console.log('ruin: loading the local model ' + local.model + ' (the game plays scripted text until it is ready)');
    local.start().then(ok => {
      const st = local.status();
      if (ok) console.log(`ruin: local model ready after ${st.seconds}s`);
      else if (st.state === 'error') console.log('ruin: local model failed: ' + st.error + ' (see ruin/logs/llama-server.log)');
    });
  }
}
