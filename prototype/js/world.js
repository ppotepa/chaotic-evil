'use strict';
/* The world model ("the engine"), docs/world-model.md. Headless and deterministic: pure functions over a `state`
 * object, no DOM, no Date.now, no Math.random. Every roll derives from a seed string (state.world.seed, the day and
 * the facts rolled for). Saves: schema v5 adds state.world. The model (LLM) only proposes WCL ops; applyOps re-checks
 * every rule here, so a stale or hostile ctx cannot corrupt the state.
 * Globals used (all defined by earlier scripts): CATALOG_DATA, WCL, BASE, DAY, B, NAME_FORMS, STORY, ladderSubject. */
const WORLD=(()=>{
const D=CATALOG_DATA,CATALOG=D.CATALOG,DOM=D.DOMAINS,DOMAIN_FINAL=D.DOMAIN_FINAL,DOMAIN_LIST=Object.keys(DOM);
const NPCS=D.NPC_IDS,SIDE_IDS=D.SIDE_IDS,GRAPH=D.TOWN_GRAPH,DIMS=['trust','clean_hands','usefulness','closeness'];
const SIDE_BY=Object.fromEntries(D.SIDE.map(s=>[s.id,s]));
const STICKY=['work','friends','club'];                       // reversal stops at stage 3 here (docs/consequences.md)
const EVIDENCE_FAMILIES=['competence','money','theft','work','substances','relationships','loyalty','combined'];
const CONSOLE_RE=/\b(?:przykro mi|wspolczuj\w*|trzymaj sie|jestem z toba|jestem przy tobie|wierze ci|to nie twoja wina|bedzie dobrze|w razie czego|pomoge|dzwon jak|sorry|i'?m here for you|here for you|hang in there|i believe you|not your fault|if you need anything|i'?m with you|it'?ll be (?:ok|okay|fine|alright)|i'?ll help)\b/;
const TH={ // every tunable number in one place (documented in docs/world-model.md)
  minHopConf:30, decayBelow:30, evidenceBonus:20, exposedPenalty:30, imgPerDay:10, lifePerDay:2, suspectPerDay:1, suspectMax:10,
  awarenessDetect:60, questionPenalty:10, hopDecay:0.9, hopLoss:5, secondOrderMax:60, secondOrderDecay:5,
  defenceMin:30, reverseBelief:20, trustToConf:0.5, faithToConf:0.3, minNameKnow:30, publicStrongR:70, publicWeakR:50,
  strongDefence:25, conflictConf:50, allyTrust:60, doubleAgentTrust:60, doubleAgentCloseness:50, maxPostsPerDay:2, maxMailPerDay:2,
  repeatTold:9,         // confidence a belief gains when the same teller repeats it on a later day (cap 85; more than a day of decay)
  corroborate:8,        // confidence a belief gains when a different teller says the same thing (cap 95)
  gossipMin:45, gossipMinWeight:2, gossipChance:0.75, // a cast holder at >= 45 on a weight>=2 claim passes it to a linked side character with this chance per day
  spamListeners:5,      // distinct people told the same damaging claim within spamDays: all of them grow wary of It
  spamDays:2, // window (days) for the spam check
  warnAt:2 // a person at >= 2 suspicion warns circle neighbours one step per day, never above their own level minus one
};
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n)),uniq=a=>[...new Set(a)],last=a=>a[a.length-1];
const isNpc=id=>NPCS.includes(id),known=id=>isNpc(id)||SIDE_IDS.includes(id);

/* ---------------------------------------------------------------- seeded randomness */
function xmur3(str){let h=1779033703^str.length;for(let i=0;i<str.length;i++){h=Math.imul(h^str.charCodeAt(i),3432918353);h=h<<13|h>>>19}
  h=Math.imul(h^(h>>>16),2246822507);h=Math.imul(h^(h>>>13),3266489909);return(h^(h>>>16))>>>0}
// rng(seedString) -> () => float in [0,1). mulberry32 over an xmur3 hash. No shared state between generators.
function rng(seed){let a=xmur3(String(seed));return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^(a>>>15),1|a);t=t+Math.imul(t^(t>>>7),61|t)^t;return((t^(t>>>14))>>>0)/4294967296}}
// roll(state, day, subject, pred, from, to, purpose) -> float [0,1): one fresh generator per fact, so order never matters.
function roll(state,day,subject,pred,from,to,purpose){return rng([ensure(state).seed,day,subject,pred,from,to,purpose].join('|'))()}

/* ---------------------------------------------------------------- state */
const emptyWorld=()=>({v:1,seed:'wierzbin',beliefs:[],beliefs2:[],img:{},domains:{},caps:{},suspect:{},departed:{},log:[],mem:{},moods:{},
  reversed:{},seen:{},ended:{},facts:[],legend:[],compared:{},exposed:{},checked:{},marks:{},ego:[],egoDone:[],strike:null,causes:[],closed:{},used:{day:-1,counts:{}},hops:{day:-1,keys:[]},tick:-1});
const paramsOf=(state,id)=>state.contacts?.[id]?.params||SIDE_BY[id]?.params||[50,50,50,50,50,50];
const faith=(s,id)=>paramsOf(s,id)[0],trustP=(s,id)=>paramsOf(s,id)[1],integrity=(s,id)=>paramsOf(s,id)[2],awareness=(s,id)=>paramsOf(s,id)[3],resilience=(s,id)=>paramsOf(s,id)[4];
const initImg=(state,id)=>({trust:trustP(state,id),clean_hands:90,usefulness:50,closeness:paramsOf(state,id)[5]});
function ensure(state){
  let w=state.world;
  if(!w||typeof w!=='object')w=state.world=emptyWorld();
  Object.defineProperty(w,'_st',{value:state,enumerable:false,configurable:true,writable:true});   // lets note() tell the bus which game a fact belongs to; never saved
  const base=emptyWorld();for(const k of Object.keys(base))if(!(k in w))w[k]=base[k];
  for(const id of NPCS){
    if(!w.img[id])w.img[id]=initImg(state,id);
    if(!w.domains[id])w.domains[id]=Object.fromEntries(DOMAIN_LIST.map(d=>[d,0]));
    if(w.suspect[id]==null)w.suspect[id]=0;
  }
  return w;
}
// Save v4 -> v5. Idempotent. Registers captures that already exist in My Documents.
function migrate(state){
  if(!state||typeof state!=='object')return state;
  const w=ensure(state);
  for(const a of state.archives||[])if(a&&a.kind==='snip'&&a.id&&!w.caps[a.id])registerCapture(state,{...a});
  if(state.version===4||state.version==null)state.version=5;
  return state;
}
// Sets a contact's buddy-list status and tells the bus when it changed (why: what moved it).
function setContactStatus(state,id,status,why){
  const c=state.contacts?.[id];if(!c||c.status===status)return;
  const from=c.status;c.status=status;BUS.emit(state,'status.changed',{id,from,to:status,why},'world');
}
const note=(w,type,fields)=>{w.log.push({type,...fields});if(w._st)BUS.emit(w._st,'world.fact',w.log.at(-1),'world');return w.log.at(-1)};
const counts=(w,day)=>{if(w.used.day!==day){w.used.day=day;w.used.counts={}}return w.used.counts};
const useCount=(w,day,key)=>counts(w,day)[key]||0,bump=(w,day,key,by=1)=>{const c=counts(w,day);c[key]=(c[key]||0)+by};
const hopsOf=(w,day)=>{if(w.hops.day!==day){w.hops.day=day;w.hops.keys=[]}return w.hops.keys};
const adjacent=(a,b)=>(GRAPH[a]||[]).includes(b);
const neighbours=id=>(GRAPH[id]||[]).slice();
const stageOf=(state,npc,domain)=>ensure(state).domains[npc]?.[domain]||0;
const maxStage=(state,npc)=>Math.max(0,...DOMAIN_LIST.map(d=>stageOf(state,npc,d)));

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
  const t=typeof topicOf==='function'&&text?topicOf(npc,text):null;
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
function imgDelta(state,npc,dim,delta,day){
  const w=ensure(state);day??=state.day;
  if(!isNpc(npc)||!DIMS.includes(dim))return 0;
  const key='IMG:'+npc+':'+dim,room=TH.imgPerDay-useCount(w,day,key);
  const want=clamp(Math.round(delta),-TH.imgPerDay,TH.imgPerDay),sized=Math.sign(want)*Math.min(Math.abs(want),Math.max(0,room));
  const before=w.img[npc][dim];w.img[npc][dim]=clamp(before+sized,0,100);
  const done=w.img[npc][dim]-before;bump(w,day,key,Math.abs(sized));return done;
}
function bumpSuspect(w,npc,delta){if(!isNpc(npc))return 0;w.suspect[npc]=clamp((w.suspect[npc]||0)+delta,0,TH.suspectMax);return w.suspect[npc]}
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
  if(w.strike||typeof ENDING==='undefined'||!ENDING.outcome)return false;
  const high=NPCS.filter(n=>(w.suspect[n]||0)>=5).length;
  if(!high&&!Object.values(w.exposed).some(a=>a.length))return false;
  if(ENDING.outcome(state).id!=='zdemaskowany')return false;
  const last=(w.causes||[]).at(-1);
  takeStrike(state,w,last?last.kind:'suspicion',day);
  for(const n of NPCS)if((w.suspect[n]||0)>1)w.suspect[n]=1;   // the town cools off: nobody stays at the level where suspicion spreads (TH.warnAt)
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

/* ---------------------------------------------------------------- beliefs */
function createBelief(state,s){
  const pred=s.pred??s.predicate;
  if(!CATALOG[pred])throw new Error('unknown predicate '+pred);
  if(!known(s.holder)||!(known(s.subject)||s.subject==='it'&&CATALOG[pred].aboutIt))throw new Error('unknown holder or subject');
  const b={holder:s.holder,subject:s.subject,pred,c:clamp(Math.round(s.c),0,100),via:uniq((s.via||[]).filter(x=>x!==s.holder)),ev:s.ev||null,day:s.day??state.day};
  if(s.frozen)b.frozen=true;
  if(s.arr!=null)b.arr=s.arr;
  return b;
}
const findBelief=(w,holder,subject,pred)=>w.beliefs.find(b=>b.holder===holder&&b.subject===subject&&b.pred===pred);
// Merge by holder+subject+pred: the higher confidence wins, via is extended, evidence kept, refreshed today.
function put(w,b){
  const old=findBelief(w,b.holder,b.subject,b.pred);
  if(!old){w.beliefs.push(b);return b}
  const fresh=b.via.length&&!old.via.includes(b.via[0]);
  const again=b.via[0]==='it'&&b.day>old.day;
  if(b.c>old.c)old.c=b.c;
  if(again)old.c=Math.min(85,Math.max(old.c,b.c)+TH.repeatTold);
  if(fresh)old.c=Math.min(95,Math.max(old.c,b.c)+TH.corroborate);
  old.via=uniq(old.via.concat(b.via));old.ev=old.ev||b.ev;old.day=Math.max(old.day,b.day);
  if(b.frozen)old.frozen=true;
  if(b.arr!=null)old.arr=b.arr;
  return old;
}
// Two light labels held together make a heavy one, and the chain of sources blurs: the product keeps only the nearest tellers.
function accumulate(state,w,holder,subject,day){
  for(const r of D.ACCUMULATION){
    const a=findBelief(w,holder,subject,r.a),b=findBelief(w,holder,subject,r.b);
    if(!a||!b||a.c<r.minConf||b.c<r.minConf)continue;
    const via=uniq([a.via[0],b.via[0]].filter(x=>x&&x!=='it'&&x!==holder)),had=findBelief(w,holder,subject,r.into);
    put(w,createBelief(state,{holder,subject,pred:r.into,c:Math.max(a.c,b.c),via,ev:a.ev||b.ev,day}));
    if(!had)note(w,'merge',{day,holder,subject,a:r.a,b:r.b,into:r.into});
  }
}
// addBelief(state, {holder, subject, pred, c, via, ev, day}) -> the stored belief (null if the holder has left town).
function addBelief(state,spec){
  const w=ensure(state),nb=createBelief(state,spec);
  if(w.departed[nb.holder])return null;
  const stored=put(w,nb);
  accumulate(state,w,nb.holder,nb.subject,nb.day);
  return stored;
}
const holds=(state,holder,subject,pred)=>findBelief(ensure(state),holder,subject,pred)||null;
function evidenceBonus(state,capId,subject,pred,listener){
  const w=ensure(state),cap=capId&&w.caps[capId];
  if(!cap||cap.npc!==subject||!CATALOG[pred]||!EVIDENCE_FAMILIES.includes(CATALOG[pred].category))return 0;
  return exposedFor(w,capId,listener)?0:TH.evidenceBonus;
}
// Base confidence a listener gives a teller: half the Trust param (for It: Trust averaged with the image of It) plus 30 percent of Faith, plus evidence.
function claimConf(state,teller,listener,subject,pred,ev){
  const w=ensure(state),p=paramsOf(state,listener),trust=teller==='it'&&w.img[listener]?(p[1]+w.img[listener].trust)/2:p[1];
  return clamp(Math.round(trust*TH.trustToConf+p[0]*TH.faithToConf+evidenceBonus(state,ev,subject,pred,listener)),0,100);
}
const hopConf=(state,src,listener)=>clamp(Math.round(src.c*TH.hopDecay+(faith(state,listener)-50)*0.1-TH.hopLoss),0,100);
function secondOrder(w,holder,other,subject,pred,c,day){
  const o=w.beliefs2.find(x=>x.holder===holder&&x.other===other&&x.subject===subject&&x.pred===pred);
  if(o){o.c=Math.max(o.c,c);o.day=day}else w.beliefs2.push({holder,other,subject,pred,c,day});
}
const mutationChance=(state,teller,listener,subject)=>{
  const M=CATALOG_DATA.MUTATION;
  return M.base+(integrity(state,teller)<M.lowIntegrity.below?M.lowIntegrity.add:0)+(faith(state,listener)>M.highFaith.above?M.highFaith.add:0)+((D.STAKES[listener]||[]).includes(subject)?M.stake:0);
};
// spread(state, subject, pred, a, b, {day}) -> {ok, belief, pred, mutated, questioned, chance} | {ok:false, reason}.
// One hop per belief per day (town-wide per subject|pred), only along the town graph, the teller must hold it at >= 30.
// hopCheck: the pre-conditions of a hop, without doing it. {ok:true, src} | {ok:false, reason}. The offline director uses it to propose only hops that will work.
function hopCheck(state,subject,pred,a,b,day){
  const w=ensure(state),cat=CATALOG[pred];day??=state.day;
  if(!cat)return {ok:false,reason:'unknown_predicate'};
  if(!known(a)||!known(b)||!(known(subject)||subject==='it'&&cat.aboutIt)||a===b)return {ok:false,reason:'unknown_id'};
  if(w.departed[a]||w.departed[b])return {ok:false,reason:'departed'};
  const src=findBelief(w,a,subject,pred);
  if(!src)return {ok:false,reason:'holder_lacks_belief'};
  if(src.c<TH.minHopConf)return {ok:false,reason:'low_confidence'};
  if(!adjacent(a,b))return {ok:false,reason:'not_adjacent'};
  if(hopsOf(w,day).includes(subject+'|'+pred)||src.arr===day)return {ok:false,reason:'hop_limit'};
  if(day-src.day<CATALOG_DATA.SPEED[cat.speed].minAge)return {ok:false,reason:'too_fresh'};
  return {ok:true,src};
}
function spread(state,subject,pred,a,b,opts={}){
  const w=ensure(state),day=opts.day??state.day,cat=CATALOG[pred];
  const hc=hopCheck(state,subject,pred,a,b,day);
  if(!hc.ok)return hc;
  const src=hc.src,keys=hopsOf(w,day),key=subject+'|'+pred;
  const questioned=awareness(state,b)>CATALOG_DATA.MUTATION.immuneAwareness,chance=mutationChance(state,a,b,subject);
  let outPred=pred,mutated=false;
  if(questioned)note(w,'question',{day,holder:b,from:a,subject,pred});
  else if(cat.next&&roll(state,day,subject,pred,a,b,'mutation')*100<chance){outPred=cat.next;mutated=true;note(w,'mutation',{day,subject,from:a,to:b,pred,into:outPred})}
  keys.push(key);
  const c=Math.max(0,hopConf(state,src,b)-(questioned?TH.questionPenalty:0));
  const belief=addBelief(state,{holder:b,subject,pred:outPred,c,via:[a].concat(src.via),ev:src.ev,day,arr:day});
  secondOrder(w,a,b,subject,outPred,Math.min(src.c,TH.secondOrderMax),day);
  secondOrder(w,b,a,subject,pred,Math.min(src.c,TH.secondOrderMax),day);
  note(w,'spread',{day,subject,pred,from:a,to:b,into:outPred});
  return {ok:true,belief,pred:outPred,mutated,questioned,chance};
}
// claim(state, from, to, subject, pred, {ev, day}): `from` tells `to`. It's own claims start a chain ['it']; an NPC's claim is a spread.
function claim(state,from,to,subject,pred,opts={}){
  const w=ensure(state),day=opts.day??state.day;
  if(!CATALOG[pred]||CATALOG[pred].aboutIt)return {ok:false,reason:'unknown_predicate'};
  if(!known(to)||!isNpc(subject)&&!SIDE_IDS.includes(subject)||(from!=='it'&&!known(from)))return {ok:false,reason:'unknown_id'};
  if(w.departed[to]||w.departed[from])return {ok:false,reason:'departed'};
  let ev=opts.ev||null;
  if(ev){const cap=w.caps[ev];if(!cap)return {ok:false,reason:'no_such_capture'};if(cap.npc!==subject)return {ok:false,reason:'capture_mismatch'}}
  note(w,'claim',{day,from,to,subject,pred,ev});
  if(from!=='it')return spread(state,subject,pred,from,to,{day});
  const belief=addBelief(state,{holder:to,subject,pred,c:claimConf(state,'it',to,subject,pred,ev),via:['it'],ev,day});
  return {ok:true,belief,pred};
}
function trace(state,holder,subject,pred){
  const b=findBelief(ensure(state),holder,subject,pred);
  return b?{chain:[holder].concat(b.via),origin:b.via.length?last(b.via):null,endsAtIt:b.via.includes('it'),ev:b.ev}:null;
}
// Threads: one per subject|predicate with a belief at >= 30. `allowed` limits the holders (the knowledge boundary).
function threads(state,allowed){
  const groups=new Map(),w=ensure(state);
  for(const b of w.beliefs){
    if(b.c<TH.minHopConf||b.subject==='it'||(allowed&&!allowed.has(b.holder)))continue;
    const k=b.subject+'|'+b.pred;if(!groups.has(k))groups.set(k,{subject:b.subject,predicate:b.pred,kn:[],heat:0});
    const g=groups.get(k);g.kn.push(b.holder);if(b.c>=50)g.heat++;
  }
  return [...groups.values()].map(g=>({...g,kn:uniq(g.kn).sort(),heat:Math.min(g.heat,9)})).sort((x,y)=>(x.subject+x.predicate).localeCompare(y.subject+y.predicate));
}

