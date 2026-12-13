// Browser smoke suite over the Chrome DevTools Protocol. No dependencies.
// Usage: npm run test:browser [-- --keep] ; env CHROME_PATH overrides the browser.
// Prints one line per scenario; screenshots go to tests/browser/out/ (git-ignored).
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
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

let nextPort = Math.floor(Math.random() * 300);
async function session(fn, url = page) {
  const port = 9600 + (nextPort++ % 300);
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
      await js(`window.SKIP_SETUP=true;state.intro=false;document.querySelector('[data-act="language"][data-lang="${lang}"]')?.click()`); await sleep(150);
      await js(`document.querySelector('[data-act="new-game"]').click()`); await sleep(700);
      await js(`document.querySelector('[data-act="skipboot"]')?.click();document.querySelector('#goalCard')?.remove();state.tutorial=6;hideTutorial()`); await sleep(300);
      await js('PRESENCE.speed=20');   // replies in tests come 20x faster than in play
    };
    const type = async text => { for (const ch of text) await send('Input.dispatchKeyEvent', { type: 'char', text: ch }); };
    const press = async (k, code, vk) => { await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }); };
    return await fn({ js, mouse, key, shot, start, errors, type, press });
  } finally { ws?.close(); chrome.kill(); await sleep(300); try { rmSync(profile, { recursive: true, force: true }); } catch {} }
}


