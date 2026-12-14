'use strict';
/* World, what It promised: a line of the player that pledges something (I will come, I will put in a word, I will let you know, I will sort it),
   kept in w.pledges [{id, to, kind, pl, en, day, minute, due, state}] with state open | kept. EGO's list of matters shows them (kind 'promise').
   A `tell` pledge is kept only by an explicit update attached to that exact matter.
   `come` stays open until the meeting: nothing in the game records yet that It came. `word` and `fix` are kept only by keptPledge, which nothing calls yet. */
(()=>{
const CAP=40,DAY=1440;
const fold=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ł/g,'l').replace(/[’']ll\b/g,' will').replace(/[’']/g,'');
// The rule table over the folded text, Polish and English.
const RULES=[
  ['come',/\b(wpadne|przyjde|bede tam|i will come|i will be there|count me in)\b/],
  ['word',/\b(szepne (?:ci |za toba |o tobie )?slowko|szepnac slowko|powiem o tobie|wspomne o tobie|put in a (?:good )?word|mention you to)\b/],
  ['tell',/\b(dam (?:ci )?znac|odezwe sie|napisze (?:ci )?jak|let you know|ping you|get back to you)\b/],
  ['fix',/\b(zalatwie|ogarne to|zorganizuje|i will sort it|i will arrange|get you an?)\b/]
];
// pledgeIn(text) -> null or {kind}
function pledgeIn(text){const x=fold(text);for(const [kind,re] of RULES)if(re.test(x))return {kind};return null}
const listOf=state=>{const w=state.world||(state.world={});return Array.isArray(w.pledges)?w.pledges:(w.pledges=[])};
const textsOf=line=>{
  if(line&&(line.pl!=null||line.en!=null||line.us!=null||line.text!=null)){const pl=line.pl??line.text??line.en??line.us??'',en=line.en??line.us??line.text??line.pl??'';return {pl:String(pl),en:String(en)}}
  return {pl:String(line||''),en:String(line||'')};
};
// The open pledge of that person and kind becomes kept.
function keptPledge(state,npc,kind){
  const p=listOf(state).find(x=>x&&x.to===npc&&x.kind===kind&&x.state==='open');
  if(!p)return false;
  return markKept(state,p);
}
function markKept(state,p){p.state='kept';p.keptDay=state.day??0;p.keptMinute=state.minute??0;return true}
// The player's line to `npc` (a string or {pl,en,text,matterId}): a pledge starts open; only an explicit update keeps its exact `tell` matter.
function notePledge(state,npc,line){
  if(!state||!npc)return null;
  const {pl,en}=textsOf(line),t=pl||en,hit=pledgeIn(pl)||pledgeIn(en);
  if(!hit){
    const matterId=line&&typeof line==='object'?String(line.matterId||''):'';
    const prefix='m:pledge:';
    if(matterId.startsWith(prefix)){
      const id=matterId.slice(prefix.length),p=listOf(state).find(x=>x&&x.id===id&&x.to===npc&&x.kind==='tell'&&x.state==='open');
      if(p)markKept(state,p);
    }
    return null;
  }
  const list=listOf(state);
  if(list.some(x=>x&&x.to===npc&&x.kind===hit.kind&&x.state==='open'))return null;
  const day=state.day??0,minute=state.minute??0;
  let due=(day+1)*DAY+60;
  if(hit.kind==='come'){const f=CLOCK.finaleAt();due=f.day*DAY+f.minute}
  const base='p'+day+'_'+minute+'_'+npc+'_'+hit.kind;
  let id=base,n=1;while(list.some(x=>x&&x.id===id))id=base+'_'+(++n);
  const p={id,to:npc,kind:hit.kind,pl,en,day,minute,due,state:'open'};
  list.push(p);
  while(list.length>CAP){
    const oldKept=list.findIndex(x=>x&&(x.state==='kept'||x.kept===true));
    list.splice(oldKept<0?0:oldKept,1);
  }
  return p;
}
const pledgesOf=state=>{const l=state&&state.world&&state.world.pledges;return Array.isArray(l)?l:[]};
/* A broken promise (tell, word, fix; never come): once past due and not kept, it costs trust once (BROKEN_TRUST), and the person sends one reminder
   that evening, from the first minute from 16:00 they are online, at most one a person a week, none on the day of the meeting, none from someone who left. */
const BROKEN_TRUST=-2,FORMAL=new Set(['marta','kasia','ewa']);
const REMIND={casual:{
  tell:[['miales dac znac. i co?','you were going to let me know. well?'],['no i? miales dac znac','so? you were going to let me know'],['czekam az dasz znac. cos wiesz?','still waiting for you to let me know. any news?']],
  word:[['mowiles, ze szepniesz slowko. cos z tego wyszlo?','you said you would put in a word. anything come of it?'],['i jak z tym slowkiem? szepnales?','so, that word? did you put it in?'],['miales szepnac slowko. nic?','you were going to put in a word. nothing?']],
  fix:[['miales to zalatwic. dalej czekam','you were going to sort it. still waiting'],['i co z tym zalatwieniem? dalej nic','so what about sorting it? still nothing'],['dalej czekam, az to ogarniesz','still waiting for you to sort it']]},
 formal:{
  tell:[['Miałeś dać znać. I co?','You were going to let me know. Well?'],['Wciąż czekam na wiadomość od ciebie.','I am still waiting to hear from you.'],['Obiecałeś dać znać. Wiesz już coś?','You promised to let me know. Do you know anything yet?']],
  word:[['Mówiłeś, że szepniesz słówko. Coś z tego wyszło?','You said you would put in a word. Did anything come of it?'],['Czy udało ci się szepnąć to słówko?','Did you manage to put in that word?'],['Miałeś za mną wspomnieć. Rozmawiałeś z kimś?','You were going to mention me. Did you talk to anyone?']],
  fix:[['Miałeś to załatwić. Wciąż czekam.','You were going to sort it. I am still waiting.'],['Czy sprawa jest już załatwiona?','Is the matter sorted yet?'],['Obiecałeś to załatwić. Daj znać, na czym stoimy.','You promised to sort it. Let me know where we stand.']]}};
function pledgeStep(state,w,day){
  const list=pledgesOf(state);if(!list.length)return;
  const {imgDelta,roll}=WORLD_KIT,from=day*DAY+16*60,fin=CLOCK.finaleAt().day,sent=(w.pledgeReminds??={});
  for(const p of list){
    if(!p||p.kind==='come'||p.state==='kept'||p.kept===true||!Number.isFinite(p.due)||p.due>from)continue;
    const npc=p.to;
    if(!npc||(w.departed&&w.departed[npc]))continue;
    if(!p.broken){p.broken=true;if(BROKEN_TRUST)imgDelta(state,npc,'trust',BROKEN_TRUST,day)}
    if(p.reminded||day>=fin)continue;
    const days=sent[npc]||[];
    if(days.some(d=>day-d<7))continue;
    const on=PRESENCE.onlineFrom(state,npc,from);
    if(on==null||on>=(day+1)*DAY)continue;
    const v=REMIND[FORMAL.has(npc)?'formal':'casual'][p.kind],txt=v[Math.floor(roll(state,day,npc,'pledge',p.kind)*v.length)%v.length];
    const ev=CLOCK.schedule(state,{id:'pl'+day+'_'+npc,day,minute:on-day*DAY,kind:'chat',from:npc,to:'it',pl:txt[0],en:txt[1],motive:npc+' was promised something and It did not keep it'});
    if(ev){p.reminded=true;sent[npc]=[...days,day]}
  }
}
Object.assign(WORLD_KIT,{pledgeIn,notePledge,keptPledge,pledgesOf,pledgeStep});
})();
