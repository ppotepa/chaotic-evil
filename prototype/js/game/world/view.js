'use strict';
/* World, the view built for the model: buildView (the knowledge boundary) and buildCtx (what WCL.validate expects). */
(()=>{
const {CATALOG,D,DOMAIN_FINAL,DOMAIN_LIST,GRAPH,NPCS,SIDE_IDS,WDAY,awareness,cleanMem,clockOf,counts,deriveMood,ensure,frameOf,hhmmOf,isNpc,legendView,msgMinute,namesList,neighbours,paramsOf,planOf,textOf,threads,uniq,whoOf}=WORLD_KIT;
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
    const events=STORY.filter(e=>e.day>=state.day&&e.day<=state.day+7).map(e=>e.key);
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
  if(kind==='reply'){Object.assign(view,frameOf(state,npcId,view.npc.mood));view.plan=planOf(state,npcId);const lg=legendView(state,npcId);if(lg)view.legend=lg;view.news=IRL.of(state.day).slice(0,2).map(e=>view.lang==='pl'?e.pl:e.en)}
  return WCL.boundary(view,[...allowed]);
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
Object.assign(WORLD_KIT,{buildView,buildCtx});
})();
