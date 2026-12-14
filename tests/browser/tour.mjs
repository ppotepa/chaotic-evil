// Cheap QA tour: two full weeks in parallel (A: PL newcomer pressing "Zrób to"; B: EN, Autopilot EGO, only Czekaj).
// Runs from a local file in an offline tab. Any warning or crash fails the tour.
// Usage: npm run qa:tour. CHROME_PATH overrides the browser.
import { withTestPage } from './chrome.mjs';
import { checkOffline, goOffline } from './offline.mjs';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const out = join(root, 'tests/browser/out/tour');
const page = pathToFileURL(join(root, 'prototype/index.html')).href;
const chromePath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean).find(p => existsSync(p));
if (!chromePath) { console.error('tour cannot run: no Chrome or Edge found (set CHROME_PATH)'); process.exit(1); }
mkdirSync(out, { recursive: true });
// The sleeps left in this file pace the monitor loop and play the time a person takes to read: real time on purpose, nothing the bus announces.
const sleep = ms => new Promise(r => setTimeout(r, ms));
const BUDGET = Number(process.env.TOUR_BUDGET) || 900000;   // per run, ms of play after the start; a run ends at its ending, this is only the cap
const WINS = ['prorok', 'dobry_kolega', 'dziel_i_rzadz'];
const LESSONS = { profile: 1, mail: 2, calendar: 2, forum: 2, briefcase: 3, ego: 4, legend: 5, meeting: 7 };   // director-review 5: one guided visit per feature, on its day
const WPM = Number(process.env.TOUR_WPM)||200;
const READ_PACE = Number(process.env.TOUR_READ_PACE)||1;
const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const words = t => (String(t).match(/\S+/g) || []).length;
const BAD_TEXT = /undefined|NaN|null|\b(city|money|employer|role|it_boasts|trust|suspicion)\s*:/;

// Test-only pace in beats per real second. R/E use TOUR_READ_PACE with normal in-game reply speed.
const PACE = Number(process.env.TOUR_PACE) || 40;
const K = Math.min(1, 10 / PACE);   // real-time limits of the waits shrink with the pace: they are about beats of play, not seconds
const ms = n => Math.max(150, Math.round(n * K));
async function session(fn, pace = PACE) {
  return withTestPage(chromePath, async ({ send, navigate, errors }) => {
    const evaluate = async expr => {
      const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description?.split('\n')[0]);
      return r.result.result.value;
    };
    // The same hook as tests/browser/run.mjs: waitFor resolves on the next BUS event of a kind after the last js() began (TEST_HOOK, shell/page.js).
    let since = 0;
    const js = async expr => {
      since = (await send('Runtime.evaluate', { expression: 'globalThis.TEST_HOOK?TEST_HOOK.n:0', returnByValue: true })).result?.result?.value || 0;
      return evaluate(expr);
    };
    const waitFor = async (kind, pred = null, timeout = 10000) => {
      const r = await evaluate(`TEST_HOOK.waitFor(${JSON.stringify(kind)},${JSON.stringify(pred)},${timeout},${since})`);
      since = r.n;
      return r.data;
    };
    const settle = async (expr, kind, pred = null, timeout = 12000) => {
      const end = Date.now() + timeout;
      while (!await js(expr)) {
        if (Date.now() > end) throw new Error('timeout: ' + expr);
        await waitFor(kind, pred, Math.min(2000, Math.max(250, end - Date.now()))).catch(() => {});
      }
    };
    const shot = async name => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(out, name + '.png'), Buffer.from(r.result.data, 'base64')); };
    await send('Runtime.enable'); await send('Page.enable');
    await goOffline(send);
    await send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 800, deviceScaleFactor: 1, mobile: false });
    const ready = async url => {
      await navigate(url);
      await settle(`OS.dialog.isOpen('menu')`, 'dialog.opened', 'd.id==="menu"');
    };
    await ready(page + '?pace=' + pace);
    await js('localStorage.clear()'); await ready();
    await checkOffline(js);
    return await fn({ js, shot, send, errors, waitFor, settle });
  }, { consoleErrors:true });
}

// A run that has seen no bus event for STALL_BEATS beats of play is stalled: dump what holds it (reasons of the session, dialogs, the top window, EGO's offer and step, the runner's wait, the last 30 events) and a screenshot.
const STALL_BEATS = Number(process.env.TOUR_STALL) || 150;
const DUMP = `(()=>{const o=x=>{try{return x()}catch(e){return 'ERR '+e.message}};const h=HINTS.next?o(()=>HINTS.next(state,{})):null;
  return JSON.stringify({day:state.day,min:state.minute,beats:PULSE.beats,held:o(()=>SESSION.held(state)),dialogs:o(()=>OS.dialog.list()),top:typeof activeWin==='undefined'?null:activeWin,
  windows:o(()=>OS.list?OS.list():[...document.querySelectorAll('.win')].map(w=>w.dataset.key+(w.classList.contains('minimized')?'(min)':''))),
  balloonShown:o(()=>OS.balloon.shown()),offer:o(()=>{const e=document.querySelector('#egoHint');return e&&!e.classList.contains('hidden')?e.innerText.replace(/\\s+/g,' ').slice(0,100):null}),next:h&&h.id,
  runner:o(()=>({busy:EGO.runner.busy(),waited:EGO.runner.waited(),failed:EGO.runner.failed(),status:EGO.runner.status()})),guide:o(()=>HINTS.guideOn(state)&&(HINTS.guideHint(state)||{}).id),
  pending:o(()=>EGO.rules.pendingReply(state)),autopilot:!!(state.settings&&state.settings.autopilot),events:TEST_HOOK.recent(30)},null,1)})()`;
