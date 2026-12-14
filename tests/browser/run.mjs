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
  let ws; const waiting = new Map(); const errors = []; let id = 0, onLoad = null;
  try {
    let targets = [];
    for (let i = 0; i < 60 && !targets.length; i++) {
      try { targets = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).filter(t => t.type === 'page'); } catch {}
      if (!targets.length) await sleep(200);   // the browser is starting: nothing announces it
    }
    ws = new WebSocket(targets[0].webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    ws.onmessage = ev => {
      const m = JSON.parse(ev.data);
      if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
      if (m.method === 'Page.loadEventFired' && onLoad) onLoad();
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] || m.params.exceptionDetails.text);
    };
    const send = (method, params = {}) => new Promise(r => { const n = ++id; waiting.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
    const evaluate = async expr => {
      const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description?.split('\n')[0]);
      return r.result.result.value;
    };
    // since: how many bus events the page had seen when the last js() began; waitFor looks at the events after it, so what an act
    // announced at once is not missed, and moves it on to the event it found.
    let since = 0;
    const js = async expr => {
      since = (await send('Runtime.evaluate', { expression: 'globalThis.TEST_HOOK?TEST_HOOK.n:0', returnByValue: true })).result?.result?.value || 0;
      return evaluate(expr);
    };
    // waitFor(kind, predicate?, timeout?): resolves with the data of the next BUS event of that kind in the page for which the predicate (the
    // source of an expression on `d`, the event's data) is true; rejects after the timeout. The page side is TEST_HOOK (shell/page.js).
    const waitFor = async (kind, pred = null, timeout = 10000) => {
      const r = await evaluate(`TEST_HOOK.waitFor(${JSON.stringify(kind)},${JSON.stringify(pred)},${timeout},${since})`);
      since = r.n;
      return r.data;
    };
    // step(beats): game time by hand. The real driver is stopped (PULSE.stop) and each beat is one PULSE.step, so a test does not wait for seconds.
    const step = beats => evaluate(`(()=>{PULSE.stop();for(let i=0;i<${beats};i++)PULSE.step();PULSE.resume();return state.minute})()`);
    // settle(expr, kind, pred?, timeout?): resolves when the expression is true; between looks it waits for an event of that kind, so it
    // is a wait on the bus with the state as the check (a test that arrives late still sees what already happened).
    const settle = async (expr, kind, pred = null, timeout = 12000) => {
      const end = Date.now() + timeout;
      while (!await js(expr)) {
        if (Date.now() > end) throw new Error('timeout: ' + expr);
        await waitFor(kind, pred, Math.min(2000, Math.max(250, end - Date.now()))).catch(() => {});   // the event ends the wait; the cap only guards a kind I guessed wrong
      }
    };
    // offered(id): EGO's balloon showed the hint with this id (hint.offered), now or earlier today.
    const offered = (id, timeout = 12000) => settle(`!!(state.hints&&state.hints.shown&&state.hints.shown[${JSON.stringify(id)}]!==undefined)`, 'hint.offered', `d.id===${JSON.stringify(id)}`, timeout);
    const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    const key = (type, k, code) => send('Input.dispatchKeyEvent', { type, key: k, code, windowsVirtualKeyCode: code === 'PrintScreen' ? 44 : 27 });
    const shot = async name => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, name + '.png'), Buffer.from(r.result.data, 'base64')); };
    await send('Runtime.enable'); await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 800, deviceScaleFactor: 1, mobile: false });
    const loaded = () => new Promise(r => { onLoad = r; });
    const ready = async () => { await loaded(); await settle(`OS.dialog.isOpen('menu')`, 'dialog.opened', 'd.id==="menu"'); };
    await send('Page.navigate', { url }); await ready();
    await js('localStorage.clear()'); const again = ready(); await send('Page.reload'); await again;
    const start = async lang => {
      await js(`window.SKIP_SETUP=true;state.intro=false;document.querySelector('[data-act="language"][data-lang="${lang}"]')?.click()`);
      await js(`document.querySelector('[data-act="new-game"]').click()`); await settle(`OS.dialog.isOpen('goalCard')`, 'dialog.opened', 'd.id==="goalCard"');
      await js(`document.querySelector('[data-act="skipboot"]')?.click();document.querySelector('#goalCard')?.remove();state.tutorial=6;hideTutorial()`); await settle(`!OS.dialog.isOpen('goalCard')`, 'dialog.closed', 'd.id==="goalCard"');
      await js('PRESENCE.speed=20');   // replies in tests come 20x faster than in play
    };
    const type = async text => { for (const ch of text) await send('Input.dispatchKeyEvent', { type: 'char', text: ch }); };
    const press = async (k, code, vk) => { await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code, windowsVirtualKeyCode: vk }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }); };
    return await fn({ js, mouse, key, shot, start, errors, type, press, waitFor, step, settle, offered });
  } finally { ws?.close(); chrome.kill(); await sleep(300); /* the browser is leaving: the profile folder is free when it is gone */ try { rmSync(profile, { recursive: true, force: true }); } catch {} }
}


// Starts the local server with the stub provider on a free port; returns {url, stop}.
async function startServer(stubText, delayMs = 0) {
  const port = 9900 + (nextPort++ % 90);
  const logDir = mkdtempSync(join(tmpdir(), 'ce-logs-'));
  const child = spawn(process.execPath, [join(root, 'ruin/server.mjs')], {
    cwd: root, stdio: 'ignore',
    env: { ...process.env, RUIN_LLM: LIVE || 'stub', RUIN_STUB_TEXT: stubText, RUIN_STUB_DELAY_MS: String(delayMs), RUIN_PORT: String(port), RUIN_NO_OPEN: '1', RUIN_DEV: '1', RUIN_DATASET_DIR: join(logDir, 'dataset'), RUIN_LOG: logDir, TOKENHARBOR_API_KEY: '' }
  });
  const url = `http://127.0.0.1:${port}/`;
  for (let i = 0; i < 50; i++) { try { if ((await fetch(url + 'api/health')).ok) break; } catch {} await sleep(150); }
  return { url, dataset: join(logDir, 'dataset'), stop: () => { child.kill(); try { rmSync(logDir, { recursive: true, force: true }); } catch {} } };
}
// RUIN_BROWSER_LLM=opencode|tokenharbor|claude|codex runs chatModel against a real provider (one or two real calls).
const LIVE = process.env.RUIN_BROWSER_LLM || '';
const MODEL_LINE = 'no czesc, wlasnie wrocilem z miasta';
// Marek's opener (15:01, the first line of the game): a line typed before it would not lock the box
const OPENER = "(state.chats.adam||[]).some(m=>m.week==='d0_adam_hi')";

