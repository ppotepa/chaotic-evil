'use strict';
/* World, the reply of a person for the model: the frame of a talk (who, where now, the channel, who opened it, the gap), @PEOPLE, and the plan (@PLAN, docs/dialogue-review.md 3.1 and 3.3): how the person meets It, line features, memory capsules. */
(()=>{
const {CONSOLE_RE,D,FRAME_END,FRAME_OPEN,NPCS,clamp,clockOf,deriveMood,ensure,hhmmOf,ignoredView,initImg,last,lateOf,lateSettle,msgAbs,msgMinute,paramsOf,pressure,rng,talkStart,textOf,uniq}=WORLD_KIT;
// The motive of a week event (data-week.js) that delivered this message: by its id, else by day, sender and text.
function motiveOf(npcId,m,state){
  const wk=WEEK&&Array.isArray(WEEK.events)?WEEK.events:[];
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
  const p=PEOPLE[id]||state.contacts?.[id];if(!p)return null;
  const li=state.region==='PL'?0:1,pick=x=>Array.isArray(x)?x[li]:x;
  return {name:li?p.en:p.name,age:Number.isFinite(p.age)?p.age:null,home:pick(p.home)||null,work:pick(p.work)||null,knowsIt:pick(p.knowsIt)||null,itName:state.playerName||null};
}
// Where the person is now, from the presence routine: a held or recently active status wins over the routine.
// Places: home.pc (online), home.away (away), bed (offline from 23:00), work or out (offline, back online later today on a weekday
// or at the weekend), home (anything else, and whenever presence is unknown). Energy: by the hour, lower on a shift week or when down.
const OPEN_MIN=900;   // the play window opens at 15:00; earlier minutes belong to the night of the day before
function nowOf(state,id,mood){
  const P=PRESENCE,min=state.minute,day=state.day;
  const wd=civil(day).wd,weekend=wd===0||wd===6;
  let e=min<19*60?2:min<22*60+30?1:0;
  if(P&&P.ROUTINE?.[id]?.shift&&!weekend&&Math.floor(day/7)%2===0)e--;
  if(mood==='down')e--;
  const energy=['low','mid','high'][Math.max(0,Math.min(2,e))];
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
  const later=P.backAt(state,id)!=null;
  const at=s==='online'?'home.pc':s==='away'?'home.away':min>=23*60?'bed':later?(weekend?'out':'work'):'home';
  const rg=SCHEDULE.today(id,state).slice(0,2),at2=min<OPEN_MIN?min+1440:min,cur=rg.find(x=>at2>=x.from&&at2<x.to),left=cur&&cur.to-at2<45?cur.to-at2:null;
  const out={at,since:hhmmOf(since),until:hhmmOf(until),energy};
  if(rg.length)out.hours=rg.map(x=>hhmmOf(x.from)+'-'+hhmmOf(x.to)).join(',');
  if(left!=null)out.left=left;
  return out;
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
    if(op.say)f.open.say=op.say;   // the bank line the opener replaces: the news to voice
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
// planOf(state, npc) -> {stance, concede, want, steps, exit, late?}. late:'stale' when It answers after the fact (lateOf; docs/time-model.md 7a). The current talk is the chat since the last break (talkStart);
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
  const c=state.contacts?.[npc],own=uniq([c&&c.name,c&&c.en,...Object.values(NAME_FORMS[npc]||{})].filter(Boolean).map(foldT));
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
  const out={stance,concede:CONCEDE[concede],want:need.want,steps,exit};
  if(lateOf(state,npc).stale)out.late='stale';
  return out;
}
// A model reply was added: the remark the plan asked for (late:stale) counts as said, read on the chat as it stood before the line (the bank marks its own).
BUS.on('line.added',(e,st)=>{
  const d=e.data||{};if(d.who!=='npc'||e.source!=='reply.model'||!NPCS.includes(d.chat))return;
  const msgs=st.chats?.[d.chat]||[],i=msgs.findIndex(m=>m.id===d.id);if(i<0)return;
  const r=lateOf(st,d.chat,msgs.slice(0,i));if(r.stale)lateSettle(st,d.chat,r);
});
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
function namesList(state){
  const out=[];
  for(const id of NPCS){const c=state.contacts?.[id];if(c){out.push(c.name,c.en)}}
  for(const f of Object.values(NAME_FORMS))out.push(...Object.values(f));
  for(const s of D.SIDE)out.push(s.name[0],s.name[1]);
  out.push(...D.PLACES);
  return uniq(out.filter(Boolean));
}
Object.assign(WORLD_KIT,{agendaMotive,whoOf,frameOf,PLAN,NEEDS,foldT,lineFeatures,planOf,STANDING,cleanMem,endedToday,namesList});
})();
