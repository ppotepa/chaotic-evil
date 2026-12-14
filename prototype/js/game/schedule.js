'use strict';
// SCHEDULE: when a person is usually at the computer, read from the routine table of presence.js without the daily jitter (docs/messenger-presence.md).
// Pure and deterministic; the profile prints `line`. The play window runs 15:00-01:00 (minutes 900 to 1500). Headless.
const SCHEDULE=(()=>{
const OPEN=900,CLOSE=1500;
const slotsOf=(id,kind)=>{const r=PRESENCE.ROUTINE[id];if(!r)return [[0,'online']];return kind==='we'?r.we:kind==='shift'?(r.shift||r.wd):r.wd};
// Online ranges inside the play window for kind 'wd' | 'we' | 'shift': [{from,to}] in minutes; `to` is 1500 when the last slot is online.
function ranges(id,kind){
  const sl=slotsOf(id,kind),out=[];
  sl.forEach(([from,st],i)=>{
    if(st!=='online')return;
    const to=i+1<sl.length?sl[i+1][0]:CLOSE,a=Math.max(from,OPEN),b=Math.min(to,CLOSE);
    if(b<=a)return;
    const last=out.at(-1);
    if(last&&last.to===a)last.to=b;else out.push({from:a,to:b});
  });
  return out;
}
// Which of the three applies on a game day (day 0 is a Friday; evening-shift weeks are the even ones).
function kindOf(id,day){
  const wd=civil(day).wd;
  if(wd===0||wd===6)return 'we';
  const r=PRESENCE.ROUTINE[id];
  return r&&r.shift&&Math.floor(day/7)%2===0?'shift':'wd';
}
function text(list,lang){
  if(!list.length)return lang==='en'?'rarely':'rzadko';
  if(list.length===1&&list[0].from===OPEN&&list[0].to===CLOSE)return lang==='en'?'all evening':'cały wieczór';
  return list.map(r=>hhmm(r.from)+'–'+hhmm(r.to)).join(', ');
}
// One short profile line: {pl,en}. The weekday part follows the current week (shift weeks use the shift ranges).
function line(id,state){
  const day=state&&state.day||0,r=PRESENCE.ROUTINE[id];
  const wk=r&&r.shift&&Math.floor(day/7)%2===0?'shift':'wd',a=ranges(id,wk),b=ranges(id,'we');
  return {pl:'w tygodniu '+text(a,'pl')+' · weekend '+text(b,'pl'),en:'weekdays '+text(a,'en')+' · weekend '+text(b,'en')};
}
// The ranges of the current day.
const today=(id,state)=>ranges(id,kindOf(id,state&&state.day||0));
return {ranges,kindOf,line,today};
})();
