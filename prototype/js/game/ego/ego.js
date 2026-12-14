'use strict';
/* Dynamic hints (docs/game-model.md 7.7): It's inner voice (EGO), computed from the live engine state, never from a script, never with numbers.
   This file is the small coordinator and the public object HINTS; the work is in game/ego/: texts.js (words), facts.js (what the state says),
   offers.js (the rules), lessons.js, guide.js (the first evening), rules.js (the choice and its bookkeeping), runner.js (a taken step, as
   commands to the shell). It touches no page: the balloon, the highlight and the history are OS services (shell/balloon.js), the time is the
   beats of SESSION (a beat is one second of play), the questions about dialogs go to OS.dialog.
   HINTS.next(state, {chatId}) -> {id, kind, side: 'devil'|'angel', pl, en, act?, who?} | null. Pure and deterministic: reads state, never mutates it.
     kind: 'ostrzezenie' (risk) > 'wyjscie' / 'czytanie' (the open talk) > 'okazja' (an opening) > 'zegar' (the week).
     act = {to, pl, en}: a line It could send; only on days 0-1, or when the player is stuck (nothing done yesterday nor today).
     who = the person the hint names (extra, optional).
   HINTS.mark(state, hint) records a shown hint (state.hints: shown ids by day, the minute of the last one). HINTS.show(state) = next + mark
   + the EGO balloon in the bottom right corner (OS.balloon). Cooldown about 20 game minutes ('rare' triples it); never the same id twice in a day.
   HINTS.perform(state, hint) performs the step of a hint through the shell (runner.js). HINTS.start(getState) starts the life of the balloon
   on the beats of play (the page does it once; a headless run never does).
   HINTS.tomorrow(state) -> {pl, en} | null (String() of it = the player's language): one line for the day summary, without the "Jutro:" prefix;
     null until Marek's opener has arrived. HINTS.mode / setMode: 'on' | 'rare' | 'off'.
   The guided first evening (state.hints.guide={on,step}): EGO's balloon leads seven steps; guideHolds(state) tells the clock to wait (the session's
   'guide' hold); guideTarget(state) is the control {name,arg} the shell lights; guideSync / guideEnd / guideStart move it. Lessons
   (state.hints.lessons[key]=day) and HINTS.lessonLine(state)->{today,tomorrow} for the diary.
   Globals read when present: WORLD, PRESENCE, PEOPLE, NAME_FORMS, CATALOG_DATA. */
