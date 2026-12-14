// One Chrome process per browser worker; every scenario gets a disposable browser context.
// Contexts isolate file:// storage and network state. No existing game tab is reused.
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

async function debuggerEndpoint(profile, chrome) {
  const end = Date.now() + 24000;
  while (Date.now() < end) {
    if (chrome.exitCode !== null) throw new Error('Chrome exited during startup (' + chrome.exitCode + ')');
    try {
      const file = await readFile(join(profile, 'DevToolsActivePort'), 'utf8');
      const port = Number(file.split('\n')[0]);
      const path = file.split('\n')[1]?.trim();
      if (port > 0 && path) {
        const response = await fetch(`http://127.0.0.1:${port}/json/version`, {
          signal: AbortSignal.timeout(2000), redirect: 'error'
        });
        const version = await response.json();
        if (version.webSocketDebuggerUrl) return { port, url: version.webSocketDebuggerUrl };
      }
    } catch { /* Chrome may still be writing the port or starting the page. */ }
    await delay(100);
  }
  throw new Error('Chrome did not expose its isolated debugging endpoint within 24 s');
}

function connection(url, onEvent = () => {}) {
  const ws = new WebSocket(url), pending = new Map();
  let serial = 0;
  const disconnected = () => {
    for (const entry of pending.values()) {
      clearTimeout(entry.timer);
      entry.reject(new Error('Chrome disconnected'));
    }
    pending.clear();
  };
  ws.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const entry = pending.get(message.id);
      clearTimeout(entry.timer);
      pending.delete(message.id);
      if (message.error) entry.reject(new Error(message.error.message));
      else entry.resolve(message);
    } else if (message.method) onEvent(message);
  };
  const opened = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Chrome WebSocket did not open')), 12000);
    ws.onopen = () => { clearTimeout(timer); resolve(); };
    ws.onclose = () => { clearTimeout(timer); disconnected(); reject(new Error('Chrome WebSocket closed')); };
    ws.onerror = () => { clearTimeout(timer); disconnected(); reject(new Error('Chrome WebSocket connection failed')); };
  });
  const send = (method, params = {}) => {
    const id = ++serial;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error('Chrome timed out at ' + method));
      }, 45000);
      pending.set(id, {
        resolve: value => { clearTimeout(timer); resolve(value); },
        reject: error => { clearTimeout(timer); reject(error); },
        timer
      });
      if (ws.readyState !== WebSocket.OPEN) {
        clearTimeout(timer);
        pending.delete(id);
        reject(new Error('Chrome disconnected before ' + method));
        return;
      }
      try { ws.send(JSON.stringify({ id, method, params })); }
      catch (error) {
        clearTimeout(timer);
        pending.delete(id);
        reject(error);
      }
    });
  };
  return { ws, opened, send, close: () => { disconnected(); ws.close(); } };
}

async function pageWebSocket(port, targetId, child) {
  const end = Date.now() + 20000;
  while (Date.now() < end) {
    if (child.exitCode !== null) throw new Error('Chrome exited before the test page was created');
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`, {
        signal: AbortSignal.timeout(2000), redirect: 'error'
      });
      const target = (await response.json()).find(t => t.id === targetId && t.type === 'page');
      if (target?.webSocketDebuggerUrl) return target.webSocketDebuggerUrl;
    } catch { /* The new page target may not be visible yet. */ }
    await delay(80);
  }
  throw new Error('Chrome did not create an isolated page target within 20 s');
}

async function withPage(url, run, { offline = true, consoleErrors = false } = {}) {
  const errors = [];
  const page = connection(url, message => {
    if (message.method === 'Page.loadEventFired') page.load?.();
    if (message.method === 'Runtime.exceptionThrown')
      errors.push(message.params.exceptionDetails.exception?.description?.split('\n')[0] || message.params.exceptionDetails.text);
    if (consoleErrors && message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error')
      errors.push('console.error: ' + message.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 200));
    if (offline && message.method === 'Network.requestWillBeSent' && /^https?:/.test(message.params.request.url))
      errors.push('External HTTP attempt from offline game');
    if (offline && message.method === 'Network.webSocketCreated') errors.push('WebSocket attempt from offline game');
  });
  try {
    await page.opened;
    const send = page.send;
    const navigate = async url => {
      const loaded = new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Chrome timed out at page load')), 30000);
        page.load = () => { clearTimeout(timer); resolve(); };
      });
      try {
        const [result] = await Promise.all([url ? send('Page.navigate', { url }) : send('Page.reload'), loaded]);
        if (result.result.errorText) throw new Error(result.result.errorText);
      } finally { page.load = null; }
    };
    const value = await run({ errors, send, navigate });
    if (offline && errors.some(x => x.includes('attempt from offline game'))) throw new Error(errors.join(' | '));
    return value;
  } finally {
    page.close();
  }
}

export async function withTestBrowser(chromePath, run, defaults = {}) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), 'out', 'profiles');
  await mkdir(root, { recursive: true });
  const profile = await mkdtemp(join(root, 'ce-chrome-'));
  const child = spawn(chromePath, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile,
    '--window-size=1366,800', '--no-first-run', '--no-default-browser-check', 'about:blank'],
    { stdio: 'ignore', windowsHide: true, env: { ...process.env, TMP: profile, TEMP: profile, TMPDIR: profile } });
  const exited = new Promise(resolve => {
    child.once('error', resolve);
    child.once('exit', resolve);
  });
  let browser;
  try {
    const endpoint = await Promise.race([
      debuggerEndpoint(profile, child),
      exited.then(error => { throw error instanceof Error ? error : new Error('Chrome exited before connect'); })
    ]);
    browser = connection(endpoint.url);
    await browser.opened;
    const api = {
      async withTestPage(pageRun, options = {}) {
        let contextId;
        try {
          const created = await browser.send('Target.createBrowserContext', { disposeOnDetach: true });
          contextId = created.result.browserContextId;
          const target = await browser.send('Target.createTarget', { url: 'about:blank', browserContextId: contextId });
          const socketUrl = await pageWebSocket(endpoint.port, target.result.targetId, child);
          return await withPage(socketUrl, pageRun, { ...defaults, ...options });
        } finally {
          if (contextId) await browser.send('Target.disposeBrowserContext', { browserContextId: contextId }).catch(() => {});
        }
      }
    };
    return await run(api);
  } finally {
    if (browser) {
      await browser.send('Browser.close').catch(() => {});
      browser.close();
    }
    await Promise.race([exited, delay(1200, null, { ref: false })]);
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await exited;
    if (dirname(profile) === root && await realpath(profile) === profile) {
      await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
        .catch(error => console.warn('Chrome profile cleanup failed', error.code));
    }
  }
}

// Compatibility helper for one-off callers such as the QA tour.
export async function withTestPage(chromePath, run, options = {}) {
  return withTestBrowser(chromePath, browser => browser.withTestPage(run, options), options);
}
