'use strict';
/* World, what It promised: a line of the player that pledges something (I will come, I will put in a word, I will let you know, I will sort it),
   kept in w.pledges [{id, to, kind, pl, en, day, minute, due, state}] with state open | kept. EGO's list of matters shows them (kind 'promise').
   A `tell` pledge is kept by a later line to the same person that is not itself a pledge and has at least 20 characters (the news came).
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
  p.state='kept';p.keptDay=state.day??0;p.keptMinute=state.minute??0;return true;
}
// The player's line to `npc` (a string or {pl,en}): news that keeps a `tell`, and a new pledge when it holds one.
function notePledge(state,npc,line){
  if(!state||!npc)return null;
  const {pl,en}=textsOf(line),t=pl||en,hit=pledgeIn(pl)||pledgeIn(en);
  if(!hit){if(t.trim().length>=20)keptPledge(state,npc,'tell');return null}
  const list=listOf(state);
  if(list.some(x=>x&&x.to===npc&&x.kind===hit.kind&&x.state==='open'))return null;
  const day=state.day??0,minute=state.minute??0;
  let due=(day+1)*DAY+60;
  if(hit.kind==='come'){const f=CLOCK.finaleAt();due=f.day*DAY+f.minute}
  const p={id:'p'+day+'_'+minute+'_'+npc+'_'+hit.kind,to:npc,kind:hit.kind,pl,en,day,minute,due,state:'open'};
  list.push(p);
  if(list.length>CAP)list.splice(0,list.length-CAP);
  return p;
}
const pledgesOf=state=>{const l=state&&state.world&&state.world.pledges;return Array.isArray(l)?l:[]};
Object.assign(WORLD_KIT,{pledgeIn,notePledge,keptPledge,pledgesOf});
})();
