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
let busy=false,lastWaiting=false,lastFailed=false,driven=false,lastAt=null;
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

// A lasting notice (8 s) through the shell (shell/notices.js).
function notice(text){try{OS.notify({text,kind:'info',rank:4,ms:8000})}catch(e){}}
const newestCapture=s=>(s.archives||[]).find(a=>a&&a.kind==='snip'&&a.npc==='adam')||(s.archives||[]).find(a=>a&&a.kind==='snip')||null;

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
async function says(s,npc,text){
  if(!await reads(s,npc)||unseenFrom(s,npc).length)return false;   // never a line into a talk with lines the player has not read
  await light('win',{arg:'chat',ms:900});await light('chat.box',{ms:350});
  if(!await command('input.done',d=>d.control==='chat.box',()=>OS.input.type('chat.box',text)))return false;
  await light('send',{ms:450});
  const line=expect('line.added',d=>d.chat===npc&&d.who==='it'),queued=expect('reply.queued',d=>d.chat===npc);
  OS.input.activate('send',undefined,{by:'ego'});
  if(!line.seen()){line.cancel();queued.cancel();
    notice(L2(s,form(npc,'nom')+' jeszcze nie odpisał'+(/a$/.test(pname(npc,false))?'a':'')+'. Poczekaj.',pname(npc,true)+' has not answered yet. Wait.'));
    return null}
  {const m=line.seen(),c=chat(s,npc);lastAt=m?c.findIndex(x=>x.id===m.data.id)+1:c.length}   // where the answer will stand: after the line just sent
  await got(queued);
  return true;
}
async function captures(s,npc){
  await openChatFor(s,npc);
  OS.balloon.hide();
  await light('win',{arg:'chat',ms:500});await light('win',{arg:'chat',ms:350,flash:true});
  const did=await command('capture.done',null,()=>OS.capture({window:'chat'}));
  if(did){await command('window.visible',d=>d.app==='archive',()=>OS.open('archive',{pick:'first'}));await light('win',{arg:'archive',ms:900})}
  return did;
}
async function sendsCapture(s,npc,text,cap){
  await command('window.visible',d=>d.app==='mail',()=>OS.open('mail'));
  OS.activate('newmail',{});
  await light('win',{arg:'mail',ms:900});
  for(const [name,v] of [['mail.to',npc],['mail.subject',L2(s,'Rozmowa','Chat')],['mail.attachment',cap.id]])await OS.input.type(name,v,{pace:0});
  await command('input.done',d=>d.control==='mail.body',()=>OS.input.type('mail.body',text||''));
  await light('mail.send',{ms:450});
  await command('mail.sent',null,()=>OS.input.activate('mail.send'));
  await command('window.visible',d=>d.app==='mail',()=>OS.refresh('mail'));   // the sent letter shows in Wysłane
  await light('win',{arg:'mail',ms:900});
  return true;
}
async function opens(s,a){
  const app=a.app||'chat';
  if(app==='ego'){OS.activate('ego.history',{only:'open'});await light('ego.log',{ms:900});return}
  await command('window.visible',d=>d.app===app,()=>OS.open(app,{who:a.who,tab:a.tab,page:a.page,pick:a.pick,id:a.id}));
  await light(a.ring?a.ring.name:'win',a.ring?{arg:a.ring.arg,ms:900}:{arg:app,ms:900});
}
async function time(s,name){
  await command('control.activated',d=>d.name===name,()=>OS.activate(name,{}));
  settle(s);
  return true;
}

// perform(state, hint|act): one step, through the same commands a player's hand makes. Resolves true when it did something.
async function perform(s,hint,o={}){
  const a=hint&&(hint.act||(hint.type?hint:null));
  if(!s||!a||!a.type||busy)return false;
  busy=true;lastWaiting=false;lastFailed=false;cur={step:a.type,state:s,waiting:null,failed:false};
  try{
    const text=lang(s)==='pl'?a.pl:a.en,npc=a.npc||a.to,ok=!!(npc&&s.contacts&&s.contacts[npc]);
    let did=false,waiting=false;
    if(ok&&text&&(a.type==='say'||a.type==='send_capture'))R.setLast(s,hint,a,text);
    else if(ok&&a.type==='capture')R.setLast(s,hint,a,'');
    const say=async()=>{const r=await says(s,npc,text);if(r===null)waiting=true;else did=r};
    if(a.type==='say'&&ok&&text)await say();
    else if(a.type==='capture'&&ok)did=await captures(s,npc);
    else if(a.type==='send_capture'&&ok){
      const cap=newestCapture(s);
      if(cap)did=await sendsCapture(s,npc,text,cap);
      else if(text)await say();   // no capture yet: say the line in the chat
    }
    else if(a.type==='read'&&ok)did=await reads(s,npc);
    else if(a.type==='wait')did=await time(s,'time-wait');
    else if(a.type==='sleep')did=await time(s,'nextday');
    else if(a.type==='open'){await opens(s,a);did=true}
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
      if(ok){const n=who2(s,npc,'gen');
        notice(a.type==='capture'?L2(s,'Zrobione: zrzut rozmowy z '+form(npc,'ins'),'Done: capture of the chat with '+pname(npc,true)):
          a.type==='send_capture'?L2(s,'Zrobione: zrzut poszedł do '+n,'Done: the capture went to '+pname(npc,true)):
          a.type==='read'?L2(s,'Przeczytane: '+form(npc,'nom'),'Read: '+pname(npc,true)):
          L2(s,'Zrobione: wiadomość do '+n,'Done: message to '+pname(npc,true)))}
    }
    return did;
  }catch(e){if(cur&&cur.failed)lastFailed=true;if(globalThis.EGO_DEBUG)console.error(e);return false}
  finally{busy=false;cur=null}
}
return {perform,drive,settle,expect,command,busy:()=>busy,waited:()=>lastWaiting,failed:()=>lastFailed,status:()=>cur?{step:cur.step,waiting:cur.waiting,failed:cur.failed}:null,BEATS};
})();