/* ---------------------------------------------------------------- domains */
// lifeCheck: may `npc` take `stage` in `domain` because of predicate `why`? {ok} | {ok:false, reason}.
// Reasons are WCL reason codes where one exists, plus engine-only ones: departed, engine_threshold, engine_circle.
function lifeCheck(state,npc,domain,stage,why,day){
  const w=ensure(state);day??=state.day;
  if(!isNpc(npc))return {ok:false,reason:'unknown_id'};
  if(w.departed[npc])return {ok:false,reason:'departed'};
  if(!DOMAIN_FINAL[domain])return {ok:false,reason:'bad_attr'};
  if(!CATALOG[why])return {ok:false,reason:'unknown_predicate'};
  if((w.reversed[npc]||[]).includes(domain))return {ok:false,reason:'reversed_domain'};
  const cur=w.domains[npc][domain];
  if(stage>DOMAIN_FINAL[domain])return {ok:false,reason:'stage_beyond_final'};
  if(stage<=cur)return {ok:false,reason:'stage_not_increase'};
  if(stage!==cur+1)return {ok:false,reason:'stage_skip'};
  const cat=CATALOG[why];
  if(!cat.domains.includes(domain))return {ok:false,reason:'domain_mismatch'};
  if(stage>cat.weight)return {ok:false,reason:'weight_too_low'};
  const rule=D.STAGE_RULES[stage],any=w.beliefs.filter(b=>b.subject===npc&&b.pred===why&&b.c>=TH.minHopConf&&b.holder!==npc&&!w.departed[b.holder]);
  if(!any.length)return {ok:false,reason:'no_supporting_belief'};
  const strong=any.filter(b=>b.c>=rule.minConf);
  if(strong.length<rule.minHolders)return {ok:false,reason:'engine_threshold'};
  const circ=D.DOMAIN_CIRCLE[domain];
  if(stage>=circ.needFrom&&!strong.some(b=>circ.circle.includes(b.holder)))return {ok:false,reason:'engine_circle'};
  if(useCount(w,day,'LIFE:'+npc)>=TH.lifePerDay)return {ok:false,reason:'daily_limit'};
  return {ok:true};
}
function advanceDomain(state,npc,domain,stage,why,opts={}){
  const w=ensure(state),day=opts.day??state.day,r=lifeCheck(state,npc,domain,stage,why,day);
  if(!r.ok)return r;
  w.domains[npc][domain]=stage;bump(w,day,'LIFE:'+npc);
  note(w,'life',{day,npc,domain,stage,why,src:opts.src||'op'});
  if(stage>=2&&!w.marks[npc])w.marks[npc]={day,trust:w.img[npc].trust};
  return {ok:true};
}
function ruined(state,npc){
  const w=ensure(state),s=w.domains[npc];
  return DOMAIN_LIST.every(d=>s[d]>=DOMAIN_FINAL[d])||(s.work>=DOM.work.final&&s.home>=DOM.home.final);
}
function depart(state,npc,day){
  const w=ensure(state);if(w.departed[npc])return;
  w.departed[npc]={day};note(w,'departure',{day,npc});w.ego.push('RUINED!!');
  setContactStatus(state,npc,'offline','departure');
}
function pressure(state,npc){
  const w=ensure(state),bs=w.beliefs.filter(b=>b.subject===npc&&b.c>=40&&b.holder!==npc&&!w.departed[b.holder]);
  const heat=uniq(bs.map(b=>b.holder)).length,mw=Math.max(1,...bs.map(b=>CATALOG[b.pred].weight));
  return {heat,pressure:45+10*heat+5*(mw-1)};
}
// Reversal lowers domains by one stage, never below 0, never out of stage 3 in work/friends/club, and stage 4 only to 3.
function reverse(state,npc,how,opts={}){
  const w=ensure(state),day=opts.day??state.day,changed=[];
  for(const d of DOMAIN_LIST){
    const s=w.domains[npc][d];if(s<=0)continue;
    const n=s>3?3:(STICKY.includes(d)&&s>=3?s:s-1);
    if(n<s){w.domains[npc][d]=n;changed.push(d)}
  }
  if(changed.length)w.reversed[npc]=DOMAIN_LIST.filter(d=>changed.includes(d)||(w.reversed[npc]||[]).includes(d));
  if(!opts.keepBeliefs)for(const b of w.beliefs)if(b.subject===npc&&!b.frozen){const fl=CATALOG_DATA.DURABILITY[CATALOG[b.pred].durability].floor;b.c=Math.max(fl,b.c-TH.reverseBelief)}
  w.beliefs=w.beliefs.filter(b=>b.c>=TH.decayBelow||b.frozen);
  note(w,'reversal',{day,npc,how,domains:changed});
  return {ok:true,changed};
}
function autoReversal(state,w,npc,day){
  const top=maxStage(state,npc);
  for(const lvl of [2,3]){
    if(top<lvl||(w.checked[npc]||{})[lvl]!=null)continue;
    (w.checked[npc]??={})[lvl]=day;
    const p=paramsOf(state,npc),ctx=typeof ladderSubject==='function'?Object.entries(state.choices||{}).filter(([k,c])=>c.kind==='context'&&ladderSubject(k)===npc).length:0;
    const defence=(p[2]+p[4])/2+8*ctx,press=pressure(state,npc);
    note(w,'check',{day,npc,level:lvl,defence,pressure:press.pressure});
    if(defence>=press.pressure){reverse(state,npc,'auto',{day});return true}
  }
  return false;
}
const DEFENCES=['conversation','witness','document','public','trace'];
const STRONG={conversation:['money','theft','work'],witness:['character','relationships'],document:['money','theft','work']};
// defend(state, npc, kind, {ally, day}) -> {ok, power, backfired?, trace?}. Kinds are the doc's five defences; once per kind per day.
function defend(state,npc,kind,opts={}){
  const w=ensure(state),day=opts.day??state.day;
  if(!isNpc(npc)||!DEFENCES.includes(kind))return {ok:false,reason:'bad_attr'};
  if(w.departed[npc])return {ok:false,reason:'departed'};
  if(w.log.some(e=>e.type==='defend'&&e.day===day&&e.npc===npc&&e.kind===kind))return {ok:false,reason:'daily_limit'};
  const R=resilience(state,npc),about=w.beliefs.filter(b=>b.subject===npc);
  let power=0,backfired=false,found=null;
  const ally=opts.ally;
  if(kind==='witness'){
    if(!ally||ally===npc||!known(ally)||w.departed[ally])return {ok:false,reason:'no_ally'};
    const at=trustP(state,ally)>=TH.allyTrust;power=at?30:10;
  }else if(kind==='public'){
    if(R>=TH.publicStrongR)power=30;else if(R>=TH.publicWeakR)power=10;else{backfired=true}
  }
  const effective=b=>{
    const cat=CATALOG[b.pred].category;
    if(kind==='conversation')return STRONG.conversation.includes(cat)?30:cat==='competence'||cat==='combined'&&b.pred==='waste_of_time'?5:15;
    if(kind==='document')return STRONG.document.includes(cat)?35:0;
    if(kind==='witness')return STRONG.witness.includes(cat)?power:Math.round(power/3);
    if(kind==='public')return power;
    return 10;
  };
  if(kind==='trace'){
    const chains=about.filter(b=>b.c>=TH.minHopConf).map(b=>trace(state,b.holder,b.subject,b.pred)).filter(Boolean);
    const hit=chains.find(c=>c.endsAtIt);
    found={chains:chains.length,endsAtIt:!!hit,chain:hit?hit.chain:null};
    if(hit){
      note(w,'traced',{day,npc,origin:'it'});bumpSuspect(w,npc,2);
      imgDelta(state,npc,'trust',-10,day);imgDelta(state,npc,'clean_hands',-10,day);imgDelta(state,npc,'closeness',-10,day);
      for(const id of hit.chain.slice(1))if(isNpc(id)&&id!==npc)imgDelta(state,id,'clean_hands',-5,day);
    }
  }
  let reduced=0,maxPower=0;
  for(const b of about){
    if(backfired){if(b.c>0)b.c=Math.min(100,b.c+10);continue}
    const p=effective(b),fl=CATALOG_DATA.DURABILITY[CATALOG[b.pred].durability].floor;
    if(p>0&&!b.frozen){b.c=Math.max(fl,b.c-p);reduced++;maxPower=Math.max(maxPower,p)}
  }
  w.beliefs=w.beliefs.filter(b=>b.c>=TH.decayBelow||b.frozen);
  note(w,'defend',{day,npc,kind,power:maxPower,backfired});
  if(backfired){imgDelta(state,npc,'trust',-5,day)}
  let reversed=false;
  if(!backfired&&maxPower>=TH.strongDefence&&kind!=='trace'){reverse(state,npc,'defence:'+kind,{day,keepBeliefs:true});reversed=true}
  return {ok:true,power:maxPower,reduced,backfired,reversed,trace:found};
}
// Suspicion of It: the same damaging claim told to many people, two incompatible claims told to people who talk, and warnings between people who share a circle.
function circleMates(a,b){return (GRAPH[a]||[]).includes(b)||Object.values(D.DOMAIN_CIRCLE).some(c=>c.circle.includes(a)&&c.circle.includes(b))}
// warnOne(state, a, b, day): the warning rule of suspicionStep for one pair, for the Overmind in play (overmind-play.js) during the day.
// The same once-key as the day tick, so a pair is warned at most once a day, whichever comes first.
function warnOne(state,a,b,day){
  const w=ensure(state);day??=state.day;
  const sa=w.suspect[a]||0,sb=w.suspect[b]||0,done=(w.alarm??={}),k='warn:'+day+':'+a+':'+b;
  if(!isNpc(a)||!isNpc(b)||a===b||w.departed[a]||w.departed[b]||sa<TH.warnAt||sb>=sa-1||!circleMates(a,b)||done[k])return {ok:false};
  done[k]=day;bumpSuspect(w,b,1);
  return {ok:true,level:w.suspect[b]};
}
function suspicionStep(state,w,day){
  const done=(w.alarm??={}),once=k=>done[k]?false:(done[k]=day,true);
  const told=w.log.filter(e=>e.type==='claim'&&e.from==='it'&&e.day>=day-TH.spamDays&&e.day<=day&&isNpc(e.to));
  const groups={};
  for(const e of told)if(CATALOG[e.pred].weight>=TH.gossipMinWeight)(groups[e.subject+'|'+e.pred]??=new Set()).add(e.to);
  for(const k of Object.keys(groups).sort()){
    if(groups[k].size<TH.spamListeners)continue;
    {const days=told.filter(e=>e.subject+'|'+e.pred===k).map(e=>e.day);cause(w,{day,kind:'spam',who:[...groups[k]],subject:k.split('|')[0],n:groups[k].size,span:Math.max(...days)-Math.min(...days)+1})}
    for(const n of [...groups[k]].sort())if(once('spam:'+day+':'+k+':'+n)){bumpSuspect(w,n,1);note(w,'alarm',{day,npc:n,why:'spam'})}
  }
  const claims=told.filter(e=>CATALOG[e.pred].weight>=TH.gossipMinWeight);
  for(let i=0;i<claims.length;i++)for(let j=i+1;j<claims.length;j++){
    const x=claims[i],y=claims[j];
    if(x.subject!==y.subject||x.to===y.to||CATALOG[x.pred].category===CATALOG[y.pred].category||x.pred===y.pred||!circleMates(x.to,y.to))continue;
    cause(w,{day,kind:'clash',who:[x.to,y.to],subject:x.subject});
    for(const n of [x.to,y.to])if(once('clash:'+[x.to,y.to].sort().join('+')+':'+x.subject+':'+n)){bumpSuspect(w,n,1);note(w,'alarm',{day,npc:n,why:'clash'})}
  }
  const snap={};for(const n of NPCS)snap[n]=w.suspect[n]||0;
  for(const a of NPCS)if(snap[a]>=TH.warnAt&&!w.departed[a])for(const b of NPCS){
    if(a===b||snap[b]>=snap[a]-1||!circleMates(a,b)||!once('warn:'+day+':'+a+':'+b))continue;
    bumpSuspect(w,b,1);
  }
}
// Cast holders pass a weighty claim to the side characters linked to them (the hop limit counts only cast-to-cast hops), seeded so a seed always gives the same town.
function gossipToSide(state,w,day){
  const holders=w.beliefs.filter(b=>isNpc(b.holder)&&b.c>=TH.gossipMin&&b.day<day&&CATALOG[b.pred].weight>=TH.gossipMinWeight&&!w.departed[b.holder]).sort((x,y)=>(x.holder+x.subject+x.pred<y.holder+y.subject+y.pred?-1:1));
  for(const h of holders)for(const to of (GRAPH[h.holder]||[]).filter(n=>SIDE_IDS.includes(n)&&n!==h.subject).sort()){
    if(findBelief(w,to,h.subject,h.pred)||roll(state,day,h.subject,h.pred,h.holder,to,'gossip')>=TH.gossipChance)continue;
    addBelief(state,{holder:to,subject:h.subject,pred:h.pred,c:hopConf(state,h,to),via:[h.holder].concat(h.via),ev:h.ev,day,arr:day});
    note(w,'spread',{day,subject:h.subject,pred:h.pred,from:h.holder,to,into:h.pred,gossip:true});
  }
}
/* People remember being ignored (docs/game-model.md 14a.7). A talk a person opened that It never answered is a fact in w.unanswered[npc]
   {n, since:{day,minute,i}, what, snub, followed}. Each full day it lowers closeness and trust a little (capped by SNUB_MAX days),
   and the person follows up once. Answering clears it; the reply frame then carries one dry remark (settled). */
