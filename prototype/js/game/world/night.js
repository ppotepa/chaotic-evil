'use strict';
/* World, the night: suspicion of It (the same claim told to many, incompatible claims, warnings, gossip to the side characters), the day tick that runs every rule once, catching up missed days, the offline spreader. */
(()=>{
const {CATALOG,D,DOMAIN_LIST,GRAPH,NPCS,SIDE_IDS,TH,addBelief,advanceDomain,autoReversal,bumpSuspect,cause,counts,depart,ensure,findBelief,hopConf,hopsOf,ignoredStep,lapseStep,isNpc,lifeCheck,neighbours,note,roll,ruined,spread,strikeGuard,threads,uniq}=WORLD_KIT;
const legendStep=(...a)=>WORLD_KIT.legendStep(...a);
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
  const told=w.log.filter(e=>e.type==='claim'&&e.from==='it'&&!e.cooled&&e.day>=day-TH.spamDays&&e.day<=day&&isNpc(e.to));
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
  lapseStep(state,w,day);
  WORLD_KIT.pledgeStep(state,w,day);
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
Object.assign(WORLD_KIT,{circleMates,warnOne,dayTick,catchUp,autoSpread});
})();
