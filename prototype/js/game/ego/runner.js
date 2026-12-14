globalThis.EGO=globalThis.EGO||{};
/* The runner (docs/architecture-review.md 2.3, 2.4): performs a step EGO offered ("Zrób to", the autopilot, a test's bot) by sending commands
 * to the shell, OS, and waiting for the events it answers with. One implementation: the page shell and the recording shell take the same
 * commands, so there is no separate headless path. Nothing here touches the page, a timer or the wall clock.
 *
 * Acts and what each waits for (BUS events, taken before the command that makes them):
 *   say          OS.open('chat') -> OS.highlight -> OS.input.type('chat.box')  input.done {control:'chat.box'}
 *                -> OS.input.activate('send',{by:'ego'})                       line.added {chat,who:'it'}, then reply.queued {chat}
 *                (the line is filed and classified, the answer is queued: the act is whole). No line.added = the person has not answered yet.
 *   capture      OS.open('chat') -> OS.capture({window:'chat'})                capture.done -> OS.open('archive',{pick:'first'})  window.visible
 *   send_capture OS.open('mail') -> OS.activate('newmail') -> OS.input.type('mail.to'|'mail.subject'|'mail.attachment'|'mail.body')
 *                                                                              input.done each -> OS.input.activate('mail.send')   mail.sent
 *   read         OS.open('chat') -> OS.highlight('chat.new')                    line.seen {chat}  (the dwell of TALK: two pulses on the chat)
 *   wait, sleep  OS.activate('time-wait'|'nextday')                            control.activated {name}
 *   open         OS.open(app,{who,tab,page,pick})                              window.visible {app}
 * An event that does not come (the shell was replaced, a model never answered) ends the wait after expect.BEATS pulses (a deadline in beats of play):
 * the runner then reports ego.step.failed {step, waiting} on the bus, drops the step (perform returns false, failed() is true) and the rules offer again.
 * A session.reset ends the wait quietly. */
