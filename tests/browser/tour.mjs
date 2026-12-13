// Cheap QA tour: two full weeks in parallel (A: PL newcomer pressing "Zrób to"; B: EN, Autopilot EGO, only Czekaj).
// Collects WARNINGS (never throws on them), takes a fixed screenshot set into tests/browser/out/tour/ and builds contact sheets.
// Usage: npm run qa:tour ; env CHROME_PATH overrides the browser. Exit 1 only on a crash.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const out = join(root, 'tests/browser/out/tour');
const page = pathToFileURL(join(root, 'prototype/index.html')).href;
const chromePath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean).find(p => existsSync(p));
if (!chromePath) { console.log('tour skipped: no Chrome or Edge found (set CHROME_PATH)'); process.exit(0); }
mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const BUDGET = Number(process.env.TOUR_BUDGET) || 55000;   // per run, ms of play after the start
const BAD_TEXT = /undefined|NaN|null|\b(city|money|employer|role|it_boasts|trust|suspicion)\s*:/;

let nextPort = Math.floor(Math.random() * 200);
async function session(fn) {
  const port = 9300 + (nextPort++ % 300);
  const profile = mkdtempSync(join(tmpdir(), 'ce-tour-'));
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
      if (m.method === 'Runtime.exceptionThrown') errors.push('pageerror: ' + (m.params.exceptionDetails.exception?.description?.split('\n')[0] || m.params.exceptionDetails.text));
      if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error: ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 200));
    };
    const send = (method, params = {}) => new Promise(r => { const n = ++id; waiting.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
    const js = async expr => {
      const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description?.split('\n')[0]);
      return r.result.result.value;
    };
    const shot = async name => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, name + '.png'), Buffer.from(r.result.data, 'base64')); };
    await send('Runtime.enable'); await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 800, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: page }); await sleep(1200);
    await js('localStorage.clear()'); await send('Page.reload'); await sleep(1200);
    return await fn({ js, shot, send, errors });
  } finally { ws?.close(); chrome.kill(); await sleep(300); try { rmSync(profile, { recursive: true, force: true }); } catch {} }
}

