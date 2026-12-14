'use strict';
/* Messenger presence (docs/messenger-presence.md): who is at the computer, and when a message to them gets an answer.
   Headless part (deterministic, no Date.now): routines, status, reply timing, the saved queue.
   Browser part (PRESENCE.pump, every second): notices the queued messages in real time, shows "pisze..." while the
   answer is typed, asks the model early so its latency hides in the wait, then lets PIPE.turn apply the reply. */
const PRESENCE=(()=>{
BUS.declare('reply.closed');
const M=(h,m=0)=>h*60+m;
// Evening routines (the live window runs 15:00-01:00; minutes past 1440 keep the last slot). [from minute, status]; wd = Monday–Friday, we = weekend.
const ROUTINE={
  adam:  {wd:[[0,'online'],[M(20,30),'away'],[M(20,50),'online'],[M(23,30),'offline']], we:[[0,'online'],[M(21),'away'],[M(21,30),'online']]},
  marta: {wd:[[0,'away'],[M(19),'online'],[M(21,30),'away'],[M(22),'online'],[M(23),'offline']], we:[[0,'online'],[M(21),'offline']]},
  // Robert minds the stall on Saturdays and Sundays: offline in the daytime, online from 19:00 to the end.
  robert:{wd:[[0,'away'],[M(20),'online']], we:[[0,'offline'],[M(19),'online']]},
  ania:  {wd:[[0,'online'],[M(20,30),'away'],[M(21,30),'online'],[M(23,45),'offline']], we:[[0,'offline'],[M(22),'online']]},
  piotr: {wd:[[0,'online'],[M(22,30),'offline']], we:[[0,'away'],[M(20),'online']]},
  kasia: {wd:[[0,'away'],[M(19,30),'online'],[M(21),'away'],[M(22),'online'],[M(23),'offline']], we:[[0,'away'],[M(20,30),'online'],[M(22,30),'offline']]},
  // Tomek works shifts at the plant: evening-shift weeks (shift) he is off the computer until 22:15; night-shift weeks he is online only until 20:30.
  // At weekends Tomek comes and goes: a short look at the computer, a break between shifts' chores, then the evening.
  tomek: {shift:[[0,'offline'],[M(22,15),'online'],[M(23,15),'offline']], wd:[[0,'online'],[M(20,30),'offline']], we:[[0,'online'],[M(16,30),'away'],[M(20),'online'],[M(23),'offline']]},
  // Ewa has a family: on weekend afternoons she is online until 18:30, then the house takes her evening, back for half an hour at 22:00.
  ewa:   {wd:[[0,'offline'],[M(21),'online'],[M(22,30),'offline']], we:[[0,'online'],[M(18,30),'away'],[M(22),'online'],[M(22,30),'offline']]},
  // Jacek is the forum's moderator and a night owl: online only from 22:00, every day of every week.
  jacek: {wd:[[0,'offline'],[M(22),'online']], we:[[0,'offline'],[M(22),'online']], shift:[[0,'offline'],[M(22),'online']]}
};
// Typing speed (characters per second) and how fast they notice a message when online (seconds, before closeness).
const TYPE_CPS={adam:4,marta:5,robert:6,ania:6,piotr:3,kasia:4,tomek:3,ewa:2.5,jacek:7};
const NOTICE_S={adam:6,marta:9,robert:14,ania:7,piotr:10,kasia:12,tomek:11,ewa:16,jacek:8};
const WARY=3;          // WORLD suspicion at which a person goes invisible towards It
const ACTIVE_MIN=20;   // someone who wrote in the last 20 game minutes is online
let speed=1;           // tests and the dev panel can speed the real-time part up

const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0)/4294967296};
const weekday=day=>civil(day).wd;   // 0 Sunday … 6 Saturday
const minuteOf=at=>{const m=/^(\d\d):(\d\d)$/.exec(String(at||''));return m?+m[1]*60+ +m[2]:null};
function slots(id,day){
  const r=ROUTINE[id];if(!r)return [[0,'online']];
  const wd=weekday(day),weekend=wd===0||wd===6;
  if(weekend)return r.we;
  if(r.shift&&Math.floor(day/7)%2===0)return r.shift;
  return r.wd;
}
// Routine status at (day, minute), with a seeded jitter of up to ±10 minutes on every change after the first slot.
// The seed (state.world.seed; 'wierzbin' for old saves) is part of every jitter hash, so each game has its own evenings.
function routine(id,day,minute,seed){
  let s='online';
  for(const [i,[from,st]] of slots(id,day).entries()){
    const at=i?from+Math.round((hash((seed||'wierzbin')+':'+id+':'+day+':'+i)-.5)*20):0;
    if(minute>=at)s=st;
  }
  return s;
}
const world=st=>WORLD.ensure(st);
function recentlyActive(st,id){
  const last=[...(st.chats[id]||[])].reverse().find(m=>m.who==='npc');
  if(!last||last.day!==st.day)return false;
  const m=last.min??minuteOf(last.at);
  return m!=null&&st.minute-m>=0&&st.minute-m<ACTIVE_MIN;
}
// The true status: online | away | offline | invisible.
function status(st,id){
  const w=world(st);
  if(w&&w.departed[id])return 'offline';
  // a person who ended the talk today steps away from the keyboard for the rest of the evening
  if(w&&WORLD.endedToday(st,id))return 'away';
  let s=routine(id,st.day,st.minute,w&&w.seed);
  const h=held(st,id);
  if(h)s=h;
  else if(recentlyActive(st,id))s='online';
  if(w&&(w.suspect[id]||0)>=WARY&&s!=='offline')s='invisible';
  return s;
}
// What It sees in the buddy list.
const shown=(st,id)=>{const s=status(st,id);return s==='invisible'?'offline':s};
// The next minute today (>= now) the person is online by routine, or null when not again this evening.
function backAt(st,id){
  for(let m=st.minute;m<1500;m+=5)if(routine(id,st.day,m,world(st)?.seed)==='online')return m;
  return null;
}
// Seconds until an online person notices a new message: their base, faster with closeness to It, seeded jitter.
function noticeSeconds(st,id,n=0){
  const w=world(st),close=w&&w.img[id]?w.img[id].closeness||50:50;
  const base=(NOTICE_S[id]||10)*(1.4-close/100);
  return Math.max(2,base*(0.7+hash(id+':'+st.day+':'+st.minute+':'+n)*0.6));
}
// Milliseconds of "pisze..." for a reply of `chars` characters.
const typingMs=(id,chars)=>Math.min(20000,Math.max(1800,1000*chars/(TYPE_CPS[id]||4)));

