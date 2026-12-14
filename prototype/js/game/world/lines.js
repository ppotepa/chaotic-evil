'use strict';
/* World, the lines of a talk: mood, the clock of a line, where the current talk starts. */
(()=>{
const {ensure,maxStage}=WORLD_KIT;
/* ---------------------------------------------------------------- views for the model */
const WDAY=['sun','mon','tue','wed','thu','fri','sat'];
// not WEEK: that is the week data of data-week.js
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
Object.assign(WORLD_KIT,{WDAY,clockOf,deriveMood,textOf,FRAME_OPEN,FRAME_END,GAP_MIN,hhmmOf,msgMinute,msgAbs,talkStart});
})();