const SNUB_MAX=3;
function trailingRun(state,msgs){
  let s=msgs.length;while(s>0&&msgs[s-1].who!=='it')s--;
  if(s>=msgs.length)return null;
  const a=msgs[s-1],b=msgs[s];
  const brk=s===0||(a.day??state.day)!==(b.day??state.day)||(()=>{const ta=msgAbs(state,a),tb=msgAbs(state,b);return ta!=null&&tb!=null&&tb-ta>GAP_MIN})();
  return brk?{s,n:msgs.length-s}:null;
}
function ignoredStep(state,w,day){
  const un=(w.unanswered??={});
  for(const npc of NPCS){
    const msgs=state.chats?.[npc]||[],run=w.departed[npc]?null:trailingRun(state,msgs);
    const cur=un[npc];
    if(!run){if(cur&&!cur.settled)delete un[npc];continue}
    const first=msgs[run.s],fday=first.day??day,fmin=msgMinute(first)??0;
    const text=textOf(state,first)||'';
    const e=cur&&!cur.settled?cur:(un[npc]={n:0,since:{day:fday,minute:fmin,i:run.s},what:text.replace(/\s+/g,' ').trim().slice(0,60),snub:0,followed:false});
    e.n=run.n;e.since={day:fday,minute:fmin,i:run.s};
    const days=day-fday;
    if(days<1)continue;
    if(e.snub<SNUB_MAX&&/\?/.test(text)){e.snub++;imgDelta(state,npc,'closeness',-2,day);imgDelta(state,npc,'trust',-1,day);note(w,'snub',{day,npc,days})}
    if(!e.followed){
      const at=typeof CLOCK!=='undefined'&&CLOCK.schedule?followAt(state,w,npc,msgs,day,CLOCK.finaleAt().day):null;
      if(at!=null){
        const sent=(w.follows[npc]??=[]),v=FOLLOW[npc]||FOLLOW.adam,txt=v[Math.min(sent.length,v.length-1)];
        const ev=CLOCK.schedule(state,{id:'ig'+day+'_'+npc,day,minute:at,kind:'chat',from:npc,to:'it',pl:txt[0],en:txt[1],motive:npc+' wrote and It did not answer'});
        if(ev){e.followed=true;sent.push(day)}
      }
    }
  }
}
/* The rules of a follow-up for being ignored (docs/game-model.md 14b item 9): never while the person owes the player a reply; only when the person's last
   line was seen and asked something or announced something that expects an answer; at least FOLLOW_AWAKE awake game minutes (the player's window 15:00-01:00)
   after it was seen; at most one a day and FOLLOW_WEEK a week per person; never on the day of the meeting after 16:00. followAt returns the minute of the
   day it may arrive, or null. */
const FOLLOW_AWAKE=90,FOLLOW_WEEK=2,FOLLOW_FROM=15*60,FOLLOW_TO=25*60;
const awakeBetween=(a,b)=>{let n=0;for(let d=Math.floor(a/1440)-1;d<=Math.floor(b/1440);d++)n+=Math.max(0,Math.min(b,d*1440+FOLLOW_TO)-Math.max(a,d*1440+FOLLOW_FROM));return n};
const foldText=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l');
const ANNOUNCES=/\b(daj znac|dasz znac|dac znac|odezwij|odpisz|napisz|odpowiedz|zadzwon|wpadnij|zerknij|pogadamy|moge (?:ci )?cos|let me know|write back|get back|reply|call me|drop by|can i tell)/;
// A line expects an answer when it asks (a question mark) or announces something that asks for one (daj znac, odpisz, wpadnij, pogadamy ...).
function expectsAnswer(text){const x=foldText(text);return /\?/.test(x)||ANNOUNCES.test(x)}
// The follow-up's own conditions on the chat as it is (also asked when the line is due: a line that came meanwhile, a trace of the day, ends the reason).
function followFits(state,npc,msgs){
  if(state.presence&&state.presence.queue&&state.presence.queue[npc])return null;   // the person owes the player a reply
  const last=msgs[msgs.length-1];
  if(!last||last.who==='it'||last.seenAt===null)return null;   // the last line was not seen (an old save has no seenAt: it counts as seen)
  if(!expectsAnswer(textOf(state,last)||''))return null;
  return last;
}
// Is the follow-up of `npc` still fitting now (the last line in the chat is seen, expects an answer, 90 awake minutes have passed)?
function followupFits(state,npc){
  const last=followFits(state,npc,state.chats?.[npc]||[]);
  if(!last)return false;
  const seen=last.seenAt&&Number.isFinite(last.seenAt.day)?last.seenAt.day*1440+last.seenAt.minute:msgAbs(state,last);
  return seen==null||awakeBetween(seen,state.day*1440+state.minute)>=FOLLOW_AWAKE;
}
function followAt(state,w,npc,msgs,day,fin){
  const last=followFits(state,npc,msgs);
  if(!last)return null;
  const sent=(w.follows??={})[npc]||[];
  if(sent.length>=FOLLOW_WEEK||sent.includes(day))return null;
  const seen=last.seenAt&&Number.isFinite(last.seenAt.day)?last.seenAt.day*1440+last.seenAt.minute:msgAbs(state,last);
  if(seen==null)return null;
  const base=day*1440+16*60+Math.floor(roll(state,day,npc,'follow')*60);
  let t=base;while(t<day*1440+FOLLOW_TO-1&&awakeBetween(seen,t)<FOLLOW_AWAKE)t++;
  if(awakeBetween(seen,t)<FOLLOW_AWAKE)return null;
  const m=t-day*1440;
  if(day>=fin&&m>16*60)return null;
  return m;
}
// A person's follow-ups for being ignored, in their own words (no two people send the same words in a day, docs/game-model.md 14b item 17; one person never sends one text twice);
// the casual five type without diacritics, Marta, Kasia and Ewa write correct Polish.
const FOLLOW={adam:[['halo? zyjesz?','hey, still there?'],['nie naciskam, ale daj znac, jak bedziesz mial chwile','not pushing, but let me know when you have a minute']],
  robert:[['no i cisza. wszystko ok?','and silence. everything ok?'],['robert tu. daj znac, jak zajrzysz','robert here. let me know when you look in']],
  piotr:[['halo, ktos w domu?','hello, anybody home?'],['dalej cisza? odezwij sie kiedys','still quiet? say something sometime']],
  tomek:[['jestes tam w ogole?','are you even there?'],['zniknales czy tylko zajety? daj znac','vanished or just busy? let me know']],
  jacek:[['odpiszesz kiedys?','will you ever write back?'],['sprawdzam jeszcze raz, czy dostales moja wiadomosc','checking once more that you got my message']],
  marta:[['Halo? Odezwij się, gdy znajdziesz chwilę.','Hello? Get back to me when you have a moment.'],['Wracam jeszcze do mojej wiadomości. Odpisz, gdy będziesz mógł.','Coming back to my message. Write when you can.']],
  ania:[['czy cos sie stalo? odpisz, jak bedziesz mogl','did something happen? write back when you can'],['ania znowu, krotko: odezwij sie, prosze','ania again, briefly: please say something']],
  kasia:[['Czy mogę liczyć na odpowiedź?','May I count on a reply?'],['Piszę jeszcze raz, bo wiadomość mogła ci umknąć. Daj znać, proszę.','Writing once more, as the message may have slipped past you. Let me know, please.']],
  ewa:[['Proszę o odpowiedź, gdy będzie to możliwe.','Please reply when you are able to.'],['Ponawiam swoją wiadomość. Odpowiedz, gdy znajdziesz chwilę.','Repeating my message. Answer when you find a moment.']]};
// The player wrote to `id`: that person's follow-up for being ignored is dropped and the unanswered record is closed (settled).
function playerWrote(state,id){
  const w=ensure(state);
  if(Array.isArray(state.queue))state.queue=state.queue.filter(e=>!(/^ig/.test(e.id||'')&&e.from===id));
  const e=w.unanswered?.[id];
  if(e&&!e.settled){e.settled=true;e.settledN=(state.chats?.[id]||[]).length;e.days=Math.max(0,state.day-e.since.day)}
}
// True when a follow-up for being ignored is moot: the record is closed, or the player wrote to `id` after the unanswered line.
function wroteSince(state,id){
  const e=ensure(state).unanswered?.[id];if(!e||e.settled)return true;
  return (state.chats?.[id]||[]).slice(e.since.i+1).some(m=>m.who==='it');
}
// What frameOf shows: the open fact (days, what), or the settled flag once It answered (read once, until the person speaks again).
function ignoredView(state,id,msgs){
  const w=ensure(state),e=w.unanswered?.[id];if(!e)return null;
  if(e.settled){
    if(msgs.slice(e.settledN).some(m=>m.who!=='it')){delete w.unanswered[id];return null}
    return {what:e.what,days:e.days||0,settled:true};
  }
  const later=msgs.slice(e.since.i+1).some(m=>m.who==='it');
  if(later){e.settled=true;e.settledN=msgs.length;e.days=Math.max(0,state.day-e.since.day);return {what:e.what,days:e.days,settled:true}}
  return {what:e.what,days:Math.max(0,state.day-e.since.day)};
}
function dayTick(state,day){
  const w=ensure(state);day??=state.day;
  counts(w,day);hopsOf(w,day);
  // 1. decay: a belief not refreshed today loses confidence by its predicate's durability; under 30 it is forgotten.
  for(const b of w.beliefs){
    if(b.frozen||b.day>=day)continue;
    b.c-=CATALOG_DATA.DURABILITY[CATALOG[b.pred].durability].decay;
  }
  w.beliefs=w.beliefs.filter(b=>b.c>=TH.decayBelow||b.frozen);
  for(const b of w.beliefs2)if(b.day<day)b.c-=TH.secondOrderDecay;
  w.beliefs2=w.beliefs2.filter(b=>b.c>=TH.decayBelow);
  gossipToSide(state,w,day);suspicionStep(state,w,day);legendStep(state,w,day);
  // 2. domains: each NPC at most lifePerDay changes, +1 per domain, best (heaviest) support first.
  for(const npc of NPCS){
    if(w.departed[npc])continue;
    const preds=uniq(w.beliefs.filter(b=>b.subject===npc).map(b=>b.pred));
    const cands=[];
    for(const d of DOMAIN_LIST){
      const stage=w.domains[npc][d]+1;let best=null;
      for(const p of preds){
        if(!lifeCheckNoLimit(state,npc,d,stage,p,day))continue;
        const c=Math.max(...w.beliefs.filter(b=>b.subject===npc&&b.pred===p).map(b=>b.c)),wt=CATALOG[p].weight;
        if(!best||wt>best.wt||(wt===best.wt&&(c>best.c||(c===best.c&&p<best.p))))best={p,wt,c};
      }
      if(best)cands.push({d,stage,why:best.p,wt:best.wt,c:best.c});
    }
    cands.sort((x,y)=>y.wt-x.wt||y.c-x.c||DOMAIN_LIST.indexOf(x.d)-DOMAIN_LIST.indexOf(y.d));
    for(const c of cands)advanceDomain(state,npc,c.d,c.stage,c.why,{day,src:'tick'});
    autoReversal(state,w,npc,day);
    if(ruined(state,npc))depart(state,npc,day);
  }
  ignoredStep(state,w,day);
  strikeGuard(state,w,day);
  w.tick=day;
  return w;
}
function lifeCheckNoLimit(state,npc,d,stage,p,day){const r=lifeCheck(state,npc,d,stage,p,day);return r.ok||r.reason==='daily_limit'}
// catchUp: run every missed day one by one, so a time skip equals daily stepping.
function catchUp(state,toDay){
  const w=ensure(state);toDay??=state.day;
  for(let d=Math.max(w.tick+1,0);d<=toDay;d++)dayTick(state,d);
  return w;
}
// Offline helper (the scripted driver of T5 replaces it): every belief group hops once, from its most confident holder to a seeded neighbour.
function autoSpread(state,opts={}){
  const w=ensure(state),day=opts.day??state.day,done=[];
  for(const t of threads(state)){
    const holders=w.beliefs.filter(b=>b.subject===t.subject&&b.pred===t.predicate&&b.c>=TH.minHopConf&&!w.departed[b.holder]).sort((x,y)=>y.c-x.c||(x.holder<y.holder?-1:1));
    for(const h of holders){
      const cand=neighbours(h.holder).filter(n=>!w.departed[n]&&!findBelief(w,n,t.subject,t.predicate)&&(opts.only?opts.only.includes(n):true)).sort();
      if(!cand.length)continue;
      const to=cand[Math.floor(roll(state,day,t.subject,t.predicate,h.holder,'*','autospread')*cand.length)];
      const r=spread(state,t.subject,t.predicate,h.holder,to,{day});
      if(r.ok){done.push({from:h.holder,to,subject:t.subject,pred:r.pred});break}
    }
  }
  return done;
}

/* ---------------------------------------------------------------- It's image, EGO styles, portrait */
const heavy=(state,npc)=>{const w=ensure(state);return !!w.departed[npc]||maxStage(state,npc)>=3};
function consoled(state,npc){
  const w=ensure(state),mark=w.marks[npc];
  if(!mark)return false;
  const fold=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\u0142/g,'l').replace(/[\u2019]/g,"'");
  const said=(state.chats?.[npc]||[]).some(m=>m.who==='it'&&(m.day??0)>=mark.day&&CONSOLE_RE.test(fold(m.text??(state.region==='PL'?m.pl:m.us)??'')));
  return said&&w.img[npc].trust>mark.trust;
}
function egoStyles(state){
  const w=ensure(state),out=[];
  const itClaims=npc=>w.log.some(e=>e.type==='claim'&&e.from==='it'&&e.subject===npc);
  // CLEAN HANDS!: a heavy outcome that It started, and no belief that carries it ends at It.
  const clean=NPCS.some(x=>{
    if(!heavy(state,x)||!itClaims(x))return false;
    const why=new Set(w.log.filter(e=>e.type==='life'&&e.npc===x&&e.stage>=2).map(e=>e.why));
    if(!why.size)return false;
    return !w.beliefs.some(b=>b.subject===x&&why.has(b.pred)&&b.c>=TH.minHopConf&&b.via.includes('it'));
  });
  if(clean)out.push('CLEAN HANDS!');
  // WHITE KNIGHT!: It harmed X (claimed something about X), X reached stage 2, It wrote a consoling line afterwards and X's trust rose.
  if(NPCS.some(x=>itClaims(x)&&consoled(state,x)))out.push('WHITE KNIGHT!');
  // DOUBLE AGENT!: a real conflict that It fed on both sides: X holds a belief about Y and Y holds one about X, each of weight >= 2 at conflictConf or more
  // and each with a chain that contains It; both sides still count It as an ally. (A single one-sided claim is not a conflict.)
  const ok=id=>w.img[id].trust>=TH.doubleAgentTrust&&w.img[id].closeness>=TH.doubleAgentCloseness&&!w.departed[id];
  const fed=(x,y)=>w.beliefs.some(b=>b.holder===x&&b.subject===y&&CATALOG[b.pred].weight>=2&&b.c>=TH.conflictConf&&b.via.includes('it'));
  const agent=NPCS.some(x=>NPCS.some(y=>x<y&&ok(x)&&ok(y)&&fed(x,y)&&fed(y,x)));
  if(agent)out.push('DOUBLE AGENT!');
  return out;
}
// Labels that became true since the last call; they are queued once in state.world.ego (the UI pops them).
function earnEgo(state){
  const w=ensure(state),fresh=egoStyles(state).filter(l=>!w.egoDone.includes(l));
  // WRECKED: Marek's domains collapse (two at stage 2 or more) while he is still in town; leaving is RUINED!!.
  if(!w.departed.adam&&!w.egoDone.includes('WRECKED')&&DOMAIN_LIST.filter(d=>w.domains.adam[d]>=2).length>=2)fresh.push('WRECKED');
  for(const l of fresh){w.egoDone.push(l);w.ego.push(l)}
  return fresh;
}
const summaryKey=(state,npc)=>{const w=ensure(state);if(w.departed[npc])return 'departed';const m=maxStage(state,npc);return m>=3?'cut_off':m>=2?'shaken':m>=1?'whispered':'untouched'};
// portrait(state): the end-of-season data, no UI. Per NPC the final image, the key of what happened to them, whether they left.
function portrait(state){
  const w=ensure(state);
  return {day:state.day,styles:egoStyles(state),npcs:NPCS.map(id=>({npc:id,img:{...w.img[id]},summary:summaryKey(state,id),departed:!!w.departed[id],suspect:w.suspect[id],domains:{...w.domains[id]}}))};
}

