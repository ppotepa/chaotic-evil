// Browser smoke suite over the Chrome DevTools Protocol. No dependencies.
// Usage: npm run test:browser [-- --keep] ; env CHROME_PATH overrides the browser.
// Prints one line per scenario; screenshots go to tests/browser/out/ (git-ignored).
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

async function session(fn, url = page) {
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
    await send('Page.navigate', { url }); await sleep(1200);
    await js('localStorage.clear()'); await send('Page.reload'); await sleep(1200);
    const start = async lang => {
      await js(`state.intro=false;document.querySelector('[data-act="language"][data-lang="${lang}"]')?.click()`); await sleep(150);
      await js(`document.querySelector('[data-act="new-game"]').click()`); await sleep(700);
      await js(`document.querySelector('[data-act="skipboot"]')?.click();state.tutorial=6;hideTutorial()`); await sleep(300);
      await js('PRESENCE.speed=20');   // replies in tests come 20x faster than in play
    };
    const type = async text => { for (const ch of text) await send('Input.dispatchKeyEvent', { type: 'char', text: ch }); };
    const press = async (k, code, vk) => { await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }); };
    return await fn({ js, mouse, key, shot, start, errors, type, press });
  } finally { ws?.close(); chrome.kill(); await sleep(300); try { rmSync(profile, { recursive: true, force: true }); } catch {} }
}


