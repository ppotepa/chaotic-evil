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
 *   wait, sleep  OS.activate('time-wait'|'nextday')                            control.activated {name}
 *   open         OS.open(app,{who,tab,page,pick})                              window.visible {app}
 * An event that does not come (the shell was replaced, a model never answered) ends the wait after expect.BEATS pulses or at session.reset. */
EGO.runner=(()=>{
const {pname,form,L2,lang,who2}=EGO.T;
const {store}=EGO.F;
const R=EGO.rules;
let busy=false,lastWaiting=false;

// expect(kind,pred): the next event of that kind whose data pass pred. It is taken BEFORE the command that makes the event, because the
// shell may answer at once. done = a promise of the data; seen() = the event if it has come; cancel() lets go.
const BEATS=90;
function expect(kind,pred){
  let seen=null,off=()=>{};
  const done=new Promise(res=>{
    const fn=e=>{if(!pred||pred(e.data)){seen=e;off();res(e.data)}};
    const stop=()=>{off();res(null)};
    let n=0;
    const tick=SESSION.onBeat(()=>{if(++n>BEATS)stop()});
    off=()=>{BUS.off(kind,fn);BUS.off('session.reset',stop);SESSION.offBeat(tick)};
    BUS.on(kind,fn);BUS.on('session.reset',stop);
  });
  return {done,seen:()=>seen,cancel:()=>off()};
}
// A command and the event that ends it: resolves with what the command returned once the event has come (or was given up).
async function command(kind,pred,fn){
  const e=expect(kind,pred);
  let r;
  try{r=await fn()}catch(err){e.cancel();throw err}
  if(!e.seen())e.cancel();else await e.done;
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
const light=(name,o)=>OS.highlight(name,o);

// Types the line and sends it. true = sent; null = the person has not answered yet (nothing was sent).
async function says(s,npc,text){
  await openChatFor(s,npc);
  await light('win',{arg:'chat',ms:900});await light('chat.box',{ms:350});
  if(!await command('input.done',d=>d.control==='chat.box',()=>OS.input.type('chat.box',text)))return false;
  await light('send',{ms:450});
  const line=expect('line.added',d=>d.chat===npc&&d.who==='it'),queued=expect('reply.queued',d=>d.chat===npc);
  OS.input.activate('send',undefined,{by:'ego'});
  if(!line.seen()){line.cancel();queued.cancel();
    notice(L2(s,form(npc,'nom')+' jeszcze nie odpisał'+(/a$/.test(pname(npc,false))?'a':'')+'. Poczekaj.',pname(npc,true)+' has not answered yet. Wait.'));
    return null}
  await queued.done;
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
  await command('window.visible',d=>d.app===app,()=>OS.open(app,{who:a.who,tab:a.tab,page:a.page,pick:a.pick}));
  await light(a.ring?a.ring.name:'win',a.ring?{arg:a.ring.arg,ms:900}:{arg:app,ms:900});
}
async function time(name){
  await command('control.activated',d=>d.name===name,()=>OS.activate(name,{}));
  return true;
}

// perform(state, hint|act): one step, through the same commands a player's hand makes. Resolves true when it did something.
async function perform(s,hint,o={}){
  const a=hint&&(hint.act||(hint.type?hint:null));
  if(!s||!a||!a.type||busy)return false;
  busy=true;lastWaiting=false;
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
    else if(a.type==='wait')did=await time('time-wait');
    else if(a.type==='sleep')did=await time('nextday');
    else if(a.type==='open'){await opens(s,a);did=true}
    if(waiting){   // the person has not answered: the act is not spent; the autopilot lets time pass instead
      lastWaiting=true;
      if(o.auto)OS.activate('time-wait',{});
    }
    if(did){
      R.flagDone(s,hint,o.auto);R.spend(s,hint);BUS.emit(s,'hint.taken',{id:hint.id,type:a.type,auto:!!o.auto},'ego');
      {const t=R.tally(s);t.done++;if(R.harms(hint,a))t.harm++}
      const h=s.hints=store(s)||{};delete h.last;   // the next hint comes at once, preferably for the same person
      if(ok&&a.type==='say')h.focus={npc,day:s.day};
      if(ok){const n=who2(s,npc,'gen');
        notice(a.type==='capture'?L2(s,'Zrobione: zrzut rozmowy z '+form(npc,'ins'),'Done: capture of the chat with '+pname(npc,true)):
          a.type==='send_capture'?L2(s,'Zrobione: zrzut poszedł do '+n,'Done: the capture went to '+pname(npc,true)):
          L2(s,'Zrobione: wiadomość do '+n,'Done: message to '+pname(npc,true)))}
    }
    return did;
  }catch(e){if(globalThis.EGO_DEBUG)console.error(e);return false}
  finally{busy=false}
}
return {perform,expect,command,busy:()=>busy,waited:()=>lastWaiting,BEATS};
})();
