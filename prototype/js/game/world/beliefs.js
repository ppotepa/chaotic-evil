'use strict';
/* World, beliefs and stories: what a person holds about a subject, merging, spreading along the town graph, claims, threads. */
(()=>{
const {CATALOG,D,EVIDENCE_FAMILIES,SIDE_IDS,TH,adjacent,awareness,clamp,ensure,exposedFor,faith,hopsOf,integrity,isNpc,known,last,note,paramsOf,roll,uniq}=WORLD_KIT;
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
Object.assign(WORLD_KIT,{createBelief,findBelief,addBelief,holds,claimConf,hopConf,mutationChance,hopCheck,spread,claim,trace,threads});
})();
