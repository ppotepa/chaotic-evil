'use strict';
/* The world model (docs/world-model.md), the shared base. Headless and deterministic: pure functions over a `state` object, no DOM, no Date.now, no Math.random. Every roll derives from a seed string (state.world.seed, the day and the facts rolled for). The model only proposes WCL ops; applyOps (game/world/ops.js) re-checks every rule. Globals used (all defined by earlier scripts): CATALOG_DATA, WCL, BASE, DAY, B, NAME_FORMS, STORY, ladderSubject. The parts share internal helpers through WORLD_KIT; the public object WORLD is assembled in game/world/api.js.
 * This file: the catalog constants, the tunable numbers TH, seeded chance, the world record and its migration, the town graph, small counters. */
const WORLD_KIT={};
(()=>{
const registerCapture=(...a)=>WORLD_KIT.registerCapture(...a);
const D=CATALOG_DATA,CATALOG=D.CATALOG,DOM=D.DOMAINS,DOMAIN_FINAL=D.DOMAIN_FINAL,DOMAIN_LIST=Object.keys(DOM);
const NPCS=D.NPC_IDS,SIDE_IDS=D.SIDE_IDS,GRAPH=D.TOWN_GRAPH,DIMS=['trust','clean_hands','usefulness','closeness'];
const SIDE_BY=Object.fromEntries(D.SIDE.map(s=>[s.id,s]));
const STICKY=['work','friends','club'];
// reversal stops at stage 3 here (docs/consequences.md)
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
function imgDelta(state,npc,dim,delta,day){
  const w=ensure(state);day??=state.day;
  if(!isNpc(npc)||!DIMS.includes(dim))return 0;
  const key='IMG:'+npc+':'+dim,room=TH.imgPerDay-useCount(w,day,key);
  const want=clamp(Math.round(delta),-TH.imgPerDay,TH.imgPerDay),sized=Math.sign(want)*Math.min(Math.abs(want),Math.max(0,room));
  const before=w.img[npc][dim];w.img[npc][dim]=clamp(before+sized,0,100);
  const done=w.img[npc][dim]-before;bump(w,day,key,Math.abs(sized));return done;
}
function bumpSuspect(w,npc,delta){if(!isNpc(npc))return 0;w.suspect[npc]=clamp((w.suspect[npc]||0)+delta,0,TH.suspectMax);return w.suspect[npc]}
Object.assign(WORLD_KIT,{D,CATALOG,DOM,DOMAIN_FINAL,DOMAIN_LIST,NPCS,SIDE_IDS,GRAPH,DIMS,SIDE_BY,STICKY,EVIDENCE_FAMILIES,CONSOLE_RE,TH,clamp,uniq,last,isNpc,known,rng,roll,emptyWorld,paramsOf,faith,trustP,integrity,awareness,resilience,initImg,ensure,migrate,setContactStatus,note,counts,useCount,bump,hopsOf,adjacent,neighbours,stageOf,maxStage,imgDelta,bumpSuspect});
})();