// Starts the local server with the stub provider on a free port; returns {url, stop}.
async function startServer(stubText) {
  const port = 9900 + (nextPort++ % 90);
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
  // Two captures of Marek: the stamps rise (NOTED!, then x2) and the archive card tells when, where, who, why and what it may mean.
  async archiveCard({ js, start, shot }) {
    await start('PL');
    await js(`state.ui={booting:false};for(let i=0;i<400&&!(state.chats.adam||[]).length;i++)CLOCK.tick(state);state.activeNpc='adam';openApp('chat');renderApp('chat')`); await sleep(300);   // Marek has written once
    await js(`captureWindow(document.querySelector('#win-chat'))`); await sleep(200);
    await shot('stamp-1-PL');
    await js(`state.minute+=2;captureWindow(document.querySelector('#win-chat'))`); await sleep(200);
    await shot('stamp-2-PL');
    await js(`openApp('archive');renderApp('archive')`); await sleep(400);
    const txt = await js(`(document.querySelector('#win-archive')||document.body).innerText`);
    for (const w of ['Kiedy', 'Gdzie', 'Kto', 'Dlaczego', 'Co znaczy']) if (!txt.includes(w)) throw new Error('archive card misses ' + w);
    await shot('archive-card-PL');
    return 'archive card with context';
  },
  // First run (game-model 14a): Model step (no server: offline only), Name step, Losuj changes the name, then the goal card.
  async onboarding({ js, shot, errors }) {
    await js(`state.intro=false;document.querySelector('[data-act="language"][data-lang="PL"]')?.click()`); await sleep(150);
    await js(`document.querySelector('[data-act="new-game"]').click()`);
    for (let i = 0; i < 30 && !(await js(`!!document.querySelector('#setupModel')`)); i++) await sleep(150);
    const model = await js(`document.querySelector('#setupModel')?.innerText||''`);
    assert(/Model/.test(model) && /npm start/.test(model) && /Offline/.test(model), 'model step: ' + model.slice(0, 120));
    await shot('onboarding-model-PL');
    await js(`document.querySelector('#setupModel [data-setup="next"]').click()`);
    for (let i = 0; i < 30 && !(await js(`!!document.querySelector('#setupName')`)); i++) await sleep(150);
    const before = await js(`document.querySelector('#setupNameInput').value`);
    assert(before === 'Artur', 'default name: ' + before);
    await js(`window.__r=0;Math.random=()=>{window.__r+=0.37;return window.__r%1}`);
    await js(`document.querySelector('#setupName [data-setup="roll"]').click()`);
    const rolled = await js(`document.querySelector('#setupNameInput').value`);
    assert(rolled && rolled !== 'Artur', 'Losuj changed the name: ' + rolled);
    await shot('onboarding-name-PL');
    await js(`document.querySelector('#setupName [data-setup="next"]').click()`);
    let goal = false;
    for (let i = 0; i < 40 && !goal; i++) { goal = await js(`!!document.querySelector('#goalCard')`); if (!goal) { await js(`document.querySelector('[data-act="skipboot"]')?.click()`); await sleep(150); } }
    assert(goal, 'goal card shows');
    assert(await js(`state.playerName`) === rolled && await js(`IT_PROFILE.nick`) === rolled, 'the name is stored');
    return 'model -> name (' + rolled + ') -> goal card';
  },
  // One move each: after sending, the box is read-only with "Czekam na odpowiedź…" until the answer arrives; clicking the active contact keeps the draft.
  async chatTurn({ js, shot, start }) {
    await start('PL');
    await js(`PRESENCE.speed=4;openApp('chat');state.activeNpc='adam';renderApp('chat')`); await sleep(400);
    await js(`$('#chatInput').value='hej, co slychac?';$('#chatInput').dispatchEvent(new Event('input',{bubbles:true}))`);
    if (!await js(`$('#win-chat [data-act="send"]').classList.contains('ready')`)) throw new Error('Send is not highlighted with text');
    await js(`document.querySelector('[data-contact="adam"]').click()`);
    if (await js(`$('#chatInput').value`) !== 'hej, co slychac?') throw new Error('clicking the active contact wiped the draft');
    await js(`$('#win-chat [data-act="send"]').click()`); await sleep(300);
    const r = await js(`({ro:$('#chatInput').readOnly,dis:$('#win-chat [data-act="send"]').disabled,line:$('#chatWait').textContent,second:sendChat?null:0})`);
    if (!r.ro || !r.dis || !/Czekam na odpowied/.test(r.line)) throw new Error('not locked after send: ' + JSON.stringify(r));
    await js(`$('#chatInput').value='drugi';`);
    if (await js(`sendChat()`) !== 'waiting') throw new Error('second send was not refused');
    await shot('chat-turn-PL');
    await js(`PRESENCE.speed=50`);
    for (let i = 0; i < 120 && await js(`chatLocked('adam')`); i++) await sleep(500);
    if (await js(`chatLocked('adam')`)) throw new Error('the reply did not release the lock');
    if (await js(`$('#chatInput').readOnly||$('#chatWait').textContent!==''`)) throw new Error('the box stayed locked after the reply');
  },
  // The real night: "Idź spać" without QUICK_BOOT, a frame every ~120 ms through the shutdown, the CRT and the boot.
  async crtLive({ js, start, shot }) {
    await start('PL');
    await js(`window.QUICK_BOOT=false;document.querySelector('#goalCard button')?.click();state.ui={booting:false};document.querySelector('#nextDayBtn').disabled=false;document.querySelector('#nextDayBtn').click()`);
    for (let i = 0; i < 40; i++) { await shot(`crtlive-${String(i).padStart(2, '0')}`); if (await js(`!!document.querySelector('#daySummary')`)) break; }
    return 'frames in tests/browser/out/crtlive-*';
  },
  // The CRT power animation, frozen at a few moments (the animation is paused with a negative delay), so it can be looked at.
  async crt({ js, start, shot }) {
    await start('PL');
    for (const [cls, dur, stops] of [['crt-off', 0.6, [0.15, 0.33, 0.5]], ['crt-on', 0.8, [0.05, 0.1, 0.3, 0.6]]]) {
      for (const t of stops) {
        await js(`(()=>{const f=document.querySelector('.frame');f.classList.remove('crt-off','crt-on');void f.offsetWidth;f.style.animationDelay='-${t}s';f.style.animationPlayState='paused';f.classList.add('${cls}')})()`);
        await sleep(120); await shot(`crt-${cls}-${Math.round(t * 100)}`);
      }
    }
    await js(`(()=>{const f=document.querySelector('.frame');f.classList.remove('crt-off','crt-on');f.style.animationDelay='';f.style.animationPlayState=''})()`);
    return 'frames in tests/browser/out/crt-*';
  },
  // Tutorial: the card stays outside the chat window, "Skip step" advances one step, virtual typing fills the real input.
  async tutorial({ js, start }) {
    await start('PL');
    await js(`state.tutorial=0;queueTutorial()`); await sleep(300);
    if (!await js(`!$('#tutorialLayer').classList.contains('hidden')`)) throw new Error('tutorial card not shown');
    await js(`openApp('chat');renderApp('chat')`); await sleep(500);
    if (await js('state.tutorial') !== 1) throw new Error('opening the messenger did not advance to step 2');
    const overlap = () => js(`(()=>{let c=$('#tutorialCard').getBoundingClientRect(),w=$('#win-chat').getBoundingClientRect();return c.left<w.right&&c.right>w.left&&c.top<w.bottom&&c.bottom>w.top})()`);
    if (await overlap()) throw new Error('card overlaps the chat window at step 2');
    if (!/Marka/.test(await js(`$('#tutorialCard').textContent`))) throw new Error('card does not name the contact');
    await js(`window.confirm=()=>false`);
    await js(`document.querySelector('[data-tut="end"]').click()`); await sleep(100);
    if (await js('state.tutorial') !== 1) throw new Error('declined confirm still ended the tutorial');
    await js(`document.querySelector('[data-tut="skip"]').click()`); await sleep(150);
    if (await js('state.tutorial') !== 2) throw new Error('skip did not advance exactly one step, now ' + await js('state.tutorial'));
    await sleep(3600);
    const v = await js(`$('#chatInput').value`);
    const want = await js(`HINTS.line(state,state.activeNpc)||'hej, co tam u ciebie?'`);   // EGO's line for the person (14a item 3)
    if (v !== want) throw new Error('virtual typing left: ' + JSON.stringify(v));
    if (await overlap()) throw new Error('card overlaps the chat window at step 3');
    await js(`$('#chatInput').closest('.win').querySelector('[data-act="send"]')?.click()||sendChat()`); await sleep(300);
    if (await js('state.tutorial') !== 3) throw new Error('sending did not complete the typing step');
    await js(`window.confirm=()=>true;document.querySelector('[data-tut="end"]').click()`); await sleep(100);
    if (await js('state.tutorial') !== 6) throw new Error('end did not finish the tutorial');
  },
  // PrtSc tray button, drag over the first message, click a window, Print Screen and Escape.
  async capture({ js, mouse, key, shot, start }) {
    await start('PL');
    await js(`addMessage('adam',B('hej','hey'));addMessage('adam',B('jestes?','you there?'));openApp('chat');renderApp('chat')`); await sleep(5500);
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
  // Settings: one form with a label|control grid, sections in order, no paths, preferences saved.
  async settings({ js, shot, start }) {
    await start('PL');
    await js('settingsScreen()'); await sleep(900);
    const secs = await js(`[...document.querySelectorAll('.ce-settings .set-sec h3')].map(h=>h.textContent)`);
    const want = ['Silnik rozmów', 'Język', 'Rozgrywka', 'Dźwięk', 'Samouczek'];
    if (JSON.stringify(secs) !== JSON.stringify(want)) throw new Error('sections: ' + JSON.stringify(secs));
    const text = await js(`document.querySelector('.ce-settings').innerText`);
    if (/Offline chat|Czat offline|Internet i telefon|ruin.logs|provider/i.test(text)) throw new Error('old text left: ' + text.slice(0, 200));
    if (await js(`!!document.querySelector('#llmSetting')`)) throw new Error('model checkbox still there');
    if (!await js(`getComputedStyle(document.querySelector('.ce-settings .set-grid')).display==='grid'`)) throw new Error('not a grid');
    const groups = await js(`[...document.querySelectorAll('#llmSource optgroup')].map(g=>g.label)`);
    if (!groups.includes('Zalecane')) throw new Error('groups: ' + JSON.stringify(groups));
    await shot('settings');
    await js(`(()=>{for(const [id,v] of [['replySpeed','fast'],['textSize','115'],['egoFx','reduced']]){const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))}})()`);
    const st = await js(`({s:state.replySpeed,t:state.textSize,e:state.egoFx,sp:PRESENCE.speed,v:document.querySelector('.frame').style.getPropertyValue('--text-scale')})`);
    if (st.s !== 'fast' || st.t !== 115 || st.e !== 'reduced' || st.sp !== 20 || st.v !== '1.15') throw new Error('prefs: ' + JSON.stringify(st));
    return 'sections ok, prefs saved';
  },
  // Dev panel (?dev): frame on the left, the Model tab shows the call with its prompt, Engine and World tabs render; capture still works.
  async devPanel({ js, shot, start, type, press, mouse }) {
    await start('PL');
    if (!await js(`document.body.classList.contains('devmode')&&!!document.querySelector('#devPanel')`)) throw new Error('panel not on');
    const geo = await js(`(()=>{const f=document.querySelector('.frame').getBoundingClientRect(),p=document.querySelector('#devPanel').getBoundingClientRect();return {fl:f.left,fr:f.right,pl:p.left,pw:p.width}})()`);
    if (geo.fl < 300 || geo.fr > geo.pl || geo.pw !== 360) throw new Error('layout: ' + JSON.stringify(geo));
    if (!await js(`!!document.querySelector('#pipBoy')&&!!document.querySelector('#lvFlow')`)) throw new Error('debug panels missing');
    await js(`document.querySelector('[data-dv-tab="model"]').click()`);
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
  // Presence: Kate is away on Monday at 19:00, so a message waits; "Czekaj" runs the clock until she is back and she answers.
  async presenceAway({ js, start, type, press, shot }) {
    await start('PL');
    await js(`state.day=3;state.minute=19*60;PRESENCE.tick(state);state.activeNpc='kasia';openApp('chat');renderApp('chat')`); await sleep(300);
    const dot = await js(`document.querySelector('[data-contact="kasia"] .dot').className`);
    if (!/away/.test(dot)) throw new Error('Kate not shown away: ' + dot);
    await js(`document.querySelector('#chatInput').focus()`); await type('kasia, masz chwile?'); await press('Enter', 'Enter', 13);
    await sleep(3000);
    if (await js(`state.chats.kasia.at(-1).who`) !== 'it') throw new Error('away person answered at once');
    for (let i = 0; i < 6 && await js(`PRESENCE.status(state,'kasia')!=='online'`); i++) { await js(`document.querySelector('#waitBtn').click()`); await sleep(100); }
    // Alive screen: unfocused chat flashes its taskbar button and shows the unread count; the typing line is animated.
    await js(`pending.add('kasia');state.activeNpc='kasia';renderApp('chat');presencePaint()`);
    const ty = await js(`(()=>{const t=document.querySelector('#win-chat .typing');return {on:t.classList.contains('on'),dots:!!t.querySelector('.dots i'),anim:getComputedStyle(t.querySelector('.dots i')).animationName,title:document.querySelector('#win-chat .titletext').textContent,small:document.querySelector('[data-contact="kasia"] .ct small').textContent}})()`);
    if (!ty.on || !ty.dots || ty.anim === 'none' || !/pisze/.test(ty.title) || !/pisze/.test(ty.small)) throw new Error('typing indicator not animated: ' + JSON.stringify(ty));
    await shot('presence-typing');
    await js(`pending.delete('kasia');openApp('mail');focusWin('mail');state.unread.kasia=2;presencePaint()`);
    const fl = await js(`(()=>({flash:document.querySelector('[data-task="chat"]').classList.contains('flash'),title:document.querySelector('#win-chat .titletext').textContent}))()`);
    if (!fl.flash || !/^\(\d+\) /.test(fl.title)) throw new Error('unfocused chat does not flash: ' + JSON.stringify(fl));
    await shot('presence-flash');
    await js(`state.unread.kasia=0;focusWin('chat');presencePaint()`);
    for (let i = 0; i < 100 && await js(`state.chats.kasia.at(-1).who!=='npc'`); i++) await sleep(150);
    const last = await js(`(()=>{const m=state.chats.kasia.at(-1);return {who:m.who,at:m.at,text:msgtext(m)}})()`);
    await shot('presence-away');
    if (last.who !== 'npc') throw new Error('no answer after she came back');
    return `answered at ${last.at}: ${last.text.slice(0, 50)}`;
  },
  // Chat header opens the profile; both tabs render; the archive carries the footer; right-click menu lists three entries; no quick replies.
  async chatProfile({ js, start, shot }) {
    await start('PL');
    await js(`state.activeNpc='adam';openApp('chat');renderApp('chat')`); await sleep(500);
    if (await js(`!!document.querySelector('#win-chat .replybox')`)) throw new Error('quick replies still there');
    await js(`document.querySelector('#win-chat .convhead').click()`); await sleep(300);
    if (!await js(`!!document.querySelector('#win-profile .profile')`)) throw new Error('header click did not open the profile');
    await js(`document.querySelector('#win-profile [data-ptab="archive"]').click()`); await sleep(150);
    const txt = await js(`document.querySelector('#win-profile').innerText`);
    if (!/Archiwum IT/.test(txt) || !/nie prawda/.test(txt)) throw new Error('archive tab: ' + txt.slice(0, 200));
    await shot('profile');
    await js(`document.querySelector('#win-chat [data-contact="marta"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:200,clientY:200}))`);
    const n = await js(`document.querySelectorAll('#ctxMenu button').length`);
    if (n !== 4) throw new Error('context menu entries: ' + n);
    await js(`document.getElementById('ctxMenu')?.remove();state.fx=true;state.egoFx='full';focusWin('chat');ego('INTERESTING!')`); await sleep(400);
    const hit = await js(`(()=>{const e=document.querySelector('#ego b').getBoundingClientRect();return ['#win-chat .messages','#win-chat .compose'].some(q=>{const r=document.querySelector(q).getBoundingClientRect();return e.left<r.right&&e.right>r.left&&e.top<r.bottom&&e.bottom>r.top})})()`);
    if (hit) throw new Error('EGO overlay covers the message list or input');
    return 'profile opens, 2 tabs, menu 4 entries';
  },
  // EGO "Zrób to": a hint with a step; one click types the line (visible typing) and sends it through the chat pipeline.
  async egoDoIt({ js, start, shot }) {
    await start('PL');
    await js(`state.ui={booting:false};state.day=1;state.minute=20*60;state.hints={shown:{}};state.settings={autopilot:false};document.querySelector('#egoHint')?.remove();
      let h=null;for(let i=0;i<14&&!(h&&/^okazja:boast/.test(h.id));i++){state.minute=20*60+i*30;h=HINTS.show(state,{chatId:null})}window.__h=h;!!h`);
    await sleep(500);
    const hint = await js(`({id:window.__h&&window.__h.id,npc:window.__h&&window.__h.act&&window.__h.act.npc,type:window.__h&&window.__h.act&&window.__h.act.type,btn:!!document.querySelector('#egoHint .ego-hint-do'),wpisz:!!document.querySelector('#egoHint .ego-hint-type'),label:document.querySelector('#egoHint .ego-hint-do')?.textContent})`);
    if (!hint.btn || hint.label !== 'Zrób to' || !hint.wpisz || hint.type !== 'say') throw new Error('hint without its buttons: ' + JSON.stringify(hint));
    const before = await js(`state.chats['${hint.npc}'].filter(m=>m.who==='it').length`);
    await js(`document.querySelector('#egoHint .ego-hint-do').click()`);
    await sleep(500);
    if (!await js(`document.querySelector('#egoHint .ego-hint-do')?.disabled!==false`)) throw new Error('button not disabled while it runs');
    await shot('ego-doit-typing-PL');
    for (let i = 0; i < 40 && await js(`state.chats['${hint.npc}'].filter(m=>m.who==='it').length`) === before; i++) await sleep(250);
    const line = await js(`state.chats['${hint.npc}'].filter(m=>m.who==='it').at(-1)?.text`);
    if (await js(`state.chats['${hint.npc}'].filter(m=>m.who==='it').length`) !== before + 1) throw new Error('It\'s line did not arrive in the chat');
    await sleep(400);
    if (!await js(`document.querySelector('#win-chat .messages').innerText.includes(${JSON.stringify(String(line).slice(0, 25))})`)) throw new Error('line not shown in the chat window');
    if (!await js(`HINTS.history(state,'pl')[0].items.some(e=>e.done_for_you)`)) throw new Error('history misses done_for_you');
    await shot('ego-doit-PL');
    await js(`document.querySelector('#trayEgo').click()`); await sleep(200);
    const log = await js(`document.querySelector('#egoLog').innerText`);
    if (!/zrobione za ciebie/.test(log)) throw new Error('history popup lacks "zrobione za ciebie"');
    await js(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`);
    return 'Zrób to typed and sent: ' + String(line).slice(0, 40);
  },
  async weekPL(ctx) { return week(ctx, 'PL'); },
  async weekEN(ctx) { return week(ctx, 'US'); },
  // Sky: the wallpaper follows the clock (afternoon, evening, dusk, night); one screenshot per period.
  async sky({ js, shot, start }) {
    await start('PL');
    const seen = [];
    for (const [h, name] of [[15, 'afternoon'], [18, 'evening'], [20, 'dusk'], [23, 'night']]) {
      await js(`state.minute=${h * 60};SKY.paint(state)`); await sleep(2600);
      if (await js('SKY.period(state.minute)') !== name) throw new Error('wrong period at ' + h);
      const bg = await js(`[...document.querySelectorAll('.sky-layer.on')].map(l=>l.style.backgroundImage.length).join()`);
      if (!/^\d{3,}$/.test(bg) || bg.length < 4) throw new Error('no sky layer shown at ' + h + ': ' + bg);
      seen.push(bg);
      await shot('sky-' + h + '00');
    }
    if (new Set(seen).size < 4) throw new Error('sky variants are not distinct');
    return 'four skies';
  }
};

// The whole week through the UI path, in one language: "Czekaj" on the first evening, then "Idź spać" each night (the day summary
// opens), up to the club meeting on day 7 at 18:00; the reckoning ends the week and the time controls switch off.
async function week({ js, shot, start }, lang) {
  await start(lang);
  const day0 = await js('[state.day,state.minute]');
  if (day0[0] !== 0 || day0[1] < 900 || day0[1] > 905) throw new Error('the week does not open on day 0 at 15:00: ' + day0);
  await js(`document.querySelector('#waitBtn').click()`); await sleep(100);
  if (await js('state.minute') <= day0[1]) throw new Error('"Czekaj" did not move the clock');
  await js(`openApp('chat');openApp('mail')`); await sleep(200);
  await js(`document.querySelector('#nextDayBtn').click()`); await sleep(500);
  if (!await js(`state.ui&&state.ui.booting&&document.querySelector('.frame').classList.contains('booting')&&!!document.querySelector('#overlay .power-shutdown')`)) throw new Error('no shutdown screen after "Idź spać"');
  await shot('shutdown-' + lang);
  for (let i = 0; i < 40 && !await js(`!!document.querySelector('#daySummary')`); i++) await sleep(250);
  if (!await js(`!!document.querySelector('#daySummary')`)) throw new Error('the morning does not open with the diary');
  if (await js(`document.querySelectorAll('.win').length`) !== 0) throw new Error('windows left open after the boot');
  if (!await js('state.ui.booting')) throw new Error('booting flag cleared before the diary closed');
  const held = await js('state.minute'); await sleep(3500);
  if (await js('state.minute') !== held) throw new Error('the clock runs behind the open diary');
  await shot('morning-' + lang);
  await js(`document.querySelector('#daySummary [data-ds="ok"]').click()`); await sleep(300);
  if (await js('state.ui.booting')) throw new Error('booting flag not cleared after the diary');
  await shot('fresh-desktop-' + lang);
  await js('window.QUICK_BOOT=true');
  for (let i = 0; i < 12 && !await js('state.over'); i++) {
    await js(`document.querySelector('#daySummary [data-ds="ok"]')?.click();document.querySelector('#nextDayBtn').click()`); await sleep(60);
  }
  const end = await js(`({day:state.day,minute:state.minute,over:state.over,ending:state.ending&&(state.ending.id||state.ending),outcomes:typeof ENDING!=='undefined'?ENDING.OUTCOMES:null,sleepOff:document.querySelector('#nextDayBtn').disabled,waitOff:document.querySelector('#waitBtn').disabled,week:state.events.filter(e=>e.type==='week').length})`);
  if (end.day !== 7 || end.minute !== 1080 || !end.over) throw new Error('the week did not reach the finale: ' + JSON.stringify(end));
  if (end.outcomes && !end.outcomes.includes(end.ending)) throw new Error('outcome not in ENDING.OUTCOMES: ' + JSON.stringify(end));
  if (!end.sleepOff || !end.waitOff) throw new Error('time controls still on after the finale');
  await shot('week-end-' + lang);
  await js(`document.querySelector('#ending')?.remove()`);
  for (const [app, extra] of [['web', "webPage='forum';"], ['web', "webPage='home';"], ['chat', ''], ['mail', ''], ['archive', '']]) {
    await js(`openApp('${app}');${extra}renderApp('${app}')`); await sleep(120);
  }
  await shot('week-' + lang);
  await js(`document.querySelector('#trayEgo').click()`); await sleep(150);
  if (!await js(`!!document.querySelector('#egoLog')`)) throw new Error('the EGO history popup did not open');
  await shot('ego-history-' + lang);
  await js(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`);
  const street = await js('(state.street||[]).length');
  return `ending ${end.ending}, ${end.week} week events, street ${street}`;
}

const only = process.argv.slice(2).filter(a => !a.startsWith('--'));
const jobs = process.argv.includes('--serial') ? 1 : Number((process.argv.find(a => a.startsWith('--jobs=')) || '--jobs=4').slice(7)) || 4;
let failed = 0;
async function runOne(name, fn) {
  const t = Date.now();
  try {
    const server = ['chatModel', 'devPanel'].includes(name) ? await startServer(`SAY adam "${MODEL_LINE}"`) : null;
    let note;
    try { note = await session(async ctx => { const r = await fn({ ...ctx, server }); if (ctx.errors.length) throw new Error('console: ' + ctx.errors.join(' | ')); return r; }, server ? server.url + (name === 'devPanel' ? '?dev' : '') : page); }
    finally { server?.stop(); }
    console.log(`✔ ${name} (${Date.now() - t} ms) ${note ?? ''}`);
  } catch (e) { failed++; console.log(`✖ ${name} (${Date.now() - t} ms) ${e.message}`); }
}
// Scenarios are independent (own Chrome, own profile, own port): run them in a small pool.
const queue = Object.entries(scenarios).filter(([name]) => !only.length || only.includes(name));
const started = Date.now();
await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, async () => { while (queue.length) { const [name, fn] = queue.shift(); await runOne(name, fn); } }));
console.log(`browser: ${Date.now() - started} ms with ${jobs} at once`);
console.log(failed ? `browser: ${failed} failed` : 'browser: all passed');
process.exit(failed ? 1 : 0);
