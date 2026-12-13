'use strict';
let settingsFromGame=false,mailPending=0;
function refreshTimeControls(){const sleepBtn=$('#nextDayBtn'),waitBtn=$('#waitBtn'),over=!!state.over;
  sleepBtn.textContent=over?L('KONIEC TYGODNIA','WEEK OVER'):L('IDŹ SPAĆ ☾','GO TO SLEEP ☾');sleepBtn.disabled=over;sleepBtn.title=L('Zakończ dzień; noc minie poza ekranem','End the day; the night passes offscreen');
  if(waitBtn){waitBtn.textContent=L('CZEKAJ ▸','WAIT ▸');waitBtn.disabled=over;waitBtn.title=L('Czekaj do następnego zdarzenia (najwyżej 2 godziny)','Wait for the next thing to happen (2 hours at most)')}
  $('#trayRegion').title=L('Język i ustawienia','Language and settings')}
// What the clock delivered while the player watched or waited: sounds, a toast, the open windows.
function clockNews(delivered,quiet){
  const chat=delivered.filter(e=>e.kind==='chat'&&e.shown),mail=delivered.some(e=>e.kind==='mail'&&e.shown);
  if(!quiet){if(chat.length)soundscape.cue('receive');if(mail)soundscape.cue('mail')}
  const last=chat.at(-1);
  if(!quiet&&last&&(state.activeNpc!==last.from||activeWin!=='chat'))showToast(name(last.from)+': '+msgtext(state.chats[last.from].at(-1)));
  else if(!quiet&&mail)mailNotice(delivered.find(e=>e.kind==='mail'&&e.shown));
  if(last&&state.activeNpc===last.from&&activeWin==='chat')state.unread[last.from]=0;
  if(delivered.length){for(const k of ['chat','mail','web'])if($('#win-'+k))renderApp(k);refreshIcons()}
}
// The live minute (main.js, every CLOCK.MIN_MS while no overlay is open). At 01:00 the window end puts It to sleep.
function clockMinute(){
  if(!state.started||state.over||sleeping)return;
  if(state.minute>=CLOCK.END){playSleep();return}
  const out=CLOCK.tick(state);
  clockNews(out);
  if(state.over)return endWeek();
  refreshTop();save();
}
function closeTimeMenus(){$('#timeMenu').classList.add('hidden');$('#startMenu').classList.add('hidden')}
// "Czekaj": run the ticks fast to the next interrupt (at most 2 hours); skips never block on an unanswered message.
function playWait(max=120){
  if(state.over)return;
  closeTimeMenus();
  const r=CLOCK.wait(state,max);
  clockNews(r.delivered);
  const it=r.interrupt;
  if(it&&(it.kind==='reply'||it.kind==='online'))showToast(it.at+' · '+name(it.from)+(it.kind==='reply'?L(' jest przy komputerze.',' is at the computer.'):L(' jest dostępny.',' is online.')));
  if(state.over){endWeek();return}
  if(state.minute>=CLOCK.END){playSleep();return}
  refreshAll();save();queueTutorial();
}
// "Idź spać": the day ends, the night runs offstage, the next day opens at 15:00 with the day summary.
let sleeping=false;
function playSleep(){
  if(state.over||sleeping)return;
  closeTimeMenus();
  tutorialDid(5);
  const start=state.day,beforeMail=state.mail.length,token=sessionToken;
  const r=CLOCK.sleepDay(state);
  if(!r||typeof r.then!=='function'){afterSleep(r,start,beforeMail);return}
  // The model's director is running: the night waits for it (never longer than the client's own timeout), the UI shows a notice.
  sleeping=true;
  showToast(L('Noc mija… świat się układa.','The night passes… the world settles.'));
  for(const id of ['nextDayBtn','waitBtn']){const b=$('#'+id);if(b)b.disabled=true}
  r.catch(()=>[]).then(out=>{
    sleeping=false;
    if(token!==sessionToken)return;
    afterSleep(out||[],start,beforeMail);
    refreshTimeControls();
  });
}
function afterSleep(out,start,beforeMail){
  if(state.over){endWeek();return}
  soundscape.cue('day');
  PIPE.showEgo();
  const mailArrived=state.mail.length>beforeMail,chatArrived=out.some(e=>e.kind==='chat'&&e.shown);
  if(mailArrived||chatArrived)soundscape.deliveries(mailArrived,state.events.some(event=>event.channel==='peer'&&event.day>start));
  refreshAll();save();
  if(typeof DaySummary!=='undefined')DaySummary.show(state,start);else showToast(date()+' · '+(mailArrived||chatArrived?L('Nowe wiadomości.','New messages.'):L('Nowy dzień.','New day.')));
  queueTutorial();
}
// The finale ran (ENDING.finish shows the reckoning when it exists); the clock stops and the time controls are off.
function endWeek(){
  save();refreshAll();
  if(typeof ENDING==='undefined')showToast(L('Piątek, 18:00: spotkanie klubu. Koniec tygodnia.','Friday, 6 pm: the club meeting. The week is over.'));
}
function enterDesktop(){$('.frame').inert=false;soundscape.enter('desktop');$('#overlay').classList.add('hidden');$('#overlay').innerHTML='';state.started=true;refreshAll();if(!goalCard())queueTutorial()}
// The goal of the week, once per game, before the tutorial.
function goalCard(){if(state.goalShown||state.over||typeof document==='undefined')return false;state.goalShown=true;save();const c=document.createElement('div');c.className='goal-card';c.id='goalCard';c.setAttribute('role','dialog');c.innerHTML=`<div><p>${esc(L('Masz tydzień. Do piątkowego zebrania klubu Marek ma upaść, a miasto ma uwierzyć, że to przewidziałeś.','You have a week. By the club meeting on Friday, Mark must fall, and the town must believe you saw it coming.'))}</p><button class="classic" data-goal="ok">${L('Zaczynamy','Let\'s go')}</button></div>`;($('.frame')||document.body).append(c);const b=c.querySelector('button');b.addEventListener('click',e=>{e.stopPropagation();c.remove();queueTutorial()});b.focus();return true}
// Drops queued presence replies and in-flight model turns of the previous game (new game and continue).
function resetRuntime(){if(typeof PRESENCE!=='undefined')PRESENCE.reset();if(typeof LLM!=='undefined')LLM.reset()}
// A fresh timeline per game (F12): world.seed is random base36; a fixed value can be passed (tests, headless runs).
function newSeed(seed){const w=WORLD.ensure(state);w.seed=seed||(()=>{try{const a=new Uint32Array(2);crypto.getRandomValues(a);return a[0].toString(36)+a[1].toString(36)}catch{return Math.random().toString(36).slice(2,12)}})();return w.seed}
function newGame(seed){if(state.started&&!confirm(L('Rozpocząć nową grę? Bieżący zapis zostanie zastąpiony.','Start a new game? The current save will be replaced.')))return;let prefs={region:state.region,fx:state.fx,...soundPrefs(),intro:state.intro,replySpeed:state.replySpeed,textSize:state.textSize,egoFx:state.egoFx};sessionToken++;resetRuntime();state={...initial(),...prefs,started:true};newSeed(typeof seed==='string'?seed:undefined);pending.clear();mailPending=0;document.querySelectorAll('.win').forEach(w=>w.remove());activeWin=null;selectedArchive=null;selectedMail=null;mailFolder='inbox';phoneNumber='';phoneText='';webPage='home';CLOCK.start(state);save();refreshAll();if(state.intro)boot();else enterDesktop()}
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

