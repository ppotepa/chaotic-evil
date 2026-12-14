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
  // This is composer selection, not an outcome. A draft belongs to this conversation in this session only.
  const replying=new WeakMap();
  function selectReply(s,who,id){
    if(!replying.has(s))replying.set(s,new Map());
    const choices=replying.get(s);
    if(id===undefined)choices.delete(who);else choices.set(who,id||null);
  }
  function replyChoices(s,who){
    const items=EGO.matters.targets(s,who), selected=replying.get(s);
    const pending=items.filter(m=>!m.deferred&&m.kind!=='promise');
    let id=selected?.has(who)?selected.get(who):pending.length===1?pending[0].id:null;
    if(!items.some(m=>m.id===id))id=null;
    return {items,id};
  }
  let getState=null,started=false;
  let pulse=0,hideAt=0,lastShown=null,shownHint=null,queued=false,restAt=-1e9,userAt=-1e9,seenTouch=0,auto=null,dismissed={id:'',at:-1e9};
  const autoBeats=()=>Math.max(1,API.autopilotBeats|0);
  const autopilot=s=>!!s&&SETTINGS.get('autopilot',s);
  // The autopilot reads before it acts: its pause grows with the length of the text of the person's unseen lines (one more beat per 40 characters).
  const readBeats=(s,hint)=>{const to=hint&&(hint.who||(hint.act&&(hint.act.npc||hint.act.to)));return to?Math.min(12,Math.ceil(F.unseenFrom(s,to).reduce((n,m)=>n+String(m.text??m.pl??'').length,0)/40)):0};
  // A card or the diary stands in the middle of the screen (the goal card, the day's summary).
  const modal=()=>OS.dialog.isOpen('card')||OS.dialog.isOpen('diary');
  let owner=null,shownDay=-1,serial=0;
  // An offer belongs to the displayed action. An object ID alone can resolve to a different verb after a dwell.
  const bind=(s,a)=>a?.type==='send_capture'?{...a,attachment:a.attachment??run.newestCapture(s)?.id??null}:a;
  const sameAction=(a,b)=>['type','to','npc','app','who','id','attachment','pl','en','pick','tab','page','day'].every(k=>a?.[k]===b?.[k]);
  function prepare(s,h){
    if(!h?.act)return h;
    const act=bind(s,h.act),who=act.npc||act.to;
    const mid=act.subject?.startsWith('answer:')?act.subject.slice(7):null;
    const matterId=h.matterId||h.deadline||(mid&&who?'m:'+who+':'+mid:null);
    const day=s.day;
    const current=()=>(!getState||s===cur())&&!s.over&&s.day===day&&mode(s)!=='off'&&
      (!h.deadline||R.deadline(s,openChatId(s))?.id===h.id);
    return {...h,act,matterId,current,offer:String(++serial)};
  }
  function valid(s,hint){
    if(!s||s!==owner||s.over||s.day!==shownDay||!hint||hint!==shownHint||mode(s)==='off')return false;
    if(SESSION.held(s).includes('reply')&&['wait','sleep'].includes(hint.act?.type))return false;
    if(hint.act?.type==='send_capture'&&(!hint.act.attachment||run.newestCapture(s)?.id!==hint.act.attachment))return false;
    const urgent=R.deadline(s,openChatId(s));
    if(urgent||hint.deadline)return urgent?.id===hint.id&&sameAction(urgent.act,hint.act);
    if(hint.lesson!=='meeting'&&s.day===7&&EGO.lessons.lessons(s).some(l=>l.lesson==='meeting'))return false;
    if(hint.guide||G.guideOn(s)){
      const step=G.guideHint(s);
      return step?.id===hint.id&&sameAction(step.act,hint.act);
    }
    if(hint.lesson&&s.hints?.lessons?.[hint.lesson]!=null)return false;
    const a=hint.act,id=a?.npc||a?.to;
    if(a?.type==='read')return F.unseenFrom(s,id).length>0;
    if(a?.type==='say'&&WORLD.endedToday(s,id))return false;
    if(a?.type==='say'||a?.type==='send_capture')return !R.lockedTo(s,id)&&!F.unseenFrom(s,id).length&&!F.gone(s,id);
    return true;
  }
  function retire(s){
    OS.balloon.hide();auto=null;shownHint=null;lastShown=null;
    if(s?.hints)delete s.hints.last;
  }
  function guardSkip(s,sleep=false){
    const due=EGO.matters.urgent(s,sleep);
    if(due){
      (s.hints??={}).deadlineNotice=due.id;
      // Repeated Wait must leave the same live control under the pointer.
      if(shownHint?.deadline!==due.id||!OS.balloon.shown()||!valid(s,shownHint))show(s);
      return true;
    }
    const f=CLOCK.finaleAt();
    if(s.day===f.day&&(sleep||s.minute>=f.minute-30)&&s.hints?.guide&&!s.hints.meetingWarned){
      s.hints.meetingWarned=true;
      OS.notify({rank:1,kind:'info',ms:12000,text:lang(s)==='pl'?
        'O 18:00 zebranie kończy tydzień. Sprawdź forum lub ponownie wybierz skok czasu.':
        'The 6 pm meeting ends the week. Check the forum or choose a time skip again.'});
      return true;
    }
    return false;
  }

  // ---- the balloon
  function dismiss(hint){
    OS.balloon.hide();
    if(hint&&(hint.guide||hint.deadline))dismissed={id:hint.id,at:pulse};
    auto=null;
    if(hint)BUS.emit(cur(),'hint.dismissed',{id:hint.id},'ego');
  }
  // "Zrób to": the step runs in front of the player; the balloon works, then goes (or stays when it did nothing).
  async function doIt(s,hint,isAuto){
    if(run.busy()||!OS.balloon.shown())return false;
    G.guideSync(s);
    if(!valid(s,hint)){retire(s);show(s);return false}
    if(['wait','sleep'].includes(hint.act?.type)&&SESSION.held(s).length)return false;
    OS.balloon.working(true);
    const did=await run.perform(s,hint,{auto:isAuto});
    if(s!==cur())return did;
    OS.balloon.working(false);
    if(hint!==shownHint)return did;
    if(did||run.waited()||run.failed()){OS.balloon.hide();if(!did&&(!isAuto||run.failed())&&shownHint&&shownHint.id===hint.id)R.unmark(s,shownHint)}   // waiting, or a step that failed on its deadline (ego.step.failed): the hint is offered again later
    return did;
  }
  function render(s,hint){
    OS.balloon.show(hint);
    OS.balloon.working(false);
    // Reading can change the target from a message to the composer without a click or window change.
    if(hint.guide||hint.deadline)OS.highlight.sync();
    owner=s;shownDay=s.day;auto=null;
    // Let a slower reader finish both the recommendation and the proposed message.
    // Urgent decisions and guided steps remain until resolved or explicitly dismissed.
    const key=lang(s),preview=['say','send_capture'].includes(hint.act?.type)?hint.act[key]:'';
    const words=((hint[key]||'')+' '+(preview||'')).match(/\S+/g)?.length||0;
    const duration=hint.lesson?45:Math.max(12,Math.ceil(words/2)+4);
    hideAt=hint.guide||hint.deadline?Infinity:pulse+duration;lastShown=hint.id;
    if(autopilot(s)&&hint.deadline&&!hint.act)auto={at:pulse+autoBeats(),s,hint,id:hint.id,touched:OS.input.touched};
    if(autopilot(s)&&hint.act&&hint.act.type&&!(hint.act.type==='wait'&&R.pendingReply(s)))auto={at:pulse+autoBeats()+readBeats(s,hint),s,hint,id:hint.id,touched:OS.input.touched};   // Autopilot EGO: after a pause, unless the player touches the game meanwhile
  }
  const openChatId=s=>OS.top()==='chat'&&!OS.isMinimized('chat')?s.activeNpc||null:null;
  let reading=null;
  // show(state): pick the next hint for the open chat, record it, draw it. Returns the hint (or null).
  function show(s,ctx){
    if(!s)return null;
    if(s.ui&&s.ui.booting){queued=true;OS.balloon.hide();return null}   // silence while the machine boots; the newest hint is picked when it ends (flush)
    queued=false;
    G.guideSync(s);
    const hint=prepare(s,R.next(s,ctx||{chatId:openChatId(s)}));
    if(!hint)return null;
    if(!((hint.guide||hint.deadline)&&R.shownToday(s,hint.id)))R.mark(s,hint);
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
    // At 01:00 a future reply cannot arrive until the night is processed.
    if(!autopilot(s)||run.busy()||(s.ui&&s.ui.booting)||modal()||(s.minute<CLOCK.END&&R.pendingReply(s)))return;
    if(pulse-userAt<=autoBeats()||pulse-restAt<autoBeats())return;
    restAt=pulse;
    run.perform(s,{id:'auto:rest',kind:'zegar',pl:'',en:'',act:{type:(s.minute||0)>=CLOCK.END?'sleep':'wait'}},{auto:true});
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
        if(OS.input.touched===a.touched&&lastShown===a.id&&OS.balloon.shown()&&!(a.s.ui&&a.s.ui.booting)&&!modal()){
          if(a.hint.deadline&&!a.hint.act&&valid(s,a.hint))OS.input.activate('ego.defer');
          else doIt(a.s,a.hint,true);
        }
      }
      if(s)OS.tray.set('ego',R.egoTray(s));
      if(s&&OS.dialog.isOpen('egoLog')){
        if(autopilot(s)&&!run.busy()&&pulse-logOpened>=autoBeats()+3&&userAt<=logOpened)closeLog();
        else refreshLog(s);
      }
      if(s&&s.started)autoDialogs(s);
      if(s&&OS.balloon.shown()&&!run.busy()&&!valid(s,shownHint))retire(s);
      if(OS.balloon.shown()){
        if(pulse>=hideAt-1)OS.balloon.fade();
        if(pulse>=hideAt){
          OS.balloon.hide();
          // A faded hint was visible. Retain its history for the daily repetition limit.
          // The same task may return after another hint, unless it was a one-time notice.
          if(s?.hints?.shown&&shownHint&&shownHint.id===lastShown&&!shownHint.once&&shownHint.kind!=='zegar')delete s.hints.shown[shownHint.id];
        }
      }
      if(!s||!s.started||s.over||mode(s)==='off'){OS.balloon.hide();return}
      G.guideSync(s);
      if(OS.dialog.onOverlay()||OS.dialog.isOpen('egoLog'))return;
      if(OS.balloon.shown())return;
      if(dismissed.id&&pulse-dismissed.at<4){const gh=R.deadline(s,openChatId(s))||G.guideHint(s);if(gh&&gh.id===dismissed.id)return}
      if(run.busy())return;   // a step is under way (it may be waiting for line.seen): no new offer meanwhile
      // Allow the visible chat its ordinary dwell before prompting the player to open it again.
      const active=openChatId(s),line=active&&F.unseenFrom(s,active)[0];
      if(line&&!G.guideOn(s)&&!R.deadline(s,active)){
        if(reading?.line!==line)reading={line,start:pulse};
        if(pulse-reading.start<TALK.DWELL)return;
      }else reading=null;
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
    OS.highlight.follow(()=>{
      const s=cur();if(!s||!s.started)return null;
      G.guideSync(s);
      const d=R.deadline(s);
      if(d)return !openChatId(s)?{name:'open',arg:'chat'}:s.activeNpc!==d.who?{name:'contact',arg:d.who}:{name:d.act?.type==='read'?'chat.new':'chat.box'};
      return G.guideTarget(s);
    });
  }

  // ---- the history: every hint shown, behind the EGO icon in the tray (a popup dialog of the shell)
  let logState=null,logOpened=0;
  const changed=s=>lang(s)==='pl'?'Sprawa się zmieniła. Sprawdź aktualną czynność.':'This item changed. Review the current action.';
  function refreshLog(s,feedback='',initial=false,historyOnly=false){
    const prev=initial?null:logState;
    if(prev&&(s!==prev.s||s.day!==prev.day||s.over)){closeLog();return}
    const expanded=prev?.expanded||new Set();
    const grouped=EGO.matters.list(s);
    const extra=expanded.size?new Map(EGO.matters.all(s).map(x=>[x.id,x])):null;
    const items=grouped.flatMap(m=>expanded.has(m.id)&&m.more?
      [{...m,expanded:true},...m.children.slice(1).map(id=>extra.get(id)).filter(Boolean)]:[m]);
    const views=EGO.matters.view(s,lang(s),items);
    const next=new Map(),rows=[];
    for(let i=0;i<items.length;i++){
      const m=items[i],old=prev?.byId.get(m.id),act=bind(s,m.act);
      const same=old&&sameAction(old.act,act)&&old.state===m.state;
      // Reading in the background must never turn a click on Read into a hidden send.
      const review=!!(act&&old&&(old.review||!same));
      const offer=same?old.offer:String(++serial);
      const row={...views[i],kind:m.kind,act,offer,review,deferred:m.deferred,late:m.late,ended:m.ended,filed:m.filed,expanded:m.expanded};
      next.set(m.id,row);rows.push(row);
    }
    if(!feedback&&prev){
      const prior=[...prev.byId.values()];
      const expired=prior.find(old=>old.act&&next.get(old.id)?.state==='lapsed');
      if(expired)feedback=expired.name+(lang(s)==='pl'?' · Minął termin odpowiedzi.':' · The reply deadline has passed.');
      else if(prior.some(old=>old.act&&(!next.get(old.id)?.act||next.get(old.id)?.review&&!old.review)))feedback=changed(s);
    }
    const stamp=JSON.stringify([lang(s),s.hints?.n,rows,s.hints?.hideCompleted]);
    if(prev?.stamp===stamp&&!feedback)return;
    feedback=feedback||prev?.feedback||'';
    logState={s,day:s.day,stamp,byId:next,feedback,expanded};
    return OS.balloon.history(R.history(s,lang(s)),{lang:lang(s),matters:rows,feedback,historyOnly,refresh:!!prev,
      hideCompleted:!!s.hints?.hideCompleted,activeCount:EGO.matters.openCount(s)});
  }
  function openLog(s,historyOnly=false){
    auto=null;logOpened=pulse;
    const log=refreshLog(s,'',true,historyOnly);
    if(OS.dialog.isOpen('egoLog')&&(historyOnly||log?.dataset?.tab==='history'))EGO.lessons.observe(s,{app:'ego',what:'history'});
    R.markSeen(s);OS.tray.set('ego',R.egoTray(s));
    return true;
  }
  const closeLog=()=>{logState=null;return OS.balloon.history.close()};
  BUS.on('control.activated',(e,s)=>{
    if(e.data.name==='ego.tab'&&e.data.data?.tab==='history'&&OS.dialog.isOpen('egoLog')&&s===logState?.s)
      EGO.lessons.observe(s,{app:'ego',what:'history'});
  });
  BUS.on('session.reset',()=>{logState=null;auto=null;shownHint=null;owner=null;reading=null});
  function toggleLog(s){if(OS.dialog.isOpen('egoLog')){closeLog();return null}return s?openLog(s):null}
  // Filing is reversible. It never writes to the conversation or changes a world promise.
  OS.control('ego.organize',d=>{
    const s=cur(),id=d.arg,old=logState?.byId.get(id);
    if(!s||s!==logState?.s||s.day!==logState.day||s.over||!OS.dialog.isOpen('egoLog'))return;
    const pl=lang(s)==='pl';
    const messages={
      later:pl?'Odłożono. Termin pozostaje bez zmian.':'Moved to Later. The deadline is unchanged.',
      resume:pl?'Przywrócono do spraw.':'Returned to active matters.',
      file:pl?'Przeniesiono do historii. Tam możesz to cofnąć.':'Moved to History. You can undo it there.',
      undo:pl?'Cofnięto oznaczenie.':'Moved back to matters.'
    };
    if(d.op==='completed'){
      const h=s.hints??={};h.hideCompleted=!h.hideCompleted;
      logState.feedback='';
    }else{
      const M=EGO.matters,row=M.find(s,id);
      if(!row||old?.offer!==d.offer||row.state!==old.state||!!row.deferred!==!!old.deferred){refreshLog(s,changed(s));return}
      if(d.op==='expand'){
        const ids=logState.expanded;
        if(ids.has(id))ids.delete(id);else ids.add(id);
      }else{
        const ok=d.op==='later'?M.defer(s,id):d.op==='resume'?M.resume(s,id):
          d.op==='file'||d.op==='undo'?M.file(s,id,d.op==='file'):false;
        if(!ok){refreshLog(s,changed(s));return}
        if(shownHint?.matterId===id||shownHint?.deadline===id)retire(s);
        if(d.op==='file')s.hints.hideCompleted=false;
      }
    }
    refreshLog(s,messages[d.op]||'');OS.tray.set('ego',R.egoTray(s));OS.highlight.sync();
    if(d.op!=='expand')save();
  });
  // A matter of the list (matters.js) taken from the history popup: its step runs like a hint's ("Zrób to"); resolves false when it has none.
  function doMatter(s,id,displayed){
    const m=s&&EGO.matters.find(s,id);
    if(!m?.act||run.busy()||(displayed&&!sameAction(displayed.act,bind(s,m.act))))return Promise.resolve(false);
    // A step that writes for the player gets its own line in the history, so the matter reads "zrobione za ciebie" afterwards.
    const says=m.act.type==='say',v=says?EGO.matters.view(s,'pl').find(x=>x.id===id):null,n=v?v.name:'';
    const act=displayed?.act||bind(s,m.act),day=s.day;
    const current=()=>s.day===day&&!s.over&&(!getState||s===cur())&&sameAction(act,bind(s,EGO.matters.find(s,id)?.act));
    return run.perform(s,{id,matterId:id,kind:'okazja',pl:says?`Sprawa od: ${n}. „${m.pl||''}”`:'',en:says?`A matter from ${n}: "${m.en||''}"`:'',act,current});
  }

  function takeRow(d){
    const s=cur(),id=d?.arg,shown=logState?.byId.get(id);
    if(!s||!id||!shown||!OS.dialog.isOpen('egoLog'))return;
    if(run.busy()){refreshLog(s,lang(s)==='pl'?'EGO kończy poprzednią czynność. Spróbuj za chwilę.':'EGO is finishing a step. Try again shortly.');return}
    const now=EGO.matters.find(s,id);
    if(logState.s!==s||logState.day!==s.day||s.over||shown.offer!==d.offer||
        !now?.act||!sameAction(shown.act,bind(s,now.act))||shown.state!==now.state){
      refreshLog(s,changed(s));return;
    }
    if(shown.review){
      shown.review=false;shown.offer=String(++serial);
      refreshLog(s,changed(s));return;
    }
    closeLog();
    doMatter(s,id,shown);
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
  // The actual foreground object, whether selected by the player or opened through EGO.
  BUS.on('window.visible',(e,st)=>{
    if(st?.started)EGO.lessons.observe(st,e.data);
  });
  BUS.on('capture.taken',(e,st)=>{
    if(st?.started&&G.guideOn(st)&&shownHint?.id?.startsWith('guide:capture'))show(st);
  });

  // ---- what the balloon's buttons say (control.activated)
  OS.control('ego.do',d=>{const s=cur();if(s&&shownHint&&(!d?.offer||d.offer===shownHint.offer))doIt(s,shownHint,false)});
  OS.control('ego.close',()=>dismiss(shownHint));
  OS.control('ego.skip',()=>{const s=cur();G.guideEnd(s,true);retire(s)});
  OS.control('ego.defer',()=>{
    const s=cur();
    const item=s&&shownHint?.deadline&&EGO.matters.find(s,shownHint.deadline);
    if(item&&EGO.matters.defer(s,item.id)){
      retire(s);OS.highlight.sync();save();
      const at=CLOCK.hhmm(item.until%1440);
      OS.notify({rank:4,kind:'info',tag:'ego-defer',text:lang(s)==='pl'?
        'Odłożono do „Później”. Termin nadal mija o '+at+'.':
        'Moved to Later. The deadline is still '+at+'.'});
    }
  });
  OS.control('ego.button',()=>{try{MORNINGS.open()}catch(err){}OS.balloon.hide()});
  OS.control('ego.matter',takeRow);
  OS.control('ego.history',d=>{
    const s=cur()||state;
    if(d&&d.only==='open'){if(!OS.dialog.isOpen('egoLog')&&s)openLog(s,true)}
    else if(s&&!OS.balloon.shown()&&dismissed.id&&(G.guideOn(s)||R.deadline(s))){dismissed.id='';show(s)}
    else toggleLog(s);
  });

  const API={KINDS,MODES,COOLDOWN,LOG_CAP,autopilotBeats:2,start,next:R.next,line:R.line,mark:R.mark,show,flush,perform:run.perform,tomorrow:R.tomorrow,waitCap:R.waitCap,lessonLine:EGO.lessons.lessonLine,
    mode,setMode,stuck,acted,formOf,history:R.history,matters:EGO.matters.list,mattersView:EGO.matters.view,doMatter,unseen:R.unseen,markSeen:R.markSeen,toggleLog,closeLog,
    guideOn:G.guideOn,guideHolds:G.guideHolds,guideTarget:G.guideTarget,guideSync:G.guideSync,guideStart:G.guideStart,guideEnd:G.guideEnd,guideHint:G.guideHint,
    guardSkip,selectReply,replyChoices,tally:R.tally,LESSONS:EGO.lessons.LESSONS,guideSteps:()=>G.GUIDE};
  return API;
})();