const scenarios = {
  // Two captures of Marek: the stamps rise (NOTED!, then x2) and the archive card tells when, where, who, why and what it may mean.
  async archiveCard({ js, start, shot, waitFor, settle, step }) {
    await start('PL');
    await js(`state.ui={booting:false};for(let i=0;i<400&&!(state.chats.adam||[]).length;i++)CLOCK.tick(state);state.activeNpc='adam';OS.open('chat');OS.refresh('chat')`); await waitFor('window.visible', 'd.app==="chat"');   // Marek has written once
    await js(`OS.capture({window:'chat'})`); await sleep(200);   // a real animation is photographed: the stamp pops in the first fraction of a second
    await shot('stamp-1-PL');
    await js(`state.minute+=2;OS.capture({window:'chat'})`); await sleep(200);   // the second stamp, photographed while it rises
    await shot('stamp-2-PL');
    await js(`OS.open('archive');OS.refresh('archive')`); await waitFor('window.visible', 'd.app==="archive"');
    const txt = await js(`(document.querySelector('#win-archive')||document.body).innerText`);
    for (const w of ['Kiedy', 'Gdzie', 'Kto', 'Dlaczego', 'Co znaczy']) if (!txt.includes(w)) throw new Error('archive card misses ' + w);
    await shot('archive-card-PL');
    return 'archive card with context';
  },
  // First run (game-model 14a): Model step (no server: offline only), Name step, Losuj changes the name, then the goal card.
  async onboarding({ js, shot, errors, waitFor, settle, step }) {
    await js(`state.intro=false;document.querySelector('[data-act="language"][data-lang="PL"]')?.click()`);
    await js(`document.querySelector('[data-act="new-game"]').click()`);
    await settle(`!!document.querySelector('#setupModel')`, 'dialog.opened', 'd.id==="setup"');
    const model = await js(`document.querySelector('#setupModel')?.innerText||''`);
    assert(/Model/.test(model) && /npm start/.test(model) && /Offline/.test(model), 'model step: ' + model.slice(0, 120));
    await shot('onboarding-model-PL');
    await js(`document.querySelector('#setupModel [data-setup="next"]').click()`);
    await settle(`!!document.querySelector('#setupName')`, 'dialog.opened', 'd.id==="name"');
    const before = await js(`document.querySelector('#setupNameInput').value`);
    assert(before === 'Artur', 'default name: ' + before);
    await js(`window.__r=0;Math.random=()=>{window.__r+=0.37;return window.__r%1}`);
    await js(`document.querySelector('#setupName [data-setup="roll"]').click()`);
    const rolled = await js(`document.querySelector('#setupNameInput').value`);
    assert(rolled && rolled !== 'Artur', 'Losuj changed the name: ' + rolled);
    await shot('onboarding-name-PL');
    await js(`document.querySelector('#setupName [data-setup="next"]').click()`);
    await settle(`(document.querySelector('[data-act="skipboot"]')?.click(),!!document.querySelector('#goalCard'))`, 'dialog.opened', 'd.id==="goalCard"');
    assert(await js(`state.playerName`) === rolled && await js(`IT_PROFILE.nick`) === rolled, 'the name is stored');
    return 'model -> name (' + rolled + ') -> goal card';
  },
  // One move each: after sending, the box is read-only with "Czekam na odpowiedź…" until the answer arrives; clicking the active contact keeps the draft.
  async chatTurn({ js, shot, start, waitFor, settle, step }) {
    await start('PL');
    await js(`PRESENCE.speed=4;OS.open('chat');state.activeNpc='adam';OS.refresh('chat')`); await waitFor('window.visible', 'd.app==="chat"');
    // Marek's opener (d0_adam_hi, 15:01) lands first; a line typed before it would not lock the box
    await settle(`(state.chats.adam||[]).some(m=>m.week==='d0_adam_hi')`, 'line.added', 'd.chat==="adam"&&d.who==="npc"', 20000).catch(() => { throw new Error('the opener never came'); });
    // the opener is on screen in the open messenger: it is seen after the dwell (two beats), by no other call
    await settle(`state.chats.adam.find(m=>m.week==='d0_adam_hi').seenAt!==null`, 'line.seen', 'd.chat==="adam"', 8000).catch(() => { throw new Error('the opener was never seen in the open chat'); });
    await js(`$('#chatInput').value='hej, co slychac?';$('#chatInput').dispatchEvent(new Event('input',{bubbles:true}))`);
    if (!await js(`$('#win-chat [data-act="send"]').classList.contains('ready')`)) throw new Error('Send is not highlighted with text');
    await js(`document.querySelector('[data-contact="adam"]').click()`);
    if (await js(`$('#chatInput').value`) !== 'hej, co slychac?') throw new Error('clicking the active contact wiped the draft');
    await js(`$('#win-chat [data-act="send"]').click()`); await waitFor('player.sent', 'd.chat==="adam"');
    const r = await js(`({ro:$('#chatInput').readOnly,dis:$('#win-chat [data-act="send"]').disabled,line:$('#chatWait').textContent,second:sendChat?null:0})`);
    if (!r.ro || !r.dis || !/Czekam na odpowied/.test(r.line)) throw new Error('not locked after send: ' + JSON.stringify(r));
    await js(`$('#chatInput').value='drugi';`);
    if (await js(`sendChat()`) !== 'waiting') throw new Error('second send was not refused');
    await shot('chat-turn-PL');
    await js(`PRESENCE.speed=50`);
    await settle(`!chatLocked('adam')`, 'line.added', 'd.chat==="adam"&&d.who==="npc"', 60000).catch(() => {});
    if (await js(`chatLocked('adam')`)) throw new Error('the reply did not release the lock');
    if (await js(`$('#chatInput').readOnly||$('#chatWait').textContent!==''`)) throw new Error('the box stayed locked after the reply');
  },
  // A message arrives while the messenger is closed (docs/game-model.md 14b items 11, 14): EGO offers "read", "Zrób to" opens that chat and lights the new
  // lines, and the next offer (a line to send) comes only after line.seen.
  async readFirst({ js, start, shot, waitFor, settle, step }) {
    await start('PL');
    await js(`state.ui={booting:false};state.day=1;state.minute=17*60;state.hints={shown:{}};state.settings={autopilot:false};document.querySelector('#egoHint')?.remove();
      for(const l of Object.values(state.chats))for(const m of l)if(m.seenAt===null)m.seenAt={day:0,minute:0};OS.close('chat')`);
    await js(`TALK.add(state,{chat:'ania',who:'npc',at:'17:00',day:1,pair:['hej, masz chwilę?','hey, got a minute?'],source:'agenda'});HINTS.show(state,{chatId:null})`);
    await waitFor('hint.offered', 'd.id.startsWith("czytaj:ania")');
    const txt = await js(`document.querySelector('#egoHint')?.innerText||''`);
    if (!/Ania/.test(txt) || !/Przeczytaj/.test(txt) || !/Zrób to/.test(txt)) throw new Error('the read offer: ' + txt);
    if (await js(`state.chats.ania.at(-1).seenAt!==null`)) throw new Error('the line was seen while the messenger was closed');
    await shot('read-first-offer-PL');
    await js(`document.querySelector('#egoHint .ego-hint-do').click()`);
    await waitFor('window.visible', 'd.app==="chat"&&d.what==="ania"');
    await waitFor('highlight.done', 'd.name==="chat.new"', 8000);   // the new lines are lit
    // the line is seen after the dwell, which may end before or after the highlight finished: ask the log, not the order of events
    await settle(`BUS.log(state,{kind:'line.seen'}).some(e=>e.data.chat==='ania')`, 'line.seen', 'd.chat==="ania"', 15000);
    // the next offer comes after line.seen: every offer before it is a "read", at least one comes after it
    await settle(`(()=>{const r=BUS.log(state,{kind:'hint.offered'}).find(e=>/^czytaj:ania/.test(e.data.id)),s=BUS.log(state,{kind:'line.seen'}).find(e=>e.data.chat==='ania'&&e.seq>r.seq);return !!s&&BUS.log(state,{kind:'hint.offered'}).some(e=>e.seq>s.seq)})()`, 'hint.offered', null, 20000);
    const order = await js(`(()=>{const r=BUS.log(state,{kind:'hint.offered'}).find(e=>/^czytaj:ania/.test(e.data.id)),s=BUS.log(state,{kind:'line.seen'}).find(e=>e.data.chat==='ania'&&e.seq>r.seq);return {seen:s.seq,early:BUS.log(state,{kind:'hint.offered'}).filter(e=>e.seq<s.seq&&!/^czytaj:/.test(e.data.id)).map(e=>e.data.id),taken:BUS.log(state,{kind:'hint.taken'}).some(e=>/^czytaj:ania/.test(e.data.id))}})()`);
    if (order.early.length) throw new Error('a step was offered before line.seen: ' + JSON.stringify(order));
    if (!order.taken) throw new Error('"Zrób to" did not finish the reading: ' + JSON.stringify(order));
    await shot('read-first-next-PL');
    return 'read offered, chat opened and lit, next offer after line.seen';
  },
  // The real night: "Idź spać" without QUICK_BOOT, a frame every ~120 ms through the shutdown, the CRT and the boot.
  async crtLive({ js, start, shot, waitFor, settle, step }) {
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
        await sleep(120); await shot(`crt-${cls}-${Math.round(t * 100)}`);   // the animation is paused at a moment and photographed: the page needs a frame to paint it
      }
    }
    await js(`(()=>{const f=document.querySelector('.frame');f.classList.remove('crt-off','crt-on');f.style.animationDelay='';f.style.animationPlayState=''})()`);
    return 'frames in tests/browser/out/crt-*';
  },
  // The guided first evening (director-review 4, 5): EGO's balloon leads seven steps, the target is lit, the clock waits for each act of the player.
  async guidedEvening({ js, mouse, shot, errors, waitFor, step, settle, offered }) {
    const text = () => js(`document.querySelector('#egoHint')?.innerText||''`);
    const lit = () => js(`(()=>{const l=document.querySelector('#tutorialLayer');return l&&!l.classList.contains('hidden')})()`);
    // the clock stands still: twelve beats by hand (four game minutes) move nothing while the step holds it
    const held = async what => { const m = await js('state.minute'); await step(12); if (await js('state.minute') !== m) throw new Error('the clock ran during: ' + what); };
    await js(`window.SKIP_SETUP=true;state.intro=false;document.querySelector('[data-act="language"][data-lang="PL"]')?.click()`);
    await js(`document.querySelector('[data-act="new-game"]').click()`);
    await settle(`(document.querySelector('[data-act="skipboot"]')?.click(),!!document.querySelector('#goalCard'))`, 'dialog.opened', 'd.id==="goalCard"');
    await js('PRESENCE.speed=20'); await shot('guide-0-goal-PL');
    await js(`document.querySelector('#goalCard button').click()`);
    // 1. the intro, then the messenger
    await offered('guide:open');
    let t = await text();
    if (!/^EGO/.test(t) || !/Jestem twoim EGO\. Rób, co mówię, a w piątek będą patrzeć tylko na ciebie\./.test(t)) throw new Error('the intro line: ' + t);
    if (/Okazja|Czytam|Uwaga|Tydzień/.test(t.split('\n')[0])) throw new Error('the header is a kind word: ' + t);
    if (!/Zrób to/.test(t) || !/Pomiń/.test(t)) throw new Error('the balloon lacks Zrób to / Pomiń: ' + t);
    if (/Wpisz|Type it/.test(t)) throw new Error('the balloon has a second button: ' + t);
    if (!await lit()) throw new Error('the messenger icon is not lit');
    await shot('guide-1-open-PL');
    await js(`document.querySelector('.deskicon[data-open="chat"]').click()`);
    // 2. answer Marek: the clock waits
    await offered('guide:answer');
    await held('answering Marek'); await shot('guide-2-answer-PL');
    if (await js('state.chats.adam.some(m=>m.who==="it")')) throw new Error('answered by itself');
    await js(`document.querySelector('#egoHint .ego-hint-do').click()`);
    await settle(`state.chats.adam.some(m=>m.who==='it')`, 'line.added', 'd.chat==="adam"&&d.who==="it"');
    // 3. Czekaj until the line about the files arrives; the messenger is away, so the line is delivered but not seen
    await offered('guide:wait');
    await shot('guide-3-wait-PL');
    await js(`OS.minimize('chat')`);
    for (let i = 0; i < 40 && !await js(`state.chats.adam.some(m=>/^w0_\\d+_adam$/.test(m.week||''))`); i++) { await js(`document.querySelector('#waitBtn').click()`); }   // Czekaj moves the clock at once
    // 3b. read it: the guide says so, "Zrób to" opens the chat, the line is seen after the dwell, and only then the capture step comes
    await offered('guide:read');
    if (await js(`state.chats.adam.some(m=>/^w0_\\d+_adam$/.test(m.week||'')&&m.seenAt!==null)`)) throw new Error('the line was seen while the messenger was away');
    await held('the read step');
    await js(`document.querySelector('#egoHint .ego-hint-do').click()`); await waitFor('line.seen', 'd.chat==="adam"', 15000);
    // 4. capture the whole window by clicking it
    await offered('guide:capture');
    await held('the capture step'); await shot('guide-4-capture-PL');
    const btn = await js(`(()=>{let b=document.querySelector('#traySnap').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()`);
    await mouse('mousePressed', ...btn); await mouse('mouseReleased', ...btn); await waitFor('capture.started');
    if (!await js(`!!document.querySelector('.snip-layer')`)) throw new Error('snip layer did not open');
    await js('queueTutorial()'); await sleep(200);   // a real frame must paint the lit target before it is photographed
    await shot('guide-4b-click-the-window-PL');
    const w = await js(`(()=>{let b=document.querySelector('#win-chat').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()`);
    await mouse('mousePressed', ...w); await mouse('mouseReleased', ...w); await waitFor('capture.done');
    const a = await js(`(()=>{let a=state.archives[0];return a&&{npc:a.npc,omitted:a.omitted,partial:a.partial}})()`);
    if (!a || a.npc !== 'adam' || a.omitted || a.partial) throw new Error('the click did not capture the whole window: ' + JSON.stringify(a));
    // 5. the capture's card
    await offered('guide:card');
    await held('the card step'); await shot('guide-5-card-PL');
    await js(`document.querySelector('.deskicon[data-open="archive"]').click()`);
    // 6. Czekaj until the evening; the guide ends and sleep is not offered before 20:00
    await offered('guide:evening');
    await shot('guide-6-evening-PL');
    if (await js('state.minute') >= 20 * 60) throw new Error('already evening');
    for (let i = 0; i < 80 && await js('state.minute<20*60'); i++) { await js(`document.querySelector('#waitBtn').click()`); }
    await settle(`state.tutorial===6&&!HINTS.guideOn(state)`, 'hint.dismissed', null, 8000).catch(() => {});
    if (await js('state.tutorial') !== 6 || await js('HINTS.guideOn(state)')) throw new Error('the guide did not end at the evening');
    if (!await js('state.hints.tally.shown>=6')) throw new Error('tally: ' + await js('JSON.stringify(state.hints.tally)'));
    // Esc closes the balloon
    await js(`document.querySelector('#egoHint')?.classList.remove('hidden')`);
    await js(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`);
    if (!await js(`document.querySelector('#egoHint').classList.contains('hidden')`)) throw new Error('Esc did not close the balloon');
    if (errors.length) throw new Error('page errors: ' + errors.join('; '));
    return 'seven guided steps, the clock held on the answer and the reading, the capture and the card';
  },
  // "Pomiń" ends the guided evening at once; the balloon's tail points at the EGO icon.
  async guideSkip({ js, shot, waitFor, step, settle, offered }) {
    await js(`window.SKIP_SETUP=true;state.intro=false;document.querySelector('[data-act="language"][data-lang="PL"]')?.click()`);
    await js(`document.querySelector('[data-act="new-game"]').click()`);
    await settle(`(document.querySelector('[data-act="skipboot"]')?.click(),!!document.querySelector('#goalCard'))`, 'dialog.opened', 'd.id==="goalCard"');
    await js(`document.querySelector('#goalCard button').click()`); await offered('guide:open');
    if (!await js(`!!document.querySelector('#egoHint .ego-skip')`)) throw new Error('no Pomiń link');
    const tail = await js(`(()=>{const b=document.querySelector('#egoHint'),t=document.querySelector('#trayEgo').getBoundingClientRect(),r=b.getBoundingClientRect();return {tail:getComputedStyle(b).getPropertyValue('--tail'),dx:Math.abs((r.right-parseFloat(getComputedStyle(b).getPropertyValue('--tail'))-4.5)-(t.left+t.width/2))}})()`);
    if (!tail.tail || tail.dx > 14) throw new Error('the tail does not point at the EGO icon: ' + JSON.stringify(tail));
    await shot('guide-tail-PL');
    await js(`document.querySelector('#egoHint .ego-skip').click()`); await settle(`!HINTS.guideOn(state)`, 'hint.dismissed', null, 4000).catch(() => {});
    if (await js('HINTS.guideOn(state)') || await js('state.tutorial') !== 6) throw new Error('Pomiń did not end the guide');
    const m = await js('state.minute'); await step(6);   // six beats by hand: two game minutes pass when the clock is free
    if (await js('state.minute') === m) throw new Error('the clock does not run after Pomiń');
    return 'Pomiń ends the guide; tail ' + tail.tail;
  },
  // PrtSc tray button, drag over the first message, click a window, Print Screen and Escape.
  async capture({ js, mouse, key, shot, start, waitFor, settle }) {
    await start('PL');
    // Marek's opener first: lines written by hand just before it would put it behind the spacing between a person's lines
    await js(`OS.open('chat');OS.refresh('chat')`); await waitFor('window.visible', 'd.app==="chat"'); await settle(OPENER, 'line.added', 'd.chat==="adam"&&d.who==="npc"', 20000);
    await js(`addMessage('adam',B('hej','hey'));addMessage('adam',B('jestes?','you there?'));OS.refresh('chat')`);
    const btn = await js(`(()=>{let b=$('#traySnap').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()`);
    await mouse('mousePressed', ...btn); await mouse('mouseReleased', ...btn); await waitFor('capture.started');
    if (!await js(`!!document.querySelector('.snip-layer')`)) throw new Error('snip layer did not open');
    // the chat shows the newest line (scrolled to the bottom); the dimmed "wcześniej" history above is not part of this talk
    if (!await js(`(()=>{const p=document.querySelector('#win-chat .messages'),l=[...p.querySelectorAll('.msg')].at(-1).getBoundingClientRect(),b=p.getBoundingClientRect();return l.bottom<=b.bottom+2&&l.top>=b.top-2})()`)) throw new Error('the chat did not scroll to the newest line');
    const m = await js(`[...document.querySelectorAll('#win-chat .msg:not(.past)')].map(x=>{let b=x.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]})`);
    if (m.length < 2) throw new Error('need two messages, got ' + m.length);
    await mouse('mousePressed', m[0][0] - 20, m[0][1] - 30); await mouse('mouseMoved', m[0][2] + 5, m[0][3] + 3);
    await shot('capture-drag'); await mouse('mouseReleased', m[0][2] + 5, m[0][3] + 3); await waitFor('capture.done');
    const a = await js(`(()=>{let a=state.archives[0];return a&&{kind:a.kind,messages:a.messages.length,omitted:a.omitted}})()`);
    if (!a || a.kind !== 'snip' || a.messages !== 1 || a.omitted < 1) throw new Error('crop record wrong: ' + JSON.stringify(a));
    await key('keyUp', 'PrintScreen', 'PrintScreen'); await waitFor('capture.started');
    if (!await js(`!!document.querySelector('.snip-layer')`)) throw new Error('Print Screen did not open the layer');
    await key('keyDown', 'Escape', 'Escape'); await waitFor('capture.done');
    if (await js(`!!document.querySelector('.snip-layer')`)) throw new Error('Escape did not close the layer');
    return `crop kept 1, omitted ${a.omitted}`;
  },
  // Through the local server with a stub model: opt in under Settings, type to Marek, the reply is the model's line.
  // The model is on by default (no Settings click); the call and its verdict land in the dataset.
  async chatModel({ js, shot, start, type, press, server, waitFor, settle, step }) {
    await start('PL');
    let st = {};
    for (let i = 0; i < 30 && !st.enabled; i++) { st = await js('LLM.status()'); if (!st.enabled) await sleep(100); }   // the model client asks the server in its own time: nothing on the bus
    if (!st.available || !st.enabled) throw new Error('model not on by default: ' + JSON.stringify(st));
    await js(`state.activeNpc='adam';OS.open('chat');OS.refresh('chat')`); await waitFor('window.visible', 'd.app==="chat"'); await settle(OPENER, 'line.added', 'd.chat==="adam"&&d.who==="npc"', 20000);
    await js(`document.querySelector('#chatInput').focus()`);
    await type(process.env.RUIN_BROWSER_MSG || 'hej, co tam u ciebie?'); await press('Enter', 'Enter', 13);   // RUIN_BROWSER_MSG: try your own line live
    await waitFor('player.sent', 'd.chat==="adam"');
    if (await js(`state.chats.adam.at(-1).who`) !== 'it' || await js(`pending.has('adam')`)) throw new Error('answered or typing at once (no notice delay)');
    await settle(`state.chats.adam.at(-1).who==='npc'`, 'line.added', 'd.chat==="adam"&&d.who==="npc"', 30000).catch(() => {});
    const last = await js(`(()=>{const m=state.chats.adam.at(-1);return {who:m.who,text:msgtext(m)}})()`);
    await shot('chat-model');
    const llm = await js('LLM.status()');
    await sleep(400);   // the server writes the verdict to its log file in its own time: nothing in the page announces it
    const rows = readdirSync(server.dataset).filter(f => f.endsWith('.jsonl')).flatMap(f => readFileSync(join(server.dataset, f), 'utf8').trim().split('\n')).map(l => JSON.parse(l));
    const call = rows.find(r => r.type === 'call' && r.task === 'reply'), verdict = call && rows.find(r => r.type === 'verdict' && r.id === call.id);
    if (!call || !verdict || !verdict.applied.includes('SAY')) throw new Error('dataset: ' + JSON.stringify(rows).slice(0, 300));
    if (LIVE) { if (last.who !== 'npc' || llm.calls < 1 || llm.lastError) throw new Error('live reply failed: ' + JSON.stringify({ last, llm })); return `live ${LIVE}: "${last.text}" (calls ${llm.calls}, fallbacks ${llm.fallbacks}, dataset ${rows.length} lines)`; }
    if (last.who !== 'npc' || last.text !== MODEL_LINE) throw new Error('reply not from the model: ' + JSON.stringify(last) + ' ' + JSON.stringify(await js('LLM.status()')));
    return `reply: ${last.text} · dataset ${rows.length} lines`;
  },
  // With the model on, "Czekaj" stops at the due minute of a reply in progress, the button says "czekam…", the line keeps its due minute.
  async skipWait({ js, shot, start, type, press, waitFor, settle, step }) {
    await start('PL');
    await settle(`LLM.status().enabled===true`, 'line.added', null, 6000).catch(() => {});
    const st = await js('LLM.status()'); if (!st.available || !st.enabled) throw new Error('model not on: ' + JSON.stringify(st));
    await js(`state.activeNpc='adam';OS.open('chat');OS.refresh('chat')`); await waitFor('window.visible', 'd.app==="chat"'); await settle(OPENER, 'line.added', 'd.chat==="adam"&&d.who==="npc"', 20000);
    await js(`document.querySelector('#chatInput').focus()`);
    await type('hej, co tam u ciebie?'); await press('Enter', 'Enter', 13);
    await waitFor('player.sent', 'd.chat==="adam"');
    const sentAt = await js(`state.chats.adam.length`);
    const due = await js(`PRESENCE.ensure(state).queue.adam&&PRESENCE.ensure(state).queue.adam.due`);
    if (!Number.isFinite(due)) throw new Error('no due minute in the queue: ' + due);
    await js(`document.querySelector('#waitBtn').click()`);
    await settle(`document.querySelector('#waitBtn').textContent.trim()==='czekam…'||SESSION.held(state).includes('reply')`, 'notice.raised', null, 6000).catch(() => { throw new Error('button never showed czekam…: ' + 'held=') });
    const mid = await js(`({label:document.querySelector('#waitBtn').textContent.trim(),held:SESSION.held(state)})`);
    await shot('skip-wait');
    if (mid.label !== 'czekam…' || !mid.held.includes('reply')) throw new Error('mid-wait: ' + JSON.stringify(mid));
    await settle(`state.chats.adam.length>${sentAt}&&state.chats.adam.at(-1).who==='npc'`, 'reply.delivered', 'd.chat==="adam"', 15000);
    const r = await js(`(()=>{const c=state.chats.adam,m=c.at(-1);return {stamp:m.day*1440+m.min,day:m.day,min:m.min,now:state.day*1440+state.minute,label:document.querySelector('#waitBtn').textContent.trim(),held:SESSION.held(state),between:c.slice(${sentAt}-1,-1).filter(x=>x.who==='npc').length,text:msgtext(m)}})()`);
    await shot('skip-after');
    if (r.stamp !== due) throw new Error('stamp ' + r.stamp + ' != due ' + due + ' ' + JSON.stringify(r));
    if (r.between) throw new Error('a scripted line stands between: ' + JSON.stringify(r));
    if (!/^CZEKAJ/.test(r.label)) throw new Error('label not back: ' + JSON.stringify(r));
    if (r.now - due > 2) throw new Error('clock ran past due: ' + JSON.stringify(r));
    return `due ${due}, stamp ${r.stamp}, now ${r.now}, mid label "${mid.label}", after "${r.label}"`;
  },
  // Settings: one form with a label|control grid, sections in order, no paths, preferences saved.
  async settings({ js, shot, start, waitFor, settle, step }) {
    await start('PL');
    await js('settingsScreen()'); await waitFor('dialog.opened', 'd.id==="settings"');
    const secs = await js(`[...document.querySelectorAll('.ce-settings .set-sec h3')].map(h=>h.textContent)`);
    const want = ['Język', 'Rozgrywka', 'Dźwięk', 'Silnik rozmów'];   // the engine block sits under a collapsed "Zaawansowane"; no tutorial section in the demo
    if (JSON.stringify(secs) !== JSON.stringify(want)) throw new Error('sections: ' + JSON.stringify(secs));
    if (await js(`(()=>{const d=document.querySelector('.ce-settings .set-adv');return !d||d.open||!d.querySelector('#llmSource')})()`)) throw new Error('the engine block is not under a collapsed Zaawansowane');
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
  async devPanel({ js, shot, start, type, press, mouse, waitFor, settle, step }) {
    await start('PL');
    if (!await js(`document.body.classList.contains('devmode')&&!!document.querySelector('#devPanel')`)) throw new Error('panel not on');
    const geo = await js(`(()=>{const f=document.querySelector('.frame').getBoundingClientRect(),p=document.querySelector('#devPanel').getBoundingClientRect();return {fl:f.left,fr:f.right,pl:p.left,pw:p.width}})()`);
    if (geo.fl < 300 || geo.fr > geo.pl || geo.pw !== 360) throw new Error('layout: ' + JSON.stringify(geo));
    if (!await js(`!!document.querySelector('#pipBoy')&&!!document.querySelector('#lvFlow')`)) throw new Error('debug panels missing');
    await js(`document.querySelector('[data-dv-tab="model"]').click()`);
    await js(`LLM.enable(true)`); await js(`state.activeNpc='adam';OS.open('chat');OS.refresh('chat')`); await waitFor('window.visible', 'd.app==="chat"'); await settle(OPENER, 'line.added', 'd.chat==="adam"&&d.who==="npc"', 20000);
    await js(`document.querySelector('#chatInput').focus()`); await type('hej marek'); await press('Enter', 'Enter', 13);
    await settle(`state.chats.adam.at(-1).who==='npc'`, 'line.added', 'd.chat==="adam"&&d.who==="npc"', 30000).catch(() => {});
    await sleep(1800);   // the dev panel redraws on its own timer: nothing on the bus
    await js(`document.querySelector('#dvBody details')?.setAttribute('open','')`);
    const body = await js(`document.querySelector('#dvBody').innerText`);
    if (!/reply/.test(body) || !/prompt · system/.test(body) || !/model answer/.test(body)) throw new Error('model tab: ' + body.slice(0, 300));
    await shot('devpanel-model');
    for (const t of ['engine', 'world', 'server']) await js(`document.querySelector('[data-dv-tab="${t}"]').click()`);
    await js(`document.querySelector('[data-dv-tab="engine"]').click()`);
    if (!/ops applied \((\d+)\)/.test(await js(`document.querySelector('#dvBody').innerText`))) throw new Error('engine tab empty');
    await shot('devpanel-engine');
    const btn = await js(`(()=>{let b=$('#traySnap').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()`);
    await mouse('mousePressed', ...btn); await mouse('mouseReleased', ...btn); await waitFor('capture.started');
    const m = await js(`[...document.querySelectorAll('#win-chat .msg')].map(x=>{let b=x.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]})`);
    const l = m.at(-1); await mouse('mousePressed', l[0] - 10, l[1] - 6); await mouse('mouseMoved', l[2] + 4, l[3] + 3); await mouse('mouseReleased', l[2] + 4, l[3] + 3); await waitFor('capture.done');
    const a = await js(`(()=>{let a=state.archives[0];return a&&{kind:a.kind,messages:a.messages.length}})()`);
    if (!a || a.kind !== 'snip' || a.messages < 1) throw new Error('capture in dev layout: ' + JSON.stringify(a));
    return `frame ${Math.round(geo.fr)}px, panel ${Math.round(geo.pw)}px, capture ok`;
  },
  // Presence: Kasia is away on Monday at 19:00, so a message waits; "Czekaj" runs the clock until she is back and she answers.
  async presenceAway({ js, start, type, press, shot, waitFor, settle, step }) {
    await start('PL');
    await js(`state.day=3;state.minute=19*60;PRESENCE.tick(state);state.activeNpc='kasia';OS.open('chat');OS.refresh('chat')`); await waitFor('window.visible', 'd.app==="chat"');
    const dot = await js(`document.querySelector('[data-contact="kasia"] .dot').className`);
    if (!/away/.test(dot)) throw new Error('Kasia not shown away: ' + dot);
    await js(`document.querySelector('#chatInput').focus()`); await type('kasia, masz chwile?'); await press('Enter', 'Enter', 13);
    await waitFor('player.sent', 'd.chat==="kasia"');
    await step(9);   // nine beats by hand: an online person would have noticed and answered by now
    if (await js(`state.chats.kasia.at(-1).who`) !== 'it') throw new Error('away person answered at once');
    for (let i = 0; i < 6 && await js(`PRESENCE.status(state,'kasia')!=='online'`); i++) await js(`document.querySelector('#waitBtn').click()`);
    // Alive screen: unfocused chat flashes its taskbar button and shows the unread count; the typing line is animated.
    await js(`pending.add('kasia');state.activeNpc='kasia';OS.refresh('chat');presencePaint()`);
    const ty = await js(`(()=>{const t=document.querySelector('#win-chat .typing');return {on:t.classList.contains('on'),dots:!!t.querySelector('.dots i'),anim:getComputedStyle(t.querySelector('.dots i')).animationName,title:document.querySelector('#win-chat .titletext').textContent,small:document.querySelector('[data-contact="kasia"] .ct small').textContent}})()`);
    if (!ty.on || !ty.dots || ty.anim === 'none' || !/pisze/.test(ty.title) || !/pisze/.test(ty.small)) throw new Error('typing indicator not animated: ' + JSON.stringify(ty));
    await shot('presence-typing');
    await js(`pending.delete('kasia');OS.open('mail');OS.focus('mail');state.unread.kasia=2;presencePaint()`);
    const fl = await js(`(()=>({flash:document.querySelector('[data-task="chat"]').classList.contains('flash'),title:document.querySelector('#win-chat .titletext').textContent}))()`);
    if (!fl.flash || !/^\(\d+\) /.test(fl.title)) throw new Error('unfocused chat does not flash: ' + JSON.stringify(fl));
    await shot('presence-flash');
    await js(`state.unread.kasia=0;OS.focus('chat');presencePaint()`);
    await settle(`state.chats.kasia.at(-1).who==='npc'`, 'line.added', 'd.chat==="kasia"&&d.who==="npc"', 30000).catch(() => {});
    const last = await js(`(()=>{const m=state.chats.kasia.at(-1);return {who:m.who,at:m.at,text:msgtext(m)}})()`);
    await shot('presence-away');
    if (last.who !== 'npc') throw new Error('no answer after she came back');
    return `answered at ${last.at}: ${last.text.slice(0, 50)}`;
  },
  // Chat header opens the profile; both tabs render; the archive carries the footer; right-click menu lists three entries; no quick replies.
  async chatProfile({ js, start, shot, waitFor, settle, step }) {
    await start('PL');
    await js(`state.activeNpc='adam';OS.open('chat');OS.refresh('chat')`); await waitFor('window.visible', 'd.app==="chat"');
    if (await js(`!!document.querySelector('#win-chat .replybox')`)) throw new Error('quick replies still there');
    await js(`document.querySelector('#win-chat .convhead').click()`); await waitFor('window.visible', 'd.app==="profile"');
    if (!await js(`!!document.querySelector('#win-profile .profile')`)) throw new Error('header click did not open the profile');
    await js(`document.querySelector('#win-profile [data-ptab="archive"]').click()`); await waitFor('window.visible', 'd.app==="profile"');
    const txt = await js(`document.querySelector('#win-profile').innerText`);
    if (!/Teczka/.test(txt) || /Archiwum/.test(txt) || !/nie prawda/.test(txt)) throw new Error('file tab: ' + txt.slice(0, 200));
    await shot('profile');
    await js(`document.querySelector('#win-chat [data-contact="marta"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:200,clientY:200}))`);
    const n = await js(`document.querySelectorAll('#ctxMenu button').length`);
    if (n !== 3) throw new Error('context menu entries (the demo hides the watch entry): ' + n);
    await js(`document.getElementById('ctxMenu')?.remove();state.fx=true;state.egoFx='full';OS.focus('chat');OS.stamp('INTERESTING!')`); await sleep(400);   // a real animation is measured while the stamp pops
    // the stamp is a notice in the middle of the active window (director-review 8.2): inside that window and never cut by the frame
    const hit = await js(`(()=>{const e=document.querySelector('#ego b').getBoundingClientRect(),w=document.querySelector('#win-chat').getBoundingClientRect(),f=document.querySelector('.frame').getBoundingClientRect();return !(e.left>=w.left-2&&e.right<=w.right+2&&e.top>=w.top-2&&e.bottom<=w.bottom+2&&e.left>=f.left&&e.right<=f.right&&e.top>=f.top&&e.bottom<=f.bottom)})()`);
    if (hit) throw new Error('the EGO stamp is not inside the active window and the frame');
    return 'profile opens, 2 tabs, menu 3 entries';
  },
  // EGO "Zrób to": a hint with a step; one click types the line (visible typing) and sends it through the chat pipeline.
  // EGO's matters (history popup, section "Sprawy"): rows with their buttons; the first button sends a line or opens the chat.
  async matters({ js, start, shot, type, press, waitFor, settle, step }) {
    await start('PL');
    await js(`state.ui={booting:false};document.querySelector('#egoHint')?.remove()`);
    // three people: an open question, two unread lines, and a question the player answers through the chat
    const who = await js(`Object.keys(state.chats).filter(k=>state.contacts[k]).slice(0,3)`);
    const put = (npc, pl, seen) => js(`(()=>{const m={who:'npc',day:state.day,min:state.minute,at:'12:00',pl:${JSON.stringify(pl)},us:${JSON.stringify(pl)},id:'mx'+Math.random(),source:'week',seenAt:${seen ? '{day:state.day,minute:state.minute}' : 'null'}};state.chats[${JSON.stringify(npc)}].push(m)})()`);
    await put(who[0], 'masz chwile? mam sprawe', true);
    await put(who[1], 'jestes tam?', false); await put(who[1], 'co dzis robisz?', false);
    await put(who[2], 'idziesz dzis na miasto?', true);
    await js(`state.activeNpc=${JSON.stringify(who[2])};OS.open('chat');OS.refresh('chat')`); await waitFor('window.visible', 'd.app==="chat"');
    await js(`document.querySelector('#chatInput').focus()`); await type('jasne, ide'); await press('Enter', 'Enter', 13);
    await waitFor('player.sent', 'd.chat===' + JSON.stringify(who[2]));
    await js(`document.querySelector('#trayEgo').click()`); await settle(`OS.dialog.isOpen('egoLog')`, 'dialog.opened', 'd.id==="egoLog"');
    const rows = await js(`document.querySelectorAll('#egoLog .ego-matter').length`);
    const btns = await js(`[...document.querySelectorAll('#egoLog .ego-matter-do')].map(b=>b.textContent)`);
    const head = await js(`document.querySelector('#egoLog .ego-matters-head')?.textContent`);
    const states = await js(`[...document.querySelectorAll('#egoLog .ego-matter')].map(r=>r.dataset.state)`);
    if (head !== 'Sprawy' || !btns.includes('Zrób to') || !btns.includes('Przeczytaj') || !states.includes('done')) throw new Error('no matters: ' + JSON.stringify({ head, rows, btns, states }));
    if (await js(`document.querySelectorAll('#egoLog .ego-matter[data-state="unread"]').length`) !== 1) throw new Error('two unread lines of one person are not one row');
    if (!/\+1/.test(await js(`document.querySelector('#egoLog .ego-matter[data-state="unread"] .ego-matter-more')?.textContent||''`))) throw new Error('no +N after the name');
    if (await js(`document.querySelector('#trayEgo').dataset.unseen`) === '0') throw new Error('the tray count is 0');
    await shot('matters-list');
    const before = await js(`JSON.stringify([Object.values(state.chats).reduce((n,l)=>n+l.filter(m=>m.who==='me').length,0),state.activeNpc,OS.isOpen?OS.isOpen('chat'):0])`);
    await js(`document.querySelector('#egoLog .ego-matter[data-state="open"] .ego-matter-do').click()`);
    await waitFor('dialog.closed', 'd.id==="egoLog"');
    if (await js(`OS.dialog.isOpen('egoLog')`)) throw new Error('the list stays open after the button');
    const after = await js(`JSON.stringify([Object.values(state.chats).reduce((n,l)=>n+l.filter(m=>m.who==='me').length,0),state.activeNpc,OS.isOpen?OS.isOpen('chat'):0])`);
    return `rows ${rows}, buttons ${btns.join('/')}; states ${states.join('/')}; ${before} -> ${after}`;
  },
  // The two figures: devil for a draft that works on a person, angel for a kind line, none for small talk.
  async figure({ js, start, shot, type, settle, step }) {
    await start('PL');
    await js(`state.ui={booting:false};for(let i=0;i<400&&!(state.chats.adam||[]).length;i++)CLOCK.tick(state);state.activeNpc='adam';OS.open('chat');OS.refresh('chat')`);
    await settle(`!!document.querySelector('#win-chat:not(.hidden)')`, 'window.visible', 'd.app==="chat"');
    const focus = () => js(`(()=>{const b=OS.input.field('chat.box');b.focus();b.value='';return !!b})()`);
    const say = async (text) => { await focus(); await type(text); await sleep(150); };
    const info = () => js(`(()=>{const f=document.querySelector('#egoFigure'),w=document.querySelector('#win-chat');if(!f)return null;const a=f.getBoundingClientRect(),b=w.getBoundingClientRect();return {hidden:f.classList.contains('hidden')||a.width===0,side:f.dataset.side,dx:b.right-a.right,dy:a.top-b.top,inside:a.left>=b.left&&a.right<=b.right&&a.top>=b.top&&a.bottom<=b.bottom,sent:state.chats.adam.length}})()`);
    await say('znam dyrektora w dużej firmie');
    let r = await info();
    if (!r || r.hidden || r.side !== 'devil' || !r.inside) throw new Error('devil: ' + JSON.stringify(r));
    await shot('figure-devil');
    await say('przepraszam, mogę ci pomóc');
    r = await info();
    if (!r || r.hidden || r.side !== 'angel') throw new Error('angel: ' + JSON.stringify(r));
    await shot('figure-angel');
    await say('hej, co tam?');
    r = await info();
    if (r && !r.hidden) throw new Error('figure for small talk: ' + JSON.stringify(r));
    return 'devil, angel, none';
  },
  async egoDoIt({ js, start, shot, waitFor, settle, step }) {
    await start('PL');
    await js(`state.ui={booting:false};state.day=1;state.minute=20*60;state.hints={shown:{}};state.settings={autopilot:false};document.querySelector('#egoHint')?.remove();
      for(const l of Object.values(state.chats))for(const m of l)if(m.seenAt===null)m.seenAt={day:0,minute:0};
      let h=null;for(let i=0;i<14&&!(h&&/^okazja:boast/.test(h.id));i++){state.minute=20*60+i*30;h=HINTS.show(state,{chatId:null})}window.__h=h;!!h`);
    await waitFor('hint.offered', 'd.id.startsWith("okazja:boast")');
    const hint = await js(`({id:window.__h&&window.__h.id,npc:window.__h&&window.__h.act&&window.__h.act.npc,type:window.__h&&window.__h.act&&window.__h.act.type,btn:!!document.querySelector('#egoHint .ego-hint-do'),wpisz:/Wpisz|Type it/.test(document.querySelector('#egoHint')?.innerText||''),label:document.querySelector('#egoHint .ego-hint-do')?.textContent})`);
    if (!hint.btn || hint.label !== 'Zrób to' || hint.wpisz || hint.type !== 'say') throw new Error('hint without its one button: ' + JSON.stringify(hint));
    if (!await js(`!!document.querySelector('#egoHint .ego-hint-title svg')`)) throw new Error('no figure in the balloon title');
    await shot('balloon-figure');
    const before = await js(`state.chats['${hint.npc}'].filter(m=>m.who==='it').length`);
    await js(`document.querySelector('#egoHint .ego-hint-do').click()`);
    await sleep(500);   // a real animation is photographed: the line is being typed, one character every 25 ms
    if (!await js(`document.querySelector('#egoHint .ego-hint-do')?.disabled!==false`)) throw new Error('button not disabled while it runs');
    await shot('ego-doit-typing-PL');
    await settle(`state.chats['${hint.npc}'].filter(m=>m.who==='it').length!==${before}`, 'line.added', `d.chat==="${hint.npc}"&&d.who==="it"`, 20000).catch(() => {});
    const line = await js(`state.chats['${hint.npc}'].filter(m=>m.who==='it').at(-1)?.text`);
    if (await js(`state.chats['${hint.npc}'].filter(m=>m.who==='it').length`) !== before + 1) throw new Error('It\'s line did not arrive in the chat');
    await settle(`document.querySelector('#win-chat .messages').innerText.includes(${JSON.stringify(String(line).slice(0, 25))})`, 'window.visible', 'd.app==="chat"', 5000).catch(() => {});
    if (!await js(`document.querySelector('#win-chat .messages').innerText.includes(${JSON.stringify(String(line).slice(0, 25))})`)) throw new Error('line not shown in the chat window');
    if (!await js(`HINTS.history(state,'pl')[0].items.some(e=>e.done_for_you)`)) throw new Error('history misses done_for_you');
    await shot('ego-doit-PL');
    await js(`document.querySelector('#trayEgo').click()`);
    const log = await js(`document.querySelector('#egoLog').innerText`);
    if (!/zrobione za ciebie/.test(log)) throw new Error('history popup lacks "zrobione za ciebie"');
    await js(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`);
    return 'Zrób to typed and sent: ' + String(line).slice(0, 40);
  },
  // Minute zero (director-review 6): a new game shows no empty screen. Marek writes within 20 real seconds, every chat has a past,
  // the mail has its two old letters, and a person's file ("Teczka") is open in the briefcase. Runs the Polish and then the English game.
  async minuteZero(ctx) {
    const a = await minuteZero(ctx, 'PL');
    const b = await session(c => minuteZero(c, 'US'));
    return a + '; ' + b;
  },
  async weekPL(ctx) { return week(ctx, 'PL'); },
  async weekEN(ctx) { return week(ctx, 'US'); },
  // Coming back (director-review 7, 10.6): a week lost by a burst of one rumour to everyone; the reckoning names it and shows EGO's word and table;
  // "Wróć do poranka" lists the mornings, a morning is restored, the week is open again and runs on.
  async morningReturn({ js, shot, start, waitFor, settle, step }) {
    await start('PL');
    // The week must be the same every run: the world's seed is random in a new game, and the live pulse (one beat a second) moves the clock
    // between the clicks of the scenario. A seed and the pulse stopped made the second week (no burst) end in cien every time, not by luck.
    await js("PULSE.stop();WORLD.ensure(state).seed='morning-return'");
    await js('window.QUICK_BOOT=true');
    const sleepDay = () => js(`document.querySelector('#daySummary [data-ds="ok"]')?.click();document.querySelector('#nextDayBtn').click()`);   // QUICK_BOOT: the night is over when the click returns
    await sleepDay();   // day 1 morning
    await settle('state.day>=1', 'morning.reached', null, 6000).catch(() => {});
    for (let day = 1; day <= 7 && !await js('state.over'); day++) {   // the burst: the same damaging story to five people, every day
      await js(`for(const to of ['tomek','robert','ania','kasia','piotr'])WORLD.claim(state,'it',to,'adam',${day % 2 ? "'took_files'" : "'shady'"})`);
      await sleepDay(); await sleepDay();
    }
    for (let i = 0; i < 20 && !await js('state.over'); i++) await sleepDay();
    if (!await js('state.over')) throw new Error('the week did not end');
    await settle(`!!document.querySelector('#ending')`, 'dialog.opened', 'd.id==="ending"', 6000).catch(() => {});
    const end = await js(`({id:state.ending&&state.ending.id,text:document.querySelector('#ending')?.innerText||''})`);
    if (!end.text) throw new Error('no reckoning on screen');
    if (!/EGO:/.test(end.text) || !/Co z tego miało EGO/.test(end.text)) throw new Error('the reckoning lacks the last word or the EGO table: ' + end.text.slice(0, 120));
    if (!/Udało się|Przegrałeś|Nic się nie stało/.test(end.text)) throw new Error('the reckoning does not say what kind of result it is');
    if (end.id === 'zdemaskowany' && !/Co się stało|Powiedziałeś to samo/.test(end.text)) throw new Error('a lost week without its cause: ' + end.text.slice(0, 200));
    // The reckoning opens at its top, says "Następnym razem" once, reads on its dark box, and its stamp does not cover the table.
    const look = await js(`(()=>{const e=document.querySelector('#ending'),q=x=>e.querySelector(x),cs=q('.end-causes'),k=q('.end-kind'),t=q('.end-table');
      const rgb=c=>(c.match(/\\d+/g)||[]).slice(0,3).map(Number),lum=c=>{const [r,g,b]=rgb(c).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*r+.7152*g+.0722*b};
      const cc=cs&&getComputedStyle(cs),ratio=cs?(Math.max(lum(cc.color),lum(cc.backgroundColor))+.05)/(Math.min(lum(cc.color),lum(cc.backgroundColor))+.05):null;
      const kb=k&&k.getBoundingClientRect(),tb=t&&t.getBoundingClientRect(),er=e.getBoundingClientRect();
      return {top:e.scrollTop,text:e.innerText,ratio,kindH:kb?kb.height:0,tableTop:tb?tb.top:0,kindBottom:kb?kb.bottom:0,kindIsOverlay:!!k&&getComputedStyle(k).position==='absolute',stampShown:getComputedStyle(document.querySelector('#ego')).display!=='none',winH:er.height}})()`);
    if (look.top !== 0) throw new Error('the reckoning opens scrolled to ' + look.top);
    if (/Następnym razem:\s*Następnym razem/i.test(look.text)) throw new Error('doubled "Następnym razem": ' + look.text.match(/Następnym razem:[^\n]*/)[0]);
    if (look.ratio !== null && look.ratio < 4.5) throw new Error('the cause box is hard to read (contrast ' + look.ratio.toFixed(2) + ')');
    if (look.stampShown) throw new Error('a stamp can still cover the reckoning');
    if (look.kindIsOverlay || look.kindH > 80 || look.kindBottom > look.tableTop + 1) throw new Error('the stamp covers or crowds its table: ' + JSON.stringify(look));
    await shot('reckoning-' + end.id + '-PL');
    await js(`document.querySelector('[data-end="mornings"]').click()`); await waitFor('dialog.opened', 'd.id==="mornings"');
    const days = await js(`[...document.querySelectorAll('#mornings [data-morning]')].map(b=>b.dataset.morning).filter(d=>d!=='close')`);
    if (days.length < 2 || !days.includes('1')) throw new Error('mornings listed: ' + days);
    await shot('mornings-PL');
    await js(`document.querySelector('#mornings [data-morning="1"]').click()`); await waitFor('dialog.closed', 'd.id==="mornings"');
    const back = await js(`({day:state.day,min:state.minute,over:state.over,ending:state.ending,ending_el:!!document.querySelector('#ending'),mor:!!document.querySelector('#mornings'),outlook:ENDING.outlook(state).state,boot:!!(state.ui&&state.ui.booting),
      wait:!document.querySelector('#waitBtn').disabled,sleep:!document.querySelector('#nextDayBtn').disabled})`);
    if (back.day !== 1 || back.over || back.ending || back.ending_el || back.mor) throw new Error('not back at the morning of day 1: ' + JSON.stringify(back));
    if (back.min > 15 * 60 + 60) throw new Error('not a morning: minute ' + back.min);
    if (back.outlook !== 'open') throw new Error('the week is not open again: ' + back.outlook);
    if (!back.wait) throw new Error('time controls still off after the return');
    await shot('morning-back-PL');
    const m0 = back.min;
    await js(`document.querySelector('#daySummary [data-ds="ok"]')?.click();document.querySelector('#waitBtn').click()`);
    if (await js('state.minute') <= m0) throw new Error('the clock does not run after the return');
    // and on to a new reckoning without the burst: not lost
    for (let i = 0; i < 10 && !await js('state.over'); i++) await sleepDay();
    const fin = await js('state.ending&&state.ending.id');
    if (!fin || fin === 'zdemaskowany') throw new Error('the second week ended in ' + fin);
    return 'lost as ' + end.id + ', back at the morning of day 1, second week ended as ' + fin;
  },
  // Sky: the wallpaper follows the clock (afternoon, evening, dusk, night); one screenshot per period.
  async sky({ js, shot, start, waitFor, settle, step }) {
    await start('PL');
    const seen = [];
    for (const [h, name] of [[15, 'afternoon'], [18, 'evening'], [20, 'dusk'], [23, 'night']]) {
      await js(`state.minute=${h * 60};SKY.paint(state)`); await sleep(2600);   // the wallpaper cross-fades for 2.6 s: a real animation, photographed when it is done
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

async function minuteZero({ js, shot, start, errors, waitFor, settle }, lang) {
  const en = lang !== 'PL', tag = en ? 'EN' : 'PL';
  await start(lang);
  // 1. Marek writes within 20 real seconds of the start.
  let at = -1;
  const t0 = Date.now();
  try { await settle(OPENER, 'line.added', 'd.chat==="adam"&&d.who==="npc"', 20000); at = (Date.now() - t0) / 1000; } catch {}
  if (at < 0) throw new Error(tag + ': no message from Marek within 20 s (minute ' + await js('state.minute') + ', held ' + await js('JSON.stringify(state.ui)') + ')');
  // 2. No empty chat: every buddy has a past under a divider; Marek's opener comes after it.
  await js(`state.activeNpc='adam';OS.open('chat');OS.refresh('chat')`); await waitFor('window.visible', 'd.app==="chat"');
  const divider = en ? 'earlier' : 'wcześniej', empty = en ? /No messages yet/ : /Brak wiadomości/;
  for (const id of await js('Object.keys(state.contacts)')) {
    await js(`state.activeNpc=${JSON.stringify(id)};OS.refresh('chat')`);
    const t = await js(`document.querySelector('#win-chat .messages').innerText`);
    if (empty.test(t) || !t.toLowerCase().includes(divider)) throw new Error(tag + ': empty chat or no past for ' + id + ': ' + t.slice(0, 80));
  }
  await js(`state.activeNpc='adam';OS.refresh('chat')`); await waitFor('window.visible', 'd.app==="chat"');
  const chat = await js(`document.querySelector('#win-chat .messages').innerText`);
  if (chat.toLowerCase().indexOf(divider) > chat.indexOf(en ? 'hi! got a minute' : 'czesc! masz chwile')) throw new Error(tag + ': the opener is not after the past');
  if (await js(`document.querySelector('#chatInput').readOnly`)) throw new Error(tag + ': the input is locked by the past');
  await shot('minutezero-chat-' + tag);
  // 3. The mail is not empty: two old letters, already read.
  await js(`OS.open('mail');OS.refresh('mail')`); await waitFor('window.visible', 'd.app==="mail"');
  const mail = await js(`document.querySelector('#win-mail').innerText`);
  if (!mail.includes(en ? 'Welcome to the Pixel club' : 'Witamy w klubie Piksel')) throw new Error(tag + ': the welcome letter is missing: ' + mail.slice(0, 160));
  await shot('minutezero-mail-' + tag);
  // 4. A person's file is open in the briefcase from minute zero.
  await js(`Briefcase.open('ewa');OS.refresh('briefcase')`); await waitFor('window.visible', 'd.app==="briefcase"');
  const bc = await js(`({text:document.querySelector('#win-briefcase').innerText,fields:document.querySelectorAll('#win-briefcase .bc-field').length})`);
  if (bc.fields < 5) throw new Error(tag + ': file with ' + bc.fields + ' fields');
  if (!bc.text.includes(en ? 'File: Ewa' : 'Teczka: Ewa')) throw new Error(tag + ': no file card: ' + bc.text.slice(0, 160));
  if (en && /Teczk|Kim jest|Skąd|Czego|Aktualizuj|Gdzie uderzyć/.test(bc.text)) throw new Error('EN briefcase shows Polish: ' + bc.text.slice(0, 200));
  if (/Aktualizuj|Update all|nie znasz/.test(bc.text)) throw new Error(tag + ': removed control is back');
  await shot('minutezero-briefcase-' + tag);
  // 5. The calendar and Moje dokumenty (the captures) are not blank: a month with the day marked, and the captures' empty text.
  await js(`OS.open('calendar');OS.refresh('calendar')`); await waitFor('window.visible', 'd.app==="calendar"');
  const cal = await js(`document.querySelector('#win-calendar').innerText`);
  if (cal.replace(/\\s+/g, ' ').trim().length < 40) throw new Error(tag + ': the calendar is blank: ' + cal);
  await js(`OS.open('archive');OS.refresh('archive')`); await waitFor('window.visible', 'd.app==="archive"');
  const arc = await js(`document.querySelector('#win-archive').innerText`);
  if (arc.replace(/\\s+/g, ' ').trim().length < 20) throw new Error(tag + ': Moje dokumenty is blank: ' + arc);
  await shot('minutezero-documents-' + tag);
  if (errors.length) throw new Error('console: ' + errors.join(' | '));
  return tag + ' ok (Marek after ~' + Math.round(at) + ' s)';
}

// The whole week through the UI path, in one language: "Czekaj" on the first evening, then "Idź spać" each night (the day summary
// opens), up to the club meeting on day 7 at 18:00; the reckoning ends the week and the time controls switch off.
async function week({ js, shot, start, waitFor, settle, step }, lang) {
  await start(lang);
  const day0 = await js('[state.day,state.minute]');
  if (day0[0] !== 0 || day0[1] < 900 || day0[1] > 905) throw new Error('the week does not open on day 0 at 15:00: ' + day0);
  await js(`document.querySelector('#waitBtn').click()`);
  if (await js('state.minute') <= day0[1]) throw new Error('"Czekaj" did not move the clock');
  await js(`OS.open('chat');OS.open('mail')`); await waitFor('window.visible', 'd.app==="mail"');
  await js(`document.querySelector('#nextDayBtn').click()`);
  if (!await js(`state.ui&&state.ui.booting&&document.querySelector('.frame').classList.contains('booting')&&!!document.querySelector('#overlay .power-shutdown')`)) throw new Error('no shutdown screen after "Idź spać"');
  await shot('shutdown-' + lang);
  await settle(`!!document.querySelector('#daySummary')`, 'dialog.opened', 'd.id==="daySummary"', 20000).catch(() => {});   // the shutdown and boot screens take their real seconds
  if (!await js(`!!document.querySelector('#daySummary')`)) throw new Error('the morning does not open with the diary');
  if (await js(`document.querySelectorAll('.win').length`) !== 0) throw new Error('windows left open after the boot');
  if (!await js('state.ui.booting')) throw new Error('booting flag cleared before the diary closed');
  const held = await js('state.minute'); await step(12);   // twelve beats by hand: the clock stands behind the open diary
  if (await js('state.minute') !== held) throw new Error('the clock runs behind the open diary');
  await shot('morning-' + lang);
  await js(`document.querySelector('#daySummary [data-ds="ok"]').click()`); await waitFor('dialog.closed', 'd.id==="daySummary"');
  if (await js('state.ui.booting')) throw new Error('booting flag not cleared after the diary');
  await shot('fresh-desktop-' + lang);
  await js('window.QUICK_BOOT=true');
  for (let i = 0; i < 12 && !await js('state.over'); i++) {
    await js(`document.querySelector('#daySummary [data-ds="ok"]')?.click();document.querySelector('#nextDayBtn').click()`);
  }
  const end = await js(`({day:state.day,minute:state.minute,over:state.over,ending:state.ending&&(state.ending.id||state.ending),outcomes:typeof ENDING!=='undefined'?ENDING.OUTCOMES:null,sleepOff:document.querySelector('#nextDayBtn').disabled,waitOff:document.querySelector('#waitBtn').disabled,week:state.events.filter(e=>e.type==='week').length})`);
  if (end.day !== 7 || end.minute !== 1080 || !end.over) throw new Error('the week did not reach the finale: ' + JSON.stringify(end));
  if (end.outcomes && !end.outcomes.includes(end.ending)) throw new Error('outcome not in ENDING.OUTCOMES: ' + JSON.stringify(end));
  if (!end.sleepOff || !end.waitOff) throw new Error('time controls still on after the finale');
  await shot('week-end-' + lang);
  await js(`document.querySelector('#ending')?.remove()`);
  for (const [app, extra] of [['web', "webPage='forum';"], ['web', "webPage='home';"], ['chat', ''], ['mail', ''], ['archive', '']]) {
    await js(`OS.open('${app}');${extra}OS.refresh('${app}')`); await waitFor('window.visible', `d.app==="${app}"`);
  }
  await shot('week-' + lang);
  await js(`document.querySelector('#trayEgo').click()`);
  if (!await js(`!!document.querySelector('#egoLog')`)) throw new Error('the EGO history popup did not open');
  await shot('ego-history-' + lang);
  await js(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`);
  const street = await js('(state.street||[]).length');
  return `ending ${end.ending}, ${end.week} week events, street ${street}`;
}

// ---- One interface (docs/director-review.md 8): the words of every window, and the layout of the busiest moment.
// Visible text of the page, without people's own lines (chat, mail bodies, forum posts, profile lists, real-world events), plus labels and tooltips.
const SEE_TEXT = `(()=>{const skip='.messages,.mailread,.mail-list,.forum-entry,.cal-irl,.profile-body li,.archive-context td,.ctx-skip,#presenceToasts .chat';
  const out=[],w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  for(let n=w.nextNode();n;n=w.nextNode()){const p=n.parentElement,t=n.data.trim();if(!t||!p||/^(SCRIPT|STYLE|NOSCRIPT)$/.test(p.tagName)||p.closest(skip)||(p.checkVisibility&&!p.checkVisibility()))continue;out.push(t)}
  for(const e of document.querySelectorAll('[aria-label],[title],[placeholder],[alt]')){if(e.closest(skip)||(e.checkVisibility&&!e.checkVisibility()))continue;for(const a of ['aria-label','title','placeholder','alt']){const v=e.getAttribute(a);if(v)out.push(v)}}
  return out})()`;
const WORDS_PL_OUT = [   // the "Not used any more" column (8.1), and English interface words in the Polish game
  [/\bIta?\b/, 'It / Ita'], [/Komunikator/i, 'Komunikator'], [/Messenger/i, 'Messenger'], [/Obrazy|Moje obrazy/, 'Obrazy'], [/Archiwum/i, 'Archiwum'], [/\bKopie\b/, 'Kopie'],
  [/screenshot/i, 'screenshot'], [/Data i godzina/, 'Data i godzina'], [/Historia podpowiedzi/, 'Historia podpowiedzi'], [/\bobraz\b(?! tej osoby)/i, 'obraz'], [/zrzut\w* ekran/i, 'zrzut ekranu'], [/capture_\d|\.png\b/, 'plik capture_NNNN.png'],
  [/\b(Settings|Send|Reply|Inbox|Folders?|Briefcase|Calendar|Captures?|Continue|Skip|Back|Close|Minimi[sz]e|Maximi[sz]e|Delete|Save as|Wait|Go to sleep|Hints?|Sound|Language|Advanced|Loading|Ready|Connected|Mailbox|Empty|Pictures|Copies|People|Cancel|Reply speed|Text size)\b/, 'English UI word'],
];
const WORDS_EN_OUT = [
  [/\bIt (thinks|knows|saw|archive)\b|It’s picture|\bIta\b/, 'It / Ita'], [/Komunikator/i, 'Komunikator'], [/Messenger/i, 'Messenger'], [/\bPictures\b|My pictures/, 'Pictures'], [/\bArchive\b/, 'Archive'], [/\bCopies\b/, 'Copies'],
  [/screenshot/i, 'screenshot'], [/Date and Time/, 'Date and Time'], [/Hint history/, 'Hint history'], [/capture_\d|\.png\b/, 'plik capture_NNNN.png'],
  [/\b(Wyślij|Zamknij|Odpowiedz|Ustawienia|Poczta|Kalendarz|Aktówka|Zrzuty?|Dalej|Wróć|Czekaj|Idź|spać|Brak|Zaawansowane|Samouczek|Gotowe|Połączono|Moje dokumenty|Usuń|Zapisz|Folder|Skrzynka|Odebrane|Wysłane|Nowa|Temat|Treść)\b/, 'Polish UI word'],
  [/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/, 'Polish letters'],
];
// Plays two days like a newcomer (EGO's "Zrób to", Czekaj, Idź spać) and keeps every line of text it sees.
async function playTwoDays({ js, waitFor, step }, seen) {
  const take = async () => { for (const t of await js(SEE_TEXT)) seen.add(t); };
  const t0 = Date.now();
  while (Date.now() - t0 < 120000) {
    const s = await js(`({day:state.day,min:state.minute,over:!!state.over,ds:!!document.querySelector('#daySummary'),goal:!!document.querySelector('#goalCard'),hdo:!!document.querySelector('#egoHint:not(.hidden) .ego-hint-do'),wait:(b=>!!b&&!b.disabled)(document.querySelector('#waitBtn')),sleep:(b=>!!b&&!b.disabled)(document.querySelector('#nextDayBtn'))})`);
    await take();
    if (s.day >= 2 || s.over) break;
    if (s.ds) { await js(`document.querySelector('#daySummary [data-ds="ok"]')?.click()`); await waitFor('dialog.closed', 'd.id==="daySummary"'); continue; }
    if (s.goal) { await js(`document.querySelector('#goalCard button')?.click()`); await waitFor('dialog.closed', 'd.id==="goalCard"'); continue; }
    if (s.hdo) { await js(`document.querySelector('#egoHint .ego-hint-do')?.click()`); await waitFor('hint.taken', null, 8000).catch(() => {}); continue; }
    if (s.min >= 20 * 60 && s.sleep) { await js(`document.querySelector('#nextDayBtn').click()`); await waitFor('power.up', null, 8000).catch(() => {}); continue; }
    if (s.wait) { await js(`document.querySelector('#waitBtn').click()`); continue; }
    await step(3);   // nothing to press: three beats by hand
  }
  await take();
}
async function seeEverything(ctx, seen) {
  const { js, waitFor } = ctx, take = async () => { for (const t of await js(SEE_TEXT)) seen.add(t); };
  await js(`document.querySelectorAll('#daySummary,#goalCard,#ending').forEach(e=>e.remove());document.querySelector('#overlay').classList.add('hidden');state.ui={booting:false}`);
  await js(`state.activeNpc=Object.keys(state.chats).find(k=>state.chats[k].length)||state.activeNpc;OS.open('chat');OS.refresh('chat')`); await waitFor('window.visible', 'd.app==="chat"');
  await js(`OS.capture({window:'chat'})`); await waitFor('capture.done'); await take();
  for (const k of ['mail', 'web', 'archive', 'briefcase', 'calendar']) { await js(`OS.open('${k}');OS.refresh('${k}')`); await waitFor('window.visible', `d.app==="${k}"`); await take(); }
  await js(`composeMail(false)`); await take();
  await js(`mailFolder='sent';OS.refresh('mail')`); await take();
  await js(`ProfileWin.open(state.activeNpc,'archive')`); await waitFor('window.visible', 'd.app==="profile"'); await take();
  await js(`ProfileWin.open(state.activeNpc,'public')`); await waitFor('window.visible', 'd.app==="profile"'); await take();
  await js(`document.querySelector('#startBtn').click()`); await take(); await js(`document.querySelector('#startMenu').classList.add('hidden')`);
  await js(`document.querySelector('#trayEgo').click()`); await take(); await js(`document.querySelector('#egoLog')?.remove()`);
  await js(`settingsScreen();document.querySelectorAll('.set-adv').forEach(d=>d.open=true)`); await waitFor('dialog.opened', 'd.id==="settings"'); await take();
  await js(`launcher()`); await waitFor('dialog.opened', 'd.id==="menu"'); await take();
}
const seenWords = async (ctx, lang) => {
  const seen = new Set();
  await ctx.start(lang);
  await ctx.js(`window.QUICK_BOOT=true;state.settings=state.settings||{};`);
  await playTwoDays(ctx, seen);
  await seeEverything(ctx, seen);
  return [...seen];
};
Object.assign(scenarios, {
  // Two days of play and every window in both languages: no word of the old names, no English interface word in the Polish game, no Polish one in the English.
  async words(ctx) {
    const bad = [];
    for (const [lang, rules] of [['PL', WORDS_PL_OUT], ['US', WORDS_EN_OUT]]) {
      const lines = await session(async c => seenWords(c, lang));
      for (const t of lines) for (const [re, label] of rules) { const m = re.exec(t); if (m) bad.push(`${lang} ${label}: "${t.slice(Math.max(0, m.index - 30), m.index + 40)}"`); }
    }
    if (bad.length) throw new Error(`${bad.length} offenders: ` + [...new Set(bad)].slice(0, 40).join(' | '));
    return 'no old name, no wrong-language interface word in two days of both games';
  },
  // The layout of the busiest moment and of every window in both languages, at 1366x800 and at the scale of a 1024x700 window.
  async interface() {
    const all = [];
    for (const lang of ['PL', 'US']) all.push(...await session(async ({ js, start, shot, waitFor }) => {
      const fails = [];
      await start(lang);
      await js(`state.ui={booting:false};for(let i=0;i<300&&!(state.chats.adam||[]).length;i++)CLOCK.tick(state)`);
      const keys = await js(`Object.keys(configs).filter(k=>!demoOff(k))`);
      for (const k of keys) { await js(`document.querySelectorAll('.win').forEach(w=>w.remove());OS.open('${k}');OS.refresh('${k}')`); await waitFor('window.visible', `d.app==="${k}"`); await shot(`interface-${k}-${lang}`); }
      await js(`document.querySelectorAll('.win').forEach(w=>w.remove());activeWin=null`);
      // the busiest moment: every window, notices, a stamp
      for (const k of keys) { await js(`OS.open('${k}')`); }
      await js(`OS.stamp('NOTED!')`); await sleep(450);   // a real animation is measured: the stamp is mid-pop
      const stamp = await js(`(()=>{const fr=document.querySelector('.frame').getBoundingClientRect(),eg=document.querySelector('#ego b').getBoundingClientRect();return {shown:document.querySelector('#ego').classList.contains('pop'),inside:eg.left>=fr.left&&eg.right<=fr.right&&eg.top>=fr.top&&eg.bottom<=fr.bottom}})()`);
      await js(`for(const [t,rank] of [['Marek: tekst jeden',2],['Ania: tekst dwa',2],['Nowa poczta: trzy',4],['Piotr: cztery',4],['Ewa: pięć',4]])OS.notify({text:t,kind:'info',rank})`); await waitFor('notice.shown');
      await shot(`interface-busy-${lang}`);
      const lay = await js(`(()=>{const d=document.querySelector('#desktop'),DW=d.clientWidth,DH=d.clientHeight,ws=[...document.querySelectorAll('.win')].map(w=>({k:w.dataset.key,x:w.offsetLeft,y:w.offsetTop,w:w.offsetWidth,h:w.offsetHeight,z:+w.style.zIndex||0})),o=[];
        for(const a of ws)for(const b of ws){if(a===b||b.z<=a.z)continue;if(b.x<a.x+a.w&&b.x+b.w>a.x&&b.y<a.y+26&&b.y+b.h>a.y)o.push(b.k+' covers the title bar of '+a.k)}
        const corner=ws.filter(w=>w.x+w.w>DW-275&&w.y+w.h>DH-128).map(w=>w.k);
        const fr=document.querySelector('.frame').getBoundingClientRect(),eg=document.querySelector('#ego b').getBoundingClientRect();
        return {n:ws.length,o,corner,toasts:document.querySelectorAll('#presenceToasts .ptoast').length,compact:document.querySelector('#tasks').classList.contains('compact'),
          egoIn:eg.left>=fr.left&&eg.right<=fr.right&&eg.top>=fr.top&&eg.bottom<=fr.bottom,egoShown:document.querySelector('#ego').classList.contains('pop')}})()`);
      if (lay.o.length) fails.push(`${lang}: ${lay.o.join(', ')}`);
      if (lay.corner.length) fails.push(`${lang}: windows in EGO's corner: ${lay.corner.join(', ')}`);
      if (lay.toasts > 2) fails.push(`${lang}: ${lay.toasts} notices at once`);
      if (lay.n > 5 && !lay.compact) fails.push(`${lang}: the taskbar is not compact with ${lay.n} windows`);
      if (!stamp.shown || !stamp.inside) fails.push(`${lang}: the stamp is missing or cut by the frame`);
      // the scale of a 1024x700 window: the frame is the same 960x720 world, only smaller
      await js(`document.documentElement.style.setProperty('--scale',Math.min((1024-24)/960,(700-24)/720))`); await sleep(300);   // the css scale transition is photographed when it has settled
      await shot(`interface-busy-1024-${lang}`);
      await js(`resizeFrame()`);
      // Esc closes the top window
      const before = await js(`document.querySelectorAll('.win').length`);
      await js(`document.querySelector('#presenceToasts')?.replaceChildren();document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`);
      if (await js(`document.querySelectorAll('.win').length`) !== before - 1) fails.push(`${lang}: Esc did not close the top window`);
      // the language button in the tray switches the language at once
      const had = await js(`state.region`);
      await js(`document.querySelector('#trayRegion').click()`);
      if (await js(`state.region`) === had) fails.push(`${lang}: the tray language button did not switch`);
      // a disabled time button says why
      await js(`state.over=true;OS.taskbar.sync();OS.taskbar.reflect()`);
      if (!await js(`document.querySelector('#waitBtn').disabled&&document.querySelector('#waitBtn').title.length>8`)) fails.push(`${lang}: a disabled Czekaj gives no reason`);
      // the demo: no Phone, no Profil, no Samouczek, one Idź spać in the start menu
      await js(`state.over=false;OS.refresh('all');renderStart()`);
      const menu = await js(`document.querySelector('#startMenu').innerText+'|'+document.querySelectorAll('#startMenu [data-act="nextday"]').length+'|'+document.querySelectorAll('#icons [data-open="phone"]').length`);
      if (/Telefon|Phone|Samouczek|Tutorial|Profil|Profile/.test(menu.split('|')[0]) || menu.split('|')[1] !== '0' || menu.split('|')[2] !== '0') fails.push(`${lang}: the demo still shows hidden items: ${menu.replace(/\s+/g, ' ')}`);
      return fails;
    }));
    const fails = all;
    if (fails.length) throw new Error(fails.join(' | '));
    return 'every window in both languages, the busiest moment, Esc, language button, demo hiding';
  },
});

// Notices have a rank (docs/game-model.md 14b.10): six notices of mixed rank at once, two show first, in rank order; a notice about the open chat does not show.
Object.assign(scenarios, {
  async noticeRank({ js, start, shot, waitFor }) {
    await start('PL');
    await js(`state.ui={booting:false};for(let i=0;i<300&&!(state.chats.adam||[]).length;i++)CLOCK.tick(state)`);
    await js(`document.querySelector('#presenceToasts')?.replaceChildren();document.querySelector('#egoHint')?.classList.add('hidden');
      OS.notify({text:'Ewa jest teraz dostępny',kind:'online',rank:5,who:'ewa',state:'online',name:'Ewa'});
      OS.notify({text:'Zapisano',kind:'info',rank:4});
      OS.notify({text:'Nowa poczta: Urząd',kind:'mail',rank:3});
      OS.notify({text:'Piotr: sprawdzisz to?',rank:2,who:'piotr'});
      OS.notify({text:'Ania: dobrze, zrobimy tak',rank:1,who:'ania'});
      OS.notify({text:'Marta jest teraz dostępny',kind:'online',rank:5,who:'marta',state:'online',name:'Marta'});`);
    await waitFor('notice.shown', 'd.text.startsWith("Piotr")');
    const first = await js(`[...document.querySelectorAll('#presenceToasts .ptoast')].map(t=>t.innerText.trim())`);
    await shot('notice-rank-PL');
    if (first.length !== 2 || !/^Ania: /.test(first[0]) || !/^Piotr: /.test(first[1])) throw new Error('the two first notices are not the reply and the new message: ' + JSON.stringify(first));
    const waiting = await js(`OS.notify.pending().map(n=>n.rank).sort().join(',')`);
    if (waiting !== '3,4') throw new Error('the status notices should have been dropped for the two higher ranks, waiting: ' + waiting);
    await waitFor('notice.shown', 'd.text==="Zapisano"', 12000);   // the first two stay 4.5 s, then the next two come
    const next = await js(`[...document.querySelectorAll('#presenceToasts .ptoast')].map(t=>t.innerText.trim())`);
    if (next.length !== 2 || !/^Nowa poczta/.test(next[0]) || next[1] !== 'Zapisano') throw new Error('the next two are mail then the result of the act: ' + JSON.stringify(next));
    // a notice about the chat that is open and in view is not shown at all
    await js(`document.querySelector('#presenceToasts')?.replaceChildren();state.activeNpc='ania';OS.open('chat');OS.refresh('chat');OS.notify({text:'Ania: widzisz mnie?',rank:1,who:'ania'})`);
    await sleep(400);   // a notice that must not appear cannot announce itself: wait longer than the shell's own delay (60 ms) and look
    if (await js(`document.querySelectorAll('#presenceToasts .ptoast').length`) !== 0) throw new Error('a notice about the open chat was shown');
    return 'reply, then message; mail and the act after; statuses dropped; open chat silent';
  },
});

const only = process.argv.slice(2).filter(a => !a.startsWith('--'));
const jobs = process.argv.includes('--serial') ? 1 : Number((process.argv.find(a => a.startsWith('--jobs=')) || '--jobs=4').slice(7)) || 4;
let failed = 0;
async function runOne(name, fn) {
  const t = Date.now();
  try {
    const server = ['chatModel', 'devPanel', 'skipWait'].includes(name) ? await startServer(`SAY adam "${MODEL_LINE}"`, name === 'skipWait' ? 2000 : 0) : null;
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
