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
  const provider = createProvider(config);
  const limits = createLimits({ perDay: config.callLimitDay, total: config.callLimitTotal });
  const log = createLogger({ dir: config.logDir, logWcl: config.logWcl });
  const trace = config.dev ? createTrace() : null;
  const dataset = config.dataset ? createDataset({ dir: config.datasetDir }) : null;
  const ctx = { provider, limits, log, timeoutMs: config.timeoutMs, trace, dataset };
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
          reachable: 'not_probed', calls: limits.snapshot()
        }, head);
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
    server, provider, limits, config,
    listen(port = config.port) {
      return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, HOST, () => {
          const actual = server.address().port;
          for (const name of ['127.0.0.1', 'localhost']) allowedHosts.add(`${name}:${actual}`);
          resolve(actual);
        });
      });
    },
    close: () => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); })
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
}