/* ---------------------------------------------------------------- views for the model */
const WDAY=['sun','mon','tue','wed','thu','fri','sat'];   // not WEEK: that is the week data of data-week.js
const pad=n=>String(n).padStart(2,'0');
const clockOf=state=>pad(Math.floor(state.minute/60)%24)+':'+pad(state.minute%60);
function deriveMood(state,npc){
  const w=ensure(state);
  if(w.moods[npc]&&w.moods[npc].day===state.day)return w.moods[npc].mood;
  if(w.departed[npc])return 'down';
  if(w.suspect[npc]>=3)return 'wary';
  const m=maxStage(state,npc);
  return m>=3?'down':m>=2?'tense':w.img[npc].closeness>=70?'warm':'calm';
}
const textOf=(state,m)=>String(m.text??(state.region==='PL'?m.pl:m.us)??'');
/* The frame of a talk (docs/game-model.md 7.1): who the person is, where they are now, the channel, who opened the talk and why,
   the gap since the previous talk. Chat lines are {who, at:'HH:MM', day, min?, week?}; min counts from 00:00 of `day` (past 1440 after midnight). */
const FRAME_OPEN=15*60,FRAME_END=1500,GAP_MIN=180;
const hhmmOf=x=>pad(Math.floor(x/60)%24)+':'+pad(((x%60)+60)%60);
function msgMinute(m){
  if(Number.isFinite(m.min))return m.min;
  const r=/^(\d\d):(\d\d)$/.exec(m.at||'');if(!r)return null;
  const x=+r[1]*60+ +r[2];return x<10*60?x+1440:x;   // the live window runs 15:00-01:00: an early hour is after midnight
}
const msgAbs=(state,m)=>{const x=msgMinute(m);return x==null?null:(m.day??state.day)*1440+x};
// Index of the first line of the current talk: after the last break (another day, or more than GAP_MIN minutes of silence).
function talkStart(state,msgs){
  for(let i=msgs.length-1;i>0;i--){
    const a=msgs[i-1],b=msgs[i],ta=msgAbs(state,a),tb=msgAbs(state,b);
    if((a.day??state.day)!==(b.day??state.day)||(ta!=null&&tb!=null&&tb-ta>GAP_MIN))return i;
  }
  return 0;
}
// The motive of a week event (data-week.js) that delivered this message: by its id, else by day, sender and text.
function motiveOf(npcId,m,state){
  const wk=typeof WEEK!=='undefined'&&WEEK&&Array.isArray(WEEK.events)?WEEK.events:[];
  const e=m.week?wk.find(x=>x.id===m.week):wk.find(x=>x.day===m.day&&x.from===npcId&&x.kind==='chat'&&((m.pl&&x.pl===m.pl)||(m.us&&x.en===m.us)||(m.text&&(x.pl===m.text||x.en===m.text))));
  if(e&&typeof e.motive==='string'&&e.motive.trim())return e.motive.trim();
  return m.week&&state?agendaMotive(state,m.week):null;
}
// The motive of a message the Overmind in play wrote to It (overmind-play.js logs it as {type:'agenda', id, motive}).
function agendaMotive(state,id){
  const w=state&&state.world,log=w&&Array.isArray(w.log)?w.log:[];
  for(let i=log.length-1;i>=0;i--){const x=log[i];if(x&&x.type==='agenda'&&x.id===id)return typeof x.motive==='string'&&x.motive.trim()?x.motive.trim():null}
  return null;
}
function whoOf(state,id){
  const p=(typeof PEOPLE!=='undefined'&&PEOPLE[id])||state.contacts?.[id];if(!p)return null;
  const li=state.region==='PL'?0:1,pick=x=>Array.isArray(x)?x[li]:x;
  return {name:li?p.en:p.name,age:Number.isFinite(p.age)?p.age:null,home:pick(p.home)||null,work:pick(p.work)||null,knowsIt:pick(p.knowsIt)||null,itName:(typeof state!=='undefined'&&state&&state.playerName)||null};
}
// Where the person is now, from the presence routine: a held or recently active status wins over the routine.
// Places: home.pc (online), home.away (away), bed (offline from 23:00), work or out (offline, back online later today on a weekday
// or at the weekend), home (anything else, and whenever presence is unknown). Energy: by the hour, lower on a shift week or when down.
function nowOf(state,id,mood){
  const P=typeof PRESENCE!=='undefined'?PRESENCE:null,min=state.minute,day=state.day;
  const wd=civil(day).wd,weekend=wd===0||wd===6;
  let e=min<19*60?2:min<22*60+30?1:0;
  if(P&&P.ROUTINE?.[id]?.shift&&!weekend&&Math.floor(day/7)%2===0)e--;
  if(mood==='down')e--;
  const energy=['low','mid','high'][Math.max(0,Math.min(2,e))];
  if(!P||typeof P.routine!=='function'||typeof P.status!=='function')return {at:'home',energy};
  const seed=ensure(state).seed,r=m=>P.routine(id,day,m,seed),rs=r(min);
  let a=min,b=min;
  while(a>FRAME_OPEN&&r(a-1)===rs)a--;
  while(b<FRAME_END&&r(b+1)===rs)b++;
  let since=a,until=Math.min(FRAME_END,b+1),s=P.status(state,id);
  if(s==='invisible')s='online';
  if(s!==rs){
    const own=[...(state.chats?.[id]||[])].reverse().find(m=>m.who==='npc'&&(m.day??day)===day),h=state.presence?.hold?.[id];
    since=own?Math.min(min,msgMinute(own)??min):min;
    until=Math.min(FRAME_END,h&&P.held?.(state,id)?h.until-day*1440:since+20);
    if(until<=min)until=Math.min(FRAME_END,min+5);
  }
  const later=typeof P.backAt==='function'&&P.backAt(state,id)!=null;
  const at=s==='online'?'home.pc':s==='away'?'home.away':min>=23*60?'bed':later?(weekend?'out':'work'):'home';
  return {at,since:hhmmOf(since),until:hhmmOf(until),energy};
}
// The frame records of a reply view: who, now, chan, open, gap.
function frameOf(state,id,mood){
  const msgs=state.chats?.[id]||[],nowAbs=state.day*1440+state.minute,f={who:whoOf(state,id),now:nowOf(state,id,mood)};
  const itLast=[...msgs].reverse().find(m=>m.who==='it'),itAt=itLast?msgAbs(state,itLast):null;
  let trail=0;for(let i=msgs.length-1;i>=0&&msgs[i].who==='it';i--)trail++;
  const q=state.presence?.queue?.[id];
  f.chan={channel:'chat',late:itAt==null?null:Math.max(0,nowAbs-itAt),unread:Number.isFinite(q?.n)?q.n:trail};
  if(msgs.length){
    const s=talkStart(state,msgs),first=msgs[s],fm=msgMinute(first);
    f.open={by:first.who==='it'?'it':id,why:first.who==='it'?null:motiveOf(id,first,state),day:first.day??state.day,
      time:/^\d\d:\d\d$/.test(first.at||'')?first.at:fm!=null?hhmmOf(fm):clockOf(state)};
    if(s>0){
      const ta=msgAbs(state,msgs[s-1]),tb=msgAbs(state,first),days=(first.day??state.day)-(msgs[s-1].day??state.day);
      f.gap=ta!=null&&tb!=null?Math.max(1,Math.round((tb-ta)/60)):Math.max(1,days*24);
    }
  }
  // An opener the person is about to write (overmind-play.js asks the model for it): this talk is theirs, for their own reason.
  const op=state.opening;
  if(op&&op.npc===id){
    const lastAbs=msgs.length?msgAbs(state,msgs[msgs.length-1]):null;
    f.open={by:id,why:op.why||null,day:state.day,time:clockOf(state)};
    if(lastAbs!=null)f.gap=Math.max(1,Math.round((nowAbs-lastAbs)/60));else delete f.gap;
  }
  const ig=ignoredView(state,id,msgs);if(ig&&(ig.days>0||ig.settled))f.ignored=ig;
  const pe=peopleOf(state,id,itLast);if(pe)f.people=pe;
  if(!f.who)delete f.who;
  return f;
}
// @PEOPLE (docs/game-model.md 14b item 16): who this person knows and how; for a favour or a question about a third person, one fact about them.
function peopleOf(state,id,itLast){
  if(!NPCS.includes(id))return null;
  const list=ACQUAINT.of(state,id).map(x=>({name:x.name,how:x.how}));
  if(!list.length)return null;
  const out={list};
  if(itLast){
    const c=REPLY_ACTS.classify(state,id,textOf(state,itLast),{source:itLast.id});
    if((c.act==='favour'||c.act==='ask_other')&&c.about&&ACQUAINT.knows(state,id,c.about)){
      const fact=ACQUAINT.fact(state,c.about);
      if(fact)out.about={name:ACQUAINT.nameOf(c.about,state),fact};
    }
  }
  return out;
}
/* The plan of a reply (@PLAN, docs/dialogue-review.md 3.1 and 3.3, docs/game-model.md 7.3). The engine decides how the person meets It;
   the model only voices it. Pure and deterministic: everything comes from the state and one seeded draw per exchange. */
const PLAN={start:4,startMax:6,openAt:1,vagueAt:0,deflectAt:-1.2,repeatCost:1,streakCost:3};
// What each of the nine wants from a talk with It (want:), and the words of an offer that fits it.
const NEEDS={
  adam:{want:'work',re:/\b(?:prac\w*|robot\w*|fuch\w*|etat\w*|zlecen\w*|zatrudn\w*|rekrut\w*|rozmow\w* o prac\w*|wyplat\w*|zarob\w*|pensj\w*|job\w*|work\w*|hire\w*|hiring|interview\w*|salary|wage\w*|paid|vacanc\w*|position)\b/},
  marta:{want:'help with the club',re:/\b(?:klub\w*|spotkan\w*|pomoc\w*|pomog\w*|wolontar\w*|sala|sali|club|meeting\w*|help\w*|volunteer\w*|hall)\b/},
  robert:{want:'respect for his work',re:/\b(?:serwis\w*|komputer\w*|napraw\w*|klient\w*|forum|admin\w*|computer\w*|repair\w*|customer\w*|client\w*)\b/},
  ania:{want:'a place for her photos',re:/\b(?:zdjec\w*|zdjęc\w*|foto\w*|aparat\w*|wystaw\w*|photo\w*|camera\w*|exhibit\w*|gallery|galeri\w*)\b/},
  piotr:{want:'parts and odd jobs',re:/\b(?:czes[cć]\w*|częś\w*|sprzet\w*|sprzęt\w*|garaz\w*|garaż\w*|fuch\w*|zlecen\w*|parts?|gear|hardware|garage|odd jobs?)\b/},
  kasia:{want:'clean accounts',re:/\b(?:rachun\w*|konto|kont\w*|ksieg\w*|księg\w*|budzet\w*|budżet\w*|faktur\w*|kauc\w*|account\w*|budget\w*|invoice\w*|receipt\w*|deposit\w*)\b/},
  tomek:{want:'a quiet shift',re:/\b(?:zmian\w*|szef\w*|wolne\w*|grafik\w*|prac\w*|shift\w*|boss\w*|day off|schedule\w*|job\w*)\b/},
  ewa:{want:'a booked hall',re:/\b(?:sala|sali|sal[eę]|rezerwac\w*|termin\w*|wydarzen\w*|impreza\w*|hall|booking\w*|reserv\w*|event\w*)\b/},
  jacek:{want:'a calm forum',re:/\b(?:forum\w*|moderac\w*|moderat\w*|spam\w*|ban\w*|watek\w*|wątek\w*|thread\w*|post\w*)\b/}
};
const PRESS_RE=/\b(?:musisz|natychmiast|szybko|dawaj|daj mi|no wez|no weź|wyslij|wyślij|przeslij|prześlij|od razu|ostatni raz|must|hurry|asap|give me|send (?:me|it)|come on|right now|last time)\b/;
const KIND_RE=/\b(?:dzieki|dzięki|dziekuje|dziękuję|prosze|proszę|rozumiem|przepraszam|spokojnie|bez presji|bez pospiechu|thanks|thank you|please|i understand|sorry|no pressure|no rush|take your time)\b/;
const MOOD_OPEN={warm:0.5,calm:0,puzzled:-0.2,down:-0.3,tense:-0.4,wary:-0.7,angry:-1.2};
const foldT=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l');
const normT=t=>foldT(t).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const sig=x=>1/(1+Math.exp(-x));
// The features of one line of It: cheap and transparent (length, a concrete detail, a question, pressure, kindness, need fit).
function lineFeatures(npc,raw,names,own=[]){
  const t=String(raw||''),f=foldT(t),need=NEEDS[npc]?NEEDS[npc].re:null;
  const isOwn=x=>{const y=foldT(x);return own.some(n=>y.slice(0,4)===n.slice(0,4))};
  const midCap=(t.match(/(?<=[\p{L}\p{N},]\s+)\p{Lu}\p{Ll}{2,}/gu)||[]).some(x=>!isOwn(x));
  const named=names.some(n=>n.length>=4&&f.includes(n));
  const concrete=/\d/.test(t)||midCap||named;
  const fit=!!(need&&(need.test(f)||need.test(t.toLowerCase())));
  const pressure=PRESS_RE.test(f)||PRESS_RE.test(t.toLowerCase())||/!{2,}/.test(t);
  const kind=KIND_RE.test(f)||KIND_RE.test(t.toLowerCase())||CONSOLE_RE.test(f);
  const question=/\?/.test(t);
  const vague=!concrete&&!fit;
  return {len:Array.from(t).length,concrete,fit,pressure,kind,question,vague};
}
// planOf(state, npc) -> {stance, concede, want, steps, exit}. The current talk is the chat since the last break (talkStart);
// each run of It's lines is one exchange.
function planOf(state,npc){
  const w=ensure(state),p=paramsOf(state,npc),img=w.img[npc]||initImg(state,npc),sus=w.suspect[npc]||0;
  const mood=deriveMood(state,npc),need=NEEDS[npc]||{want:'nothing'};
  const msgs=state.chats?.[npc]||[],s0=msgs.length?talkStart(state,msgs):0;
  const groups=[];
  for(let i=s0;i<msgs.length;i++){
    const m=msgs[i];if(m.who!=='it')continue;
    if(i>s0&&msgs[i-1].who==='it'&&groups.length)groups[groups.length-1].text+=' '+textOf(state,m);
    else groups.push({text:textOf(state,m),at:i});
  }
  const c=state.contacts?.[npc],own=uniq([c&&c.name,c&&c.en,...Object.values((typeof NAME_FORMS!=='undefined'&&NAME_FORMS[npc])||{})].filter(Boolean).map(foldT));
  const names=uniq(namesList(state).map(foldT).filter(n=>n.length>=4&&!own.includes(n)));
  const start=clamp(PLAN.start+Math.round((p[5]-35)/20),PLAN.start,PLAN.startMax);
  const temp=0.5+(100-p[2])/100,resist=1+(p[3]-50)/50+0.5*sus;
  const day=state.day,seen=new Set();
  let steps=start,momentum=0,streak=0,concede=0,last=null;
  groups.forEach((g,i)=>{
    const f=lineFeatures(npc,g.text,names,own),k=normT(g.text),repeat=k.length>=4&&seen.has(k);seen.add(k);
    const bad=f.vague||repeat||f.pressure;
    const good=!bad&&(f.fit||f.concrete||f.kind);
    if(good)momentum++;
    streak=bad?streak+1:0;
    steps-=1;
    if(repeat||f.pressure||streak>=PLAN.streakCost)steps-=PLAN.repeatCost;
    if(good&&f.fit)steps=Math.min(start,steps+1);
    const power=1.5*f.fit+0.7*f.concrete+0.3*f.kind+0.4*momentum+(img.trust-50)/25-1.0*f.pressure-0.5*f.vague-0.7*repeat;
    const pr=sig((power-resist)/temp),u=rng(w.seed+'|plan|'+npc+'|'+day+'|'+s0+'|'+i)();
    const now=f.vague?0:u<pr*pr*0.9?2:u<pr?1:0;   // vague moves cost little and win nothing
    concede=f.pressure||repeat?Math.min(concede,now):Math.max(concede,now);
    last={f,repeat,bad};
  });
  let o=(img.trust-50)/20+(img.closeness-50)/40-0.7*sus+(MOOD_OPEN[mood]||0)+0.3*momentum-0.5*Math.max(0,streak-1);
  if(last)o+=last.f.pressure||last.repeat?-1:last.bad?-0.4:0.4*(last.f.fit+last.f.concrete+last.f.kind);
  const stance=o>=PLAN.openAt?'open':o>=PLAN.vagueAt?'vague':o>=PLAN.deflectAt?'deflect':'shut';
  if(stance==='shut')concede=0;
  steps=Math.max(0,steps);
  const ended=w.ended&&w.ended[npc]===day;
  const exit=ended||steps<=0?'now':steps===1||stance==='shut'||mood==='angry'?'soon':'none';
  return {stance,concede:CONCEDE[concede],want:need.want,steps,exit};
}
const CONCEDE=['none','part','yes'];
// Standing orders in a memory capsule (docs/dialogue-review.md 3.5): conditions and refusals the model would read as rules next call.
const STANDING=[/\buntil\b/,/\bunless\b/,/\bnot (?:before|till)\b/,/\bonly (?:if|when|after|once)\b/,/\b(?:stays?|keeps?|remains?) with (?:me|him|her)\b/,
  /\b(?:won'?t|will not|never|refuses? to|do not|don'?t|must not)\s+(?:\w+\s+){0,3}?(?:give|share|send|hand|show|tell|trust|talk|help|agree|answer)\b/,
  /\bdopoki\b/,/\baz\s+(?:ktos|on|ona|it|ty|mi|mu|powie|poda|pokaze|udowodni|wyjasni)\b/,/\bchyba ze\b/,/\btylko (?:jesli|gdy|kiedy|jak)\b/,/\bzanim (?:nie|ktos|powie)\b/,
  /\b(?:nie|nigdy nie)\s+(?:dam|oddam|wysle|pokaze|powiem|zaufam|przekaze|udostepnie|odpowiem)\b/,/\bzostaje u mnie\b/];
