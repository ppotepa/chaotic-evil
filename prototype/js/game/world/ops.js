'use strict';
/* World, executing validated ops: pushSay, the outcome ops, the handler of every op kind, applyOps. */
(()=>{
const {D,DIMS,SIDE_BY,SIDE_IDS,TH,advanceDomain,awareness,boast,bump,bumpSuspect,claim,cleanMem,clockOf,ensure,expose,imgDelta,isNpc,known,note,planOf,spread,strikeGuard,threads,useCount}=WORLD_KIT;
/* ---------------------------------------------------------------- executing validated ops */
// Authored (trusted) ops carry both languages in data.pair = [pl, us]; they are the game's own scripted lines (data-ladder-content.js),
// not model output, so the WCL text heuristics (language, unknown names) are skipped for them. The excluded-content scan and every
// engine rule still apply. Only the pipeline marks an op trusted (applyOps option), never a hook.
const pairOk=(p,max)=>Array.isArray(p)&&p.length===2&&p.every(t=>typeof t==='string'&&t.trim()&&Array.from(t).length<=max&&!WCL.excludedContent(t,null));
// Who wrote a line the engine files: an authored one with a tag is a trace; the pipeline names the others (reply.bank, reply.model, reply.fallback).
function pushSay(state,npc,text,mood,day,pair,tag,sayAs){
  TALK_ORDER.say(state,{npc,text,mood,day,pair,tag,sayAs});   // the one place that decides when it appears (game/talk-order.js)
}
const dispName=(state,id)=>{const c=state.contacts?.[id];if(c)return state.region==='PL'?c.name:c.en;const s=SIDE_BY[id];return s?s.name[state.region==='PL'?0:1]:id};
function checkText(text,max){
  if(typeof text!=='string'||!text.trim())return 'bad_attr';
  if(Array.from(text).length>max)return 'too_long';
  const x=WCL.excludedContent(text,null);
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
Object.assign(WORLD_KIT,{applyOps});
})();