const HINTS=globalThis.HINTS||(()=>{   // a host (a test sandbox) may bring its own HINTS
  const KINDS=['ostrzezenie','wyjscie','czytanie','lekcja','okazja','zegar'];
  const {lang}=EGO.T;
  const F=EGO.F,R=EGO.rules,G=EGO.guide,run=EGO.runner;
  const {MODES,COOLDOWN,LOG_CAP,mode,setMode,stuck,acted,formOf}=F;
  const cur=()=>getState?getState():null;
  let getState=null,started=false;
  let pulse=0,hideAt=0,lastShown=null,shownHint=null,queued=false,restAt=-1e9,userAt=-1e9,seenTouch=0,auto=null,dismissed={id:'',at:-1e9};
  const autoBeats=()=>Math.max(1,API.autopilotBeats|0);
  const autopilot=s=>!!s&&SETTINGS.get('autopilot',s);
  // The autopilot reads before it acts: its pause grows with the length of the text of the person's unseen lines (one more beat per 40 characters).
  const readBeats=(s,hint)=>{const to=hint&&(hint.who||(hint.act&&(hint.act.npc||hint.act.to)));return to?Math.min(12,Math.ceil(F.unseenFrom(s,to).reduce((n,m)=>n+String(m.text??m.pl??'').length,0)/40)):0};
  // A card or the diary stands in the middle of the screen (the goal card, the day's summary).
  const modal=()=>OS.dialog.isOpen('card')||OS.dialog.isOpen('diary');

  // ---- the balloon
  function dismiss(hint){
    OS.balloon.hide();
    if(hint&&hint.guide)dismissed={id:hint.id,at:pulse};
    if(hint)BUS.emit(cur(),'hint.dismissed',{id:hint.id},'ego');
  }
  // "Zrób to": the step runs in front of the player; the balloon works, then goes (or stays when it did nothing).
  async function doIt(s,hint,isAuto){
    OS.balloon.working(true);
    const did=await run.perform(s,hint,{auto:isAuto});
    OS.balloon.working(false);
    if(did||run.waited()||run.failed()){OS.balloon.hide();if(!did&&(!isAuto||run.failed())&&shownHint&&shownHint.id===hint.id)R.unmark(s,shownHint)}   // waiting, or a step that failed on its deadline (ego.step.failed): the hint is offered again later
    return did;
  }
  function render(s,hint){
    OS.balloon.show(hint);
    hideAt=hint.guide?Infinity:pulse+(hint.lesson?45:12);lastShown=hint.id;
    if(autopilot(s)&&hint.act&&hint.act.type&&!(hint.act.type==='wait'&&R.pendingReply(s)))auto={at:pulse+autoBeats()+readBeats(s,hint),s,hint,id:hint.id,touched:OS.input.touched};   // Autopilot EGO: after a pause, unless the player touches the game meanwhile
  }
  const openChatId=s=>OS.isOpen('chat')&&!OS.isMinimized('chat')?s.activeNpc||null:null;
  // show(state): pick the next hint for the open chat, record it, draw it. Returns the hint (or null).
  function show(s,ctx){
    if(!s)return null;
    if(s.ui&&s.ui.booting){queued=true;OS.balloon.hide();return null}   // silence while the machine boots; the newest hint is picked when it ends (flush)
    queued=false;
    G.guideSync(s);
    const hint=R.next(s,ctx||{chatId:openChatId(s)});
    if(!hint)return null;
    if(!(hint.guide&&R.shownToday(s,hint.id)))R.mark(s,hint);
    shownHint=hint;
    try{render(s,hint);OS.tray.set('ego',R.egoTray(s))}catch(e){/* cosmetic */}
    return hint;
  }
  // Called where booting clears (tutorial-settings.js endBooting): shows the hint held back during the boot.
  function flush(s){
    s=s||cur();
    if(!s||(s.ui&&s.ui.booting))return null;
    return show(s);
  }
  // Autopilot with no fresh act: press Czekaj once per pause; after 01:00 sleep. So an autopilot week always reaches the reckoning.
  function autoRest(s){
    if(!autopilot(s)||run.busy()||(s.ui&&s.ui.booting)||modal()||R.pendingReply(s))return;
    if(pulse-userAt<=autoBeats()||pulse-restAt<autoBeats())return;
    restAt=pulse;
    run.perform(s,{id:'auto:rest',kind:'zegar',pl:'',en:'',act:{type:(s.minute||0)>=25*60?'sleep':'wait'}},{auto:true});
  }
  // The autopilot is hands-off: the goal card and the day's diary get their OK from it after the pause of a reader (the clock waits for them otherwise).
  let dlgKind=null,dlgAt=0;
  function autoDialogs(s){
    const k=OS.dialog.isOpen('card')?'card':OS.dialog.isOpen('diary')?'diary':null;
    if(!k||!autopilot(s)){dlgKind=null;return}
    if(dlgKind!==k){dlgKind=k;dlgAt=pulse;return}
    if(pulse-dlgAt>=autoBeats()+3){dlgAt=pulse;OS.input.activate(k==='card'?'goal.ok':'diary.ok')}
  }
  // Once per beat of play: the balloon's life (how long it stays, the fade), the autopilot's pause, the next hint.
  function loop(){
    try{
      const s=cur();
      if(OS.input.touched!==seenTouch){seenTouch=OS.input.touched;userAt=pulse}
      if(auto&&pulse>=auto.at){
        const a=auto;auto=null;
        if(OS.input.touched===a.touched&&lastShown===a.id&&OS.balloon.shown()&&!(a.s.ui&&a.s.ui.booting)&&!modal())doIt(a.s,a.hint,true);
      }
      if(s)OS.tray.set('ego',R.egoTray(s));
      if(s&&s.started)autoDialogs(s);
      if(s&&OS.balloon.shown()&&G.guideOn(s)){const gh=G.guideHint(s);if(!gh||gh.id!==lastShown){G.guideSync(s);if(!gh)OS.balloon.hide()}}
      if(OS.balloon.shown()){
        if(pulse>=hideAt-1)OS.balloon.fade();
        if(pulse>=hideAt){OS.balloon.hide();if(s&&shownHint&&shownHint.id===lastShown&&shownHint.kind!=='zegar')R.unmark(s,shownHint)}   // an unused line of the clock is not offered again the same day
      }
      if(!s||!s.started||s.over||mode(s)==='off'){OS.balloon.hide();return}
      G.guideSync(s);
      if(OS.dialog.onOverlay())return;
      if(OS.balloon.shown()&&(!G.guideOn(s)||(G.guideHint(s)||{}).id===lastShown))return;
      if(G.guideOn(s)){const gh=G.guideHint(s);if(gh&&gh.id===dismissed.id&&pulse-dismissed.at<30)return}
      if(run.busy())return;   // a step is under way (it may be waiting for line.seen): no new offer meanwhile
      const h=show(s);
      if(!h)autoRest(s);
    }catch(e){/* never throw from the beat */}
  }
  // The life of the balloon on the beats of play. getState: () => the live state. The page calls it once (main.js).
  function start(get){
    getState=get||getState;
    if(started)return;
    started=true;
    run.drive(true);
    SESSION.onBeat((st,n)=>{pulse=n;loop()});
    OS.highlight.follow(()=>{const s=cur();if(!s||!s.started)return null;G.guideSync(s);return G.guideTarget(s)});
  }

  // ---- the history: every hint shown, behind the EGO icon in the tray (a popup dialog of the shell)
  function openLog(s){
    OS.balloon.history(R.history(s,lang(s)),{lang:lang(s),matters:EGO.matters.view(s,lang(s))});
    R.markSeen(s);OS.tray.set('ego',R.egoTray(s));
    return true;
  }
  const closeLog=()=>OS.balloon.history.close();
  function toggleLog(s){if(OS.dialog.isOpen('egoLog')){closeLog();return null}return s?openLog(s):null}
  // A matter of the list (matters.js) taken from the history popup: its step runs like a hint's ("Zrób to"); resolves false when it has none.
  function doMatter(s,id){
    const m=s&&EGO.matters.find(s,id);
    if(!m||!m.act)return Promise.resolve(false);
    // A step that writes for the player gets its own line in the history, so the matter reads "zrobione za ciebie" afterwards.
    const says=m.act.type==='say',v=says?EGO.matters.view(s,'pl').find(x=>x.id===id):null,n=v?v.name:'';
    return run.perform(s,{id,kind:'okazja',pl:says?`Sprawa od: ${n}. „${m.pl||''}”`:'',en:says?`A matter from ${n}: "${m.en||''}"`:'',act:m.act});
  }

  // ---- what the player saw changes what EGO offers
  // line.seen: a "read" offer for that chat is done, the balloon goes and the next offer comes at once (the rules run again).
  BUS.on('line.seen',(e,st)=>{
    const c=e.data.chat;
    if(c&&shownHint&&/^czytaj:/.test(shownHint.id)&&shownHint.who===c&&OS.balloon.shown()){OS.balloon.hide();shownHint=null;const h=st&&st.hints;if(h)delete h.last}
  });
  // The player's own hand: a devil line typed by the player, not sent by EGO, is counted for the reckoning (state.hints.tally.own).
  // player.sent comes before the line is filed, so the id waits for line.added.
  const typing=new Set();
  const countOwn=(st,chat,id)=>{
    const m=(st.chats&&st.chats[chat]||[]).find(x=>x.id===id);
    if(!m)return false;
    if(m.who==='it'&&TACTICS.read(m.text||m.us||'').side==='devil'){const t=R.tally(st);t.own=(t.own||0)+1}
    return true;
  };
  BUS.on('player.sent',(e,st)=>{
    const d=e.data||{};if(!d.id||d.by==='ego')return;
    if(!countOwn(st,d.chat,d.id))typing.add(d.id);
  });
  BUS.on('line.added',(e,st)=>{
    const d=e.data||{};if(!typing.delete(d.id))return;
    countOwn(st,d.chat,d.id);
  });
  // A lesson's app opened by the player's own hand takes the lesson too: it stays on offer until taken or the day ends.
  BUS.on('window.visible',(e,st)=>{
    const h=st&&st.hints;if(!h||!st.started)return;
    for(const L of EGO.lessons.LESSONS){
      if(L.day!==st.day||(h.lessons&&h.lessons[L.key]!==undefined))continue;
      try{const x=L.make(st);if(x.step&&x.step.app===e.data.app)(h.lessons??={})[L.key]=st.day}catch(err){}
    }
  });

  // ---- what the balloon's buttons say (control.activated)
  OS.control('ego.do',()=>{const s=cur();if(s&&shownHint)doIt(s,shownHint,false)});
  OS.control('ego.close',()=>dismiss(shownHint));
  OS.control('ego.skip',()=>{const s=cur();G.guideEnd(s,true);OS.balloon.hide()});
  OS.control('ego.button',()=>{try{MORNINGS.open()}catch(err){}OS.balloon.hide()});
  OS.control('ego.matter',d=>{const s=cur(),id=d&&(d.arg||d.matter);if(!s||!id)return;closeLog();doMatter(s,id)});
  OS.control('ego.history',d=>{const s=cur();if(d&&d.only==='open'){if(!OS.dialog.isOpen('egoLog')&&s)openLog(s)}else toggleLog(s)});

  const API={KINDS,MODES,COOLDOWN,LOG_CAP,autopilotBeats:2,start,next:R.next,line:R.line,mark:R.mark,show,flush,perform:run.perform,tomorrow:R.tomorrow,waitCap:R.waitCap,lessonLine:EGO.lessons.lessonLine,
    mode,setMode,stuck,acted,formOf,history:R.history,matters:EGO.matters.list,mattersView:EGO.matters.view,doMatter,unseen:R.unseen,markSeen:R.markSeen,toggleLog,closeLog,
    guideOn:G.guideOn,guideHolds:G.guideHolds,guideTarget:G.guideTarget,guideSync:G.guideSync,guideStart:G.guideStart,guideEnd:G.guideEnd,guideHint:G.guideHint,
    tally:R.tally,LESSONS:EGO.lessons.LESSONS,guideSteps:()=>G.GUIDE};
  return API;
})();
