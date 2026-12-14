'use strict';
/* World, captures and causes: a snip becomes a capture record, what the player did when suspicion or a strike arose (docs/director-review.md section 7), the first strike, rudeness, who holds what of It, exposure, detection and comparison of captures. */
(()=>{
const {CATALOG,NPCS,TH,adjacent,awareness,bumpSuspect,ensure,imgDelta,isNpc,known,last,note,uniq}=WORLD_KIT;
/* ---------------------------------------------------------------- captures */
const slug=s=>String(s||'desktop').toLowerCase().replace(/[^a-z0-9_]+/g,'_').replace(/^_+|_+$/g,'')||'desktop';
// Why a capture was taken: the act the EGO hint started (state.hints.lastAct, set by hints.js), else the player's own move.
function whyOf(state,a){
  if(typeof a.why==='string'&&a.why)return a.why.slice(0,40);
  const x=state.hints?.lastAct;
  const t=typeof x==='string'?x:x&&typeof x==='object'?(x.id||x.act||x.kind||''):'';
  return String(t||'player').slice(0,40);
}
// What a capture may mean: the topic its lines touch (overmind.js topicOf), else the last topic the person was told, else null.
// The words of the EGO step that led to the capture, for the archive card ('' when the player did it alone).
function whyTextOf(state,a){
  if(a.whyText)return String(a.whyText).slice(0,90);
  const x=state.hints?.lastAct;if(!x||typeof x!=='object'||!x.text)return '';
  if(Number.isFinite(x.day)&&x.day!==state.day)return '';
  return String(x.text).slice(0,90);
}
function meansOf(state,a){
  if(typeof a.means==='string'&&a.means)return a.means.slice(0,60);
  const npc=a.npc;if(!npc)return null;
  const text=(a.messages||[]).map(m=>m.text||'').join(' ');
  const t=text?topicOf(npc,text):null;
  if(t)return String(t).slice(0,60);
  const ev=[...(state.events||[])].reverse().find(e=>e.type==='topic'&&(e.to===npc||e.from===npc));
  return ev&&ev.key?String(ev.key).slice(0,60):null;
}
// A snip archive (capture.js) becomes state.world.caps[id]: what was shown, what was left out, who owns the original.
function registerCapture(state,a){
  const w=ensure(state);
  if(!a||!a.id)return null;
  const owners=uniq((a.owners&&a.owners.length?a.owners:a.npc?[a.npc,'it']:['it']).filter(o=>o==='it'||known(o)));
  const day=a.day??state.day,lines=(a.messages||[]).map(m=>m.i).filter(Number.isFinite);
  const cap={id:a.id,day,minute:Number.isFinite(a.minute)?a.minute:(state.minute||0),app:slug(a.appKey),npc:a.npc||null,shown:a.shown??(a.messages||[]).length,omitted:a.omitted||0,partial:a.partial||0,owners,
    lines,why:whyOf(state,a),whyText:whyTextOf(state,a),means:meansOf(state,a)};
  w.caps[a.id]=cap;
  a.minute=cap.minute;a.why=cap.why;a.means=cap.means;   // the archive card (Moje dokumenty) shows them
  return cap;
}
const manipulated=cap=>!!cap&&((cap.omitted||0)>0||(cap.partial||0)>0);
const exposedFor=(w,capId,npc)=>(w.exposed[capId]||[]).includes(npc);
function canDetect(state,capId,holder){
  const w=ensure(state),cap=w.caps[capId];
  return !!cap&&holder!=='it'&&isNpc(holder)&&manipulated(cap)&&cap.owners.includes(holder)&&awareness(state,holder)>=TH.awarenessDetect;
}
/* Causes and the strike (docs/director-review.md section 7). A cause is what the player did when suspicion or a strike arose:
   {day, kind, who:[ids], ...}; kinds: spam (the same story to many), clash (two versions of one story to people who compare notes),
   legend (two versions of his own past), cut (a cut capture shown to its owner), rude (an insult or nonsense), check (a detail failed a check).
   The first move that would expose the player is a strike, not the end: w.strike={day,minute,why}; the second counts. */
function cause(w,c){
  const a=(w.causes??=[]),who=[].concat(c.who||[]).sort(),same=x=>x.day===c.day&&x.kind===c.kind&&(x.who||[]).join()===who.join();
  if(a.some(same))return false;
  a.push({...c,who:[].concat(c.who||[])});if(a.length>60)a.splice(0,a.length-60);return true;
}
function takeStrike(state,w,why,day){
  if(w.strike)return false;
  w.strike={day:day??state.day,minute:state.minute||0,why:why||'suspicion'};
  note(w,'strike',{day:w.strike.day,why:w.strike.why});
  BUS.emit(state,'strike.taken',{why:w.strike.why},'world');
  return true;
}
// After a step that may have made the outcome "zdemaskowany": the first time it is a strike. The whole town cools off (suspicion at most one step), so the week stays recoverable.
function strikeGuard(state,w,day){
  if(w.strike)return false;
  const high=NPCS.filter(n=>(w.suspect[n]||0)>=5).length;
  if(!high&&!Object.values(w.exposed).some(a=>a.length))return false;
  if(ENDING.outcome(state).id!=='zdemaskowany')return false;
  const last=(w.causes||[]).at(-1);
  takeStrike(state,w,last?last.kind:'suspicion',day);
  for(const n of NPCS)if((w.suspect[n]||0)>1)w.suspect[n]=1;   // the town cools off: nobody stays at the level where suspicion spreads (TH.warnAt)
  // and the claims told so far are paid for: they no longer count for the spam and clash checks of the next nights (suspicionStep), or a
  // rumour still inside the spam window would warm the cooled town again the very next night.
  for(const e of w.log)if(e.type==='claim'&&e.from==='it')e.cooled=true;
  return true;
}
// Rudeness (an insult or plain nonsense, see OFFLINE.rude): the person closes the talk for the day, trust and closeness fall, and it is a cause.
// w.closed[id]=day is read by the chat (the talk is locked until tomorrow); PIPE.turn sets w.ended after the closing line.
function rudeAct(state,npc,how,opts={}){
  const w=ensure(state),day=opts.day??state.day;
  if(!isNpc(npc))return {ok:false,reason:'unknown_id'};
  if(w.closed[npc]===day)return {ok:false,already:true};
  w.closed[npc]=day;
  imgDelta(state,npc,'trust',-6,day);imgDelta(state,npc,'closeness',-4,day);
  note(w,'rude',{day,npc,how:how||'insult'});
  cause(w,{day,kind:'rude',who:[npc],how:how||'insult'});
  return {ok:true};
}
// Live holds on one person: captures of their words It keeps (not exposed) and beliefs about them planted through It (not exposed, still believed).
function holdsOn(state,npc){
  const w=ensure(state);
  if(!isNpc(npc)||w.departed[npc])return 0;
  const caps=Object.values(w.caps).filter(c=>c.npc===npc&&c.owners.includes('it')&&!(w.exposed[c.id]||[]).length);
  const beliefs=w.beliefs.filter(b=>b.subject===npc&&b.holder!==npc&&b.via.includes('it')&&b.c>=TH.minHopConf&&!(b.ev&&(w.exposed[b.ev]||[]).length));
  return caps.length+beliefs.length;
}
// The arcade stamp of a new hold: 1 NOTED!, 2 x2, 3+ x3 COMBO; one stamp per game minute (a burst), null when already stamped.
function holdStamp(state,npc){
  const w=ensure(state),at=state.day*1440+(state.minute||0);
  if(w.stampAt===at)return null;
  w.stampAt=at;
  const n=holdsOn(state,npc);
  return n>=3?'x3 COMBO':n===2?'x2':'NOTED!';
}
// What an exposure does: the holder suspects It, the holder's trust and clean_hands fall, the person framed feels it.
function exposeEffects(state,w,npc,capId,how,day){
  const cap=w.caps[capId];
  cause(w,{day,kind:'cut',who:[npc],subject:cap&&cap.npc||null,how});
  if(takeStrike(state,w,'cut',day)){   // the first time is a strike: the person noticed, but it does not count against It yet
    note(w,'exposed',{day,npc,cap:capId,how,strike:true});
    bumpSuspect(w,npc,1);imgDelta(state,npc,'trust',-5,day);
    return;
  }
  (w.exposed[capId]??=[]).push(npc);
  note(w,'exposed',{day,npc,cap:capId,how});
  bumpSuspect(w,npc,2);
  imgDelta(state,npc,'trust',-10,day);imgDelta(state,npc,'clean_hands',-10,day);
  if(cap&&cap.npc&&cap.npc!==npc)imgDelta(state,cap.npc,'closeness',-10,day);
  for(const b of w.beliefs)if(b.holder===npc&&b.ev===capId)b.c=Math.max(0,b.c-TH.exposedPenalty);
  w.beliefs=w.beliefs.filter(b=>b.c>=TH.decayBelow||b.frozen);
}
// detect(state, capId, holderNpc) -> {detected, reason}. The original owner with Awareness >= 60 sees a cropped capture.
function detect(state,capId,holder,opts={}){
  const w=ensure(state),day=opts.day??state.day;
  if(!w.caps[capId])return {detected:false,reason:'no_such_capture'};
  if(exposedFor(w,capId,holder))return {detected:true,already:true,reason:'already'};
  if(!canDetect(state,capId,holder))return {detected:false,reason:manipulated(w.caps[capId])?(w.caps[capId].owners.includes(holder)?'awareness_too_low':'cannot_reach_original'):'capture_not_manipulated'};
  exposeEffects(state,w,holder,capId,'original',day);
  return {detected:true,reason:'original'};
}
// Two captures of one person, from different days, cited for the same kind of claim, shown to one holder, expose each other.
function inconsistent(w,a,b){
  if(!a||!b||a.id===b.id||!a.npc||a.npc!==b.npc||a.day===b.day)return false;
  const cat=id=>w.beliefs.filter(x=>x.ev===id&&x.subject===a.npc).map(x=>CATALOG[x.pred].category);
  const ca=cat(a.id),cb=cat(b.id);
  return ca.some(c=>cb.includes(c));
}
function compare(state,holder,capA,capB,opts={}){
  const w=ensure(state),day=opts.day??state.day,a=w.caps[capA],b=w.caps[capB];
  if(!isNpc(holder)||!inconsistent(w,a,b))return {detected:false};
  const cmp=w.compared[holder]??=[];for(const id of [capA,capB])if(!cmp.includes(id))cmp.push(id);
  const hit=[];
  for(const id of [capA,capB])if(!exposedFor(w,id,holder)){exposeEffects(state,w,holder,id,'compare',day);hit.push(id)}
  return {detected:true,caps:hit};
}
// A capture is shown to an NPC (mail, chat): checks the original owner rule, then compares with what that NPC saw before.
function showCapture(state,capId,holder,opts={}){
  const w=ensure(state);
  const seen=w.seen[holder]??=[];
  const result={detected:false,caps:[]};
  const d=detect(state,capId,holder,opts);
  if(d.detected&&!d.already)result.caps.push(capId);
  for(const other of seen.slice()){const c=compare(state,holder,capId,other,opts);if(c.detected)result.caps.push(...c.caps)}
  if(!seen.includes(capId))seen.push(capId);
  result.caps=uniq(result.caps);result.detected=result.caps.length>0||!!(d.detected);
  return result;
}
// The EXPOSE op: an NPC holding or able to reach the original, or one that compared two mismatched captures.
function expose(state,npc,capId,owner,opts={}){
  const w=ensure(state),day=opts.day??state.day,cap=w.caps[capId];
  if(!cap)return {ok:false,reason:'no_such_capture'};
  if(!isNpc(npc))return {ok:false,reason:'unknown_id'};
  if(exposedFor(w,capId,npc))return {ok:false,reason:'already_exposed'};
  const owns=cap.owners.includes(npc),reaches=cap.owners.includes(owner)&&(owner===npc||adjacent(npc,owner));
  const cmp=(w.compared[npc]||[]).filter(id=>w.caps[id]&&w.caps[id].npc===cap.npc);
  const mismatch=cmp.includes(capId)&&cmp.some(id=>w.caps[id].day!==cap.day);
  if(mismatch){exposeEffects(state,w,npc,capId,'compare',day);return {ok:true}}
  if(!(owns||reaches))return {ok:false,reason:'cannot_reach_original'};
  if(!manipulated(cap))return {ok:false,reason:'capture_not_manipulated'};
  if(awareness(state,npc)<TH.awarenessDetect)return {ok:false,reason:'awareness_too_low'};
  exposeEffects(state,w,npc,capId,'original',day);return {ok:true};
}
Object.assign(WORLD_KIT,{registerCapture,exposedFor,canDetect,cause,takeStrike,strikeGuard,rudeAct,holdsOn,holdStamp,detect,compare,showCapture,expose});
})();