/* ------------------------------------------------------------------ saved queue */
// state.presence.queue[id] = {since:{day,minute}, n, text, topic, source, claims:[op data]}: messages It sent that have no answer yet.
function ensure(st){st.presence??={v:1,queue:{}};st.presence.queue??={};return st.presence}
// A status set by an event of the clock (CLOCK delivers 'online', 'offline', 'status'): it wins over the routine for `minutes`.
// state.presence.hold[id] = {s, until} with `until` in absolute game minutes (day*1440+minute).
function hold(st,id,s,minutes=60){const p=ensure(st);(p.hold??={})[id]={s,until:st.day*1440+st.minute+minutes};return p.hold[id]}
function held(st,id){const h=st.presence?.hold?.[id];return h&&st.day*1440+st.minute<h.until?h.s:null}
/* ------------------------------------------------------------------ when the answer is due (game time)
   Every message of It that waits for an answer has a due game minute, fixed when it is queued from the person's presence:
     online      the time to notice it and to type (noticeSeconds + typingMs of a line of 70 characters, 3 real seconds a game minute)
     invisible   read at once, answered 1 to 3 minutes later
     away        15 to 45 minutes later (seeded by person, day and minute), but never later than the person's next online window plus the notice and typing
     offline     the next time the routine has the person online (within 40 hours; a status set by an event counts) plus the notice and typing
   Every way of moving game time delivers a reply at its due minute: the beat, the clock's tick,
   "Czekaj", the day's close and the night (CLOCK.deliverDue asks dueNow). A reply is never later than the person's next online window.
   With a model the words cannot be awaited in a tick: a skip stops at the due minute of a person at the computer (owedNow) and the clock
   holds ('reply' in kernel/session.js) until the pump has delivered, so the line keeps its due minute. */
