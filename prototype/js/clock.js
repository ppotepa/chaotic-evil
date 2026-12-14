'use strict';
/* The clock of Chapter 1 (docs/time-model.md, docs/game-model.md section 4 item 3): one week, day 0 = Fri 1 Sep 2006 to the
   club meeting on day 7 at 18:00. The player lives in the window 15:00-01:00; state.minute counts from the day's midnight and
   runs to 1500 (01:00 of the next night). Everything that happens is an event in state.queue (saved), delivered by the minute
   tick when due. "Czekaj" (wait) and "Idź spać" (sleep) run the same ticks fast, so waiting gives the same world as stepping.
   No randomness here: the order of delivery is (absolute minute, order of scheduling).
   Globals used at call time: WEEK and ENDING (optional), PRESENCE, PIPE, WORLD, addMessage, addMail, advanceOvermind, B. */
const CLOCK=(()=>{
const MIN_MS=3000;              // the pace of play: one game minute is 3 s; session.js turns it into beats (3 beats a minute)
const OPEN=15*60, END=25*60;    // the live window: 15:00 to 01:00 of the next night
const DAY_MIN=1440;
const HOLD_MIN=60;              // a status set by an event outlasts the routine this long
const KINDS=['chat','mail','status','post','online','offline'];
const abs=(day,minute)=>day*DAY_MIN+minute;
const now=st=>abs(st.day,st.minute);
// 'HH:MM' of a week row to the minute of its day; '00:xx' is after midnight of that day's night (1440+xx).
function minuteOfAt(at){
  const m=/^(\d\d?):(\d\d)$/.exec(String(at||''));if(!m)return null;
  const h=+m[1],mm=+m[2];
  return (h===0?DAY_MIN:h*60)+mm;
}
const week=()=>WEEK;
const presence=()=>PRESENCE;
function finaleAt(){const f=week()?.finale;return {day:f?.day??7,minute:f?.minute??18*60}}

function ensure(st){
  st.queue??=[];st.weekLoaded??=[];st.clockSeq??=0;
  return st;
}
// schedule(state, ev): push one event into the saved queue, kept sorted by its absolute time (stable for equal times).
function schedule(st,ev){
  ensure(st);
  const minute=ev.minute??minuteOfAt(ev.at);
  if(!Number.isFinite(ev.day)||!Number.isFinite(minute))return null;
  const kind=KINDS.includes(ev.kind)?ev.kind:'chat';
  const seq=st.clockSeq++;
  const e={id:ev.id||('q'+ev.day+'_'+minute+'_'+seq),day:ev.day,minute,kind,from:ev.from,to:ev.to||'it',seq};
  for(const k of ['pl','en','subject_pl','subject_en','status','motive','if','cond','channel','stop','forms','until','quietOnly'])if(ev[k]!==undefined)e[k]=ev[k];
  if(st.queue.some(x=>x.id===e.id))return null;
  const t=abs(e.day,e.minute);
  let i=st.queue.length;
  while(i>0&&abs(st.queue[i-1].day,st.queue[i-1].minute)>t)i--;
  st.queue.splice(i,0,e);
  return e;
}
// Does a week event's condition pass? A missing WEEK or a missing condition includes the event.
function passes(st,ev){
  const c=ev.if;if(!c)return true;
  if(typeof c==='function'){try{return !!c(st)}catch{return false}}   // data: a condition is a function or the name of one
  const f=week()?.conditions?.[c];
  if(typeof f!=='function')return true;   // data: an unknown condition name includes the event
  try{return !!f(st)}catch{return false}
}
// Schedules the week's events of `day` once per game (state.weekLoaded keeps the days already loaded).
function loadDay(st,day=st.day){
  ensure(st);
  if(st.weekLoaded.includes(day))return 0;
  st.weekLoaded.push(day);
  const w=week();if(!w||!Array.isArray(w.events))return 0;
  let n=0;
  for(const ev of w.events)if(ev&&ev.day===day&&passes(st,ev)&&schedule(st,{...ev,if:undefined,cond:typeof ev.if==='string'&&ev.kind==='chat'?ev.if:undefined}))n++;
  return n;
}
// A new game: the clock at day 0, 15:00, and the first day's events.
function start(st){
  ensure(st);st.day=0;st.minute=OPEN;st.queue=[];st.weekLoaded=[];st.clockSeq=0;
  loadDay(st,0);
  return st;
}

/* ------------------------------------------------------------------ delivery */
let offstage=false;   // true while the night runs: what arrives then is an offline message
const anon={fromId:null,from:'',fromB:B('Anonim','Anonymous')};
const pair=(e,a,b)=>B(e[a]??e[b]??'',e[b]??e[a]??'');
function setStatus(st,id,s,minutes=HOLD_MIN){
  if(!st.contacts[id]||!s)return;
  presence()?.hold?.(st,id,s,minutes);
  WORLD.setContactStatus(st,id,s==='invisible'?'offline':s,'event');
}
// Who made a queued line: the week's script, the town's agenda (overmind-play.js: ag, ap, as ids) or a follow-up for being ignored (world.js: ig).
const sourceOf=e=>/^ig\d/.test(e.id)?'followup':/^a[gps]\d/.test(e.id)?'agenda':'week';
// One event at its own time. `label` is the game day it belongs to (the evening it is shown in).
function deliver(st,e,label){
  if(e.kind==='mail'&&e.inReplyTo)PIPE.settleMail(st,e.inReplyTo);
  BUS.emit(st,'scheduled.due',{id:e.id,kind:e.kind,from:e.from,to:e.to||'it'},'clock');
  const t=e.held?now(st):abs(e.day,e.minute),at=hhmm(t%DAY_MIN),toIt=(e.to||'it')==='it';
  const rec={id:e.id,kind:e.kind,from:e.from,to:e.to||'it',day:label,minute:t-abs(label,0),at,stop:!!e.stop};
  if(e.kind==='chat'){
    if(toIt&&!st.contacts[e.from])ensureStranger(e.from);
    if(toIt&&st.chats[e.from]&&st.contacts[e.from]){
      const f=TALK_ORDER.form(st,e),until=minuteOfAt(e.until);   // a row's deadline 'HH:MM' of its own day: the absolute minute on the line (EGO's matters)
      addMessage(e.from,B(f.pl??f.en??'',f.en??f.pl??''),'npc',at,{day:label,min:rec.minute,week:e.id,...(offstage?{offline:true}:{}),...(until!=null?{until:abs(e.day,until)}:{})},sourceOf(e));
      setStatus(st,e.from,'online',20);   // someone who just wrote is at the computer (presence.js ACTIVE_MIN)
      rec.shown=true;
    }
  }else if(e.kind==='mail'){
    if(toIt){
      const known=st.contacts[e.from]||ORGS[e.from];
      addMail(e.from||'street',pair(e,'subject_pl','subject_en'),pair(e,'pl','en'),{date:at,day:label,min:rec.minute,week:e.id,...(offstage?{offline:true}:{}),...(known?{}:anon)});
      rec.shown=true;
    }
  }else if(e.kind==='post'){
    (st.street??=[]).push({day:label,kind:e.channel||'forum',t:pair(e,'subject_pl','subject_en'),p:pair(e,'pl','en'),at,week:e.id,from:e.from});
    rec.shown=true;
  }else if(e.kind==='status'){
    if(st.contacts[e.from]){
      if(e.pl||e.en){st.contacts[e.from].desc=pair(e,'pl','en');st.contacts[e.from].descKind='week'}
      if(['online','away','offline','invisible'].includes(e.status))setStatus(st,e.from,e.status);
      rec.shown=true;
    }
  }else if(e.kind==='online'||e.kind==='offline'){
    setStatus(st,e.from,e.kind);rec.shown=!!st.contacts[e.from];
  }
  st.events.push({type:'week',id:e.id,kind:e.kind,from:e.from,to:rec.to,day:label,at,shown:!!rec.shown});
  return rec;
}
// Delivers every queued event due at or before the current minute.
// Delivery order is TALK_ORDER's (game/talk-order.js): a reply comes first, spacing between a person's lines, nothing while the player
// types to that person, a follow-up for being ignored is dropped once the player wrote. A held line keeps the queue order and is stamped
// with the time it appears; it is announced once as line.held. Statuses, mails and posts are not lines.
const isLine=e=>e.kind==='chat'&&(e.to||'it')==='it'&&!!e.from;
// The answers to It's lines whose due game minute has come (presence.js dueNow), first, so that a person's other lines wait behind them
// (TALK_ORDER 'reply'). Each is reported as a delivered chat line, so a wait stops on it. Stamped with the due minute: the clock runs minute by minute.
// o.force and o.only: answer those people now by the offline voice although a model hook is set (answerDue below).
function deliverReplies(st,label,o={}){
  const P=presence();
  if(!P||!P.dueNow)return [];
  const t=now(st),at=hhmm(t%DAY_MIN);
  const ids=P.dueNow(st,(id,e,opts)=>{
    PIPE.turn(st,'reply',id,e.text,opts);
    for(const m of st.chats[id]||[])delete m.awaitingReply;
  },{force:offstage||!!o.force,only:o.only});
  return ids.map(id=>({id:'reply_'+id+'_'+t,kind:'chat',from:id,to:'it',day:label,minute:t-abs(label,0),at,stop:false,shown:true,reply:true}));
}
function deliverDue(st,label=st.day){
  ensure(st);
  const out=deliverReplies(st,label),t=now(st),keep=[],behind=new Set();
  while(st.queue.length&&abs(st.queue[0].day,st.queue[0].minute)<=t){
    const e=st.queue.shift();
    let v=true;
    if(isLine(e)){
      v=TALK_ORDER.mayDeliver(st,{id:e.id,from:e.from,source:sourceOf(e),channel:'clock',offstage,due:abs(e.day,e.minute)});
      if(v==='moot')continue;
      if(e.cond&&!passes(st,{if:e.cond}))continue;
      // a request to talk with no other form is dropped once both have written today: the talk it asks for is already on
      if(e.quietOnly){const c=(st.chats&&st.chats[e.from]||[]).filter(m=>m.source!=='past'&&(m.day??st.day)===st.day);if(c.some(m=>m.who==='it')&&c.some(m=>m.who==='npc'))continue}   // a row that took something for granted which no longer holds when it is due is dropped
      if(v===true&&behind.has(e.from))v='order';
    }
    if(v===true)out.push(deliver(st,e,label));
    else{e.held=true;TALK_ORDER.note(st,e,e.id,v);behind.add(e.from);keep.push(e)}
  }
  if(keep.length)st.queue.unshift(...keep);
  return out;
}

/* ------------------------------------------------------------------ the finale */
function finaleDue(st){const f=finaleAt();return st.day>f.day||(st.day===f.day&&st.minute>=f.minute)}
function finale(st){
  if(st.over)return;
  presence()?.tick(st);   // the buddy list as at 18:00, also when the finale is slept through
  ENDING.finish(st);
  if(!st.over){st.over=true;st.ending??=null}
  if(!st.events.some(e=>e.type==='finale'))st.events.push({type:'finale',day:st.day,at:hhmm(st.minute)});
  BUS.emit(st,'finale.reached',{day:st.day},'clock');
}

/* ------------------------------------------------------------------ ticks */
// The hour tick (docs/time-model.md 3.2): hour.struck is emitted on every full hour of every tick, in play, "Czekaj" and the night
// offstage alike (overmind-play.js subscribes: the town's agenda acts). A failing handler never stops the clock; it is noted once.
function hour(st){
  const err=BUS.emit(st,'hour.struck',{hour:Math.floor(st.minute/60)%24},'clock').errors?.[0];
  if(err&&!st.events.some(x=>x.type==='hour_error'))st.events.push({type:'hour_error',day:st.day,at:hhmm(st.minute),msg:String(err.message||err)});
}
// tick(state): one game minute. At the window end the next tick ends the day (sleep). Returns the delivered events.
function tick(st){
  ensure(st);
  if(st.over)return [];
  if(finaleDue(st)){finale(st);return []}
  if(st.minute>=END)return sleep(st);
  loadDay(st,st.day);
  st.minute++;
  BUS.emit(st,'minute.ticked',{},'clock');
  const out=deliverDue(st);
  presence()?.tick(st);
  if(st.minute%60===0)hour(st);
  if(finaleDue(st))finale(st);
  return out;
}
// What stops a wait. `before` is the snapshot taken at its start.
function snapshot(st){
  const w=WORLD.ensure(st);
  const reach=id=>presence()?presence().status(st,id):st.contacts[id]?.status;
  const watch={};for(const id of st.watch||[])if(st.contacts[id])watch[id]=reach(id)==='online';
  const waiting={};for(const id of Object.keys(presence()?presence().ensure(st).queue:{})){const s=reach(id);waiting[id]=s==='online'||s==='invisible'}
  return {watch,waiting,log:w?w.log.length:0,reach};
}
function interruptOf(st,delivered,snap){
  for(const e of delivered){
    if((e.kind==='chat'||e.kind==='mail')&&e.to==='it'&&e.shown)return {kind:e.kind,id:e.id,from:e.from,at:e.at};
    if(e.stop)return {kind:'event',id:e.id,from:e.from,at:e.at};
  }
  if(st.over)return {kind:'finale',at:hhmm(st.minute)};
  for(const id of Object.keys(snap.watch)){const on=snap.reach(id)==='online';if(on&&!snap.watch[id])return {kind:'online',from:id,at:hhmm(st.minute)};snap.watch[id]=on}
  for(const id of Object.keys(presence()?presence().ensure(st).queue:{})){
    const s=snap.reach(id),r=s==='online'||s==='invisible';
    if(r&&!snap.waiting[id])return {kind:'reply',from:id,at:hhmm(st.minute)};
    snap.waiting[id]=r;
  }
  const w=WORLD.ensure(st);
  if(w&&w.log.length>snap.log){
    const hit=w.log.slice(snap.log).find(x=>x.type==='exposed'||x.type==='departure');
    snap.log=w.log.length;
    if(hit)return {kind:hit.type,from:hit.npc,at:hhmm(st.minute)};
  }
  return null;
}
// A reply to It is due now and the person is at the computer (PRESENCE.owedNow; only with a model hook set): the wait stops at this minute.
function replyDue(st){
  const ids=presence()?.owedNow?.(st)||[];
  return ids.length?{kind:'reply-due',from:ids[0],at:hhmm(st.minute%DAY_MIN)}:null;
}
// wait(state, maxMinutes): ticks fast to the first interrupt, maxMinutes, the window end or the finale.
// Returns {minutes, interrupt, delivered}; interrupt is null when maxMinutes ran out.
// With a model hook set the words of a reply cannot be written inside a tick: the wait stops at the minute a reply is due to a person at the
// computer ('reply-due'; at once with 0 minutes when one is already overdue) and SESSION holds the clock there until the pump delivered it.
function wait(st,maxMinutes=120){
  ensure(st);
  const delivered=[];
  if(st.over)return {minutes:0,interrupt:{kind:'finale'},delivered};
  if(st.ui&&st.ui.booting&&!st.ui.hold)return {minutes:0,interrupt:{kind:'busy'},delivered};   // a day transition is in progress
  const ready=deliverReplies(st,st.day);
  if(ready.length)return {minutes:0,interrupt:{kind:'chat',from:ready[0].from,at:ready[0].at},delivered:ready};
  const owed=replyDue(st);
  if(owed)return {minutes:0,interrupt:owed,delivered};
  const snap=snapshot(st);
  let n=0;
  while(n<maxMinutes){
    if(st.minute>=END)return {minutes:n,interrupt:{kind:'window',at:hhmm(st.minute)},delivered};
    const out=tick(st);n++;delivered.push(...out);
    const hit=replyDue(st)||interruptOf(st,out,snap);
    if(hit)return {minutes:n,interrupt:hit,delivered};
  }
  return {minutes:n,interrupt:st.minute>=END?{kind:'window',at:hhmm(st.minute)}:null,delivered};
}
// sleep(state): ends the day. The rest of the window and the night run offstage (events keep their own times), then the day-close
// work (the world's day tick, Overmind relays), then the next day opens at 15:00. Sleeping through the finale ends the week.
// The day work can be replaced (the async path awaits the model director): sleep(st, st=>PIPE.applyDay(st)).
// The night in two steps, so a caller can stop between them (session.js plays the shutdown screen there).
// closeDay: the rest of the window runs offstage to 01:00; the finale may fall in it. Returns {out, done}; done = the week is over.
function closeDay(st){
  presence()?.settleAll(st);
  PIPE.settleMail(st);
  offstage=true;
  BUS.emit(st,'day.closing',{day:st.day},'clock');
  try{
    const out=[];
    while(st.minute<END&&!st.over){
      st.minute++;
      BUS.emit(st,'minute.ticked',{},'clock');
      out.push(...deliverDue(st));
      if(st.minute%60===0)hour(st);
      if(finaleDue(st))finale(st);
    }
    if(st.over)BUS.emit(st,'night.ran',{day:st.day,done:true},'clock');
    return {out,done:!!st.over};
  }finally{offstage=false}
}
// overnight: the next day opens (its week rows are loaded), the night's events arrive, the minutes run on to 15:00. Returns {out}.
function overnight(st){
  offstage=true;
  try{
    const out=[];
    st.day++;st.minute=END-DAY_MIN;
    loadDay(st,st.day);
    out.push(...deliverDue(st));
    while(st.minute<OPEN){
      st.minute++;
      BUS.emit(st,'minute.ticked',{},'clock');
      out.push(...deliverDue(st));
      if(st.minute%60===0)hour(st);
    }
    BUS.emit(st,'night.ran',{day:st.day,done:false},'clock');
    return {out};
  }finally{offstage=false}
}
function night(st){
  const a=closeDay(st);
  if(a.done)return a;
  return {out:[...a.out,...overnight(st).out],done:false};
}
function dayWork(st){PIPE.applyDay(st)}
// The morning: the town's day close (Overmind relays), the buddy list, the finale when it is due, then morning.reached.
function morning(st){
  advanceOvermind();
  presence()?.tick(st);
  if(finaleDue(st))finale(st);
  BUS.emit(st,'morning.reached',{day:st.day},'clock');
}
function sleep(st,work=dayWork){
  ensure(st);
  if(st.over)return [];
  const r=night(st);
  if(r.done)return r.out;
  work(st);morning(st);
  return r.out;
}
async function sleepAsync(st,work){
  ensure(st);
  if(st.over)return [];
  const r=night(st);
  if(r.done)return r.out;
  await work(st);morning(st);
  return r.out;
}

/* ------------------------------------------------------------------ replies to It's mail (docs/gap-review.md M2) */
// FNV-1a of a string to [0,1): the only "randomness" of the clock, a function of the seed, the person and the day.
function unit(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return ((h>>>0)%100000)/100000}
const seedOf=st=>String(WORLD.ensure(st).seed||'wierzbin');
const weekdayOf=day=>(5+day)%7;   // day 0 = Friday 1 Sep 2006; 0 = Sunday
const isOrg=id=>!!ORGS[id];
const isPerson=(st,id)=>!!st.contacts[id];
// When the person answers: 30-180 game minutes after `from` (an absolute minute), seeded by person and day. Outside their online
// hours (PRESENCE.routine) the answer waits for the next time they are online within 36 hours, else the next morning at 9:00.
function replyAt(st,id,from=now(st),n=0){
  const t0=from+30+Math.floor(unit(seedOf(st)+':mail:'+id+':'+Math.floor(from/DAY_MIN)+':'+n)*151);
  if(!presence()||!PRESENCE.routine)return t0;
  const w=seedOf(st);
  for(let t=t0;t<t0+36*60;t+=5)if(PRESENCE.routine(id,Math.floor(t/DAY_MIN),t%DAY_MIN,w)==='online')return t;
  const d=Math.floor(t0/DAY_MIN);
  return (t0%DAY_MIN<9*60?d:d+1)*DAY_MIN+9*60+Math.floor(unit(w+':am:'+id+':'+d)*30);
}
// An institution answers on the next working day (Mon-Fri) between 9:00 and 15:00, delivered while It sleeps (stamped with that time).
function orgReplyAt(st,id,from=now(st)){
  let d=Math.floor(from/DAY_MIN)+1;
  while([0,6].includes(weekdayOf(d)))d++;
  return d*DAY_MIN+9*60+Math.floor(unit(seedOf(st)+':org:'+id+':'+d)*361);
}
const ORG_LINE=()=>B('Dziękujemy za wiadomość. Samo otrzymanie korespondencji nie potwierdza jej treści.','Thank you for the message. Receiving correspondence does not verify its contents.');
const sayText=r=>{const s=r&&Array.isArray(r.ops)&&r.ops.find(o=>o&&o.kind==='SAY');return s&&s.data&&typeof s.data.text==='string'&&s.data.text.trim()?s.data.text.trim():null};
// answerMail(state, {to, subject, body, topic}): files the answer to a letter of It's as a queued mail. A person is asked through the
// model's reply hook (channel 'mail'); with the model off, failing or empty, the scripted freeReply line is used. Institutions get the
// template. Resolves to the scheduled event (or null); nothing is delivered until game time passes.
// The dataset's verdict of a model letter: the SAY was used as the letter's text, or the model had nothing to say.
function mailVerdict(r,text){
  if(r&&r.callId&&LLMHOOK.done)LLMHOOK.done(r.callId,{applied:text?[{op:'SAY'}]:[],dropped:text?[]:[{op:'SAY',reason:'no_line'}],via:'mail'});
}
async function answerMail(st,o){
  ensure(st);
  const id=String(o.to),subject=String(o.subject||''),body=String(o.body||'');
  const base={kind:'mail',from:id,subject_pl:'Re: '+subject,subject_en:'Re: '+subject};
  if(!isPerson(st,id)){
    if(!isOrg(id))return null;
    const t=orgReplyAt(st,id),l=ORG_LINE();
    const ev=schedule(st,{...base,day:Math.floor(t/DAY_MIN),minute:t%DAY_MIN,pl:l[0],en:l[1]});
    if(ev&&o.source)ev.inReplyTo=o.source;
    return ev;
  }
  const from=now(st);
  const t=replyAt(st,id,from),fallback=freeReply(id,body,o.topic);
  // Reserve the reply and its timestamp before awaiting a model. Sleep/save can now settle it at this time.
  const ev=schedule(st,{...base,day:Math.floor(t/DAY_MIN),minute:t%DAY_MIN,pl:fallback[0],en:fallback[1]});
  if(!ev)return null;
  if(o.source)ev.inReplyTo=o.source;
  const current=()=>!o.current||o.current();
  const pending=()=>current()&&st.queue.includes(ev);
  let text=null;
  const hook=typeof LLMHOOK.reply==='function'?LLMHOOK.reply:null;   // optional: the model's reply slot is empty without a model
  if(hook&&api.modelOn()){
    try{
      const r=await hook(st,id,subject+'. '+body,{channel:'mail',topic:o.topic});
      // A late result cannot rewrite a letter already delivered, or a reply belonging to another session.
      if(!pending()){
        if(r?.callId)LLMHOOK.done?.(r.callId,{applied:[],dropped:[],via:'dropped'});
        return ev;
      }
      text=sayText(r);mailVerdict(r,text);
      if(text)ev.pl=ev.en=text;
    }catch{ /* the reserved scripted line remains */ }
  }
  return ev;
}
// Is the model's hook usable now? (the page's LLM client, when it is enabled); tests replace this.
const modelOn=()=>typeof LLM!=='undefined'&&!!LLM&&!!LLM.enabled&&!!LLMHOOK.director;   // LLM: the model client is not loaded in a headless game
// sleepDay(state): the day transition, through the model's director when it is on (a Promise), else the sync rules path (an array).
// A failing model call never blocks: the rules director answers.
function sleepDay(st){
  if(!api.modelOn())return sleep(st);
  return sleepAsync(st,s=>Promise.resolve().then(()=>PIPE.dayAsync(s)).catch(()=>dayWork(s)));
}
// answerDue(state, ids): those people's due replies now, by the offline voice, although a model hook is set (the clock gave up waiting for
// the model's words: SESSION's 'reply' hold). Returns the delivered records, as deliverDue does.
const answerDue=(st,ids)=>deliverReplies(st,st.day,{force:true,only:ids});
const api={modelOn,sleepDay,answerDue,closeDay,overnight,dayWork,morning,answerMail,replyAt,orgReplyAt,MIN_MS,OPEN,END,schedule,tick,wait,sleep,sleepAsync,loadDay,start,deliverDue,minuteOfAt,hhmm,finaleAt,finaleDue};
return api;
})();