// Starts the local server with the stub provider on a free port; returns {url, stop}.
async function startServer(stubText) {
  const port = 9900 + Math.floor(Math.random() * 90);
  const logDir = mkdtempSync(join(tmpdir(), 'ce-logs-'));
  const child = spawn(process.execPath, [join(root, 'ruin/server.mjs')], {
    cwd: root, stdio: 'ignore',
    env: { ...process.env, RUIN_LLM: LIVE || 'stub', RUIN_STUB_TEXT: stubText, RUIN_PORT: String(port), RUIN_NO_OPEN: '1', RUIN_DEV: '1', RUIN_DATASET_DIR: join(logDir, 'dataset'), RUIN_LOG: logDir, TOKENHARBOR_API_KEY: '' }
  });
  const url = `http://127.0.0.1:${port}/`;
  for (let i = 0; i < 50; i++) { try { if ((await fetch(url + 'api/health')).ok) break; } catch {} await sleep(150); }
  return { url, dataset: join(logDir, 'dataset'), stop: () => { child.kill(); try { rmSync(logDir, { recursive: true, force: true }); } catch {} } };
}
// RUIN_BROWSER_LLM=opencode|tokenharbor|claude|codex runs chatModel against a real provider (one or two real calls).
const LIVE = process.env.RUIN_BROWSER_LLM || '';
const MODEL_LINE = 'no czesc, wlasnie wrocilem z miasta';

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
  // Through the local server with a stub model: opt in under Settings, type to Mark, the reply is the model's line.
  // The model is on by default (no Settings click); the call and its verdict land in the dataset.
  async chatModel({ js, shot, start, type, press, server }) {
    await start('PL');
    let st = {};
    for (let i = 0; i < 30 && !st.enabled; i++) { st = await js('LLM.status()'); if (!st.enabled) await sleep(100); }
    if (!st.available || !st.enabled) throw new Error('model not on by default: ' + JSON.stringify(st));
    await js(`state.activeNpc='adam';openApp('chat');renderApp('chat')`); await sleep(5200);
    await js(`document.querySelector('#chatInput').focus()`);
    await type(process.env.RUIN_BROWSER_MSG || 'hej, co tam u ciebie?'); await press('Enter', 'Enter', 13);   // RUIN_BROWSER_MSG: try your own line live
    await sleep(300);
    if (await js(`state.chats.adam.at(-1).who`) !== 'it' || await js(`pending.has('adam')`)) throw new Error('answered or typing at once (no notice delay)');
    for (let i = 0; i < 200 && await js(`state.chats.adam.at(-1).who!=='npc'`); i++) await sleep(150);
    const last = await js(`(()=>{const m=state.chats.adam.at(-1);return {who:m.who,text:msgtext(m)}})()`);
    await shot('chat-model');
    const llm = await js('LLM.status()');
    await sleep(400);
    const rows = readdirSync(server.dataset).filter(f => f.endsWith('.jsonl')).flatMap(f => readFileSync(join(server.dataset, f), 'utf8').trim().split('\n')).map(l => JSON.parse(l));
    const call = rows.find(r => r.type === 'call' && r.task === 'reply'), verdict = call && rows.find(r => r.type === 'verdict' && r.id === call.id);
    if (!call || !verdict || !verdict.applied.includes('SAY')) throw new Error('dataset: ' + JSON.stringify(rows).slice(0, 300));
    if (LIVE) { if (last.who !== 'npc' || llm.calls < 1 || llm.lastError) throw new Error('live reply failed: ' + JSON.stringify({ last, llm })); return `live ${LIVE}: "${last.text}" (calls ${llm.calls}, fallbacks ${llm.fallbacks}, dataset ${rows.length} lines)`; }
    if (last.who !== 'npc' || last.text !== MODEL_LINE) throw new Error('reply not from the model: ' + JSON.stringify(last) + ' ' + JSON.stringify(await js('LLM.status()')));
    return `reply: ${last.text} · dataset ${rows.length} lines`;
  },
  // Dev panel (?dev): frame on the left, the Model tab shows the call with its prompt, Engine and World tabs render; capture still works.
  async devPanel({ js, shot, start, type, press, mouse }) {
    await start('PL');
    if (!await js(`document.body.classList.contains('devmode')&&!!document.querySelector('#devPanel')`)) throw new Error('panel not on');
    const geo = await js(`(()=>{const f=document.querySelector('.frame').getBoundingClientRect(),p=document.querySelector('#devPanel').getBoundingClientRect();return {fl:f.left,fr:f.right,pl:p.left,pw:p.width}})()`);
    if (geo.fl > 20 || geo.fr > geo.pl || geo.pw < 400) throw new Error('layout: ' + JSON.stringify(geo));
    await js(`LLM.enable(true)`); await js(`state.activeNpc='adam';openApp('chat');renderApp('chat')`); await sleep(5200);
    await js(`document.querySelector('#chatInput').focus()`); await type('hej marek'); await press('Enter', 'Enter', 13);
    for (let i = 0; i < 200 && await js(`state.chats.adam.at(-1).who!=='npc'`); i++) await sleep(150);
    await sleep(1800);
    await js(`document.querySelector('#dvBody details')?.setAttribute('open','')`); await sleep(100);
    const body = await js(`document.querySelector('#dvBody').innerText`);
    if (!/reply/.test(body) || !/prompt · system/.test(body) || !/model answer/.test(body)) throw new Error('model tab: ' + body.slice(0, 300));
    await shot('devpanel-model');
    for (const t of ['engine', 'world', 'server']) { await js(`document.querySelector('[data-dv-tab="${t}"]').click()`); await sleep(150); }
    await js(`document.querySelector('[data-dv-tab="engine"]').click()`); await sleep(150);
    if (!/ops applied \((\d+)\)/.test(await js(`document.querySelector('#dvBody').innerText`))) throw new Error('engine tab empty');
    await shot('devpanel-engine');
    const btn = await js(`(()=>{let b=$('#traySnap').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()`);
    await mouse('mousePressed', ...btn); await mouse('mouseReleased', ...btn); await sleep(150);
    const m = await js(`[...document.querySelectorAll('#win-chat .msg')].map(x=>{let b=x.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]})`);
    const l = m.at(-1); await mouse('mousePressed', l[0] - 10, l[1] - 6); await mouse('mouseMoved', l[2] + 4, l[3] + 3); await mouse('mouseReleased', l[2] + 4, l[3] + 3); await sleep(400);
    const a = await js(`(()=>{let a=state.archives[0];return a&&{kind:a.kind,messages:a.messages.length}})()`);
    if (!a || a.kind !== 'snip' || a.messages < 1) throw new Error('capture in dev layout: ' + JSON.stringify(a));
    return `frame ${Math.round(geo.fr)}px, panel ${Math.round(geo.pw)}px, capture ok`;
  },
  // Presence: Kate is away on Monday at 19:00, so a message waits; the "+1 hour" time control brings her back and she answers.
  async presenceAway({ js, start, type, press, shot }) {
    await start('PL');
    await js(`state.day=3;state.minute=19*60;PRESENCE.tick(state);state.activeNpc='kasia';openApp('chat');renderApp('chat')`); await sleep(300);
    const dot = await js(`document.querySelector('[data-contact="kasia"] .dot').className`);
    if (!/away/.test(dot)) throw new Error('Kate not shown away: ' + dot);
    await js(`document.querySelector('#chatInput').focus()`); await type('kasia, masz chwile?'); await press('Enter', 'Enter', 13);
    await sleep(3000);
    if (await js(`state.chats.kasia.at(-1).who`) !== 'it') throw new Error('away person answered at once');
    await js(`toggleTimeMenu()`); await sleep(100);
    await js(`document.querySelector('[data-act="time-wait"][data-min="60"]').click()`);
    for (let i = 0; i < 100 && await js(`state.chats.kasia.at(-1).who!=='npc'`); i++) await sleep(150);
    const last = await js(`(()=>{const m=state.chats.kasia.at(-1);return {who:m.who,at:m.at,text:msgtext(m)}})()`);
    await shot('presence-away');
    if (last.who !== 'npc') throw new Error('no answer after she came back');
    return `answered at ${last.at}: ${last.text.slice(0, 50)}`;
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
    const server = ['chatModel', 'devPanel'].includes(name) ? await startServer(`SAY adam "${MODEL_LINE}"`) : null;
    let note;
    try { note = await session(async ctx => { const r = await fn({ ...ctx, server }); if (ctx.errors.length) throw new Error('console: ' + ctx.errors.join(' | ')); return r; }, server ? server.url + (name === 'devPanel' ? '?dev' : '') : page); }
    finally { server?.stop(); }
    console.log(`✔ ${name} (${Date.now() - t} ms) ${note ?? ''}`);
  } catch (e) { failed++; console.log(`✖ ${name} (${Date.now() - t} ms) ${e.message}`); }
}
console.log(failed ? `browser: ${failed} failed` : 'browser: all passed');
process.exit(failed ? 1 : 0);