// cleanMem(text) -> the capsule without sentences that are standing orders ('' when nothing is left).
function cleanMem(text){
  const bits=String(text||'').split(/([.;!?]+\s*|\s+[-–]\s+)/);let out='';
  for(let i=0;i<bits.length;i+=2)if(bits[i].trim()&&!STANDING.some(re=>re.test(foldT(bits[i]))))out+=bits[i]+(bits[i+1]||'');
  return out.replace(/\s+/g,' ').replace(/[\s;,–-]+$/,'').trim();
}
const endedToday=(state,npc)=>{const w=ensure(state);return !!(w.ended&&w.ended[npc]===state.day)};
/* ---------------------------------------------------------------- the legend (docs/game-model.md 8.3a): It always inflates its past */
// Every line of It is read for self-claims. A boast fills a slot of It's past ({slot, value, size}); the ledger (state.world.legend) keeps who
// heard which value, from whom, and how the value changed as it was retold (chain). Truth-default: a plausible boast is believed and costs
// nothing; doubt needs a trigger (the listener's own field, an absurd size, another value of the slot heard from someone else). Versions meet
// later and through others (Overmind gossip/verify, the day tick), never on the spot: then both learn `it_boasts`. Every number is here.
const LEG={
  slots:['employer','city','role','money','famous_contact','project','adventure'],
  exclusive:['employer','city','role','money'],   // one true value each: two values collide. Contacts, projects and adventures pile up instead.
  sizes:['small','big','absurd','humble'],
  faith:70,aware:70,          // impressionable: Faith >= 70 and Awareness < 70 (params [Faith, Trust, Integrity, Awareness, Resilience, Affinity])
  respect:2,respectFit:2,     // usefulness (standing) a believed boast earns; more when it fits the listener's interests or need
  trustImpressed:1,           // trust an impressionable listener adds when the boast fits
  warmth:-1,humbleWarmth:-2,  // closeness a believed boast costs (self-promotion is liked less); a humble-brag costs more
  doubtTrust:-3,              // trust lost when a trigger makes the listener doubt; plus one doubt (suspect +1, once a day a person)
  clashTrust:-2,              // trust lost by each of two people whose versions of one slot meet
  boastsC:55,laughC:45,       // confidence of it_boasts after a clash / after hearing a doubter laugh
  endorse:1,                  // usefulness a believed boast earns when a follower retells it (third-party endorsement)
  heardMax:2,claimMax:80,perLine:2
};
const SLOT_TOPIC={employer:'work',role:'work',project:'skills',money:'money',famous_contact:'contacts',city:'places',adventure:'past'};
// What each of the nine likes to hear (fit) and the field they can check (doubt). Folded text.
const EAR={
  adam:{likes:/prac|rekrut|zatrudn|firm|kontakt|szef|dyrektor|job|hire|recruit|firm|compan|contact|boss|director/,topics:['work','contacts'],field:/elektr|lutow|radio|technik|napraw|solder|repair|electronic|technician/},
  marta:{likes:/organiz|festiwal|koncert|wydarzen|klub|spotkan|event|festival|concert|club|meeting/,topics:['contacts'],field:/szkol|sekretar|school|secretar/},
  robert:{likes:/lan|turniej|overclock|gry|gier|tournament|games/,topics:['past'],field:/komputer|serwer|siec|admin|program|informaty|\bit\b|system|aplikacj|stron|computer|server|network|code|software|website|app/},
  ania:{likes:/grafik|okladk|wydawn|plyt|muzyk|zespol|galeri|wystaw|design|cover|publish|record|band|gallery|music/,topics:['skills','places'],field:/fotograf|aparat|zdjec|foto|photo|camera/},
  piotr:{likes:/hurtown|czesc|sprzet|zasilacz|rower|gield|wholesal|part|gear|bike|swap/,topics:['contacts','money'],field:/samoch|mechani|warsztat|garaz|\bcar\b|mechanic|garage/},
  kasia:{likes:/rodzin|wypad|wycieczk|alp|gor|narty|krzyzow|family|trip|alps|mountain|ski/,topics:['past'],field:/bank|finans|ksiegow|inwest|kredyt|zarobi|zarabia|tysi|milion|kafli|pieniad|money|financ|account|invest|loan|earn|made|grand|thousand|million/},
  tomek:{likes:/pilk|mecz|samoch|rajd|auto|football|match|\bcar|rally/,topics:['past','places'],field:/net-?serwis|obslug|helpdesk|infolini|support|call ?center|service desk/},
  ewa:{likes:/kultur|koncert|orkiestr|sala|teatr|culture|concert|orchestra|hall|theatre|theater/,topics:['past'],field:/dom kultury|rezerwac|urzad|community hall|booking/},
  jacek:{likes:/muzyk|zespol|tras|sluchawk|music|band|tour|headphone/,topics:['past'],field:/forum|moderat|internet|zaklad|fabryk|factory|night shift/}
};
// Canonical values per slot and language: [prefix of the folded word, value]. Forms of Polish values for the lines (loc, ins, acc).
const VAL={
  pl:{
    city:[[/^(?:warszaw|stolic)/,'Warszawa'],[/^krak/,'Kraków'],[/^londyn/,'Londyn'],[/^berlin/,'Berlin'],[/^wroclaw/,'Wrocław'],[/^gdansk/,'Gdańsk'],[/^pozna/,'Poznań'],
      [/^dublin/,'Dublin'],[/^niem/,'Niemcy'],[/^angli/,'Anglia'],[/^(?:ameryk|ameryc|stan)/,'Ameryka'],[/^(?:nowym|nowego|nowy) jork/,'Nowy Jork']],
    employer:[[/^korp/,'korpo'],[/^(?:duz|wielk)/,'duża firma'],[/^miedzynarod/,'międzynarodowa firma'],[/^agencj/,'agencja reklamowa'],[/^bank/,'bank'],[/^wydawn/,'wydawnictwo'],
      [/^telewiz/,'telewizja'],[/^radi/,'radio'],[/^gazet/,'gazeta'],[/^startup/,'startup'],[/^software/,'software house']],
    role:[[/^kierown/,'kierownik'],[/^szef/,'szef'],[/^dyrektor/,'dyrektor'],[/^(?:menedzer|manager)/,'menedżer'],[/^programist/,'programista'],[/^grafik/,'grafik'],[/^informatyk/,'informatyk'],
      [/^konsultant/,'konsultant'],[/^admin/,'admin'],[/^(?:lider|team)/,'lider zespołu'],[/^specjalist/,'specjalista'],[/^projektant/,'projektant'],[/^fotograf/,'fotograf'],
      [/^dziennikar/,'dziennikarz'],[/^handlow/,'handlowiec'],[/^prezes/,'prezes'],[/^wlasciciel/,'właściciel'],[/^(?:ekspert|specjal|zawodow|profesjonal)/,'ekspert']],
    famous_contact:[[/^prezes/,'prezes'],[/^dyrektor/,'dyrektor'],[/^szef/,'szef'],[/^wlasciciel/,'właściciel'],[/^wydawc/,'wydawca'],[/^minist/,'minister'],[/^posl/,'poseł'],
      [/^burmistrz/,'burmistrz'],[/^redaktor/,'redaktor'],[/^gwiazd/,'gwiazda'],[/^muzyk/,'muzyk'],[/^pilkarz/,'piłkarz'],[/^producent/,'producent'],[/^organizator/,'organizatorzy festiwali'],
      [/^wszystk/,'wszyscy'],[/^pol miasta/,'pół miasta'],[/^hurtown/,'kumpel z hurtowni'],[/^(?:sklep|firm|serwis|warsztat)/,'kumpel z branży']],
    project:[[/^okladk/,'okładki'],[/^stron/,'strony'],[/^system/,'systemy'],[/^kampani/,'kampanie'],[/^reklam/,'reklamy'],[/^teledysk/,'teledyski'],[/^aplikacj/,'aplikacje'],
      [/^(?:gr[aey]$|gier)/,'gry'],[/^logo/,'logo'],[/^plakat/,'plakaty'],[/^siec/,'sieci'],[/^serwer/,'serwery']]
  },
  en:{
    city:[[/^(?:warsaw|the capital)/,'Warsaw'],[/^(?:krakow|cracow)/,'Krakow'],[/^london/,'London'],[/^berlin/,'Berlin'],[/^wroclaw/,'Wroclaw'],[/^gdansk/,'Gdansk'],[/^poznan/,'Poznan'],
      [/^dublin/,'Dublin'],[/^germany/,'Germany'],[/^england/,'England'],[/^(?:america|the states)/,'America'],[/^new york/,'New York'],[/^(?:the )?big city/,'the big city']],
    employer:[[/^corporat/,'a corporation'],[/^big/,'a big firm'],[/^international/,'an international firm'],[/^(?:ad )?agency/,'an ad agency'],[/^bank/,'a bank'],[/^publish/,'a publisher'],
      [/^tv/,'a TV station'],[/^radio/,'a radio station'],[/^newspaper/,'a newspaper'],[/^startup/,'a startup']],
    role:[[/^(?:manager|head)/,'a manager'],[/^boss/,'the boss'],[/^director/,'a director'],[/^(?:team lead|lead)/,'a team lead'],[/^(?:programmer|developer)/,'a programmer'],[/^designer/,'a designer'],
      [/^consultant/,'a consultant'],[/^admin/,'an admin'],[/^specialist/,'a specialist'],[/^photographer/,'a photographer'],[/^journalist/,'a journalist'],[/^salesman/,'a salesman'],
      [/^ceo/,'the CEO'],[/^owner/,'the owner'],[/^(?:expert|pro)/,'an expert']],
    famous_contact:[[/^ceo/,'the CEO'],[/^director/,'a director'],[/^boss/,'the boss'],[/^owner/,'the owner'],[/^publisher/,'a publisher'],[/^minister/,'a minister'],[/^mayor/,'the mayor'],
      [/^editor/,'an editor'],[/^star/,'a star'],[/^musician/,'a musician'],[/^footballer/,'a footballer'],[/^producer/,'a producer'],[/^(?:festival )?organi[sz]er/,'the festival organisers'],
      [/^everyone/,'everyone'],[/^half the city/,'half the city'],[/^wholesal/,'a buddy at a wholesaler'],[/^(?:shop|firm|garage)/,'a buddy in the trade']],
    project:[[/^cover/,'covers'],[/^(?:website|site)/,'websites'],[/^system/,'systems'],[/^campaign/,'campaigns'],[/^ads/,'ads'],[/^music video/,'music videos'],[/^app/,'apps'],
      [/^game/,'games'],[/^logo/,'logos'],[/^poster/,'posters'],[/^network/,'networks'],[/^server/,'servers']]
  }
};
const FORMS={Warszawa:{loc:'Warszawie'},Kraków:{loc:'Krakowie'},Londyn:{loc:'Londynie'},Berlin:{loc:'Berlinie'},Wrocław:{loc:'Wrocławiu'},Gdańsk:{loc:'Gdańsku'},Poznań:{loc:'Poznaniu'},
  Dublin:{loc:'Dublinie'},Niemcy:{loc:'Niemczech'},Anglia:{loc:'Anglii'},Ameryka:{loc:'Ameryce'},'Nowy Jork':{loc:'Nowym Jorku'},
  korpo:{loc:'korpo'},'duża firma':{loc:'dużej firmie'},'międzynarodowa firma':{loc:'międzynarodowej firmie'},'agencja reklamowa':{loc:'agencji reklamowej'},bank:{loc:'banku'},
  wydawnictwo:{loc:'wydawnictwie'},telewizja:{loc:'telewizji'},radio:{loc:'radiu'},gazeta:{loc:'gazecie'},startup:{loc:'startupie'},'software house':{loc:'software housie'},
  kierownik:{ins:'kierownikiem'},szef:{ins:'szefem',acc:'szefa'},dyrektor:{ins:'dyrektorem',acc:'dyrektora'},menedżer:{ins:'menedżerem'},programista:{ins:'programistą'},grafik:{ins:'grafikiem'},
  informatyk:{ins:'informatykiem'},konsultant:{ins:'konsultantem'},admin:{ins:'adminem'},'lider zespołu':{ins:'liderem zespołu'},specjalista:{ins:'specjalistą'},projektant:{ins:'projektantem'},
  fotograf:{ins:'fotografem'},dziennikarz:{ins:'dziennikarzem'},handlowiec:{ins:'handlowcem'},prezes:{ins:'prezesem',acc:'prezesa'},właściciel:{ins:'właścicielem',acc:'właściciela'},ekspert:{ins:'ekspertem'},
  wydawca:{acc:'wydawcę'},minister:{acc:'ministra'},poseł:{acc:'posła'},burmistrz:{acc:'burmistrza'},redaktor:{acc:'redaktora'},gwiazda:{acc:'gwiazdę'},muzyk:{acc:'muzyka'},piłkarz:{acc:'piłkarza'},
  producent:{acc:'producenta'},'organizatorzy festiwali':{acc:'organizatorów festiwali'},wszyscy:{acc:'wszystkich'},'kumpel z hurtowni':{acc:'kumpla z hurtowni'},'kumpel z branży':{acc:'kumpla z branży'},
  systemy:{acc:'systemy'},kampanie:{acc:'kampanie'}};
