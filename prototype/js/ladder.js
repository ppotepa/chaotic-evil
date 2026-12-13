'use strict';
// LADDER_ENGINE_START
// The ladder of ruin. A doubt choice seeds a thread; the town's circles close one
// stage per day. Stages never reach the screen as names or numbers: only their
// diegetic traces (chat, mail, forum, Courier) and the occasional EGO label do.
const LADDER_ORG={adam:'firm',tomek:'firm',kasia:'club',marta:'club',piotr:'club',ania:'club',ewa:'hall',jacek:'club',robert:'club'};
const LADDER_PLACE=new Set(['marta','kasia','jacek','robert','ewa','tomek']);
const LADDER_CASUAL=new Set(['adam','robert','piotr','tomek','jacek']);
const ladderSubject=key=>key==='handover'?'adam':STORY.find(e=>e.key===key)?.focus;
function ensureLadder(){state.ladder??={threads:{},day:-1};state.ladder.threads??={};state.street??=[];return state.ladder}
const ladderStage=id=>Math.max(0,...Object.values(state.ladder?.threads||{}).filter(t=>t.subject===id).map(t=>t.stage));
function ladderFill(pair,ctx){
  const out=[0,1].map(i=>String(pair[i]??'').replace(/\{(n|k|t|town)(?:\.(\w+))?\}/g,(m,w,c)=>{
    if(w==='town')return TOWN.name;
    if(w==='t'){const t=LADDER_TOPIC[ctx.key];return t?(c==='loc'?t.loc:t.nom)[i]:m}
    const id=w==='n'?ctx.n:ctx.k,person=state.contacts[id];
    if(!person)return m;
    return i===0?(NAME_FORMS[id]?.[c||'nom']??person.name):person.en;
  }));
  return B(out[0],out[1]);
}
// Deterministic rotation by subject, stage and episode. c = casual speaker, p = proper speaker.
function ladderPick(list,th,speaker){
  const i=Object.keys(PEOPLE).indexOf(th.subject)+th.stage+STORY.findIndex(e=>e.key===th.key);
  const e=list[((i%list.length)+list.length)%list.length];
  return e.c?(LADDER_CASUAL.has(speaker)?e.c:e.p??e.c):e;
}
function ladderSay(kind,th,from){
  const list=LADDER_LINES[kind];
  if(!list?.length||!state.contacts[from])return;
  state.contacts[from].status='online';
  let line=ladderFill(ladderPick(list,th,from),{n:th.subject,k:from,key:th.key});
  // Casual speakers type without Polish diacritics, including words inserted from topic phrases.
  if(LADDER_CASUAL.has(from))line=B(plainWords(line[0]),line[1]);
  addMessage(from,line,'npc',clock(),{ladder:kind});
}
const ladderAnon={fromId:null,from:'',fromB:B('Anonim','Anonymous')};
function ladderMail(kind,th){
  const list=LADDER_MAIL[kind];
  if(!list?.length)return;
  const e=ladderPick(list,th,th.subject),ctx={n:th.subject,k:th.knowers.at(-1),key:th.key};
  addMail(e.from==='street'?'street':LADDER_ORG[th.subject],ladderFill(e.s,ctx),ladderFill(e.b,ctx),e.from==='street'?ladderAnon:{});
}
function ladderPost(kind,list,th){
  if(!list?.length)return;
  const e=ladderPick(list,th,th.subject),ctx={n:th.subject,key:th.key};
  state.street.push({day:state.day,kind,t:ladderFill(e.t,ctx),p:ladderFill(e.p,ctx)});
}
function townAmbient(){
  const e=TOWN_AMBIENT[Math.floor(state.day/5)%TOWN_AMBIENT.length];
  if(e)addMail(ORGS[e.from]?e.from:'street',ladderFill(e.s,{}),ladderFill(e.b,{}),ORGS[e.from]?{}:ladderAnon);
}
function ladderSeed(e){
  ensureLadder();
  const subject=ladderSubject(e.key),id=subject+':'+e.key;
  if(!subject||state.ladder.threads[id])return;
  state.ladder.threads[id]={subject,key:e.key,stage:1,since:state.day,knowers:e.focus!==subject?[e.focus]:[],reversed:false,busted:false,day0:state.day};
  state.events.push({type:'ladder',subject,key:e.key,stage:1,day:state.day});
}
function ladderHeat(th){
  let h=Object.entries(state.choices).filter(([k,c])=>c.kind==='doubt'&&ladderSubject(k)===th.subject).length;
  h+=state.events.filter(ev=>ev.type==='topic'&&ev.from==='it'&&ev.key===th.key&&ev.to!==th.subject).length;
  for(const m of state.mail){
    if(m.folder!=='sent'||!m.attachment)continue;
    const a=state.archives.find(x=>x.id===m.attachment.id);
    if(a&&a.npc===th.subject&&a.omitted>0)h+=2;
  }
  return h;
}
// A cropped capture of the subject, mailed by It to a sharp-eyed contact, exposes the thread.
function ladderBuster(th){
  for(const m of state.mail){
    if(m.folder!=='sent'||!m.attachment||m.toId===th.subject||!state.contacts[m.toId]||state.contacts[m.toId].params[3]<75)continue;
    const a=state.archives.find(x=>x.id===m.attachment.id);
    if(a&&a.npc===th.subject&&a.omitted>0)return m.toId;
  }
}
function ladderKnowers(th,heat){
  const add=id=>{if(id&&id!=='it'&&id!==th.subject&&state.contacts[id]&&!th.knowers.includes(id))th.knowers.push(id)};
  for(const ev of state.events)if(ev.type==='topic'&&ev.key===th.key)add(ev.to);
  // Someone must hear first; afterwards the rumour moves on its own along SPREAD.
  if(th.stage>=2||(!th.knowers.length&&state.day>th.day0)){
    const every=heat>=2?1:3;
    if(!th.knowers.length||state.day-(th.spread??th.day0)>=every){
      const next=(SPREAD[th.subject]||[]).find(id=>id!==th.subject&&!th.knowers.includes(id));
      if(next){add(next);th.spread=state.day}
    }
  }
}
function ladderEnter(th,stage){
  const first=!state.events.some(ev=>ev.type==='ladder'&&ev.subject===th.subject&&ev.stage===stage&&!ev.outcome);
  th.stage=stage;th.since=state.day;
  state.events.push({type:'ladder',subject:th.subject,key:th.key,stage,day:state.day});
  const kn=th.knowers,sub=th.subject,pick=list=>list?.length?list[(Object.keys(PEOPLE).indexOf(sub)+stage)%list.length]:null;
  if(stage===2)ladderSay('whisper',th,kn[0]);
  else if(stage===3)ladderSay('gossip',th,kn.at(-1));
  else if(stage===4){ladderSay('talked',th,kn.find(k=>LADDER_PLACE.has(k)));state.ladderEgo='CHAIN REACTION!'}
  else if(stage===5)ladderSay('rift',th,sub);
  else if(stage===6)ladderMail('doubted',th);
  else if(stage===7)ladderSay('confront',th,sub);
  else if(stage===8&&first){ladderSay('cutoff',th,kn[(Object.keys(PEOPLE).indexOf(sub)+th.day0)%kn.length]);const d=pick(LADDER_DESC.cutoff);if(d)state.contacts[sub].desc=[...d]}
  else if(stage===9&&first)ladderMail('cornered',th);
  else if(stage===10&&first){ladderPost('forum',LADDER_STREET.forum,th);ladderPost('paper',LADDER_STREET.paper,th);ladderMail('street',th)}
  else if(stage===11&&first){ladderSay('ruined',th,sub);ladderPost('forum',LADDER_STREET.ruinedForum,th);const d=pick(LADDER_DESC.ruined);if(d)state.contacts[sub].desc=[...d];state.ladderEgo='RUINED!!'}
}
function ladderReverse(th,outcome,from,kind,label){
  th.reversed=true;th.busted=outcome==='busted';th.stage=3;th.since=state.day;
  state.events.push({type:'ladder',subject:th.subject,key:th.key,stage:3,day:state.day,outcome});
  ladderSay(kind,th,from);state.ladderEgo=label;
}
function ladderResolve(th,heat){
  const p=state.contacts[th.subject].params;
  const context=Object.entries(state.choices).filter(([k,c])=>c.kind==='context'&&ladderSubject(k)===th.subject).length;
  const defence=(p[2]+p[4])/2+8*context,pressure=55+10*heat,buster=ladderBuster(th);
  if(buster)ladderReverse(th,'busted',buster,'busted','BUSTED!');
  else if(defence>=pressure)ladderReverse(th,'reversal',th.subject,'reversal','BACKFIRE!');
  else ladderEnter(th,8);
}
// Once a day, after the Overmind. A thread climbs at most one stage per call.
function advanceLadder(){
  const ladder=ensureLadder();
  if(ladder.day===state.day)return;
  ladder.day=state.day;
  for(const th of Object.values(ladder.threads)){
    if(th.reversed)continue;
    const heat=ladderHeat(th);
    ladderKnowers(th,heat);
    const n=th.knowers.length,d=state.day-th.since,s=th.stage;
    if(s===1){if(n>=1)ladderEnter(th,2)}
    else if(s===2){if(n>=2)ladderEnter(th,3)}
    else if(s===3){if(n>=3&&th.knowers.some(k=>LADDER_PLACE.has(k)))ladderEnter(th,4)}
    else if(s===4){if(d>=2&&heat>=2)ladderEnter(th,5)}
    else if(s===5){if(n>=4)ladderEnter(th,6)}
    else if(s===6){if(d>=1)ladderEnter(th,7)}
    else if(s===7){if(d>=1)ladderResolve(th,heat)}
    else if(s===8){if(d>=2)ladderEnter(th,9)}
    else if(s===9){if(d>=2)ladderEnter(th,10)}
    else if(s===10){if(d>=3&&heat>=3)ladderEnter(th,11)}
  }
  // Cut-off and ruined people stay away or offline, whatever the daily roll said.
  for(const id of Object.keys(state.contacts)){
    const s=ladderStage(id);
    if(s>=11)state.contacts[id].status='offline';
    else if(s>=8)state.contacts[id].status='away';
  }
}
function ladderEpilogue(){
  ensureLadder();
  const gone=Object.keys(state.contacts).filter(id=>ladderStage(id)>=11);
  gone.forEach((id,i)=>{
    const line=ladderFill(LADDER_EPILOGUE[i%LADDER_EPILOGUE.length],{n:id,key:''}),from=['marta','jacek','ewa'].find(x=>!gone.includes(x));
    if(from)addMessage(from,line,'npc',clock(),{ladder:'epilogue'});else addMail('club',B('Piksel','Pixel'),line);
  });
}
const ladderRuined=()=>Object.keys(state.contacts).some(id=>ladderStage(id)>=11);
// LADDER_ENGINE_END
