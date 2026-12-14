'use strict';
// NOTICE PLAN: the order, merging and dropping of waiting notices, pure (docs/architecture-review.md 2.3; docs/game-model.md 14b.10).
// The shell (shell/notices.js) keeps the queue and draws; this file only decides what shows now and what waits. Headless.
// The ordering of waiting notices, pure (so a headless test covers it). `list` = [{text,st,rank,who,state,name,t,seq}], t = game minutes, seq = arrival order.
// One notice per person (a newer one replaces the older; a status never replaces a message, the better rank stays). Rank 5 notices older than
// 30 game minutes are dropped, and all of them when two or more higher ranks wait; those left merge into one line. Ordered by rank, then time;
// `free` of them are to be shown now. Returns {show, wait}.
const NOTICE_STALE=30;
function noticeStatusLine(group,lang){
  const en=lang==='en',fem=n=>n.fem!==undefined?n.fem:/a$/.test(n.name||''),names=a=>{const x=a.map(n=>n.name);return x.length<2?x.join(''):x.slice(0,-1).join(', ')+(en?' and ':' i ')+x.at(-1)};
  const states=[...new Set(group.map(n=>n.state))];
  if(states.length===1){
    const s=states[0],all=group.every(fem);
    return names(group)+' '+(en?(s==='online'?'are online':s==='away'?'are away':'went offline'):(s==='online'?(all?'są dostępne':'są dostępni'):s==='away'?'zaraz wracają':(all?'są niedostępne':'są niedostępni')));
  }
  const one=n=>n.name+(en?' '+(n.state==='online'?'online':n.state==='away'?'away':'offline'):': '+(n.state==='online'?(fem(n)?'dostępna':'dostępny'):n.state==='away'?'zaraz wraca':(fem(n)?'niedostępna':'niedostępny')));
  return group.map(one).join(', ');
}
function noticePlan(list,now,o){
  o=o||{};const free=Math.max(0,o.free===undefined?2:o.free);
  const kept=[];
  for(const n of list.filter(n=>!(n.rank===5&&now-n.t>NOTICE_STALE)).slice().sort((a,b)=>a.seq-b.seq)){
    const i=n.who?kept.findIndex(x=>x.who===n.who):-1;
    if(i<0){kept.push(n);continue}
    if(n.rank===5&&kept[i].rank<5)continue;
    kept[i]=Object.assign({},n,{rank:Math.min(n.rank,kept[i].rank)});
  }
  const high=kept.filter(n=>n.rank<5);
  let low=kept.filter(n=>n.rank===5);
  if(high.length>=2)low=[];
  if(low.length>=2&&low.every(n=>n.state)){
    const states=[...new Set(low.map(n=>n.state))];
    low=[{text:noticeStatusLine(low,o.lang),st:states.length===1?states[0]:'info',rank:5,who:null,t:Math.max(...low.map(n=>n.t)),seq:Math.max(...low.map(n=>n.seq)),merged:true}];
  }
  const all=high.concat(low).sort((a,b)=>a.rank-b.rank||a.seq-b.seq);
  return {show:all.slice(0,free),wait:all.slice(free)};
}