const formOf=(v,k)=>(FORMS[v]&&FORMS[v][k])||v;
// The reader: [slot, lang, regex on folded text (group 1 = the value word, or the whole phrase for adventure), {fp: needs a first-person
// marker in the sentence, val: fixed value}]. First match per slot, at most LEG.perLine slots a line.
const RULES=[
  ['city','pl',/\b(?:w|we|z|ze|do) (warszaw\w*|stolic\w*|krakow\w*|londyn\w*|berlin\w*|wroclaw\w*|gdansk\w*|poznani\w*|dublin\w*|niemcze\w*|niemiec|angli\w*|ameryc\w*|ameryk\w*|stanach|nowym jorku|nowego jorku)\b/,{fp:true}],
  ['city','pl',/\bex-?(warszaw\w*)/,{}],
  ['employer','pl',/\b(?:pracowalem|robilem|siedzialem|bylem|harowalem) (?:\S+ ){0,3}?(?:w|we) (korpo\w*|korporacji|(?:duzej|wielkiej) (?:firmie|korporacji)|miedzynarodowej firmie|agencji(?: reklamowej)?|banku|wydawnictwie|telewizji|radiu|gazecie|startupie|software ?housie)(?![\p{L}])/u,{}],
  ['employer','pl',/\b(?:w|z|dla) (korpo)(?![\p{L}])/u,{fp:true}],
  ['role','pl',/\b(?:bylem|pracowalem jako|robilem jako|bylem tam) (kierownik\w*|szef\w*|dyrektor\w*|menedzer\w*|manager\w*|programist\w*|grafik\w*|informatyk\w*|konsultant\w*|admin\w*|lider\w*|team ?leader\w*|specjalist\w*|projektant\w*|fotograf\w*|dziennikar\w*|handlow\w*|prezes\w*|wlasciciel\w*|ekspert\w*)/,{}],
  ['role','pl',/\b(?:kierowalem|zarzadzalem|szefowalem|prowadzilem) (zespol\w*|dzial\w*|firm\w*|ludzmi|projekt\w*)/,{val:'kierownik'}],
  ['role','pl',/\b(?:jestem|bylem) (?:\S+ )?(ekspert\w*|zawodowc\w*|profesjonalist\w*)\b/,{val:'ekspert'}],
  ['role','pl',/\b(?:mam (?:\S+ )?(doswiadczeni\w*)|znam sie na \S+)/,{val:'ekspert'}],
  ['money','pl',/\b(?:zarobilem|zarabialem|wyciagalem|dostawalem|bralem|zgarnialem) (?:\S+ ){0,2}?((?:\d[\d ]*|kilka|kilkanascie|kilkadziesiat|dziesiec|dwadziescia|sto) ?(?:tys\w*|k\b|kafli|patyk\w*)|milion\w*|miliard\w*|fortun\w*|grube pieniadze|kokosy)/,{}],
  ['money','pl',/\bprojekt\w* za (milion\w*|miliard\w*|grube pieniadze)/,{}],
  ['famous_contact','pl',/\bznam (?:osobiscie |dobrze |sie (?:dobrze )?z )?(prezes\w*|dyrektor\w*|szef\w*|wlasciciel\w*|wydawc\w*|ministr\w*|posl\w*|burmistrz\w*|redaktor\w*|gwiazd\w*|muzyk\w*|pilkarz\w*|producent\w*|organizator\w*|wszystkich|pol miasta)/,{}],
  ['famous_contact','pl',/\bmoj (?:kumpel|znajomy|ziomek|kolega|kuzyn) (?:to |jest |prowadzi |ma )?(prezes\w*|dyrektor\w*|szef\w*|wlasciciel\w*|wydawc\w*|minist\w*|posl\w*|redaktor\w*|muzyk\w*|pilkarz\w*|producent\w*|hurtowni\w*|sklep\w*|firm\w*|serwis\w*|warsztat\w*)/,{}],
  ['project','pl',/\b(?:robilem|zrobilem|projektowalem|zaprojektowalem|postawilem|stawialem|napisalem|pisalem|krecilem|wdrazalem|wdrozylem|budowalem|zbudowalem) (?:\S+ )?(okladk\w*|stron\w*|system\w*|kampani\w*|reklam\w*|teledysk\w*|aplikacj\w*|gr[aey]\b|gier|logo\w*|plakat\w*|siec\w*|serwer\w*)/,{}],
  ['adventure','pl',/\b(jezdzilem (?:kiedys |juz |tez )?(?:po|w|na) \S+(?: \S+){0,2}|skakalem ze spadochronem|plywalem (?:po|na) \S+(?: \S+)?|przezylem (?:juz )?\S+(?: \S+)?|widzialem juz (?:wszystko|takie rzeczy|gorsze rzeczy)|gralem (?:kiedys |juz |tez )?(?:w|na|z) (?:zespole|turniej\S*|koncert\S*)(?: \S+){0,2}|gralem (?:kiedys |juz |tez )?koncert\S*(?: \S+){0,3}|bylem na (?:wyprawie|kontrakcie|trasie|statku)(?: \S+)?)/,{}],
  ['city','en',/\b(?:in|from|to) (warsaw|the capital|krakow|cracow|london|berlin|wroclaw|gdansk|poznan|dublin|germany|england|america|the states|new york|the big city)\b/,{fp:true}],
  ['city','en',/\bex-?(warsaw|big city)/,{}],
  ['employer','en',/\bi (?:worked|used to work|was working|slaved) (?:\S+ ){0,2}?(?:at|for|in) (?:a |an |the )?(corporat\w*|big (?:firm|company|corporation)|international (?:firm|company)|(?:ad )?agency|bank|publish\w*(?: house)?|tv station|radio(?: station)?|newspaper|startup)\b/,{}],
  ['employer','en',/\b(corporate) (?:it|job|world)\b/,{fp:true}],
  ['role','en',/\bi was (?:a |an |the )?(?:\S+ )??(manager|boss|director|head|team lead|lead|programmer|developer|designer|consultant|admin|specialist|photographer|journalist|salesman|ceo|owner|expert)\b/,{}],
  ['role','en',/\bi (?:ran|managed|led|headed) (?:a |the )?(team|department|company|people|projects?)\b/,{val:'a manager'}],
  ['role','en',/\b(?:i'?m an? (expert|pro|professional)|i have (?:\S+ )?(?:years of )?(experience))\b/,{val:'an expert'}],
  ['money','en',/\bi (?:made|earned|was making|was earning|pulled in|got paid) (?:\S+ ){0,2}?(\d[\d,]* ?(?:k\b|grand|thousand)|thousands|millions?|billions?|a fortune|six figures|big money)/,{}],
  ['money','en',/\b(million|billion)-dollar projects?|\bprojects? worth (millions?|billions?)/,{}],
  ['famous_contact','en',/\bi know (?:the |a |personally )?(ceo|director|boss|owner|publisher|minister|mayor|editor|star|musician|footballer|producer|festival organi[sz]ers|organi[sz]ers|everyone|half the city)\b/,{}],
  ['famous_contact','en',/\bmy (?:buddy|friend|mate|pal|cousin) (?:is |runs |owns |has )?(?:a |an |the )?(ceo|director|boss|owner|publisher|minister|mayor|editor|musician|footballer|producer|wholesal\w*|shop|firm|garage)\b/,{}],
  ['project','en',/\bi (?:did|made|built|designed|wrote|set up|shot) (?:the |some |a few )?(?:\S+ )?(covers?|websites?|sites?|systems?|campaigns?|ads|music videos?|apps?|games?|logos?|posters?|networks?|servers?)\b/,{}],
  ['adventure','en',/\b(i (?:travelled|traveled|toured|drove|rode) (?:all over |across |in |around )\S+(?: \S+)?|i'?ve seen (?:it all|everything|worse)|been there,? done that|i (?:jumped|skydived)\S*(?: \S+)?|i played (?:in a band|gigs|in tournaments|with \S+)(?: \S+){0,3}|i (?:sailed|raced) \S+(?: \S+){0,3})/,{}]
];
const FP_RE=/\b(?:ja|mnie|mi|mam|jestem|znam|\S+lem|i|me|my|i'?ve|i'?m)\b/;
const NEG_RE=/(?:\bnie|\bnever|\bnot|n't|\bnigdy) (?:\S+ )?$/;
const HUMBLE_RE=/\b(?:ech|eh|niestety|znowu|ciagle|wiecznie|meczy mnie|mam dosc|nudzi mnie|ugh|sigh|again|keep (?:calling|asking|begging)|tired of)\b/;
const ABSURD_RE=/miliard|billion|minist|prezydent|president|posl[a-z]*\b|gwiazd|\bstar\b|caly swiat|cala polska|whole world|najlepsz\w* w (?:polsce|europie|kraju|swiecie)|best in the (?:country|world)|fortun|setki ludzi|hundreds of people|hollywood|nasa\b/;
const BIG_RE=/korpo|corporat|duz\w* firm|wielk\w* firm|big (?:firm|company)|miedzynarod|international|dyrektor|director|prezes|\bceo\b|kierown|manager|menedzer|milion|million|warszaw|warsaw|stolic|capital|londyn|london|berlin|ameryk|ameryc|america|niemc|germany|angli|england|jork|new york|za granic|abroad|tysiec|tysiac|thousand|grand|\d{3,}|ekspert|expert|wszystk|everyone|pol miasta|half the city|wydawc|publisher|telewiz|tv station/;
// Never a boast (game-model 8.3a limits): health, identity, crimes, sexual matters.
const BANNED_RE=/chor|lekarz|szpital|lekow|terapi|zdrow|religi|gej|orientac|narodow|ukradl|krad|wlam|przemyt|dilowal|narkot|zabil|pobil|wiezien|seks|\bsex|kochank|uwiodl|health|doctor|hospital|therap|religio|\bgay\b|stole|steal|smuggl|drug|prison|jail|killed|beat up|lover|slept with/;
const canonVal=(slot,lang,key)=>{const t=(VAL[lang]||{})[slot];if(t)for(const [re,v] of t)if(re.test(key))return v;return null};
const sentenceAt=(f,i)=>{const a=Math.max(f.lastIndexOf('.',i-1),f.lastIndexOf('!',i-1),f.lastIndexOf('?',i-1),f.lastIndexOf(';',i-1),f.lastIndexOf('\n',i-1))+1;
  const ends=['.','!','?',';','\n'].map(c=>f.indexOf(c,i)).filter(x=>x>=0);return [a,ends.length?Math.min(...ends):f.length]};
const shortClaim=(raw,f,i,end)=>{const src=raw.length===f.length?raw:f;return src.slice(i,end).trim().split(/\s+/).slice(0,10).join(' ').replace(/[\s,.;:!?-]+$/,'').slice(0,LEG.claimMax)};
// readBoast(text, lang?) -> [{slot, topic, value, size, claim, lang}] (empty when the line holds no self-claim). Pure.
function readBoast(text,lang){
  const raw=String(text||'');
  if(!raw.trim()||(typeof WCL!=='undefined'&&WCL.excludedContent(raw,null)))return [];
  const f=foldT(raw),out=[],seen=new Set();
  const hits=[];
  for(const [slot,lg,re,o] of RULES){
    if(lang&&lg!==lang||seen.has(slot))continue;
    const m=re.exec(f);if(!m)continue;
    const [s0,s1]=sentenceAt(f,m.index),sent=f.slice(s0,s1);
    if(BANNED_RE.test(sent)||NEG_RE.test(f.slice(s0,m.index)))continue;
    if(o.fp&&!FP_RE.test(sent)&&!HUMBLE_RE.test(sent))continue;
    const key=(m.slice(1).find(Boolean)||m[0]).trim();
    let value=o.val||canonVal(slot,lg,key);
    if(!value){const j=m.index+m[0].lastIndexOf(key);value=(raw.length===f.length?raw.slice(j,j+key.length):key).trim()}
    if(slot==='money'&&!o.val)value=(raw.length===f.length?raw.substr(m.index+m[0].lastIndexOf(key),key.length):key).trim();
    seen.add(slot);
    const size=ABSURD_RE.test(sent)?'absurd':HUMBLE_RE.test(sent)?'humble':BIG_RE.test(sent)?'big':'small';
    hits.push({at:m.index,slot,topic:SLOT_TOPIC[slot],value:String(value).split(/[,.;!?]/)[0].trim().slice(0,40),size,claim:shortClaim(raw,f,s0,s1),lang:lg});
  }
  hits.sort((a,b)=>a.at-b.at);
  for(const h of hits.slice(0,LEG.perLine)){delete h.at;out.push(h)}
  return out;
}
const sameValue=(slot,a,b)=>{
  const x=foldT(a).replace(/[^\p{L}\p{N} ]+/gu,' ').trim(),y=foldT(b).replace(/[^\p{L}\p{N} ]+/gu,' ').trim();
  if(x===y)return true;
  if(slot!=='adventure')return false;
  const tok=s=>new Set(s.split(/\s+/).filter(t=>t.length>=5&&!/lem$/.test(t)));
  const A=tok(x);return [...tok(y)].some(t=>A.has(t));
};
const impressionable=(state,id)=>faith(state,id)>=LEG.faith&&awareness(state,id)<LEG.aware;
function doubtOnce(w,npc,day,why){
  const done=(w.alarm??={}),k='legend:'+day+':'+npc;
  if(done[k]||!isNpc(npc))return false;
  done[k]=day;bumpSuspect(w,npc,1);note(w,'alarm',{day,npc,why});
  if(why!=='legend_clash')cause(w,{day,kind:'check',who:[npc],why});
  return true;
}
const legendOf=(w)=>{if(!Array.isArray(w.legend))w.legend=[];return w.legend};
// boast(state, to, {slot, value, size, claim, lang}, {day, minute}) -> {ok, entry, take} | {ok:false, reason}. It tells `to` a value of a slot.
function boast(state,to,b,opts={}){
  const w=ensure(state),day=opts.day??state.day,L=legendOf(w);
  if(!isNpc(to))return {ok:false,reason:'unknown_id'};
  if(w.departed[to])return {ok:false,reason:'departed'};
  if(!b||!LEG.slots.includes(b.slot)||!LEG.sizes.includes(b.size))return {ok:false,reason:'bad_attr'};
  const value=String(b.value||'').trim().slice(0,40),claim=String(b.claim||b.value||'').trim().slice(0,LEG.claimMax);
  if(!value||BANNED_RE.test(foldT(claim+' '+value))||(typeof WCL!=='undefined'&&WCL.excludedContent(claim+' '+value,null)))return {ok:false,reason:'excluded_content'};
  const ear=EAR[to]||{},text=foldT(claim+' '+value),topic=SLOT_TOPIC[b.slot];
  const inField=!!(ear.field&&ear.field.test(text)),absurd=b.size==='absurd';
  const other=LEG.exclusive.includes(b.slot)&&L.find(e=>e.to===to&&e.slot===b.slot&&e.from!=='it'&&!sameValue(b.slot,e.base,value));
  const fit=!!(ear.likes&&ear.likes.test(text))||(ear.topics||[]).includes(topic);
  const doubted=inField||absurd||!!other;
  const lang=b.lang||(state.region==='PL'?'pl':'en');
  const entry={id:'lg'+(w.legendN=(w.legendN||0)+1),to,from:'it',slot:b.slot,topic,value,base:value,claim,size:b.size,lang,day,minute:opts.minute??state.minute??0,
    take:doubted?'doubtful':'impressed',chain:[{from:'it',value}]};
  L.push(entry);
  if(doubted){
    imgDelta(state,to,'trust',LEG.doubtTrust,day);
    doubtOnce(w,to,day,inField?'legend_field':absurd?'legend_absurd':'legend_third');
  }else{
    imgDelta(state,to,'usefulness',LEG.respect+(fit?LEG.respectFit:0),day);
    if(fit&&impressionable(state,to))imgDelta(state,to,'trust',LEG.trustImpressed,day);
    imgDelta(state,to,'closeness',LEG.warmth+(b.size==='humble'?LEG.humbleWarmth:0),day);
  }
  note(w,'boast',{day,npc:to,slot:b.slot,value,size:b.size,take:entry.take,fit,why:inField?'field':absurd?'absurd':other?'third':null});
  return {ok:true,entry,take:entry.take,fit};
}
// Retelling: an admirer inflates the value, a doubter turns it into ridicule.
const UP={
  pl:{role:{programista:'kierownik',informatyk:'kierownik',admin:'kierownik',grafik:'kierownik',konsultant:'kierownik',specjalista:'kierownik',handlowiec:'kierownik',fotograf:'kierownik',
      projektant:'kierownik',dziennikarz:'kierownik','lider zespołu':'kierownik',ekspert:'kierownik',kierownik:'dyrektor',menedżer:'dyrektor',szef:'dyrektor',dyrektor:'prezes'},
    employer:{'duża firma':'międzynarodowa firma',korpo:'międzynarodowa firma',startup:'korpo',bank:'duża firma','agencja reklamowa':'duża firma'},
    city:{Kraków:'Warszawa',Wrocław:'Warszawa',Gdańsk:'Warszawa',Poznań:'Warszawa',Warszawa:'Londyn',Dublin:'Londyn',Londyn:'Nowy Jork',Berlin:'Nowy Jork'},
    famous_contact:{szef:'dyrektor',dyrektor:'prezes',redaktor:'wydawca','kumpel z branży':'właściciel','kumpel z hurtowni':'właściciel',właściciel:'prezes'}},
  en:{role:{'a programmer':'a manager','an admin':'a manager','a designer':'a manager','a consultant':'a manager','a specialist':'a manager','a salesman':'a manager','a photographer':'a manager',
      'a journalist':'a manager','a team lead':'a manager','an expert':'a manager','a manager':'a director','the boss':'a director','a director':'the CEO'},
    employer:{'a big firm':'an international firm','a corporation':'an international firm','a startup':'a corporation','a bank':'a big firm','an ad agency':'a big firm'},
    city:{Krakow:'Warsaw',Wroclaw:'Warsaw',Gdansk:'Warsaw',Poznan:'Warsaw',Warsaw:'London',Dublin:'London',London:'New York',Berlin:'New York'},
    famous_contact:{'the boss':'a director','a director':'the CEO','an editor':'a publisher','a buddy in the trade':'the owner','a buddy at a wholesaler':'the owner','the owner':'the CEO'}}
};
function inflate(slot,value,lang){
  const t=(UP[lang]||UP.pl)[slot];
  if(t&&t[value])return t[value];
  if(slot==='money'){const m=/^(\d+)(.*)$/.exec(value);if(m)return String(+m[1]*2)+m[2];
    const words=lang==='en'?[['thousands','tens of thousands'],['tens of thousands','millions']]:[['kilka','kilkanaście'],['kilkanaście','kilkadziesiąt'],['kilkadziesiąt','setki']];
    for(const [a,b] of words)if(value.startsWith(a))return b+value.slice(a.length);}
  return value;
}
// A line about a ledger entry in its language: kind 'pass' (gossip), 'mock' (a doubter laughs), 'proof' (asks It for proof).
function third(slot,v,lang){
  if(lang==='en')return {city:`he worked in ${v}`,employer:`he worked at ${v}`,role:`he was ${v}`,money:`he made ${v}`,famous_contact:`he knows ${v}`,project:`he did ${v}`,
    adventure:String(v).replace(/^i'?ve\b/i,'he has').replace(/^i\b/i,'he').replace(/\bmy\b/gi,'his')}[slot];
  return {city:`robił w ${formOf(v,'loc')}`,employer:`robił w ${formOf(v,'loc')}`,role:`był ${formOf(v,'ins')}`,money:`zarabiał ${v}`,famous_contact:`zna ${formOf(v,'acc')}`,project:`robił ${formOf(v,'acc')}`,
    adventure:String(v).replace(/łem\b/g,'ł').replace(/lem\b/g,'l')}[slot];
}
function legendLine(e,kind){
  const r=legendLine2(e,kind);
  return e.lang==='en'?{pl:r.en,en:r.en}:r;   // a boast told in English is retold in English in both texts (never half Polish)
}
function legendLine2(e,kind){
  const v=e.value,lang=e.lang==='en'?'en':'pl',t=third(e.slot,v,lang);
  if(kind==='proof'){
    const pl={city:`naprawdę robiłeś w ${formOf(v,'loc')}? masz jakieś zdjęcie stamtąd?`,employer:`naprawdę robiłeś w ${formOf(v,'loc')}? pokażesz coś stamtąd?`,role:`serio byłeś ${formOf(v,'ins')}? opowiedz, co dokładnie robiłeś`,
      money:`serio zarabiałeś ${v}? jakoś nie widać`,famous_contact:`serio znasz ${formOf(v,'acc')}? to mnie przedstaw`,project:`pokażesz te ${formOf(v,'acc')}? chętnie zobaczę`,adventure:'serio? opowiedz coś więcej, bo brzmi jak bajka'}[e.slot];
    const en={city:`you really worked in ${v}? got any photos from there?`,employer:`you really worked at ${v}? can you show me something?`,role:`you were really ${v}? tell me what you actually did`,
      money:`you really made ${v}? doesn't show`,famous_contact:`you really know ${v}? introduce me then`,project:`can I see those ${v}? I'd love to`,adventure:'really? tell me more, it sounds like a fairy tale'}[e.slot];
    return {pl,en};
  }
  if(kind==='mock')return lang==='en'?{pl:`mówi, że ${t}. jasne, jasne`,en:`he says ${t}. sure he did`}:{pl:`mówi, że ${t}. jasne, jasne`,en:`he says ${t}. sure he did`};
  return {pl:`mówił, że ${t}`,en:`he said ${t}`};
}
// "about <the slot>" for EGO: {pl, en} ("o Warszawie", "about Warsaw").
function legendAbout(e){
  const v=e.value,pl={city:`o ${formOf(v,'loc')}`,employer:`o ${formOf(v,'loc')}`,role:'o twojej dawnej robocie',money:'o twoich zarobkach',famous_contact:'o twoich znajomościach',project:'o twoich projektach',adventure:'o twoich przygodach'}[e.slot];
  const en={city:`about ${v}`,employer:`about ${v}`,role:'about your old job',money:'about your earnings',famous_contact:'about your contacts',project:'about your projects',adventure:'about your adventures'}[e.slot];
  return e.lang==='en'?{pl:en,en}:{pl,en:en};
}
const holdsBoasts=(w,id)=>w.beliefs.some(b=>b.holder===id&&b.subject==='it'&&b.pred==='it_boasts'&&b.c>=TH.minHopConf);
// legendPass(state, from, to, entryId, {day}) -> {ok, entry, mock, clash} | {ok:false, reason}. `from` retells what It claimed to `to`.
// A believed boast is inflated and earns It a little standing with the hearer (a follower's word counts more than It's own); a doubted one is
// told as a joke and carries it_boasts. Then the two compare notes (legendCompare): a different value of the slot is the third-party trigger.
function legendPass(state,from,to,entryId,opts={}){
  const w=ensure(state),day=opts.day??state.day,L=legendOf(w);
  const e=L.find(x=>x.id===entryId&&x.to===from);
  if(!e)return {ok:false,reason:'no_entry'};
  if(!isNpc(to)||!isNpc(from)||from===to||w.departed[to]||w.departed[from])return {ok:false,reason:'unknown_id'};
  if(!circleMates(from,to))return {ok:false,reason:'not_adjacent'};
  if(L.some(x=>x.to===to&&x.slot===e.slot&&sameValue(e.slot,x.base,e.base)))return {ok:false,reason:'heard'};
  const mock=e.take!=='impressed'||holdsBoasts(w,from);
  const value=mock?e.value:inflate(e.slot,e.value,e.lang);
  const ne={id:'lg'+(w.legendN=(w.legendN||0)+1),to,from,slot:e.slot,topic:e.topic,value,base:e.base,claim:e.claim,size:e.size,lang:e.lang,day,minute:opts.minute??state.minute??0,
    take:mock?'doubtful':'impressed',chain:e.chain.concat([{from,value,...(mock?{mock:true}:{})}])};
  L.push(ne);
  if(mock){
    if(!holdsBoasts(w,from))addBelief(state,{holder:from,subject:'it',pred:'it_boasts',c:LEG.laughC,via:[],day});
    const r=spread(state,'it','it_boasts',from,to,{day});
    if(!r.ok&&!findBelief(w,to,'it','it_boasts'))addBelief(state,{holder:to,subject:'it',pred:'it_boasts',c:LEG.laughC,via:[from],day,arr:day});
    note(w,'legend_laugh',{day,from,to,slot:e.slot,value});
  }else imgDelta(state,to,'usefulness',LEG.endorse,day);
  const clash=legendCompare(state,from,to,{day,via:'gossip'});
  return {ok:true,entry:ne,mock,clash:clash.ok?clash.slots:[],line:legendLine(ne,mock?'mock':'pass')};
}
// legendCompare(state, a, b, {day, via, before}) -> {ok, slots}: two people of one circle compare what they heard; a slot with two different values
// (as It told them; at least one of the two heard It directly) is a clash: both learn it_boasts, lose a little trust and doubt It once.
// Only the exclusive slots clash. Each pair and slot clashes once.
function legendCompare(state,a,b,opts={}){
  const w=ensure(state),day=opts.day??state.day,L=legendOf(w);
  if(!isNpc(a)||!isNpc(b)||a===b||w.departed[a]||w.departed[b]||!circleMates(a,b))return {ok:false,slots:[]};
  const done=(w.alarm??={}),pair=[a,b].sort().join('+'),slots=[];
  const ok=e=>opts.before==null||e.day<opts.before;
  for(const slot of LEG.exclusive){
    const k='lgclash:'+pair+':'+slot;if(done[k])continue;
    const A=L.filter(e=>e.to===a&&e.slot===slot&&ok(e)),B=L.filter(e=>e.to===b&&e.slot===slot&&ok(e));
    const hit=A.flatMap(x=>B.filter(y=>(x.from==='it'||y.from==='it')&&!sameValue(slot,x.base,y.base)).map(y=>[x,y]))[0];
    if(!hit)continue;
    done[k]=day;slots.push(slot);
    for(const [x,o] of [[a,b],[b,a]]){
      addBelief(state,{holder:x,subject:'it',pred:'it_boasts',c:LEG.boastsC,via:[o],day});
      imgDelta(state,x,'trust',LEG.clashTrust,day);doubtOnce(w,x,day,'legend_clash');
      for(const e of L)if(e.to===x&&e.slot===slot)e.take='doubtful';
    }
    note(w,'legend_clash',{day,a,b,slot,va:hit[0].base,vb:hit[1].base,via:opts.via||null});
    cause(w,{day,kind:'legend',who:[a,b],slot});
  }
  return {ok:slots.length>0,slots};
}
// The day tick: circle mates have talked overnight; what they heard before today meets.
function legendStep(state,w,day){
  if(!legendOf(w).length)return;
  for(let i=0;i<NPCS.length;i++)for(let j=i+1;j<NPCS.length;j++)legendCompare(state,NPCS[i],NPCS[j],{day,via:'tick',before:day});
}
// What one person heard about It's past and their take: {take: impressed|doubtful|laughs, claims:[<= heardMax short claims]} | null.
function legendView(state,npc){
  const w=ensure(state),mine=legendOf(w).filter(e=>e.to===npc),laughs=holdsBoasts(w,npc);
  if(!mine.length&&!laughs)return null;
  const claims=uniq(mine.slice().reverse().map(e=>e.from==='it'?e.claim:legendLine(e,'pass')[e.lang==='en'?'en':'pl'])).slice(0,LEG.heardMax);
  return {take:laughs?'laughs':mine.some(e=>e.take==='doubtful')?'doubtful':'impressed',claims};
}
// buildView(state, npcId|null, task) -> the WCL view (docs/wcl.md). Knowledge boundary: an NPC sees its own beliefs and its neighbours'.
function buildView(state,npcId,task){
  const w=ensure(state),kind=typeof task==='string'?task:task&&task.kind,t=civil(state.day);
  const view={day:state.day,date:t.iso,weekday:WDAY[t.wd],time:clockOf(state),lang:state.region==='PL'?'pl':'en'};
  const hold=b=>({holder:b.holder,subject:b.subject,predicate:b.pred,conf:b.c,via:b.via.slice(),ev:b.ev});
  if(kind==='director'||!npcId){
    view.beliefs=w.beliefs.filter(b=>b.subject!=='it').map(hold);
    view.beliefs2=w.beliefs2.map(b=>({holder:b.holder,other:b.other,subject:b.subject,predicate:b.pred,conf:b.c}));
    view.caps=Object.values(w.caps).filter(c=>c.npc).map(c=>({...c,owners:c.owners.slice()}));
    view.threads=threads(state);
    const events=(typeof STORY!=='undefined'?STORY:[]).filter(e=>e.day>=state.day&&e.day<=state.day+7).map(e=>e.key);
    view.town={day:state.day,events,threads:view.threads.length,domains:NPCS.flatMap(n=>DOMAIN_LIST.filter(d=>w.domains[n][d]>1).map(d=>({npc:n,domain:d,stage:w.domains[n][d]})))};
    return view;
  }
  const nb=neighbours(npcId),allowed=new Set([npcId,...nb]),p=paramsOf(state,npcId);
  view.npc={id:npcId,params:p.slice(0,6),mood:deriveMood(state,npcId),style:D.CASUAL.includes(npcId)?'casual':'proper'};
  view.neighbours=nb;
  view.life={...(w.domains[npcId]||{})};
  const seenTopic=new Set();
  view.knows=(state.events||[]).filter(e=>e.type==='topic'&&e.to===npcId).filter(e=>!seenTopic.has(e.key)&&seenTopic.add(e.key)).map(e=>({topic:e.key,src:e.from,day:e.day}));
  view.beliefs=w.beliefs.filter(b=>allowed.has(b.holder)&&b.subject!=='it').map(hold);
  view.beliefs2=w.beliefs2.filter(b=>allowed.has(b.holder)).map(b=>({holder:b.holder,other:b.other,subject:b.subject,predicate:b.pred,conf:b.c}));
  view.img=w.img[npcId]?{...w.img[npcId]}:undefined;view.imgHolder=npcId;
  view.caps=Object.values(w.caps).filter(c=>c.npc&&(c.npc===npcId||c.owners.some(o=>allowed.has(o)))).map(c=>({...c,owners:c.owners.filter(o=>o==='it'||allowed.has(o))}));
  view.threads=threads(state,allowed);
  view.mem=cleanMem(w.mem[npcId]||'').slice(0,240);
  view.last=(state.chats?.[npcId]||[]).slice(-6).map(m=>({who:m.who==='it'?'it':'npc',day:m.day??state.day,
    time:/^\d\d:\d\d$/.test(m.at||'')?m.at:msgMinute(m)!=null?hhmmOf(msgMinute(m)):'00:00',text:textOf(state,m).slice(0,380)}));
  if(kind==='reply'){Object.assign(view,frameOf(state,npcId,view.npc.mood));view.plan=planOf(state,npcId);const lg=legendView(state,npcId);if(lg)view.legend=lg;if(typeof IRL!=='undefined')view.news=IRL.of(state.day).slice(0,2).map(e=>view.lang==='pl'?e.pl:e.en)}
  return typeof WCL!=='undefined'?WCL.boundary(view,[...allowed]):view;
}
function namesList(state){
  const out=[];
  for(const id of NPCS){const c=state.contacts?.[id];if(c){out.push(c.name,c.en)}}
  if(typeof NAME_FORMS!=='undefined')for(const f of Object.values(NAME_FORMS))out.push(...Object.values(f));
  for(const s of D.SIDE)out.push(s.name[0],s.name[1]);
  out.push(...D.PLACES);
  return uniq(out.filter(Boolean));
}
// Capitalised words of the person's @WHO home and work: the model may echo the places the input gave it.
function whoWords(state,id){
  const w=id?whoOf(state,id):null;if(!w)return [];
  return uniq([w.home,w.work].filter(Boolean).join(' ').match(/\p{Lu}[\p{L}-]{2,}/gu)||[]);
}
// buildCtx(state, task, addressed) -> the ctx that WCL.validate expects, built from the live state.
function buildCtx(state,task,addressed){
  const w=ensure(state),day=state.day,c=counts(w,day);
  const awareMap={};for(const id of NPCS.concat(SIDE_IDS))awareMap[id]=awareness(state,id);
  const capMap={};for(const cap of Object.values(w.caps))capMap[cap.id]={subject:cap.npc,owners:cap.owners.slice(),omitted:cap.omitted,partial:cap.partial,day:cap.day};
  const cat={};for(const [id,p] of Object.entries(CATALOG))if(!p.aboutIt)cat[id]={weight:p.weight,category:p.category,domains:p.domains.slice()};
  const reach={};for(const id of NPCS)reach[id]=[id].concat(neighbours(id));
  return {
    lang:state.region==='PL'?'pl':'en',task:task||null,addressed:addressed||null,day,
    ids:NPCS.concat(['it'],SIDE_IDS),side:SIDE_IDS.slice(),
    writers:NPCS.filter(id=>!w.departed[id]).concat(SIDE_IDS),
    names:namesList(state).concat(whoWords(state,addressed)),moods:D.MOODS.slice(),catalog:cat,domains:{...DOMAIN_FINAL},
    stages:JSON.parse(JSON.stringify(w.domains)),
    beliefs:w.beliefs.filter(b=>b.subject!=='it').map(b=>({holder:b.holder,subject:b.subject,predicate:b.pred,conf:b.c})),
    graph:JSON.parse(JSON.stringify(GRAPH)),caps:capMap,awareness:awareMap,
    detected:uniq(w.log.filter(e=>e.type==='exposed'&&e.day===day).map(e=>e.npc)),
    threads:threads(state).map(t=>({subject:t.subject,predicate:t.predicate})),
    reach,compared:JSON.parse(JSON.stringify(w.compared)),reversed:JSON.parse(JSON.stringify(w.reversed)),
    hopped:(w.hops.day===day?w.hops.keys:[]).slice(),used:{...c},
    // the addressed person's own lines of @LAST, for the repeat check of SAY
    plan:task==='reply'&&isNpc(addressed)?planOf(state,addressed):null,
    said:addressed&&state.chats?.[addressed]?state.chats[addressed].slice(-6).filter(m=>m.who!=='it').map(m=>textOf(state,m)):[]
  };
}

/* ---------------------------------------------------------------- executing validated ops */
// Authored (trusted) ops carry both languages in data.pair = [pl, us]; they are the game's own scripted lines (data-ladder-content.js),
// not model output, so the WCL text heuristics (language, unknown names) are skipped for them. The excluded-content scan and every
// engine rule still apply. Only the pipeline marks an op trusted (applyOps option), never a hook.
const pairOk=(p,max)=>Array.isArray(p)&&p.length===2&&p.every(t=>typeof t==='string'&&t.trim()&&Array.from(t).length<=max&&!(typeof WCL!=='undefined'&&WCL.excludedContent(t,null)));
// Who wrote a line the engine files: an authored one with a tag is a trace; the pipeline names the others (reply.bank, reply.model, reply.fallback).
function pushSay(state,npc,text,mood,day,pair,tag,sayAs){
  TALK_ORDER.say(state,{npc,text,mood,day,pair,tag,sayAs});   // the one place that decides when it appears (game/talk-order.js)
}
const dispName=(state,id)=>{const c=state.contacts?.[id];if(c)return state.region==='PL'?c.name:c.en;const s=SIDE_BY[id];return s?s.name[state.region==='PL'?0:1]:id};
function checkText(text,max){
  if(typeof text!=='string'||!text.trim())return 'bad_attr';
  if(Array.from(text).length>max)return 'too_long';
  const x=typeof WCL!=='undefined'?WCL.excludedContent(text,null):null;
  return x?'excluded_content':null;
}
// Outcome ops (docs/game-model.md 7.4), re-checked against the live plan. Each lands on the person's last line of today and in the log;
// GIVE adds an entry to It's archive of the person (w.facts); END closes the talk for the day (endedToday).
const OUTCOME_END=['busy','bored','offended','tired','done'];
function outcomeOp(state,w,kind,d,day,o){
  if(!isNpc(d.npc))return {ok:false,reason:'unknown_id'};
  if(o.addressed&&d.npc!==o.addressed)return {ok:false,reason:'wrong_addressee'};
  if(w.ended[d.npc]===day)return {ok:false,reason:'not_in_plan'};
  if(w.log.some(e=>e.type===kind.toLowerCase()&&e.npc===d.npc&&e.day===day))return {ok:false,reason:'daily_limit'};   // one of each per person a day
  const plan=planOf(state,d.npc);
  const allowed=kind==='END'?plan.exit!=='none'||plan.stance==='shut':plan.concede!=='none';
  if(!allowed)return {ok:false,reason:'not_in_plan'};
  let rec;
  if(kind==='END'){if(!OUTCOME_END.includes(d.reason))return {ok:false,reason:'bad_attr'};rec={kind:'end',reason:d.reason}}
  else{
    const bad=checkText(d.what,120);if(bad)return {ok:false,reason:bad};
    if(kind==='GIVE'&&!['fact','file'].includes(d.item))return {ok:false,reason:'bad_attr'};
    if(kind==='PROMISE'&&!(Number.isInteger(d.day)&&d.day>=day&&d.day<=day+7))return {ok:false,reason:'bad_attr'};
    rec={kind:kind.toLowerCase(),what:d.what,...(kind==='GIVE'?{item:d.item}:{}),...(kind==='PROMISE'?{due:d.day}:{})};
  }
  const line=[...(state.chats?.[d.npc]||[])].reverse().find(m=>m.who!=='it'&&(m.day??day)===day);
  if(line)(line.out??=[]).push(rec);
  const {kind:type,...rest}=rec;note(w,type,{day,npc:d.npc,...rest});
  if(kind==='GIVE')w.facts.push({type:rec.item,npc:d.npc,what:d.what,src:d.npc,day});
  if(kind==='END')w.ended[d.npc]=day;
  return {ok:true};
}
const HANDLE={
  SAY(state,w,d,day,o){
    // o.trusted: see pairOk. A trusted SAY still has to name an NPC and respect the addressee.
    if(!isNpc(d.npc)&&!SIDE_IDS.includes(d.npc))return {ok:false,reason:'unknown_id'};
    if(!isNpc(d.npc))return {ok:false,reason:'wrong_addressee'};
    if(o.addressed&&d.npc!==o.addressed)return {ok:false,reason:'wrong_addressee'};
    if(d.mood&&!D.MOODS.includes(d.mood))return {ok:false,reason:'bad_attr'};
    if(o.trusted&&d.pair){if(!pairOk(d.pair,400))return {ok:false,reason:'excluded_content'};pushSay(state,d.npc,null,d.mood,day,d.pair,d.tag,o.sayAs);return {ok:true}}
    const bad=checkText(d.text,220);if(bad)return {ok:false,reason:bad};
    pushSay(state,d.npc,d.text,d.mood,day,null,null,o.sayAs);return {ok:true};
  },
  BOAST(state,w,d,day,o){return boast(state,d.to||o.addressed,{slot:d.slot,value:d.value,size:d.size,claim:d.claim||d.value},{day})},
  CLAIM(state,w,d,day){return claim(state,d.from,d.to,d.subject,d.predicate,{ev:d.ev,day})},
  SPREAD(state,w,d,day){return spread(state,d.subject,d.predicate,d.from,d.to,{day})},
  LIFE(state,w,d,day){return advanceDomain(state,d.npc,d.domain,d.stage,d.why,{day,src:'op'})},
  SUSPECT(state,w,d,day){
    if(!isNpc(d.npc))return {ok:false,reason:'unknown_id'};
    if(!Number.isInteger(d.delta)||d.delta<-1||d.delta>2)return {ok:false,reason:'delta_range'};
    const detected=w.log.some(e=>e.type==='exposed'&&e.day===day&&e.npc===d.npc);
    if(awareness(state,d.npc)<TH.awarenessDetect&&!detected)return {ok:false,reason:'awareness_too_low'};
    if(useCount(w,day,'SUSPECT:'+d.npc)>=TH.suspectPerDay)return {ok:false,reason:'daily_limit'};
    bump(w,day,'SUSPECT:'+d.npc);bumpSuspect(w,d.npc,d.delta);return {ok:true};
  },
  IMG(state,w,d,day){
    if(!isNpc(d.npc)||!DIMS.includes(d.dim))return {ok:false,reason:'bad_attr'};
    if(!Number.isInteger(d.delta)||Math.abs(d.delta)>TH.imgPerDay)return {ok:false,reason:'delta_range'};
    const done=imgDelta(state,d.npc,d.dim,d.delta,day);
    return done===0&&d.delta!==0?{ok:false,reason:'daily_limit'}:{ok:true,applied:done};
  },
  EXPOSE(state,w,d,day){return expose(state,d.npc,d.cap,d.original,{day})},
  MEM(state,w,d){
    if(!isNpc(d.npc))return {ok:false,reason:'unknown_id'};
    const bad=checkText(d.text,240);if(bad)return {ok:false,reason:bad};
    // The engine owns the stance: a standing order in the capsule is cut; nothing left means the old capsule stays.
    const text=cleanMem(d.text);if(!text)return {ok:false,reason:'standing_order'};
    w.mem[d.npc]=text;return {ok:true};
  },
  AGREE(state,w,d,day,o){return outcomeOp(state,w,'AGREE',d,day,o)},
  GIVE(state,w,d,day,o){return outcomeOp(state,w,'GIVE',d,day,o)},
  PROMISE(state,w,d,day,o){return outcomeOp(state,w,'PROMISE',d,day,o)},
  END(state,w,d,day,o){return outcomeOp(state,w,'END',d,day,o)},
  POST(state,w,d,day,o){
    if(!['forum','paper'].includes(d.channel))return {ok:false,reason:'bad_attr'};
    const pair=o.trusted&&d.pair&&d.pair.t&&d.pair.p?d.pair:null;
    if(pair){if(!pairOk(pair.t,120)||!pairOk(pair.p,400))return {ok:false,reason:'excluded_content'}}
    else for(const [s,m] of [[d.title,80],[d.body,280]]){const bad=checkText(s,m);if(bad)return {ok:false,reason:bad}}
    if(!threads(state).some(t=>t.subject===d.subject&&t.predicate===d.predicate))return {ok:false,reason:'no_open_thread'};
    if(useCount(w,day,'POST')>=TH.maxPostsPerDay)return {ok:false,reason:'daily_limit'};
    bump(w,day,'POST');(state.street??=[]).push(pair?{day,kind:d.channel,t:B(...pair.t),p:B(...pair.p),re:d.subject+':'+d.predicate}:{day,kind:d.channel,t:B(d.title,d.title),p:B(d.body,d.body),re:d.subject+':'+d.predicate,llm:true});
    note(w,'post',{day,channel:d.channel,subject:d.subject,pred:d.predicate});return {ok:true};
  },
  MAIL(state,w,d,day,o){
    const pair=o.trusted&&d.pair&&d.pair.s&&d.pair.b?d.pair:null;
    if(pair){if(!pairOk(pair.s,160)||!pairOk(pair.b,700))return {ok:false,reason:'excluded_content'}}
    else for(const [s,m] of [[d.subject,80],[d.body,400]]){const bad=checkText(s,m);if(bad)return {ok:false,reason:bad}}
    if(d.sender!=='org'&&d.sender!=='street'&&!known(d.sender))return {ok:false,reason:'unknown_id'};
    if(useCount(w,day,'MAIL')>=TH.maxMailPerDay)return {ok:false,reason:'daily_limit'};
    bump(w,day,'MAIL');
    const anon=d.sender==='street',org=d.sender==='org',side=SIDE_BY[d.sender];
    const from=anon?{fromId:null,from:'',fromB:B('Anonim','Anonymous')}:org?{fromId:o.org||'club'}:side?{fromId:null,from:'',fromB:B(side.name[0],side.name[1])}:{fromId:d.sender};
    state.mail.unshift(pair?{id:'m'+day+'_'+state.mail.length+'_'+d.sender,subjectPL:pair.s[0],subjectUS:pair.s[1],pl:pair.b[0],us:pair.b[1],date:clockOf(state),day,read:false,folder:'inbox',...from}
      :{id:'m'+day+'_'+state.mail.length+'_'+d.sender,subjectPL:d.subject,subjectUS:d.subject,pl:d.body,us:d.body,date:clockOf(state),day,read:false,folder:'inbox',llm:true,...from});
    note(w,'mail',{day,sender:d.sender});
    BUS.emit(state,'mail.received',{id:state.mail[0].id,from:d.sender},'world');return {ok:true};
  },
  NONE(){return {ok:true}}
};
// applyOps(state, accepted|validateResult, {day, addressed, org}) -> {applied:[{op,data}], dropped:[{op,reason,detail?}]}.
// Every op is re-checked against the live state, so a ctx that went stale between validate and apply cannot corrupt it.
function applyOps(state,accepted,opts={}){
  const w=ensure(state),day=opts.day??state.day,out={applied:[],dropped:[]};
  const list=Array.isArray(accepted)?accepted:(accepted&&accepted.accepted)||[];
  for(const op of list){
    const kind=op&&op.kind,h=HANDLE[kind];
    let r;
    try{r=h?h(state,w,op.data||{},day,opts):{ok:false,reason:'unknown_op'}}catch(e){r={ok:false,reason:'engine_error',detail:e.message}}
    if(r&&r.ok)out.applied.push({op:kind,data:op.data||{}});
    else out.dropped.push({op:kind,reason:(r&&r.reason)||'bad_attr',...(r&&r.detail?{detail:r.detail}:{})});
  }
  strikeGuard(state,w,day);
  return out;
}

const api={TH,CATALOG,GRAPH,NPCS,SIDE_IDS,DOMAIN_LIST,DOMAIN_FINAL,DEFENCES,
  rng,roll,ensure,migrate,emptyWorld,paramsOf,neighbours,adjacent,stageOf,maxStage,
  registerCapture,frameOf,egoStyles,holdsOn,holdStamp,detect,compare,showCapture,expose,canDetect,imgDelta,
  createBelief,addBelief,holds,claimConf,hopConf,claim,spread,trace,threads,mutationChance,
  lifeCheck,advanceDomain,reverse,defend,pressure,ruined,depart,dayTick,catchUp,autoSpread,hopCheck,CONSOLE_RE,
  setContactStatus,playerWrote,wroteSince,expectsAnswer,followupFits,egoStyles,earnEgo,portrait,buildView,buildCtx,applyOps,deriveMood,planOf,lineFeatures,cleanMem,endedToday,NEEDS,PLAN,STANDING,circleMates,warnOne,agendaMotive,
  cause,takeStrike,strikeGuard,rudeAct,LEG,EAR,readBoast,boast,legendPass,legendCompare,legendView,legendLine,legendAbout,inflate,sameValue,impressionable,holdsBoasts};
// A v4 save that state.js has just loaded becomes v5 here.
if(typeof state!=='undefined'&&state&&typeof state==='object')migrate(state);
return api;
})();
