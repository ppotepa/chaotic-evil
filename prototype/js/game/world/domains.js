'use strict';
/* World, life domains and defences: the stages a person takes or loses, reversal, departure, the five defences. */
(()=>{
const {CATALOG,D,DOM,DOMAIN_FINAL,DOMAIN_LIST,STICKY,TH,bump,bumpSuspect,ensure,imgDelta,isNpc,known,maxStage,note,paramsOf,resilience,setContactStatus,trace,trustP,uniq,useCount}=WORLD_KIT;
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
    const p=paramsOf(state,npc),ctx=Object.entries(state.choices||{}).filter(([k,c])=>c.kind==='context'&&ladderSubject(k)===npc).length;
    const defence=(p[2]+p[4])/2+8*ctx,press=pressure(state,npc);
    note(w,'check',{day,npc,level:lvl,defence,pressure:press.pressure});
    if(defence>=press.pressure){reverse(state,npc,'auto',{day});return true}
  }
  return false;
}
const DEFENCES=['conversation','witness','document','public','trace'];
const STRONG={conversation:['money','theft','work'],witness:['character','relationships'],'document':['money','theft','work']};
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
    if(kind==='document')return STRONG['document'].includes(cat)?35:0;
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
Object.assign(WORLD_KIT,{lifeCheck,advanceDomain,ruined,depart,pressure,reverse,autoReversal,DEFENCES,defend});
})();
