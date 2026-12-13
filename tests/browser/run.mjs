// Browser smoke suite over the Chrome DevTools Protocol. No dependencies.
// Usage: npm run test:browser [-- --keep] ; env CHROME_PATH overrides the browser.
// Prints one line per scenario; screenshots go to tests/browser/out/ (git-ignored).
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const out = join(root, 'tests/browser/out');
const page = pathToFileURL(join(root, 'prototype/index.html')).href;
const candidates = [process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean);
const chromePath = candidates.find(p => existsSync(p));
if (!chromePath) { console.log('browser suite skipped: no Chrome or Edge found (set CHROME_PATH)'); process.exit(0); }
mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function session(fn) {
  const port = 9600 + Math.floor(Math.random() * 300);
  const profile = mkdtempSync(join(tmpdir(), 'ce-chrome-'));
  const chrome = spawn(chromePath, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
    '--window-size=1366,800', '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
  let ws; const waiting = new Map(); const errors = []; let id = 0;
  try {
    let targets = [];
    for (let i = 0; i < 60 && !targets.length; i++) {
      try { targets = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).filter(t => t.type === 'page'); } catch {}
      if (!targets.length) await sleep(200);
    }
    ws = new WebSocket(targets[0].webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] || m.params.exceptionDetails.text);
    };
    const send = (method, params = {}) => new Promise(r => { const n = ++id; waiting.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
    const js = async expr => {
      const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description?.split('\n')[0]);
      return r.result.result.value;
    };
    const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    const key = (type, k, code) => send('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: code === 'PrintScreen' ? 44 : 27 });
    const shot = async name => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, name + '.png'), Buffer.from(r.result.data, 'base64')); };
    await send('Runtime.enable'); await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 800, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: page }); await sleep(1200);
    await js('localStorage.clear()'); await send('Page.reload'); await sleep(1200);
    const start = async lang => {
      await js(`state.intro=false;document.querySelector('[data-act="language"][data-lang="${lang}"]')?.click()`); await sleep(150);
      await js(`document.querySelector('[data-act="new-game"]').click()`); await sleep(700);
      await js(`document.querySelector('[data-act="skipboot"]')?.click();state.tutorial=6;hideTutorial()`); await sleep(300);
    };
    return await fn({ js, mouse, key, shot, start, errors });
  } finally { ws?.close(); chrome.kill(); await sleep(300); try { rmSync(profile, { recursive: true, force: true }); } catch {} }
}

const scenarios = {
  // PrtSc tray button, drag over the first message, click a window, Print Screen and Escape.
  async capture({ js, mouse, key, shot, start }) {
    await start('PL');
    await js(`openApp('chat');renderApp('chat')`); await sleep(5500);
    const btn = await js(`(()=>{let b=$('#traySnap').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()`);
    await mouse('mousePressed', ...btn); await mouse('mouseReleased', ...btn); await sleep(150);
    if (!await js(`!!document.querySelector('.snip-layer')`)) throw new Error('snip layer did not open');
    const m = await js(`[...document.querySelectorAll('#win-chat .msg')].map(x=>{let b=x.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]})`);
    if (m.length < 2) throw new Error('need two messages, got ' + m.length);
    await mouse('mousePressed', m[0][0] - 20, m[0][1] - 30); await mouse('mouseMoved', m[0][2] + 5, m[0][3] + 3);
    await shot('capture-drag'); await mouse('mouseReleased', m[0][2] + 5, m[0][3] + 3); await sleep(500);
    const a = await js(`(()=>{let a=state.archives[0];return a&&{kind:a.kind,messages:a.messages.length,omitted:a.omitted}})()`);
    if (!a || a.kind !== 'snip' || a.messages !== 1 || a.omitted < 1) throw new Error('crop record wrong: ' + JSON.stringify(a));
    await key('keyUp', 'PrintScreen', 'PrintScreen'); await sleep(100);
    if (!await js(`!!document.querySelector('.snip-layer')`)) throw new Error('Print Screen did not open the layer');
    await key('keyDown', 'Escape', 'Escape'); await sleep(100);
    if (await js(`!!document.querySelector('.snip-layer')`)) throw new Error('Escape did not close the layer');
    return `crop kept 1, omitted ${a.omitted}`;
  },
  // Whole season through the UI path with doubt choices, in one language; checks traces render.
  async seasonPL(ctx) { return season(ctx, 'PL'); },
  async seasonEN(ctx) { return season(ctx, 'US'); }
};

async function season({ js, shot, start }, lang) {
  await start(lang);
  for (const [day, kinds] of await js(`STORY.map(e=>[e.day,e.choices.map(c=>c[2])])`)) {
    await js(`advancePlay(${day})`); await sleep(30);
    const i = kinds.indexOf('doubt');
    if (i >= 0) await js(`state.activeNpc=episode().focus;resolveChoice(${i})`);
  }
  await js(`advancePlay(90)`); await sleep(400);
  const day = await js('state.day'), ending = await js('state.ending');
  if (day !== 90 || !ending) throw new Error(`season did not finish: day ${day}, ending ${ending}`);
  for (const [app, extra] of [['web', "webPage='forum';"], ['web', "webPage='home';"], ['chat', ''], ['mail', ''], ['archive', '']]) {
    await js(`openApp('${app}');${extra}renderApp('${app}')`); await sleep(120);
  }
  await shot('season-' + lang);
  const street = await js('(state.street||[]).length');
  return `ending ${ending}, street ${street}`;
}

const only = process.argv.slice(2).filter(a => !a.startsWith('--'));
let failed = 0;
for (const [name, fn] of Object.entries(scenarios)) {
  if (only.length && !only.includes(name)) continue;
  const t = Date.now();
  try {
    const note = await session(async ctx => { const r = await fn(ctx); if (ctx.errors.length) throw new Error('console: ' + ctx.errors.join(' | ')); return r; });
    console.log(`✔ ${name} (${Date.now() - t} ms) ${note ?? ''}`);
  } catch (e) { failed++; console.log(`✖ ${name} (${Date.now() - t} ms) ${e.message}`); }
}
console.log(failed ? `browser: ${failed} failed` : 'browser: all passed');
process.exit(failed ? 1 : 0);
