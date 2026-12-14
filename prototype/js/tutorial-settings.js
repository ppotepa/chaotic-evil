'use strict';
let settingsFromGame=false,mailPending=0;
function refreshTimeControls(){const sleepBtn=$('#nextDayBtn'),waitBtn=$('#waitBtn'),over=!!state.over||timeLocked();
  sleepBtn.textContent=state.over?L('KONIEC TYGODNIA','WEEK OVER'):L('IDŹ SPAĆ ☾','GO TO SLEEP ☾');sleepBtn.disabled=over;sleepBtn.classList.toggle('locked',timeLocked());sleepBtn.title=L('Zakończ dzień; noc minie poza ekranem','End the day; the night passes offscreen');
  if(waitBtn){waitBtn.textContent=L('CZEKAJ ▸','WAIT ▸');waitBtn.disabled=over;waitBtn.classList.toggle('locked',timeLocked());waitBtn.title=L('Czekaj do następnego zdarzenia (najwyżej 2 godziny)','Wait for the next thing to happen (2 hours at most)')}
  $('#trayRegion').title=L('Język i ustawienia','Language and settings')}
// What the clock delivered while the player watched or waited: sounds, a toast, the open windows.
function clockNews(delivered,quiet){
  const chat=delivered.filter(e=>e.kind==='chat'&&e.shown),mail=delivered.some(e=>e.kind==='mail'&&e.shown);
  if(!quiet){if(chat.length)soundscape.cue('receive');if(mail)soundscape.cue('mail')}
  const last=chat.at(-1);
  if(!quiet&&last&&(state.activeNpc!==last.from||activeWin!=='chat'))showToast(name(last.from)+': '+msgtext(state.chats[last.from].at(-1)));
  else if(!quiet&&mail)mailNotice(delivered.find(e=>e.kind==='mail'&&e.shown));
  if(last&&state.activeNpc===last.from&&activeWin==='chat')TALK.seen(state,last.from);
  if(delivered.length){for(const k of ['chat','mail','web'])if($('#win-'+k))renderApp(k);refreshIcons()}
}
// Why the clock stands still is one list, SESSION.held(state) (kernel/session.js): the goal card and the diary set their own reasons, the
// power screens use state.ui.booting, EGO's guided step is a probe in hints.js. The time buttons show the same list, except for the
// reasons that only say the clock is not running anyway (a full screen over the desktop, no game yet, the week over).
const CLOCK_IDLE=['overlay','not-started','reckoning'];
function timeLocked(){syncHolds();return SESSION.held(state).some(r=>!CLOCK_IDLE.includes(r))}
// The page owns two of the reasons: a full screen over the desktop (#overlay), and the dialogs it can lose without a click (a card removed
// by a restore or a test). Called by the driver before every beat and whenever the buttons are asked.
function syncHolds(){
  if(typeof document==='undefined')return;
  const o=$('#overlay');
  if(o&&!o.classList.contains('hidden'))SESSION.hold(state,'overlay');else SESSION.release(state,'overlay');
  if(!$('#goalCard'))SESSION.release(state,'goalcard');
  if(!$('#daySummary'))SESSION.release(state,'diary');
}
// The labels of an ego notice (PIPE.showEgo) are stamped two beats apart; the pulse counts the beats.
BUS.on('notice.raised',e=>{if(e.data.kind==='ego')e.data.labels.forEach((l,i)=>PULSE.later(i*2,()=>ego(l)))});
// What one beat did (the driver calls this): the minute's news, the window end, the typing lines and the answers that arrived.
function showBeat(r){
  if(r.held.length)return;
  if(r.windowEnd){playSleep();return}
  if(r.minute){clockNews(r.delivered);if(state.over){endWeek();return}refreshTop();save()}
  for(const t of r.typing){if(t.on)pending.add(t.id);else pending.delete(t.id)}
  const token=sessionToken;
  for(const a of r.answered)a.done.then(()=>{if(token===sessionToken)replyShown(a.id)});
  presencePaint();
}
function closeTimeMenus(){$('#timeMenu').classList.add('hidden');$('#startMenu').classList.add('hidden')}
// "Czekaj": run the ticks fast to the next interrupt (at most 2 hours); skips never block on an unanswered message.
function playWait(max=120){
  if(state.over||timeLocked())return;
  closeTimeMenus();
  const r=SESSION.wait(state,max);
  clockNews(r.delivered);
  const it=r.interrupt;
  if(it&&(it.kind==='reply'||it.kind==='online'))showToast(it.at+' · '+name(it.from)+(it.kind==='reply'?L(' jest przy komputerze.',' is at the computer.'):L(' jest dostępny.',' is online.')));
  if(state.over){endWeek();return}
  if(state.minute>=CLOCK.END){playSleep();return}
  refreshAll();save();queueTutorial();
}
// "Idź spać": the day ends, the night runs offstage, the next day opens at 15:00 with the day summary.
// The machine is switched off and on between days: a short shutdown screen, the night offstage, the boot screen, a fresh desktop, then
// the diary (the clock waits) and one "while you were away" notice. state.ui.booting is true from the shutdown to the end of the diary.
const POWER_MS={shutdown:1500,boot:2500},CRT_OFF_MS=600,CRT_ON_MS=800;   // the CRT collapse and opening (css misc.css)
function powerScreen(kind,done){
  const ms=typeof document==='undefined'||(typeof window!=='undefined'&&window.QUICK_BOOT)?0:POWER_MS[kind],o=ms&&$('#overlay');
  if(!o){done();return}
  const frame=$('.frame'),token=sessionToken;frame.classList.add('booting');
  const text=kind==='boot'?L('Uruchamianie systemu…','Starting up…'):L('Zamykanie systemu…','Shutting down…');
  o.classList.remove('hidden');
  o.innerHTML=`<div class="bootbox power-${kind}"><div class="boot-logo">CHAOTIC<em>EVIL</em></div><div class="boot-progress"><i></i></div><p>${esc(text)}</p></div>`;
  let fired=false,t=0;
  const go=()=>{
    if(fired)return;fired=true;clearTimeout(t);o.removeEventListener('click',go);
    if(token!==sessionToken){frame.classList.remove('crt-dark');o.classList.remove('crt-off','crt-on');return}
    if(kind==='shutdown'){frame.classList.add('crt-dark');o.classList.add('crt-off');setTimeout(()=>{o.classList.remove('crt-off');if(token===sessionToken)done()},CRT_OFF_MS)}   // the shutdown screen collapses with the desktop   // the picture collapses to a dot, then the night runs
    else done();
  };
  if(kind==='boot'){frame.classList.add('crt-dark');o.classList.remove('crt-off');o.classList.add('crt-on');try{soundscape.cue('boot')}catch{}setTimeout(()=>{frame.classList.remove('crt-dark');o.classList.remove('crt-on')},CRT_ON_MS)}   // the desktop stays dark behind the screen while it opens   // the boot screen opens from a dot
  t=setTimeout(go,ms);o.addEventListener('click',go);
}
// Every window closed and reset, no selection left over: the desktop as after a fresh start.
function freshDesktop(){
  if(typeof document==='undefined')return;
  document.querySelectorAll('.win').forEach(w=>w.remove());
  activeWin=null;selectedArchive=null;selectedMail=null;mailFolder='inbox';phoneNumber='';phoneText='';webPage='home';
  const o=$('#overlay');o.classList.add('hidden');o.innerHTML='';
  refreshAll();
}
// The "while you were away" notice replaces the previous one and hides itself after 8 s.
function awayNotice(text){
  document.querySelectorAll('#presenceToasts .ptoast.away').forEach(n=>n.remove());
  presenceToast(text,'mail');
  const box=$('#presenceToasts'),t=box&&box.lastElementChild;
  if(t){t.classList.add('away');setTimeout(()=>t.remove(),8000)}
}
function endBooting(){if(typeof MORNINGS!=='undefined')MORNINGS.save(state);/* MORNINGS: the morning snapshot, where the boot finishes (js/mornings.js) */if(state.ui){state.ui.booting=false;state.ui.hold=0}refreshTimeControls();if(typeof SKY!=='undefined')SKY.paint(state);if(typeof document!=='undefined'){const f=$('.frame');if(f)f.classList.remove('booting','crt-off','crt-on')}if(typeof HINTS!=='undefined'&&HINTS.flush)HINTS.flush(state)}
// The steps are the session's (closeDay, night, morning); the page plays the shutdown screen after the first and the boot screen and
// the diary after the last.
function playSleep(){
  if(state.over||timeLocked())return;
  closeTimeMenus();
  state.ui={booting:true};refreshTimeControls();
  const token=sessionToken;
  SESSION.closeDay(state);
  powerScreen('shutdown',()=>{
    SESSION.night(state);
    const m=SESSION.morning(state);
    if(!m||typeof m.then!=='function'){afterSleep(m);return}
    // The model's director is running: the night waits for it (never longer than the client's own timeout); the shutdown screen stays.
    m.catch(()=>null).then(res=>{
      if(token!==sessionToken)return;
      afterSleep(res||{start:state.day,delivered:[],mailArrived:false,chatArrived:false,peer:false});
      refreshTimeControls();
    });
  });
}
function afterSleep(res){
  const out=res.delivered,start=res.start;
  if(state.over){endBooting();freshDesktop();endWeek();return}
  save();
  powerScreen('boot',()=>{
    freshDesktop();
    soundscape.cue('day');
    if(res.mailArrived||res.chatArrived)soundscape.deliveries(res.mailArrived,res.peer);
    save();
    // The morning order: yesterday's diary first (the clock waits), then one notice for what the night brought, then EGO may speak.
    const done=()=>{endBooting();const t=typeof DaySummary!=='undefined'?DaySummary.away(out):null;if(t)awayNotice(t);PIPE.showEgo();queueTutorial()};
    if(typeof DaySummary!=='undefined')DaySummary.show(state,start,done);
    else{showToast(date()+' · '+(res.mailArrived||res.chatArrived?L('Nowe wiadomości.','New messages.'):L('Nowy dzień.','New day.')));done()}
    queueTutorial();
  });
}
// The finale ran (ENDING.finish shows the reckoning when it exists); the clock stops and the time controls are off.
function endWeek(){
  save();refreshAll();
  if(typeof ENDING==='undefined')showToast(L('Piątek, 18:00: spotkanie klubu. Koniec tygodnia.','Friday, 6 pm: the club meeting. The week is over.'));
}
function enterDesktop(){$('.frame').inert=false;soundscape.enter('desktop');$('#overlay').classList.add('hidden');$('#overlay').innerHTML='';state.started=true;refreshAll();if(!goalCard())queueTutorial()}
// The goal of the week, once per game; then EGO introduces itself and leads the first evening.
function goalCard(){if(state.goalShown||state.over||typeof document==='undefined')return false;state.goalShown=true;save();state.ui=Object.assign(state.ui||{},{booting:true,hold:1e9});SESSION.hold(state,'goalcard');refreshTimeControls();const c=document.createElement('div');c.className='goal-card';c.id='goalCard';c.setAttribute('role','dialog');c.innerHTML=`<div><p>${esc(L('Masz tydzień. Do piątkowego zebrania klubu Marek ma upaść, a miasto ma uwierzyć, że to przewidziałeś.','You have a week. By the club meeting on Friday, Marek must fall, and the town must believe you saw it coming.'))}</p><button class="classic" data-goal="ok">${L('Zaczynamy','Let\'s go')}</button></div>`;($('.frame')||document.body).append(c);const b=c.querySelector('button');b.addEventListener('click',e=>{e.stopPropagation();c.remove();SESSION.release(state,'goalcard');if(state.tutorial===0&&typeof HINTS!=='undefined'&&HINTS.guideStart)HINTS.guideStart(state);endBooting();queueTutorial()});b.focus();return true}
// Drops queued presence replies and in-flight model turns of the previous game (new game and continue).
function resetRuntime(){if(typeof PRESENCE!=='undefined')PRESENCE.reset();if(typeof LLM!=='undefined')LLM.reset()}
// A fresh timeline per game (F12): world.seed is random base36; a fixed value can be passed (tests, headless runs).
function newSeed(seed){const w=WORLD.ensure(state);w.seed=seed||(()=>{try{const a=new Uint32Array(2);crypto.getRandomValues(a);return a[0].toString(36)+a[1].toString(36)}catch{return Math.random().toString(36).slice(2,12)}})();return w.seed}
function newGame(seed){if(state.started&&!confirm(L('Rozpocząć nową grę? Bieżący zapis zostanie zastąpiony.','Start a new game? The current save will be replaced.')))return;let prefs={region:state.region,fx:state.fx,...soundPrefs(),intro:state.intro,replySpeed:state.replySpeed,textSize:state.textSize,egoFx:state.egoFx,playerName:state.playerName};sessionToken++;resetRuntime();state={...initial(),...prefs,started:true};if(typeof seedPast==='function')seedPast(state);newSeed(typeof seed==='string'?seed:undefined);pending.clear();mailPending=0;document.querySelectorAll('.win').forEach(w=>w.remove());activeWin=null;selectedArchive=null;selectedMail=null;mailFolder='inbox';phoneNumber='';phoneText='';webPage='home';CLOCK.start(state);BUS.emit(state,'session.reset',{cause:'newgame'},'shell');save();refreshAll();const next=()=>{if(state.intro)boot();else enterDesktop()};if(typeof SetupScreen!=='undefined')SetupScreen.run(next);else next()}
function updateSpeaker(){
  const button=$('#traySound');
  button.setAttribute('aria-pressed',String(state.sound));
  button.setAttribute('aria-label',L('Dźwięk','Sound'));
  button.title=state.sound?L('Wycisz dźwięk','Mute audio'):L('Włącz dźwięk','Enable audio');
}
function updateMixer(){
  for(const slider of document.querySelectorAll('[data-volume]')){
    const channel=slider.dataset.volume,value=state.volumes[channel];
    slider.value=value;
    slider.setAttribute('aria-valuetext',value+'%');
    slider.disabled=!state.sound;
    const row=slider.closest('.mix-row');
    row.querySelector('output').value=value+'%';
    row.querySelector('button').disabled=!state.sound||!value;
  }
}
function setSound(enabled){
  state.sound=enabled;
  if(enabled)soundscape.unlock();
  soundscape.mix();
  updateSpeaker();updateMixer();save();
}
function mixerRow(channel,title){
  const id=channel+'Volume';
  return `<div class="mix-row">
    <label for="${id}">${title}</label>
    <input type="range" min="0" max="100" step="1" id="${id}" data-volume="${channel}">
    <output for="${id}"></output>
    <button data-preview="${channel}" aria-label="${L('Odsłuch','Preview')} · ${title}">▶ ${L('Test','Test')}</button>
  </div>`;
}
function settingsScreen(){SettingsScreen.render()}
function settingsBack(){if(settingsFromGame)enterDesktop();else launcher()}
function changeLanguage(region){if(!['PL','US'].includes(region)||state.region===region)return;state.region=region;save();refreshAll();if($('#overlay').querySelector('.ce-settings'))settingsScreen();else if($('#overlay').querySelector('.ce-main'))launcher();else queueTutorial()}
document.addEventListener('click',e=>{if(!e.target.closest('#timeMenu'))$('#timeMenu').classList.add('hidden');queueTutorial()});
window.addEventListener('resize',queueTutorial);document.addEventListener('pointerup',queueTutorial);document.addEventListener('keydown',queueTutorial);