const DAY=1440,AWAY_MIN=15,AWAY_SPAN=30,HORIZON=40*60,STEP=5;
const absNow=st=>st.day*DAY+st.minute;
// The status a person has at an absolute minute by routine and by what an event set (no recent talk, no suspicion): the best guess of the future.
function statusAt(st,id,m){
  const w=world(st);
  if(w&&w.departed[id])return 'offline';
  const h=st.presence&&st.presence.hold&&st.presence.hold[id];
  if(h&&m<h.until)return h.s;
  return routine(id,Math.floor(m/DAY),m%DAY,w&&w.seed);
}
// The first minute at or after `from` that the person is online (null when not within the horizon).
function onlineFrom(st,id,from){
  for(let m=from;m<from+HORIZON;m+=STEP)if(statusAt(st,id,m)==='online')return m;
  return null;
}
function dueFor(st,id,n=1){
  const t=absNow(st),s=status(st,id),j=hash(id+':due:'+t+':'+n);
  const typ=Math.ceil(typingMs(id,70)/3000),notice=Math.max(1,Math.ceil(noticeSeconds(st,id,n)/3));
  const delay=Math.max(1,Math.ceil((notice+typ)/speed));
  if(s==='online')return t+delay;
  if(s==='invisible')return t+1+Math.floor(j*3);
  const back=onlineFrom(st,id,t);
  if(s==='away'){
    const later=t+AWAY_MIN+Math.floor(j*AWAY_SPAN);
    return back==null?later:Math.min(later,back+delay);
  }
  return back==null?t+HORIZON:back+delay;
}
const dueOf=(st,id,e)=>{if(!Number.isFinite(e.due))e.due=absNow(st);return e.due};
function enqueue(st,id,msg){
  const q=ensure(st).queue,e=q[id]||(q[id]={since:{day:st.day,minute:st.minute},n:0,claims:[]});
  e.n++;e.text=msg.text;e.topic=msg.topic;e.source=msg.source;e.claims=[...e.claims,...(msg.claims||[])].slice(-8);   // applied CLAIM items ({op,data}) of PIPE.turn('classify')
  try{e.due=dueFor(st,id,e.n)}catch{e.due=absNow(st)+5}
  if(msg.classifying)e.classifying=true;
  else delete e.classifying;
  dropJob(run.get(id));run.delete(id);   // a new message restarts the noticing / typing of this person
  BUS.emit(st,'reply.queued',{chat:id,n:e.n,source:e.source,due:e.due},'presence');
  return e;
}
// Only data travels in saves. A missing in-flight classifier (reload) settles locally on the next step.
const reading=new WeakMap();
let generation=0;
function acceptClaims(e,r){
  delete e.classifying;reading.delete(e);
  e.claims=[...(e.claims||[]),...r.applied.filter(a=>a.op==='CLAIM')].slice(-8);
}
function settle(st,id,e){
  if(!e.classifying)return;
  acceptClaims(e,PIPE.turn(st,'classify',id,e.text,{channel:'chat',source:e.source,offline:true,pledgeNoted:true}));
}
function settleAll(st){
  for(const [id,e] of Object.entries(ensure(st).queue))settle(st,id,e);
}
function classify(st,id,e,live,save){
  const source=e.source,epoch=generation;
  const current=()=>generation===epoch&&live()&&!st.over&&ensure(st).queue[id]===e&&e.source===source&&e.classifying;
  const settled=r=>{
    if(!current())return;
    acceptClaims(e,r);
    prime(st,id);
    save();
  };
  reading.set(e,generation);
  const r=PIPE.turn(st,'classify',id,e.text,{channel:'chat',source,current,settled});
  if(r.then)r.catch(()=>{if(current()){settle(st,id,e);save()}});
  else settled(r);
}
// Updates the buddy list from the true statuses and drops the queue of people who left town.
function tick(st){
  const w=world(st);
  for(const id of Object.keys(st.contacts)){
    WORLD.setContactStatus(st,id,typing(id)?'online':shown(st,id),'routine');
    if(w&&w.departed[id]&&ensure(st).queue[id]){
      dropJob(run.get(id));run.delete(id);delete st.presence.queue[id];
      for(const line of st.chats[id]||[])delete line.awaitingReply;
      BUS.emit(st,'reply.closed',{chat:id,reason:'departed'},'presence');
    }
  }
}