async function tour(mode, { js, shot, errors }) {
  const lang = mode === 'A' ? 'PL' : 'US';
  const W = [], warn = s => { if (!W.includes(s)) W.push(s); };
  const stats = { acts: 0, hint: {}, ending: null, days: 0 };
  const shots = {};
  const snap = async name => { if (shots[name]) return; shots[name] = 1; await shot(`${mode}-${name}`); };
  await js(`window.QUICK_BOOT=true;state.intro=false;document.querySelector('[data-act="language"][data-lang="${lang}"]')?.click()`); await sleep(150);
  if (mode === 'B') await js(`(state.settings=state.settings||{}).autopilot=true`);
  await js(`document.querySelector('[data-act="new-game"]').click()`);
  for (let i = 0; i < 40; i++) { if (await js(`!!document.querySelector('#goalCard')`)) break; await sleep(150); }
  await sleep(200); await snap('1-goal');
  await js('PRESENCE.speed=20');
  await js(`document.querySelector('#goalCard button')?.click()`); await sleep(300);
  if (mode === 'B') await js(`window.AUTOPILOT_MS=150;(state.settings=state.settings||{}).autopilot=true`);   // a new game starts with fresh settings
  await js(`HINTS.guideEnd(state,true)`); await sleep(200);   // the tour plays on without the guided evening (tests/browser/run.mjs guidedEvening covers it)

  const T0 = Date.now(); const seenOv = new Set(), overlaps = []; let last = '', lastMin = '', stuck = 0, idle = 0, loop = 0, midDone = false;
  while (Date.now() - T0 < BUDGET) {
    loop++;
    const s = await js(`(()=>{const q=x=>document.querySelector(x),h=q('#egoHint'),hv=!!h&&!h.classList.contains('hidden'),wb=q('#waitBtn'),u=state.ui||{};
      return {day:state.day,min:state.minute,end:!!q('#ending'),ds:!!q('#daySummary'),boot:!!u.booting,hold:!!u.hold,hv,htxt:hv?(q('#egoHint .ego-hint-text')?.innerText||''):'',
      hdo:hv&&!!q('#egoHint .ego-hint-do'),hwork:hv&&h.classList.contains('working'),wbOpen:!!wb&&!wb.disabled&&!wb.classList.contains('locked')}})()`).catch(() => null);
    if (!s) { await sleep(200); continue; }
    stats.days = Math.max(stats.days, s.day);
    if (s.end) break;
    if (s.boot && !s.hold && s.wbOpen) warn(`${mode}: Czekaj enabled while booting (day ${s.day})`);
    if (s.hv && s.htxt && s.htxt !== last) { stats.hint[s.htxt] = (stats.hint[s.htxt] || 0) + 1; last = s.htxt; }
    if (!s.hv) last = '';
    // overlap of notices with the hint
    if (s.hv) {
      const ovq = () => js(`(()=>{const e=document.querySelector('#egoHint'),r=e.getBoundingClientRect();return [...document.querySelectorAll('#presenceToasts > *')].filter(n=>{const b=n.getBoundingClientRect(),c=getComputedStyle(n);return b.width&&c.visibility!=='hidden'&&c.opacity!=='0'&&b.left<r.right&&b.right>r.left&&b.top<r.bottom&&b.bottom>r.top}).map(n=>n.innerText.slice(0,40))})()`);
      let ov = await ovq(); if (ov.length) { await sleep(450); ov = await ovq(); }   // ignore the 0.25 s slide of the notices
      if (ov.length) { const k = ov[0] + s.day; if (!seenOv.has(k)) { seenOv.add(k); overlaps.push(`day ${s.day} "${ov[0]}"`); } }
    }
    if (loop % 8 === 0) {
      const t = await js(`document.body.innerText`);
      const m = BAD_TEXT.exec(t);
      if (m) warn(`${mode}: suspicious text "${t.slice(Math.max(0, m.index - 25), m.index + 35).replace(/\s+/g, ' ')}" (day ${s.day})`);
    }
    if (s.ds) {
      await snap('2-day1-diary');
      await js(`document.querySelector('#daySummary [data-ds="ok"]')?.click()`); await sleep(120); continue;
    }
    if (s.boot) { await sleep(120); continue; }
    if (mode === 'B' && !shots['3-chat-act'] && s.day >= 2) { await js(`state.activeNpc=Object.keys(state.chats).sort((a,b)=>state.chats[b].length-state.chats[a].length)[0]||state.activeNpc;openApp('chat');renderApp('chat')`); await sleep(200); await snap('3-chat-act'); await js(`document.querySelector('#win-chat')?.remove()`); }
    if (!midDone && s.day >= 3 && s.min >= 18 * 60) {
      midDone = true;
      await js(`document.querySelector('#trayEgo').click()`); await sleep(150); await snap('4-ego-history');
      await js(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));document.querySelector('#egoLog')?.remove()`);
      await js(`(()=>{const id=Object.keys(state.contacts||{}).find(i=>(ProfileWin.archiveData(state,i).legend||[]).length)||'adam';ProfileWin.open(id,'archive')})()`); await sleep(200); await snap('5-legend');
      await js(`document.querySelector('#win-profile')?.remove()`);
      await js(`openApp('calendar')`); await sleep(150); await snap('6-calendar');
      await js(`document.querySelector('#win-calendar')?.remove()`);
    }
    // act: click "Zrób to" (A), else wait
    let acted = false;
    if (mode === 'A' && s.hv && s.hdo && !s.hwork) {
      await js(`document.querySelector('#egoHint .ego-hint-do')?.click()`);
      for (let i = 0; i < 40; i++) {
        await sleep(100);
        const st = await js(`(()=>{const h=document.querySelector('#egoHint');return !h||h.classList.contains('hidden')||h.querySelector('.ego-hint-text')?.innerText!==${JSON.stringify(s.htxt)}?'gone':h.classList.contains('working')?'working':'idle'})()`);
        if (st === 'gone') break;
        if (st === 'idle' && i > 8) break;
      }
      stats.acts++; acted = true;
      if (stats.acts === 2) { await js(`state.activeNpc=Object.keys(state.chats).find(k=>state.chats[k].length)||state.activeNpc;openApp('chat');renderApp('chat')`); await sleep(200); await snap('3-chat-act'); await js(`document.querySelector('#win-chat')?.remove()`); }
    } else if (s.wbOpen) {
      idle++;
      if (mode === 'B' ? idle >= 25 : (!s.hv || idle >= 3)) {   /* B: the autopilot acts and waits by itself; the tour only unsticks it */ await js(`document.querySelector('#waitBtn').click()`); idle = 0; acted = true; await sleep(mode === 'B' ? 150 : 100); }
      else await sleep(120);
    } else await sleep(120);
    if (acted) {
      const sig = s.day + ':' + (await js('state.minute'));
      stuck = sig === lastMin ? stuck + 1 : 0; lastMin = sig;
      if (stuck >= 20) { warn(`${mode}: day ${s.day} stuck at minute ${s.min} for 20 actions`); stuck = 0; }
    }
  }
  await sleep(1200);
  if (mode === 'B' && !shots['3-chat-act']) {
    // autopilot has no clicks of its own: show the most active chat
    await js(`state.activeNpc=Object.keys(state.chats).sort((a,b)=>state.chats[b].length-state.chats[a].length)[0]||state.activeNpc;openApp('chat');renderApp('chat')`);
  }
  const fin = await js(`(()=>{const e=document.querySelector('#ending');return {end:!!e,id:state.ending&&(state.ending.id||state.ending.ending||state.ending.type||state.ending)||null,day:state.day,
    laughs:[...(e?.querySelectorAll('p')||[])].filter(p=>/Śmieją się ze mnie|They laugh at me/.test(p.innerText)).map(p=>p.innerText.replace(/^[^:]*:\\s*/,'').split(/,\\s*/)),
    rows:[...(e?.querySelectorAll('tbody tr')||[])].map(r=>[...r.cells].map(c=>c.innerText.trim()))}})()`);
  stats.ending = fin.end ? (typeof fin.id === 'object' ? JSON.stringify(fin.id) : fin.id) || '?' : null; stats.days = Math.max(stats.days, fin.day);
  // A must finish the week; B (autopilot, about two days in the budget) must move on by itself. The full autopilot week is covered headless in tests/hints.
  if (mode === 'A' && !fin.end) warn(`A: no ending reached in ${BUDGET / 1000}s (day ${fin.day})`);
  if (mode === 'B' && !fin.end && fin.day < 2) warn(`B: the autopilot did not get past day ${fin.day} in ${BUDGET / 1000}s`);
  await snap('7-reckoning');
  for (const nm of fin.laughs.flat().filter(x => x && x !== 'nikt' && x !== 'nobody'))
    if (fin.rows.some(r => r[0] === nm && /ufa mi|trusts me/.test(r[2]))) warn(`${mode}: reckoning contradiction: ${nm} laughs yet "trusts me"`);
  if (overlaps.length) warn(`${mode}: notices overlap the EGO hint ${overlaps.length}x, first ${overlaps[0]}`);
  // A spent hint may come back when its situation changed, a few times a week; a loop (the old bug) shows as 5 and more.
  for (const [t, n] of Object.entries(stats.hint)) if (n > 4) warn(`${mode}: hint shown ${n} times: "${t.slice(0, 70)}"`);
  for (const e of new Set(errors)) warn(`${mode}: ${e}`);
  if (!shots['3-chat-act']) await shot(`${mode}-3-chat-act`);
  const auto = await js(`(state.hints&&state.hints.log||[]).filter(e=>e.done_for_you).length`);
  return { W, stats, mode, auto };
}

const t0 = Date.now();
const results = await Promise.all(['A', 'B'].map(m => session(async ctx => {
  const r = await tour(m, ctx);
  // 3-chat-act for B was captured late; rebuild the sheet from files now that all exist
  const names = ['1-goal', '2-day1-diary', '3-chat-act', '4-ego-history', '5-legend', '6-calendar', '7-reckoning'];
  const tiles = names.map(n => { const f = join(out, `${m}-${n}.png`); return existsSync(f) ? `<figure><img src="data:image/png;base64,${readFileSync(f).toString('base64')}"><figcaption>${n}</figcaption></figure>` : `<figure class=m>${n} MISSING</figure>`; });
  const html = `<style>body{margin:0;background:#111;color:#ddd;font:12px monospace;display:grid;grid-template-columns:repeat(4,330px);gap:6px;padding:6px}figure{margin:0}img{width:330px;display:block;border:1px solid #444}.m{height:200px;border:1px solid #a33}</style>` + tiles.join('');
  await ctx.js(`document.open();document.write(${JSON.stringify(html)});document.close()`); await sleep(500);
  await ctx.shot(`sheet-${m}`);
  return r;
}).catch(e => ({ W: [`${m}: CRASH ${e.message}`], stats: { acts: 0, hint: {}, ending: null, days: 0 }, mode: m, crashed: true }))));

for (const r of results) {
  const k = Math.max(0, ...Object.values(r.stats.hint));
  if (r.mode === 'B' && r.auto != null) r.stats.acts += r.auto;
  console.log(`${r.mode}: ending ${r.stats.ending ?? 'none'}, ${r.stats.days} days, ${r.stats.acts} acts, max hint repeat ${k}`);
}
const all = results.flatMap(r => r.W);
console.log('WARNINGS:' + (all.length ? '' : ' none'));
all.forEach((w, i) => console.log(`${i + 1}. ${w}`));
console.log(`tour: ${((Date.now() - t0) / 1000).toFixed(1)} s, screenshots in tests/browser/out/tour/`);
process.exit(results.some(r => r.crashed) ? 1 : 0);
