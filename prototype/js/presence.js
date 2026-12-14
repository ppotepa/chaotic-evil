'use strict';
/* Messenger presence (docs/messenger-presence.md): who is at the computer, and when a message to them gets an answer.
   Headless part (deterministic, no Date.now): routines, status, reply timing, the saved queue.
   Browser part (PRESENCE.pump, every second): notices the queued messages in real time, shows "pisze..." while the
   answer is typed, asks the model early so its latency hides in the wait, then lets PIPE.turn apply the reply. */
const PRESENCE=(()=>{
const M=(h,m=0)=>h*60+m;
// Evening routines (the live window runs 15:00-01:00; minutes past 1440 keep the last slot). [from minute, status]; wd = Monday–Friday, we = weekend.
const ROUTINE={
  adam:  {wd:[[0,'online'],[M(20,30),'away'],[M(20,50),'online'],[M(23,30),'offline']], we:[[0,'online'],[M(21),'away'],[M(21,30),'online']]},
  marta: {wd:[[0,'away'],[M(19),'online'],[M(21,30),'away'],[M(22),'online'],[M(23),'offline']], we:[[0,'online'],[M(21),'offline']]},
  robert:{wd:[[0,'away'],[M(20),'online']], we:[[0,'online']]},
  ania:  {wd:[[0,'online'],[M(20,30),'away'],[M(21,30),'online'],[M(23,45),'offline']], we:[[0,'offline'],[M(22),'online']]},
  piotr: {wd:[[0,'online'],[M(22,30),'offline']], we:[[0,'away'],[M(20),'online']]},
  kasia: {wd:[[0,'away'],[M(19,30),'online'],[M(21),'away'],[M(22),'online'],[M(23),'offline']], we:[[0,'away'],[M(20,30),'online'],[M(22,30),'offline']]},
  // Tomek works shifts at the plant: evening-shift weeks (shift) he is off the computer until 22:15; night-shift weeks he is online only until 20:30.
  tomek: {shift:[[0,'offline'],[M(22,15),'online'],[M(23,15),'offline']], wd:[[0,'online'],[M(20,30),'offline']], we:[[0,'online']]},
  ewa:   {wd:[[0,'offline'],[M(21),'online'],[M(22,30),'offline']], we:[[0,'online'],[M(20),'offline']]},
  jacek: {shift:[[0,'offline'],[M(22),'online']], wd:[[0,'online'],[M(21),'away'],[M(21,30),'online']], we:[[0,'online']]}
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
const world=st=>typeof WORLD!=='undefined'?WORLD.ensure(st):null;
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
  if(w&&typeof WORLD!=='undefined'&&WORLD.endedToday&&WORLD.endedToday(st,id))return 'away';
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
function enqueue(st,id,msg){
  const q=ensure(st).queue,e=q[id]||(q[id]={since:{day:st.day,minute:st.minute},n:0,claims:[]});
  e.n++;e.text=msg.text;e.topic=msg.topic;e.source=msg.source;e.claims=[...e.claims,...(msg.claims||[])].slice(-8);   // applied CLAIM items ({op,data}) of PIPE.turn('classify')
  run.delete(id);   // a new message restarts the noticing / typing of this person
  BUS.emit(st,'reply.queued',{chat:id,n:e.n},'presence');
  return e;
}
// Updates the buddy list from the true statuses and drops the queue of people who left town.
function tick(st){
  const w=world(st);
  for(const id of Object.keys(st.contacts)){
    WORLD.setContactStatus(st,id,typing(id)?'online':shown(st,id),'routine');
    if(w&&w.departed[id]&&ensure(st).queue[id])delete st.presence.queue[id];
  }
}

/* ------------------------------------------------------------------ real time (browser) */
// run[id] = {phase:'wait'|'notice'|'typing', at:ms, answer:Promise|null, ready:bool, ops:null|array, until:ms, token}
const run=new Map();
let token=0;
const sayLength=r=>{const s=r&&Array.isArray(r.ops)&&r.ops.find(o=>o&&o.kind==='SAY');return s&&s.data&&typeof s.data.text==='string'?s.data.text.length:40};
function startAnswer(st,id,e,job){
  // The model is asked when the person notices the message (the hook does nothing when the model is off).
  const hook=typeof LLMHOOK!=='undefined'&&typeof LLMHOOK.reply==='function'?LLMHOOK.reply:null;
  const opts={topic:e.topic,channel:'chat',source:e.source,claims:e.claims,presence:{late:lateMinutes(st,e),unread:e.n}};
  job.opts=opts;
  // A hook that throws is a failed model (PIPE.turn then sends the neutral line); no hook at all is the offline bank.
  job.answer=hook?Promise.resolve().then(()=>hook(st,id,e.text,opts)).catch(()=>({failed:'error'})):Promise.resolve(null);
  job.answer.then(r=>{job.ready=true;job.result=r});
}
const lateMinutes=(st,e)=>(st.day-e.since.day)*1440+(st.minute-e.since.minute);
// One step of the real-time loop. `now` is real ms; returns ids answered in this step.
function pump(st,now,hooks){
  const answered=[];
  const q=ensure(st).queue;
  for(const id of Object.keys(q)){
    const e=q[id],s=status(st,id);
    let job=run.get(id);
    if(!job){job={phase:'wait',token:++token};run.set(id,job)}
    if(job.phase==='wait'){
      if(s==='online'||s==='invisible'){
        // Invisible people read at once but answer late (1–3 game minutes); someone coming back notices quickly.
        const sec=s==='invisible'?(60+hash(id+e.n)*120):lateMinutes(st,e)>5?3+hash(id+e.n)*5:noticeSeconds(st,id,e.n);
        job.phase='notice';job.at=now+1000*sec/speed;startAnswer(st,id,e,job);
      }
      continue;
    }
    if(job.phase==='notice'&&now>=job.at){
      job.phase='typing';job.at=now;hooks.typing(id,true);
      WORLD.setContactStatus(st,id,'online','typing');
      BUS.emit(st,'reply.typing',{chat:id},'presence');
      continue;
    }
    if(job.phase==='typing'&&job.ready){
      if(!job.until)job.until=job.at+typingMs(id,sayLength(job.result))/speed;
      if(now>=job.until){
        run.delete(id);delete q[id];
        hooks.typing(id,false);
        BUS.emit(st,'reply.delivered',{chat:id},'presence');
        hooks.reply(id,e,job.result,job.opts);
        answered.push(id);
      }
    }
  }
  return answered;
}
const typing=id=>run.get(id)?.phase==='typing';
function reset(){run.clear()}
return {ROUTINE,routine,status,shown,backAt,noticeSeconds,typingMs,ensure,enqueue,hold,held,tick,pump,typing,reset,lateMinutes,
  get speed(){return speed},set speed(v){speed=Math.max(.1,Number(v)||1)}};
})();