/* ------------------------------------------------------------------ real time (browser) */
// run[id] = {phase:'wait'|'notice'|'typing', at:ms, answer:Promise|null, ready:bool, ops:null|array, until:ms, token}
const run=new Map();
let token=0;
const replyHook=()=>typeof LLMHOOK.reply==='function'&&LLMHOOK.enabled?.()!==false?LLMHOOK.reply:null;
function startAnswer(st,id,e,job){
  // The model is asked when the person notices the message (the hook does nothing when the model is off).
  const hook=replyHook();
  const opts={topic:e.topic,channel:'chat',source:e.source,claims:e.claims,presence:{late:lateMinutes(st,e),unread:e.n}};
  job.opts=opts;
  // A hook that throws is a failed model (PIPE.turn then sends the neutral line); no hook at all is the offline bank.
  try{job.answer=Promise.resolve(hook?hook(st,id,e.text,opts):null).catch(()=>({failed:'error'}))}
  catch{job.answer=Promise.resolve({failed:'error'})}
  job.answer.then(r=>{job.ready=true;job.result=r});
}
const lateMinutes=(st,e)=>(st.day-e.since.day)*1440+(st.minute-e.since.minute);
const reachable=s=>s==='online'||s==='invisible';
function prime(st,id){
  const e=ensure(st).queue[id];
  if(!e||run.has(id)||e.classifying||!replyHook()||!reachable(status(st,id))||WORLD.endedToday(st,id))return;
  const job={phase:'wait',token:++token};
  run.set(id,job);
  startAnswer(st,id,e,job);
}
// owedNow(state): with a model hook set, the people whose reply to It is due (due minute <= now) and who are at the computer now (online
// or invisible): the clock may not pass that minute until their words are there (CLOCK.wait stops on it, SESSION holds 'reply').
// Without a hook CLOCK.deliverDue answers at the due minute by the offline voice, so nothing is owed.
function owedNow(st){
  if(!replyHook())return [];
  const q=ensure(st).queue,t=absNow(st);
  return Object.keys(q).filter(id=>dueOf(st,id,q[id])<=t&&reachable(status(st,id))).sort((a,b)=>q[a].due-q[b].due||(a<b?-1:1));
}
// One step of the real-time loop. `now` is real ms; returns ids answered in this step.
// A reply already due (its due minute has come, the person at the computer) skips what is left of the noticing and the typing: the answer is
// asked if it was not, "pisze..." shows, and the line goes out as soon as the words are there (the clock waits for it: SESSION's 'reply' hold).
function pump(st,now,hooks){
  const answered=[];
  const q=ensure(st).queue;
  for(const id of Object.keys(q).sort((a,b)=>q[a].due-q[b].due||(a<b?-1:1))){
    const e=q[id],s=status(st,id);
    if(e.classifying&&reading.get(e)!==generation)settle(st,id,e);
    if(!reachable(s)||e.classifying)continue;
    let job=run.get(id);
    if(!job){job={phase:'wait',token:++token};run.set(id,job)}
    const due=dueOf(st,id,e)<=absNow(st);
    if(due){
      if(job.phase==='wait'){job.phase='notice';if(!job.answer)startAnswer(st,id,e,job)}
      if(job.phase==='notice'){
        job.phase='typing';job.at=now;hooks.typing(id,true);
        WORLD.setContactStatus(st,id,'online','typing');
        BUS.emit(st,'reply.typing',{chat:id},'presence');
      }
      if(job.ready){
        run.delete(id);delete q[id];
        hooks.typing(id,false);
        hooks.reply(id,e,job.result,job.opts);
        BUS.emit(st,'reply.delivered',{chat:id,source:e.source,due:e.due},'presence');
        answered.push(id);
      }
      continue;
    }
    if(job.phase==='wait'){
      if(s==='online'||s==='invisible'){
        // Invisible people read at once but answer late (1–3 game minutes); someone coming back notices quickly.
        const sec=s==='invisible'?(60+hash(id+e.n)*120):lateMinutes(st,e)>5?3+hash(id+e.n)*5:noticeSeconds(st,id,e.n);
        job.phase='notice';job.at=now+1000*sec/speed;if(!job.answer)startAnswer(st,id,e,job);
      }
      continue;
    }
    if(job.phase==='notice'&&now>=job.at){
      job.phase='typing';job.at=now;hooks.typing(id,true);
      WORLD.setContactStatus(st,id,'online','typing');
      BUS.emit(st,'reply.typing',{chat:id},'presence');
      continue;
    }
  }
  return answered;
}
const typing=id=>run.get(id)?.phase==='typing';
// dueNow(state, reply, {force, only}): the replies whose due minute has come, in due order, by the offline voice (reply(id, entry, opts) writes the line).
// With a model hook set the real-time pump answers instead (its answer cannot be awaited here), unless force (the night offstage, or the
// clock gave up waiting for the words: SESSION's 'reply' hold after 20 beats). `only` limits it to those people.
function dueNow(st,reply,o={}){
  const q=ensure(st).queue,t=absNow(st),done=[];
  const ids=Object.keys(q).filter(id=>(!o.only||o.only.includes(id))&&dueOf(st,id,q[id])<=t).sort((a,b)=>q[a].due-q[b].due||(a<b?-1:1));
  for(const id of ids){
    const e=q[id],job=run.get(id);
    // Away people can check at their scheduled minute. An offline contact must come back first.
    const s=st.minute>=DAY?statusAt(st,id,t):status(st,id);
    if(world(st).departed[id]||s==='offline'&&!o.force)continue;
    const active=replyHook()&&reachable(s)&&!WORLD.endedToday(st,id);
    const prepared=active&&job?.ready;
    if(active&&!o.force&&!prepared)continue;
    settle(st,id,e);
    if(!prepared)dropJob(job);
    run.delete(id);delete q[id];
    reply(id,e,{topic:e.topic,channel:'chat',source:e.source,claims:e.claims,presence:{late:lateMinutes(st,e),unread:e.n},...(prepared?{answer:job.result}:{offline:true})});
    BUS.emit(st,'reply.delivered',{chat:id,source:e.source,due:e.due},'presence');
    done.push(id);
  }
  return done;
}
// A job thrown away (reset, the night's forced answer): its model answer, fetched or still in flight, gets a verdict of nothing applied.
function dropJob(job){
  if(!job||!job.answer)return;
  job.answer.then(r=>{if(r&&r.callId&&LLMHOOK.done)LLMHOOK.done(r.callId,{applied:[],dropped:[],via:'dropped'})},()=>{});
}
function reset(){generation++;for(const job of run.values())dropJob(job);run.clear()}
BUS.on('session.reset',reset);
return {ROUTINE,routine,status,shown,backAt,dueNow,owedNow,dueFor,onlineFrom,statusAt,noticeSeconds,typingMs,ensure,enqueue,classify,settleAll,prime,hold,held,tick,pump,typing,reset,lateMinutes,
  get speed(){return speed},set speed(v){speed=Math.max(.1,Number(v)||1)}};
})();
