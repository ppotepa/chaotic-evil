'use strict';
/* The time buttons and the page's side of the clock (the day itself is kernel/session.js; the real timer is adapters/driver.js).
 *   clockNews(delivered, quiet)  what the clock delivered while the player watched or waited: sounds, a toast, the open windows
 *   showBeat(r)                  what one beat did (the driver calls it): the minute's news, the window end, the typing lines, the answers
 *   playWait(max)                "Czekaj": the ticks run fast to the next interrupt (at most 2 hours)
 *   playSleep()                  "Idź spać": shutdown screen, the night offstage, boot screen, a fresh desktop, the diary, one notice
 *   freshDesktop() / endBooting() / endWeek()   the desktop as after a fresh start / the boot is over / the finale ran
 *   timeLocked()                 a reason that holds the clock and that the player can still clear (a dialog) */
// What the clock delivered while the player watched or waited: sounds, a toast, the open windows.
// o.summary (after "Czekaj"): when more than one line or letter arrived, one notice sums them up instead of the last line.
function clockNews(delivered,quiet,o={}){
  const chat=delivered.filter(e=>e.kind==='chat'&&e.shown),mails=delivered.filter(e=>e.kind==='mail'&&e.shown),mail=mails.length>0;
  if(!quiet){if(chat.length)soundscape.cue('receive');if(mail)soundscape.cue('mail')}
  const last=chat.at(-1);
  if(!quiet&&o.summary&&chat.length+mails.length>1)OS.notify({text:meanwhile(chat,mails.length),kind:'info',rank:2});
  else if(!quiet&&last&&(state.activeNpc!==last.from||activeWin!=='chat'))chatNotice(last.from,2);
  else if(!quiet&&mail)mailNotice(mails[0]);
  if(delivered.length){for(const k of ['chat','mail','web'])OS.refresh(k);OS.refresh('icons')}
}
// "W międzyczasie: Marta (2), Piotr; 1 list": the people in the order their first line came, a count only above 1, then the letters.
function meanwhile(chat,letters){
  const n=new Map();for(const e of chat)n.set(e.from,(n.get(e.from)||0)+1);
  const people=[...n].map(([id,k])=>name(id)+(k>1?' ('+k+')':'')).join(', ');
  const few=letters%10>=2&&letters%10<=4&&(letters%100<12||letters%100>14);
  const mail=letters?letters+' '+(letters===1?L('list','letter'):few?L('listy','letters'):L('listów','letters')):'';
  return L('W międzyczasie: ','Meanwhile: ')+[people,mail].filter(Boolean).join('; ');
}
// While the clock waits for the words of a due reply (SESSION's 'reply' hold) the "Czekaj" button says so; the label comes back on release.
let waitingShown=false;
function waitingLabel(){
  const on=SESSION.held(state).includes('reply');
  if(on){
    const reason=OS.taskbar.reason();
    OS.taskbar.sync();
    OS.taskbar.set('wait',{label:L('czekam…','waiting…'),enabled:false,locked:true,reason});
  }else if(waitingShown)OS.taskbar.sync();
  waitingShown=on;
}
function replyVisuals(r){
  for(const t of r.typing||[]){if(t.on)pending.add(t.id);else pending.delete(t.id)}
  const token=sessionToken;
  for(const a of r.answered||[])a.done.then(()=>{if(token===sessionToken)replyShown(a.id)});
  presencePaint();
}
// Why the clock stands still is one list, SESSION.held(state) (kernel/session.js): every dialog holds under its id (shell/dialogs.js), the
// power screens use state.ui.booting (shell/power.js), EGO's guided step is a probe in hints.js. The time buttons show the same list, except
// for the reasons that only say the clock is not running anyway (a full screen, no game yet, the week over).
function timeLocked(){OS.dialog.sync();return SESSION.held(state).some(r=>!OS.dialog.idle(r))}
// The labels of an ego notice (PIPE.showEgo) are stamped two beats apart; the pulse counts the beats.
BUS.on('dialog.opened',()=>{if(waitingShown)waitingLabel()});
BUS.on('dialog.closed',()=>{if(waitingShown)waitingLabel();else OS.taskbar.sync()});   // the buttons follow the dialogs, however one was closed
BUS.on('notice.raised',e=>{if(e.data.kind==='ego')e.data.labels.forEach((l,i)=>PULSE.later(i*2,()=>OS.stamp(l)))});
// What one beat did (the driver calls this): the minute's news, the window end, the typing lines and the answers that arrived.
// A beat under the 'reply' hold (r.waiting) shows what the pump did and the label of the waiting button; other held beats show nothing.
function showBeat(r){
  if(r.waiting||waitingShown)waitingLabel();
  if(r.held.length&&!r.waiting){replyVisuals(r);return}
  if(r.waiting&&r.delivered.length)clockNews(r.delivered);
  if(r.windowEnd){playSleep();return}
  if(r.minute){clockNews(r.delivered);if(state.over){endWeek();return}OS.refresh('top');save()}
  replyVisuals(r);
}
function closeTimeMenus(){$('#timeMenu').classList.add('hidden');$('#startMenu').classList.add('hidden')}
document.addEventListener('click',e=>{if(!e.target.closest('#timeMenu'))$('#timeMenu').classList.add('hidden')});
// "Czekaj": run the ticks fast to the next interrupt (at most 2 hours); skips never block on an unanswered message.
function playWait(max=120){
  if(state.over||timeLocked())return;
  if(HINTS.guardSkip(state)){OS.taskbar.sync();save();return}
  closeTimeMenus();
  const cap=HINTS.waitCap(state);   // never over the moment the last day's lesson is due
  const r=SESSION.wait(state,Math.min(max,cap));
  replyVisuals(r);
  clockNews(r.delivered,false,{summary:true});
  // A second click can arrive before the next beat. Replace the old prompt on landing.
  if(!state.over&&r.minutes===cap)HINTS.show(state);
  const it=r.interrupt;
  if(it&&(it.kind==='reply'||it.kind==='online'))OS.notify({text:it.at+' · '+name(it.from)+(it.kind==='reply'?L(' jest przy komputerze.',' is at the computer.'):L(' jest dostępny.',' is online.')),kind:'info',rank:4});
  if(it&&it.kind==='reply-due'){OS.notify({text:it.at+' · '+name(it.from)+L(' odpisuje',' is answering'),kind:'info',rank:4,who:it.from,tag:'reply:'+it.from});OS.refresh('all');waitingLabel();save();return}
  if(state.over){endWeek();return}
  if(state.minute>=CLOCK.END){playSleep();return}
  OS.refresh('all');save();
}
// "Idź spać": the day ends, the night runs offstage, the next day opens at 15:00 with the day summary.
// The machine is switched off and on between days: a short shutdown screen, the night offstage, the boot screen, a fresh desktop, then
// the diary (the clock waits) and one "while you were away" notice. state.ui.booting is true from the shutdown to the end of the diary
// (OS.power, shell/power.js, plays the two screens and sets and releases that flag).
// Every window closed and reset, no selection left over: the desktop as after a fresh start.
function freshDesktop(){
  OS.closeAll();
  activeWin=null;selectedArchive=null;selectedMail=null;mailFolder='inbox';phoneNumber='';phoneText='';webPage='home';
  OS.dialog.closeOverlay();
  OS.refresh('all');save();
}
// MORNINGS: the morning snapshot, where the boot finishes (game/mornings.js).
function endBooting(){MORNINGS.save(state);OS.power.release();OS.taskbar.sync();SKY.paint(state);HINTS.flush(state)}
// The steps are the session's (closeDay, night, morning); the page plays the shutdown screen after the first and the boot screen and
// the diary after the last.
function playSleep(){
  if(state.over||timeLocked())return;
  if(HINTS.guardSkip(state,true)){OS.taskbar.sync();save();return}
  closeTimeMenus();
  OS.power.hold();OS.taskbar.sync();
  const token=sessionToken;
  SESSION.closeDay(state);
  OS.power.shutdown(()=>{
    SESSION.night(state);
    const m=SESSION.morning(state);
    if(!m||typeof m.then!=='function'){afterSleep(m);return}   // data: a sleep may finish at once or return a promise
    // The model's director is running: the night waits for it (never longer than the client's own timeout); the shutdown screen stays.
    m.catch(()=>null).then(res=>{
      if(token!==sessionToken)return;
      afterSleep(res||{start:state.day,delivered:[],mailArrived:false,chatArrived:false,peer:false});
      OS.taskbar.sync();
    });
  });
}
function afterSleep(res){
  const out=res.delivered,start=res.start;
  if(state.over){endBooting();freshDesktop();endWeek();return}
  save();
  OS.power.boot(()=>{
    freshDesktop();
    soundscape.cue('day');
    if(res.mailArrived||res.chatArrived)soundscape.deliveries(res.mailArrived,res.peer);
    save();
    // The morning order: yesterday's diary first (the clock waits), then one notice for what the night brought, then EGO may speak.
    const done=()=>{endBooting();const t=DaySummary.away(out);if(t)OS.notify({text:t,kind:'mail',rank:3,ms:8000,tag:'away'});PIPE.showEgo();queueTutorial()};
    DaySummary.show(state,start,done);
    queueTutorial();
  });
}
// The finale ran (ENDING.finish shows the reckoning); the clock stops and the time controls are off.
function endWeek(){save();OS.refresh('all')}