EGO.runner=(()=>{
const {pname,form,L2,lang,who2}=EGO.T;
const {store,unseenFrom}=EGO.F;
const R=EGO.rules;
const chat=(s,id)=>(s.chats&&s.chats[id])||[];
let busy=false,lastWaiting=false,lastFailed=false,driven=false,lastAt=null,activeAttempt=null;
let cur=null;   // the step under way: {step, state, waiting (the event kind awaited now), failed}
BUS.declare('ego.step.failed');
// A driver that calls SESSION.beat (the page) lets the pulses of a dwell pass by itself. With none (a headless run) the runner lets them pass:
// a window that stands open on lines not seen yet gets its DWELL pulses before the step goes on, as a player's eyes would take them.
const drive=on=>{driven=!!on};
function settle(s){
  if(driven)return;
  for(let i=0;i<TALK.DWELL+1&&TALK.pending(s);i++)SESSION.beat(s);
}

// expect(kind,pred): the next event of that kind whose data pass pred. It is taken BEFORE the command that makes the event, because the
// shell may answer at once. done = a promise of the data; seen() = the event if it has come; cancel() lets go.
const BEATS=90;
function expect(kind,pred){
  let seen=null,off=()=>{};
  const done=new Promise(res=>{
    const fn=e=>{if(!pred||pred(e.data)){seen=e;off();res(e.data)}};
    const stop=()=>{off();res(null)};
    let n=0;
    const tick=SESSION.onBeat(()=>{if(++n>BEATS){if(cur&&!cur.failed){cur.failed=true;try{BUS.emit(cur.state,'ego.step.failed',{step:cur.step,waiting:kind},'ego')}catch(err){}}stop()}});
    off=()=>{BUS.off(kind,fn);BUS.off('session.reset',stop);SESSION.offBeat(tick)};
    BUS.on(kind,fn);BUS.on('session.reset',stop);
  });
  return {done,seen:()=>seen,cancel:()=>off(),kind};
}
// Awaits the event of an expect; a deadline that passed meanwhile drops the step.
async function got(e){if(cur)cur.waiting=e.kind;const d=await e.done;if(cur){cur.waiting=null;if(cur.failed)throw new Error('ego.step.failed')}return d}
// A command and the event that ends it: resolves with what the command returned once the event has come (or was given up).
async function command(kind,pred,fn){
  const e=expect(kind,pred);
  let r;
  try{r=await fn()}catch(err){e.cancel();throw err}
  if(!e.seen())e.cancel();else await got(e);
  return r;
}

// The next offer retires the preceding confirmation.
function notice(text){try{OS.notify({text,kind:'info',rank:4,ms:4500,tag:'ego-step'})}catch(e){}}
const newestCapture=s=>(s.archives||[]).find(a=>a&&a.kind==='snip'&&a.npc==='adam')||(s.archives||[]).find(a=>a&&a.kind==='snip')||null;
// Current write intent. Shell handlers consult this at the final mutation point; reads and captures never expose one.
const attempt=()=>activeAttempt;
BUS.on('session.reset',()=>{activeAttempt=null});
function beginAttempt(s,hint,a,npc,text){
  const cap=a.type==='send_capture'?newestCapture(s):null;
  const mid=a.subject?.startsWith('answer:')?a.subject.slice(7):null;
  const rec={state:s,day:s.day,npc,matterId:hint?.matterId||hint?.deadline||(mid?'m:'+npc+':'+mid:null),text:String(text||''),type:a.type,
    attachment:a.attachment??cap?.id??null,subject:a.type==='send_capture'?L2(s,'Rozmowa','Chat'):null};
  const lines=chat(s,npc).slice(),touched=OS.input.touched;
  const attached=rec.attachment&&(s.archives||[]).find(x=>x.id===rec.attachment&&x.kind==='snip');
  rec.valid=()=>activeAttempt===rec&&!rec.committed&&!s.over&&s.day===rec.day&&s.contacts[npc]&&
    OS.input.touched===touched&&(!rec.app||OS.top()===rec.app&&!OS.isMinimized(rec.app))&&
    (rec.app!=='chat'||s.activeNpc===npc)&&!EGO.F.gone(s,npc)&&
    (rec.type!=='say'||!WORLD.endedToday(s,npc))&&
    lines.length===chat(s,npc).length&&lines.every((m,i)=>m===chat(s,npc)[i])&&
    (!hint.current||hint.current())&&
    (a.type!=='send_capture'||!!attached&&s.archives.includes(attached));
  rec.committed=false;
  // Called by the final game control after checking the field, before classification can observe the act.
  rec.commit=()=>{rec.committed=true;R.setLast(s,hint,a,text)};
  activeAttempt=rec;
  return rec;
}

// The window of the messenger, on the person.
function openChatFor(s,id){
  if(id&&s.activeNpc!==id&&s.contacts&&s.contacts[id])s.activeNpc=id;
  return command('window.visible',d=>d.app==='chat',()=>OS.open('chat',{who:id}));
}
// Opens the chat and lets its lines be read: true when none of the person's lines is left unseen. On the page it waits for line.seen (the dwell
// runs on the page's own beats), headless the runner lets the pulses pass.
async function reads(s,npc){
  await openChatFor(s,npc);
  const todo=unseenFrom(s,npc);   // the lines to read; a line that arrives meanwhile is for the next offer
  if(todo.length){
    await light('win',{arg:'chat',ms:600});await light('chat.new',{ms:900});
    for(let i=0;i<4&&todo.some(m=>m.seenAt===null);i++){
      const e=expect('line.seen',d=>d.chat===npc);
      settle(s);
      if(todo.some(m=>m.seenAt===null)&&driven)await got(e);
      e.cancel();
    }
  }
  return !todo.some(m=>m.seenAt===null);
}
const light=(name,o)=>OS.highlight(name,o);

// Types the line and sends it. true = sent; null = the person has not answered yet (nothing was sent).
async function says(s,npc,text,writeAttempt){
  if(!await reads(s,npc)||unseenFrom(s,npc).length||s.activeNpc!==npc||writeAttempt&&!writeAttempt.valid())return false;   // never a line into a talk with lines the player has not read
  writeAttempt.app='chat';
  if(OS.input.value('chat.box')){
    OS.input.focus('chat.box');
    notice(L2(s,'Masz już szkic. Dokończ go lub wyczyść pole.','You have a draft. Finish it or clear the field.'));
    writeAttempt.explained=true;
    return false;
  }
  await light('win',{arg:'chat',ms:900});await light('chat.box',{ms:350});
  if(!writeAttempt.valid()||OS.input.value('chat.box'))return false;
  if(!await command('input.done',d=>d.control==='chat.box',()=>OS.input.type('chat.box',text,{guard:writeAttempt.valid})))return false;
  await light('send',{ms:450});
  if(writeAttempt&&!writeAttempt.valid())return false;
  const line=expect('line.added',d=>d.chat===npc&&d.who==='it'),queued=expect('reply.queued',d=>d.chat===npc);
  if(writeAttempt&&!writeAttempt.valid()){line.cancel();queued.cancel();return false}
  OS.input.activate('send',undefined,{by:'ego'});
  if(!line.seen()||!writeAttempt.committed){line.cancel();queued.cancel();
    if(!writeAttempt.valid()||OS.input.value('chat.box')!==text)return false;
    writeAttempt.explained=true;
    notice(L2(s,form(npc,'nom')+' jeszcze nie odpisał'+(/a$/.test(pname(npc,false))?'a':'')+'. Poczekaj.',pname(npc,true)+' has not answered yet. Wait.'));
    return null}
  {const m=line.seen(),c=chat(s,npc);lastAt=m?c.findIndex(x=>x.id===m.data.id)+1:c.length}   // where the answer will stand: after the line just sent
  await got(queued);
  return true;
}
async function captures(s,npc,a,hint){
  const day=s.day,touched=OS.input.touched;
  await openChatFor(s,npc);
  OS.balloon.hide();
  await light('win',{arg:'chat',ms:500});await light('win',{arg:'chat',ms:350,flash:true});
  if(s.over||s.day!==day||s.activeNpc!==npc||OS.top()!=='chat'||OS.isMinimized('chat')||
     OS.input.touched!==touched||(hint.current&&!hint.current())||
     (hint.guide&&EGO.guide.guideHint(s)?.id!==hint.id))return false;
  const old=s.hints?.lastAct,byNpc=s.hints?.acts?.[npc];
  R.setLast(s,hint,a,'');
  const assigned=s.hints.lastAct;
  let did=false;
  try{did=await command('capture.done',null,()=>OS.capture({window:'chat'}))}
  finally{
    if(!did&&s.hints?.lastAct===assigned){
      if(old)s.hints.lastAct=old;else delete s.hints.lastAct;
      if(byNpc)s.hints.acts[npc]=byNpc;else delete s.hints.acts[npc];
    }
  }
  if(did&&!a.inspectLater){await command('window.visible',d=>d.app==='archive',()=>OS.open('archive',{pick:'first'}));await light('win',{arg:'archive',ms:900})}
  return did;
}
async function sendsCapture(s,npc,text,cap,writeAttempt){
  if(['mail.body','mail.subject','mail.attachment'].some(k=>OS.input.value(k))){
    OS.focus('mail');
    OS.input.focus('mail.body');
    notice(L2(s,'Dokończ swoją wiadomość przed otwarciem nowej.','Finish your draft before opening a new message.'));
    writeAttempt.explained=true;
    return false;
  }
  await command('window.visible',d=>d.app==='mail',()=>OS.open('mail'));
  writeAttempt.app='mail';
  if(!writeAttempt.valid())return false;
  OS.activate('newmail',{});
  await light('win',{arg:'mail',ms:900});
  if(writeAttempt&&!writeAttempt.valid())return false;
  for(const [name,v] of [['mail.to',npc],['mail.subject',writeAttempt?.subject||L2(s,'Rozmowa','Chat')],['mail.attachment',writeAttempt?.attachment||cap.id]]){
    if(writeAttempt&&!writeAttempt.valid())return false;
    if(!await OS.input.type(name,v,{pace:0,...(writeAttempt?{guard:writeAttempt.valid}:{})}))return false;
  }
  if(writeAttempt&&!writeAttempt.valid())return false;
  if(!await command('input.done',d=>d.control==='mail.body',()=>OS.input.type('mail.body',text||'',writeAttempt?{guard:writeAttempt.valid}:undefined)))return false;
  await light('mail.send',{ms:450});
  if(writeAttempt&&!writeAttempt.valid())return false;
  const sent=expect('mail.sent',d=>d.to===npc&&d.attachment===writeAttempt?.attachment);
  OS.input.activate('mail.send',undefined,{by:'ego'});
  if(!sent.seen()||!writeAttempt.committed){sent.cancel();return false}
  await got(sent);
  await command('window.visible',d=>d.app==='mail',()=>OS.refresh('mail'));   // the sent letter shows in Wysłane
  await light('win',{arg:'mail',ms:900});
  return true;
}
async function opens(s,a,hint){
  const app=a.app||'chat';
  if(app==='ego'){OS.activate('ego.history',{only:'open'});await light('ego.log',{ms:900});return}
  await command('window.visible',d=>d.app===app,()=>OS.open(app,{who:a.who,tab:a.tab,page:a.page,pick:a.pick,id:a.id,day:a.day}));
  if(app==='chat'&&OS.top()==='chat'&&(!a.who||s.activeNpc===a.who)){
    // The destination composer has now restored its own draft. Opening another question
    // must not change which message the existing words were written for.
    if(hint?.matterId&&a.who&&HINTS.replyChoices(s,a.who).id!==hint.matterId){
      if(OS.input.value('chat.box')){
        notice(L2(s,'Zachowano szkic. Wybierz pytanie w polu „Odpowiedź na”.','Draft kept. Choose the question in “Reply to”.'));
      }else{
        HINTS.selectReply(s,a.who,hint.matterId);
        OS.refresh('chat');
      }
    }
    OS.input.focus('chat.box');
  }
  await light(a.ring?a.ring.name:'win',a.ring?{arg:a.ring.arg,ms:900}:{arg:app,ms:900});
}
async function time(s,name){
  if(SESSION.held(s).length||R.deadline(s))return false;
  const day=s.day,minute=s.minute;
  let arrived=false;
  const arrival=(e,st)=>{if(st===s)arrived=true};
  BUS.on('reply.delivered',arrival);
  BUS.on('day.closing',arrival);
  try{
    await command('control.activated',d=>d.name===name,()=>OS.activate(name,{}));
    const moved=arrived||s.over||s.day!==day||s.minute!==minute;
    if(moved)settle(s);
    return moved;
  }finally{BUS.off('reply.delivered',arrival);BUS.off('day.closing',arrival)}
}

// perform(state, hint|act): one step, through the same commands a player's hand makes. Resolves true when it did something.
async function perform(s,hint,o={}){
  const a=hint&&(hint.act||(hint.type?hint:null));
  // Session changes invalidate navigation and read actions as well as sends.
  if(!s||!a||!a.type||busy||(hint.current&&!hint.current()))return false;
  busy=true;lastWaiting=false;lastFailed=false;cur={step:a.type,state:s,waiting:null,failed:false};
  const text=lang(s)==='pl'?a.pl:a.en,npc=a.npc||a.to,ok=!!(npc&&s.contacts&&s.contacts[npc]);
  const writing=ok&&(a.type==='say'||a.type==='send_capture');
  const writeAttempt=writing?beginAttempt(s,hint,a,npc,text):null;
  try{
    let did=false,waiting=false;
    if(writeAttempt&&!writeAttempt.valid())return false;
    const say=async()=>{const r=await says(s,npc,text,writeAttempt);if(r===null)waiting=true;else did=r};
    if(a.type==='say'&&ok&&text)await say();
    else if(a.type==='capture'&&ok)did=await captures(s,npc,a,hint);
    else if(a.type==='send_capture'&&ok){
      const cap=(s.archives||[]).find(x=>x&&x.id===writeAttempt?.attachment&&x.kind==='snip');
      if(cap&&text)did=await sendsCapture(s,npc,text,cap,writeAttempt);
    }
    else if(a.type==='read'&&ok)did=await reads(s,npc);
    else if(a.type==='wait')did=await time(s,'time-wait');
    else if(a.type==='sleep')did=await time(s,'nextday');
    else if(a.type==='open'){
      await opens(s,a,hint);
      did=hint.lesson?s.hints?.lessons?.[hint.lesson]===s.day:
        a.app==='ego'?OS.dialog.isOpen('egoLog'):OS.top()===(a.app||'chat');
      if(hint.matterId)return did;
    }
    if(waiting){   // the person has not answered: the act is not spent; the autopilot lets time pass instead
      lastWaiting=true;
      if(o.auto)OS.activate('time-wait',{});
    }
    if(did){
      R.flagDone(s,hint,o.auto);R.spend(s,hint);BUS.emit(s,'hint.taken',{id:hint.id,type:a.type,auto:!!o.auto},'ego');
      {const t=R.tally(s);t.done++;if(R.harms(hint,a,text))t.harm++}
      const h=s.hints=store(s)||{};delete h.last;   // the next hint comes at once, preferably for the same person
      if(ok&&a.type==='say'){h.focus={npc,day:s.day};R.awaitReply(s,npc,lastAt,R.whatOf(a));R.noteSaid(s,npc,a.subject)}   // EGO waits for the answer to this line
      else if(ok&&a.type==='send_capture')R.noteSaid(s,npc,a.subject);
      const visible=['say','read'].includes(a.type)&&OS.top()==='chat'&&s.activeNpc===npc;
      if(ok&&!visible&&['capture','send_capture','say','read'].includes(a.type)){const n=who2(s,npc,'gen');
        notice(a.type==='capture'?L2(s,'Zrobione: zrzut rozmowy z '+form(npc,'ins'),'Done: capture of the chat with '+pname(npc,true)):
          a.type==='send_capture'?L2(s,'Zrobione: zrzut poszedł do '+n,'Done: the capture went to '+pname(npc,true)):
          a.type==='read'?L2(s,'Przeczytane: '+form(npc,'nom'),'Read: '+pname(npc,true)):
          L2(s,'Zrobione: wiadomość do '+n,'Done: message to '+pname(npc,true)))}
    }
    return did;
  }catch(e){if(cur&&cur.failed)lastFailed=true;if(globalThis.EGO_DEBUG)console.error(e);return false}
  finally{
    if(writeAttempt&&activeAttempt===writeAttempt){
      activeAttempt=null;
      if(!writeAttempt.committed&&!writeAttempt.explained&&!s.over)
        notice(L2(s,'Nie wysłano. Sprawdź odbiorcę i treść.','Nothing sent. Check the recipient and message.'));
    }
    busy=false;cur=null
  }
}
return {perform,drive,settle,expect,command,attempt,newestCapture,busy:()=>busy,waited:()=>lastWaiting,failed:()=>lastFailed,status:()=>cur?{step:cur.step,waiting:cur.waiting,failed:cur.failed}:null,BEATS};
})();