async function tour(spec, { js, shot, errors, waitFor, settle }) {
  const mode = spec.id, lang = spec.lang;
  const reading = ms => sleep(ms / READ_PACE);
  const tms = n => spec.read ? n / READ_PACE : ms(n);
  const W = [], warn = s => { if (!W.includes(s)) W.push(s); };
  const stats = { acts: 0, hint: {}, hintDay: {}, ending: null, days: 0, readMs: 0, secs: 0, hiAt: null };
  // Sample only the foreground text. A stable item is billed once, even if it stays on screen for many samples.
  const sampled=new Set();
  stats.words={};stats.decisions=0;stats.changedBeforeClick=0;
  const readVisible=async()=>{
    const items=await js(`(()=>{
      const out=[], collect=(kind,sel)=>document.querySelectorAll(sel).forEach(e=>{
        const r=e.getBoundingClientRect(),t=e.innerText?.trim();
        if(!t||!r.width||!r.height||r.bottom<0||r.top>innerHeight)return;
        if(e.closest('.win')&&e.closest('.win').id!=='win-'+activeWin)return;
        if(e.closest('.messages,.ego-log-body')){
          const v=e.closest('.messages,.ego-log-body').getBoundingClientRect();
          if(r.bottom<=v.top||r.top>=v.bottom)return;
        }
        out.push([kind,t]);
      });
      if(document.querySelector('#ending'))collect('ending','#ending');
      else if(document.querySelector('#daySummary'))collect('diary','#daySummary');
      else{
        if(document.querySelector('#egoHint:not(.hidden)')&&tourOpener.current)tourOpener.current.sampled=true;
        collect('hint','#egoHint:not(.hidden) .ego-hint-text');
        collect('chat','#egoHint:not(.hidden) .ego-effect-text');
        collect('other','#egoHint:not(.hidden) .ego-effect-attachment');
        collect('notice','#presenceToasts .ptoast');
        collect('chat','.messages .msg p');
        collect('mail','.mailread');
        collect('other','.forum-entry,.profile-body,.archive-context,.cal-diary,.bc-side,#egoLog .ego-matter-main');
      }
      return out;
    })()`);
    let n=0;
    for(const [kind,t] of items){
      const key=kind+'|'+t;
      if(sampled.has(key))continue;
      sampled.add(key);const w=words(t);n+=w;stats.words[kind]=(stats.words[kind]||0)+w;
    }
    if(n){const duration=n/WPM*60000;stats.readMs+=duration;await reading(duration)}
    return n;
  };
  const auto = spec.auto;
  const shots = {};
  const snap = async name => { if (shots[name]) return; shots[name] = 1; await shot(`${mode}-${name}`); };
  await js(`window.QUICK_BOOT=true;state.intro=false;document.querySelector('[data-act="language"][data-lang="${lang}"]')?.click()`);
  if (auto) await js(`(state.settings=state.settings||{}).autopilot=true`);
  await js(`document.querySelector('[data-act="new-game"]').click()`);
  await settle(`!!document.querySelector('#goalCard')`, 'dialog.opened', 'd.id==="goalCard"');
  if (spec.seed) await js(`WORLD.ensure(state).seed=${JSON.stringify(spec.seed)}`);
  await snap('1-goal');
  await js(`PRESENCE.speed=${spec.read ? 1 : 20}`);   // reading speed runs at the real pace of the game
  if (spec.read) { const n=words(await js(`document.querySelector('#goalCard').innerText`));stats.words.goal=n;const ms=n/WPM*60000;stats.readMs+=ms;await reading(ms); }
  // Measure delivery on the bus. Polling after a long read or a screenshot can miss the actual arrival by many beats.
  if(spec.read)await js(`(()=>{
    const probe=globalThis.tourOpener={holds:{},offers:[],waitClicks:0};
    // Measure real presentations on the event bus, even when the reader is busy with another window.
    SESSION.onBeat(st=>{
      for(const why of SESSION.held(st))probe.holds[why]=(probe.holds[why]||0)+1;
    });
    BUS.on('control.activated',e=>{if(e.data.name==='time-wait')probe.waitClicks++});
    BUS.on('balloon.shown',e=>{
      const el=document.querySelector('#egoHint');
      const row={id:e.data.id,day:state.day,minute:state.minute,pulse:PULSE.beats,
        words:el?.querySelector('.ego-hint-text')?.innerText.trim().split(/\\s+/).length||0,
        action:!!el?.querySelector('.ego-hint-do'),sampled:false};
      probe.offers.push(row);probe.current=row;
    });
    BUS.on('balloon.hidden',()=>{probe.current=null});
    BUS.on('dialog.closed',e=>{if(e.data.id==='goalCard')tourOpener.start=PULSE.beats});
    BUS.on('line.added',e=>{if(e.data.chat==='adam'&&e.data.who==='npc'&&tourOpener.arrival==null)tourOpener.arrival=PULSE.beats});
  })()`);
  if (auto) await js(`HINTS.autopilotBeats=1;(state.settings=state.settings||{}).autopilot=true`);   // a new game starts with fresh settings; set before the guide's first balloon so the autopilot takes the guided steps too
  if (!auto) await js(`document.querySelector('#goalCard button')?.click()`);   // the autopilot closes the goal card by itself
  await waitFor('dialog.closed', 'd.id==="goalCard"', auto ? 30000 : 10000);
  // All steps, including the archive inspection, use the public controls.

  const T0 = Date.now(); const seenOv = new Set(), overlaps = []; let last = '', lastMin = '', stuck = 0, idle = 0, loop = 0, midDone = false;
  let evN = -1, evBeat = 0, dumped = false;
  while (Date.now() - T0 < BUDGET) {
    loop++;
    {
      const p = await js('[TEST_HOOK.n,PULSE.beats]').catch(() => null);
      if (p) { if (p[0] !== evN) { evN = p[0]; evBeat = p[1]; dumped = false; } else if (p[1] - evBeat > STALL_BEATS && !dumped) { dumped = true; console.log(`STALL ${mode} after ${p[1] - evBeat} beats without an event:\n` + await js(DUMP)); await shot(`${mode}-stall`); warn(`${mode}: stalled, no bus event for ${STALL_BEATS} beats (day ${await js('state.day')} ${hm(await js('state.minute'))})`); } }
    }
    const s = await js(`(()=>{const q=x=>document.querySelector(x),h=q('#egoHint'),hv=!!h&&!h.classList.contains('hidden'),wb=q('#waitBtn'),u=state.ui||{};
      const vis=e=>{const b=e.getBoundingClientRect(),c=getComputedStyle(e);return b.width>0&&c.visibility!=='hidden'&&c.opacity!=='0'},tc=q('#tutorialLayer');
      return {hi:!!(state.chats.adam||[]).some(m=>m.week==='d0_adam_hi'),toasts:[...document.querySelectorAll('#presenceToasts .ptoast')].filter(vis).length,
      balloons:(hv?1:0)+(tc&&!tc.classList.contains('hidden')&&q('#tutorialCard')&&vis(q('#tutorialCard'))?1:0),stamps:document.querySelectorAll('#ego.pop').length,
      day:state.day,min:state.minute,end:!!q('#ending'),ds:!!q('#daySummary'),boot:!!u.booting,hold:!!u.hold,hv,htxt:hv?(q('#egoHint .ego-hint-text')?.innerText||''):'',
      offer:q('#egoHint .ego-hint-do')?.dataset.offer||'',hdo:hv&&!!q('#egoHint .ego-hint-do'),hwork:hv&&h.classList.contains('working'),wbOpen:!!wb&&!wb.disabled&&!wb.classList.contains('locked')}})()`).catch(() => null);
    if (!s) { await sleep(200); continue; }
    stats.days = Math.max(stats.days, s.day);
    if (spec.read && s.hi && stats.hiAt == null) stats.hiAt = await js(`Number.isFinite(tourOpener.arrival-tourOpener.start)?Math.max(0,tourOpener.arrival-tourOpener.start)*1000:null`);
    if(spec.read&&await readVisible())continue;
    if (s.toasts > 2) warn(`9: ${mode} ${s.toasts} notices at once (day ${s.day})`);
    if (s.balloons > 1) warn(`9: ${mode} ${s.balloons} balloons at once (day ${s.day})`);
    if (s.stamps > 1) warn(`9: ${mode} ${s.stamps} stamps at once (day ${s.day})`);
    if (s.end) break;
    if (s.boot && !s.hold && s.wbOpen) warn(`${mode}: Czekaj enabled while booting (day ${s.day})`);
    if (s.hv && s.htxt && s.htxt !== last) {
      stats.hint[s.htxt] = (stats.hint[s.htxt] || 0) + 1; last = s.htxt;
      { const k = s.day + '|' + s.htxt; stats.hintDay[k] = (stats.hintDay[k] || 0) + 1; }
      if (process.env.TOUR_DEBUG) console.log(mode, ((Date.now() - T0) / 1000).toFixed(0) + 's', 'day', s.day, hm(s.min), s.hdo ? '[do]' : '[no button]', s.htxt.replace(/\s+/g, ' ').slice(0, 90));
    }
    if (!s.hv) last = '';
    // overlap of notices with the hint
    if (s.hv) {
      const ovq = () => js(`(()=>{const e=document.querySelector('#egoHint'),r=e.getBoundingClientRect();return [...document.querySelectorAll('#presenceToasts > *')].filter(n=>{const b=n.getBoundingClientRect(),c=getComputedStyle(n);return b.width&&c.visibility!=='hidden'&&c.opacity!=='0'&&b.left<r.right&&b.right>r.left&&b.top<r.bottom&&b.bottom>r.top}).map(n=>{const b=n.getBoundingClientRect();return n.innerText.slice(0,40)+' @'+[b.left,b.top,b.right,b.bottom].map(Math.round)+' balloon@'+[r.left,r.top,r.right,r.bottom].map(Math.round)+' box.bottom='+document.querySelector('#presenceToasts').style.bottom+' h='+OS.balloon.height()+' computed='+getComputedStyle(document.querySelector('#presenceToasts')).bottom+' offH='+document.querySelector('#egoHint').offsetHeight+' boxH='+document.querySelector('#presenceToasts').offsetHeight})})()`);
      let ov = await ovq(); if (ov.length) { await sleep(450); ov = await ovq(); }   // ignore the 0.25 s slide of the notices
      if (ov.length) { if (process.env.TOUR_DEBUG) console.log(mode, 'overlap', ov[0]);
      const k = ov[0] + s.day; if (!seenOv.has(k)) { seenOv.add(k); overlaps.push(`day ${s.day} "${ov[0]}"`); } }
    }
    if (process.env.TOUR_DEBUG && loop % 6 === 0 && s.day === 0) console.log(mode, 'probe', s.day, hm(s.min), JSON.stringify(await js(`(()=>{const u=Object.entries(state.chats).map(([k,l])=>[k,TALK.unseen(state,k).filter(m=>m.who===\'npc\').length]).filter(x=>x[1]);const n=HINTS.next(state,{force:true});return {cand:EGO.rules.candidates(state,{}).map(c=>c.id).slice(0,12),nx:(HINTS.next(state,{})||{}).id,last:state.hints&&state.hints.last,now:state.day*1440+state.minute,shown:Object.keys((state.hints&&state.hints.shown)||{}).length,adam:state.chats.adam.map(m=>[m.week,m.at,m.seenAt&&m.seenAt.minute]).slice(-3),heard:EGO.F.heardLine(state),unseen:u,view:state.activeNpc,win:activeWin,next:n&&n.id,hold:!!(state.ui||{}).hold,guide:HINTS.guideOn(state),cool:state.hints&&state.hints.last}})()`).catch(e => String(e))));
    if (loop % 8 === 0) {
      const t = await js(`document.body.innerText`);
      const m = BAD_TEXT.exec(t);
      if (m) warn(`${mode}: suspicious text "${t.slice(Math.max(0, m.index - 25), m.index + 35).replace(/\s+/g, ' ')}" (day ${s.day})`);
    }
    if (s.ds && auto) { await waitFor('dialog.closed', 'd.id==="daySummary"', 30000).catch(() => {}); await snap('2-day1-diary'); continue; }   // the autopilot closes the diary by itself (game/ego/ego.js autoDialogs)
    if (s.ds) {
      await snap('2-day1-diary');
      await js(`document.querySelector('#daySummary [data-ds="ok"]')?.click()`); await waitFor('dialog.closed', 'd.id==="daySummary"'); continue;
    }
    if (s.boot) { await sleep(120); continue; }
    if(!auto&&await js("OS.dialog.isOpen('egoLog')&&!EGO.runner.busy()")){
      // The list owns keyboard focus. Close it via the visible control before accepting a new instruction.
      if(spec.read){stats.decisions++;await reading(1500)}
      await js("document.querySelector('#egoLog [data-act=\"ego.logclose\"]')?.click()");
      continue;
    }
    if (auto && !shots['3-chat-act'] && s.day >= 2) { await js(`state.activeNpc=Object.keys(state.chats).sort((a,b)=>state.chats[b].length-state.chats[a].length)[0]||state.activeNpc;OS.open('chat');OS.refresh('chat')`); await waitFor('window.visible', 'd.app==="chat"'); await snap('3-chat-act'); await js(`document.querySelector('#win-chat')?.remove()`); }
    if (!spec.read && !midDone && s.day >= 3 && s.min >= 18 * 60) {
      midDone = true;
      await js(`document.querySelector('#trayEgo').click()`); await snap('4-ego-history');
      await js(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));document.querySelector('#egoLog')?.remove()`);
      await js(`(()=>{const id=Object.keys(state.contacts||{}).find(i=>(ProfileWin.archiveData(state,i).legend||[]).length)||'adam';ProfileWin.open(id,'archive')})()`); await waitFor('window.visible', 'd.app==="profile"'); await snap('5-legend');
      await js(`document.querySelector('#win-profile')?.remove()`);
      await js(`OS.open('calendar')`); await waitFor('window.visible', 'd.app==="calendar"'); await snap('6-calendar');
      await js(`document.querySelector('#win-calendar')?.remove()`);
    }
    // act: click "Zrób to" (A), else wait
    let acted = false;
    if (!auto && s.hv && !s.hdo && !s.hwork && await js(`!!document.querySelector('#egoHint:not(.hidden) .ego-defer')`)) {
      // This route uses only visible choices. With no proposed answer it explicitly chooses Later.
      if(spec.read){stats.decisions++;await reading(1500)}
      await js(`document.querySelector('#egoHint:not(.hidden):not(:has(.ego-hint-do)) .ego-defer')?.click()`);
      acted=true;
    } else if (!auto && s.hv && s.hdo && !s.hwork) {
      // the player reads before pressing: a line that arrived is read after a few beats of play, and the guide's "wait a moment" step ends when Marek's line is read
      if(spec.read){
        stats.decisions++;await reading(1500);
        const done=await js(`(()=>{
          const b=document.querySelector('#egoHint:not(.hidden) .ego-hint-do');
          if(!b||b.disabled||b.dataset.offer!==${JSON.stringify(s.offer)})return false;
          b.click();return true;
        })()`);
        if(!done){stats.changedBeforeClick++;continue}
      }
      else await js(`document.querySelector('#egoHint .ego-hint-do')?.click()`);
      // the step ends when the balloon goes (balloon.hidden: the step was done or the person has not answered yet); a balloon that stays idle did nothing
      for (let i = 0; i < 8; i++) {
        if (await waitFor('balloon.hidden', null, tms(1500)).then(() => true, () => false)) break;
        const st = await js(`(()=>{const h=document.querySelector('#egoHint');return !h||h.classList.contains('hidden')||h.querySelector('.ego-hint-text')?.innerText!==${JSON.stringify(s.htxt)}?'gone':h.classList.contains('working')?'working':'idle'})()`);
        if (st !== 'working') break;
      }
      stats.acts++; acted = true;
      if (stats.acts === 2) await snap('3-chat-act');
    } else if (auto) {
      // Nobody clicks: the autopilot is watched, never helped. The next bus event is the sign of life (a stall is dumped above).
      await waitFor('*', null, 3000).catch(() => {});
    } else if (s.wbOpen) {
      // Nothing to do: let the next offer come (the balloon ticks once a second and the cooldown is in game minutes), else press Czekaj. The autopilot acts and rests by itself;
      // the tour only unsticks it after the longest pause it can make (a read of twelve beats).
      const came = await waitFor(s.hv ? 'balloon.hidden' : 'balloon.shown', null, s.hv ? (s.hdo ? tms(1500) : tms(900)) : tms(2500)).then(() => true, () => false);
      if (!came) {
        await js(`document.querySelector('#waitBtn').click()`); acted = true;
        if (!auto) await waitFor('balloon.shown', null, tms(1500)).catch(() => {});   // a player lets a hint come after each Czekaj
      }
    } else await sleep(120);
    if (acted) {
      const sig = s.day + ':' + (await js('state.minute'));
      stuck = sig === lastMin ? stuck + 1 : 0; lastMin = sig;
      if (stuck >= 20) { warn(`${mode}: day ${s.day} stuck at minute ${s.min} for 20 actions`); stuck = 0; }
    }
  }
  stats.secs = (Date.now() - T0) / 1000; stats.loops = loop; stats.beats = await js('PULSE.beats').catch(() => 0);
  if(spec.read)stats.minutes=stats.secs*READ_PACE/60+(stats.words.goal||0)/WPM;
  await sleep(1200);
  if (auto && !shots['3-chat-act']) {
    // autopilot has no clicks of its own: show the most active chat
    await js(`state.activeNpc=Object.keys(state.chats).sort((a,b)=>state.chats[b].length-state.chats[a].length)[0]||state.activeNpc;OS.open('chat');OS.refresh('chat')`);
  }
  if (process.env.TOUR_DEBUG) for (const e of await js('(state.hints.log||[]).map(e=>[e.day,e.minute,e.kind,e.pl.slice(0,60),!!e.done_for_you,e.act&&e.act.type])')) console.log(mode, 'log', JSON.stringify(e));
  const fin = await js(`(()=>{const e=document.querySelector('#ending');return {end:!!e,id:state.ending&&(state.ending.id||state.ending.ending||state.ending.type||state.ending)||null,day:state.day,
    laughs:[...(e?.querySelectorAll('p')||[])].filter(p=>/Śmieją się ze mnie|They laugh at me/.test(p.innerText)).map(p=>p.innerText.replace(/^[^:]*:\\s*/,'').split(/,\\s*/)),
    rows:[...(e?.querySelectorAll('tbody tr')||[])].map(r=>[...r.cells].map(c=>c.innerText.trim()))}})()`);
  stats.ending = fin.end ? (typeof fin.id === 'object' ? JSON.stringify(fin.id) : fin.id) || '?' : null; stats.days = Math.max(stats.days, fin.day);
  // 3: both paths end in a win; 2: every taught feature was opened on its day; 1: Marek writes within 20 real seconds of the goal card (reading run, real pace).
  if (!fin.end) warn(`3: ${mode} no ending reached in ${BUDGET / 1000}s (day ${fin.day})`);
  else if (!WINS.includes(stats.ending)) warn(`3: ${mode} ended in ${stats.ending}, not a win`);
  const les = await js(`JSON.parse(JSON.stringify((state.hints&&state.hints.lessons)||{}))`); stats.lessons = les;
  for (const [k, d] of Object.entries(LESSONS)) if (les[k] !== d) warn(`2: ${mode} lesson "${k}" ${les[k] === undefined ? 'was never opened' : 'was opened on day ' + les[k]}, expected day ${d}`);
  if (spec.read && (stats.hiAt == null || stats.hiAt > 20000)) warn(`1: ${mode} Marek's first message came ${stats.hiAt == null ? 'never' : (stats.hiAt / 1000).toFixed(1) + ' s'} after the goal card (limit 20 s)`);
  if (spec.read) {
    console.log(mode,'reading sample',stats.words,'decisions',stats.decisions,'pace',READ_PACE,'x');
    const log=await js(`({holds:tourOpener.holds,waitClicks:tourOpener.waitClicks,offers:tourOpener.offers})`);
    const ids=new Set(),byKind={};let repeated=0;
    for(const o of log.offers){
      const id=o.day+'|'+o.id;
      if(ids.has(id))repeated++;else ids.add(id);
      const type=o.id.split(':')[0],metric=byKind[type]??={shown:0,words:0};
      metric.shown++;metric.words+=o.words;
    }
    stats.attention={holdBeats:log.holds,waitClicks:log.waitClicks,shown:log.offers.length,repeated,
      notSampled:log.offers.filter(o=>!o.sampled).length,changedBeforeClick:stats.changedBeforeClick,byKind};
    console.log(mode,'attention',JSON.stringify(stats.attention));
    writeFileSync(join(out,mode+'-attention.json'),JSON.stringify({seed:spec.seed,lang:spec.lang,wpm:WPM,pace:READ_PACE,
      ...stats.attention,decisions:stats.decisions,words:stats.words,minutes:stats.minutes,offers:log.offers},null,2));
    if(stats.minutes>40)warn(`12: ${mode} the week took ${stats.minutes.toFixed(1)} simulated min at reading speed (limit 40)`);
  }
  // 13: the transcript reads like a talk (docs/game-model.md 14b items 9 and 17): no greeting inside an open talk, a person's lines
  // at least 8 game minutes apart unless the second is the reply, and no two people saying the same words on one day.
  if (spec.main) {
    const tr = await js(`(()=>{const out=[];for(const [id,list] of Object.entries(state.chats))for(const m of list){const t=typeof msgtext==='function'?msgtext(m):(m.text||m.pl||'');
      let x=Number.isFinite(m.min)?m.min:null;if(x==null){const r=/^(\\d\\d):(\\d\\d)$/.exec(m.at||'');if(r){x=+r[1]*60+ +r[2];if(x<600)x+=1440}}
      out.push({id,who:m.who,day:m.day,at:m.at,t:String(t),src:m.source||'',abs:x==null?null:(m.day||0)*1440+x})}return out})()`);
    const GREET = /^(czesc|cześć|hej|hejka|witaj|dzien dobry|dzień dobry|hey|hi|hello)\b/i, REPLY = /^reply\./;
    const norm = t => t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim();
    const byChat = {}; for (const m of tr) (byChat[m.id] ||= []).push(m);
    for (const [id, list] of Object.entries(byChat)) {
      let it = false, npc = false, day = null, prev = null;
      for (const m of list) {
        if (m.day !== day) { day = m.day; it = false; npc = false; prev = null }
        if (m.who === 'npc') {
          if (it && npc && GREET.test(m.t.trim())) warn(`13: ${mode} a greeting inside an open talk, ${id} day ${m.day} ${m.at}: "${m.t.slice(0, 50)}"`);
          if (prev && prev.abs != null && m.abs != null && m.abs - prev.abs < 8 && !REPLY.test(m.src)) warn(`13: ${mode} two lines of ${id} ${m.abs - prev.abs} min apart (day ${m.day} ${m.at}), the second is not a reply (${m.src})`);
          npc = true; prev = m;
        } else if (m.who === 'it') it = true;
      }
    }
    const said = new Map();
    for (const m of tr) if (m.who === 'npc' && !REPLY.test(m.src) && m.src !== 'followup' && m.t.trim().length > 8) {
      const k = m.day + '|' + norm(m.t), o = said.get(k);
      if (o && o !== m.id) warn(`13: ${mode} ${o} and ${m.id} say the same words on day ${m.day}: "${m.t.slice(0, 50)}"`);
      said.set(k, m.id);
    }
  }
  await snap('7-reckoning');
  for (const nm of fin.laughs.flat().filter(x => x && x !== 'nikt' && x !== 'nobody'))
    if (fin.rows.some(r => r[0] === nm && /ufa mi|trusts me/.test(r[2]))) warn(`${mode}: reckoning contradiction: ${nm} laughs yet "trusts me"`);
  if (overlaps.length) warn(`${mode}: notices overlap the EGO hint ${overlaps.length}x, first ${overlaps[0]}`);
  // 5: a hint text is shown at most twice a day (a spent hint may come back on another day when its situation changed).
  for (const [k, n] of Object.entries(stats.hintDay)) if (n > 2) { const [d, tx] = [k.split('|')[0], k.slice(k.indexOf('|') + 1)]; warn(`5: ${mode} hint shown ${n} times on day ${d}: "${tx.slice(0, 70)}"`); }
  for (const e of new Set(errors)) warn(`${mode}: ${e}`);
  if (!shots['3-chat-act']) await shot(`${mode}-3-chat-act`);
  const autoActs = await js(`(state.hints&&state.hints.log||[]).filter(e=>e.done_for_you).length`);
  await checkOffline(js);
  return { W, stats, mode, auto: autoActs, spec };
}

// ---- Check 10: no dead control. A mid-week state (day 3); every button, menu entry and start-menu item a newcomer can reach, window by window (PL).
// A click that changes nothing (no DOM change, no state change, no window, no notice) is a WARNING. The clock and the hints are frozen so nothing else changes the page.
async function deadControls({ js, shot, waitFor, settle }) {
  const W = [], warn = s => { if (!W.includes(s)) W.push(s); };
  await js(`window.QUICK_BOOT=true;state.intro=false;document.querySelector('[data-act="language"][data-lang="PL"]')?.click()`);
  await js(`document.querySelector('[data-act="new-game"]').click()`);
  await settle(`!!document.querySelector('#goalCard')`, 'dialog.opened', 'd.id==="goalCard"');
  await js(`document.querySelector('#goalCard button')?.click();HINTS.guideEnd(state,true)`); await waitFor('dialog.closed', 'd.id==="goalCard"');
  for (let i = 0; i < 3; i++) { await js(`document.querySelector('#daySummary [data-ds="ok"]')?.click();document.querySelector('#nextDayBtn').click()`); }   // QUICK_BOOT: each night is over when the click returns
  await settle(`!!document.querySelector('#daySummary')`, 'dialog.opened', 'd.id==="daySummary"');
  await js(`document.querySelector('#daySummary [data-ds="ok"]')?.click()`);
  await js(`PULSE.stop();HINTS.setMode(state,'off');document.querySelector('#egoHint')?.classList.add('hidden')`);
  const day = await js('state.day'); if (day < 3) warn(`10: the probe state is day ${day}, not mid-week`);
  const SNAP = `(()=>{const h=s=>{let x=5381;for(let i=0;i<s.length;i++)x=((x<<5)+x+s.charCodeAt(i))|0;return x};
    return [document.querySelectorAll('.win').length,h(document.body.innerHTML),h(JSON.stringify(state)),location.href].join('|')})()`;
  const CLEAN = `(()=>{document.querySelectorAll('.win,#egoLog,#mornings,.snip-layer,#ending,#daySummary,#goalCard').forEach(e=>e.remove());document.querySelector('#overlay')?.classList.add('hidden');
    document.querySelector('#startMenu')?.classList.add('hidden');document.querySelector('#timeMenu')?.classList.add('hidden');document.querySelector('#presenceToasts')?.replaceChildren();
    if(state.region!=='PL'){state.region='PL'}state.ui={booting:false};state.over=false;activeWin=null;OS.refresh('all');renderStart()})()`;
  const LIST = `(sc)=>[...sc.querySelectorAll('button,[data-act],[data-open],[role=menuitem],.start-item,summary,a[href],.deskicon,.menu-item,[data-ds],[data-end],[data-morning]')].filter(e=>{const b=e.getBoundingClientRect(),c=getComputedStyle(e);return b.width>0&&b.height>0&&c.visibility!=='hidden'&&!e.disabled&&!(e.dataset.folder&&e.dataset.folder===mailFolder)&&!(e.dataset.contact&&e.dataset.contact===state.activeNpc)&&!/\\b(on|active)\\b/.test(e.className)&&!e.closest('.hidden')})`;
  const label = `(e)=>(e.tagName+(e.id?'#'+e.id:'')+(e.dataset&&Object.keys(e.dataset).length?'['+Object.entries(e.dataset).map(([k,v])=>k+'='+v).join(',')+']':'')+' "'+(e.innerText||e.title||e.getAttribute('aria-label')||'').trim().replace(/\\s+/g,' ').slice(0,28)+'"')`;
  const keys = await js(`Object.keys(configs).filter(k=>!demoOff(k))`);
  const scenes = [['desktop', `void 0`, '#desktop,.taskbar'], ['start menu', `document.querySelector('#startBtn').click()`, '#startMenu'],
    ...keys.map(k => ['window ' + k, `OS.open('${k}');OS.refresh('${k}')`, '#win-' + k]),
    ['window web (forum)', `OS.open('web');webPage='forum';OS.refresh('web')`, '#win-web'], ['window mail (sent)', `OS.open('mail');mailFolder='sent';OS.refresh('mail')`, '#win-mail'],
    ['profile', `ProfileWin.open(state.activeNpc,'public')`, '#win-profile']];
  // clicks that would end the page or only move the day on are not probes of "does nothing"
  const SKIP = /new-game|tutorial-restart/;
  let probed = 0;
  for (const [name, setup, root] of scenes) {
    await js(CLEAN); await js(setup); await sleep(150);
    const n = await js(`[...document.querySelectorAll(${JSON.stringify(root)})].flatMap(r=>(${LIST})(r)).length`);
    for (let i = 0; i < Math.min(n, 60); i++) {
      await js(CLEAN); await js(setup); await sleep(120);
      const info = await js(`(()=>{const sc=document.querySelectorAll(${JSON.stringify(root)}),all=[...sc].flatMap(r=>(${LIST})(r)),e=all[${i}];if(!e)return null;
        return {label:(${label})(e),act:e.dataset&&e.dataset.act||''}})()`);
      if (!info || SKIP.test(info.act)) continue;
      const before = await js(SNAP);
      await js(`(()=>{const all=[...document.querySelectorAll(${JSON.stringify(root)})].flatMap(r=>(${LIST})(r));all[${i}].click()})()`); await sleep(260);
      const after = await js(SNAP); probed++;
      if (before === after) warn(`10: dead control in ${name}: ${info.label}`);
    }
  }
  await checkOffline(js);
  return { W, stats: { acts: probed, hint: {}, ending: null, days: await js('state.day'), probed }, mode: 'D', spec: { id: 'D' } };
}

const ONLY = (process.env.TOUR_ONLY || '').split(',').filter(Boolean);   // e.g. TOUR_ONLY=R,D
// A and B (and the dead controls, D) are the tour. The second seeds (A2, B2) and the run at reading speed (R) only with TOUR_FULL=1 (or named in TOUR_ONLY); TOUR_READ=0 drops R from a full tour.
const FULL = process.env.TOUR_FULL === '1';
const SPECS = [
  { id: 'A', lang: 'PL', seed: 'demo-3', main: true }, { id: 'A2', lang: 'PL', seed: 'seed-1', extra: true },
  { id: 'B', lang: 'US', auto: true, seed: 'seed-1', main: true }, { id: 'B2', lang: 'US', auto: true, seed: 'demo-3', extra: true },
  ...(process.env.TOUR_READ === '0' ? [] : [
    { id: 'R', lang: 'PL', seed: 'demo-3', read: true, extra: true },
    { id: 'E', lang: 'US', seed: 'demo-3', read: true, extra: true }
  ]),
];
const t0 = Date.now();
const jobs = [...SPECS.filter(s => ONLY.length ? ONLY.includes(s.id) : (!s.extra || FULL)).map(spec => session(async ctx => {
  const r = await tour(spec, ctx);
  if (spec.main) {
    const names = ['1-goal', '2-day1-diary', '3-chat-act', '4-ego-history', '5-legend', '6-calendar', '7-reckoning'];
    const tiles = names.map(n => { const f = join(out, `${spec.id}-${n}.png`); return existsSync(f) ? `<figure><img src="data:image/png;base64,${readFileSync(f).toString('base64')}"><figcaption>${n}</figcaption></figure>` : `<figure class=m>${n} MISSING</figure>`; });
    const html = `<style>body{margin:0;background:#111;color:#ddd;font:12px monospace;display:grid;grid-template-columns:repeat(4,330px);gap:6px;padding:6px}figure{margin:0}img{width:330px;display:block;border:1px solid #444}.m{height:200px;border:1px solid #a33}</style>` + tiles.join('');
    await ctx.js(`document.open();document.write(${JSON.stringify(html)});document.close()`); await sleep(500);
    await ctx.shot(`sheet-${spec.id}`);
  }
  return r;
}, spec.read ? READ_PACE : PACE).catch(e => ({ W: [`${spec.id}: CRASH ${e.message}`], stats: { acts: 0, hint: {}, ending: null, days: 0 }, mode: spec.id, spec, crashed: true }))),
  ...(ONLY.length && !ONLY.includes('D') ? [] : [session(ctx => deadControls(ctx)).catch(e => ({ W: [`D: CRASH ${e.message}`], stats: { acts: 0, hint: {}, ending: null, days: 0 }, mode: 'D', spec: { id: 'D' }, crashed: true }))])];
const results = await Promise.all(jobs);

for (const r of results) {
  if (r.mode === 'D') { console.log(`D: ${r.stats.probed ?? 0} controls probed in a day-${r.stats.days} state`); continue; }
  const k = Math.max(0, ...Object.values(r.stats.hint));
  if (r.spec.auto && r.auto != null) r.stats.acts += r.auto;
  const extra = r.spec.read ? `, ${(r.stats.minutes || 0).toFixed(1)} min at ${WPM} words/min (reading ${(r.stats.readMs / 60000).toFixed(1)} min, Marek after ${r.stats.hiAt == null ? '-' : (r.stats.hiAt / 1000).toFixed(1) + ' s'})` : '';
  console.log(`${r.mode}: ending ${r.stats.ending ?? 'none'}, ${r.stats.days} days, ${r.stats.acts} acts, ${(r.stats.secs || 0).toFixed(0)} s (${r.stats.beats ?? 0} beats, ${r.stats.loops ?? 0} loops), max hint repeat ${k}${extra}${r.stats.lessons ? ', lessons ' + Object.keys(r.stats.lessons).length + '/8' : ''}`);
}
const all = results.flatMap(r => r.W);
console.log('WARNINGS:' + (all.length ? '' : ' none'));
all.forEach((w, i) => console.log(`${i + 1}. ${w}`));
console.log(`tour: ${((Date.now() - t0) / 1000).toFixed(1)} s, screenshots in tests/browser/out/tour/`);
process.exit(results.some(r => r.crashed) || all.length > 0 ? 1 : 0);
