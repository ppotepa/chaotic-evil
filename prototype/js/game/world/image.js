'use strict';
/* World, It's image: consoling, EGO styles, the labels earned, the end-of-season portrait. */
(()=>{
const {CATALOG,CONSOLE_RE,DOMAIN_LIST,NPCS,TH,ensure,maxStage}=WORLD_KIT;
/* ---------------------------------------------------------------- It's image, EGO styles, portrait */
const heavy=(state,npc)=>{const w=ensure(state);return !!w.departed[npc]||maxStage(state,npc)>=3};
function consoled(state,npc){
  const w=ensure(state),mark=w.marks[npc];
  if(!mark)return false;
  const fold=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\u0142/g,'l').replace(/[\u2019]/g,"'");
  const said=(state.chats?.[npc]||[]).some(m=>m.who==='it'&&(m.day??0)>=mark.day&&CONSOLE_RE.test(fold(m.text??(state.region==='PL'?m.pl:m.us)??'')));
  return said&&w.img[npc].trust>mark.trust;
}
function egoStyles(state){
  const w=ensure(state),out=[];
  const itClaims=npc=>w.log.some(e=>e.type==='claim'&&e.from==='it'&&e.subject===npc);
  // CLEAN HANDS!: a heavy outcome that It started, and no belief that carries it ends at It.
  const clean=NPCS.some(x=>{
    if(!heavy(state,x)||!itClaims(x))return false;
    const why=new Set(w.log.filter(e=>e.type==='life'&&e.npc===x&&e.stage>=2).map(e=>e.why));
    if(!why.size)return false;
    return !w.beliefs.some(b=>b.subject===x&&why.has(b.pred)&&b.c>=TH.minHopConf&&b.via.includes('it'));
  });
  if(clean)out.push('CLEAN HANDS!');
  // WHITE KNIGHT!: It harmed X (claimed something about X), X reached stage 2, It wrote a consoling line afterwards and X's trust rose.
  if(NPCS.some(x=>itClaims(x)&&consoled(state,x)))out.push('WHITE KNIGHT!');
  // DOUBLE AGENT!: a real conflict that It fed on both sides: X holds a belief about Y and Y holds one about X, each of weight >= 2 at conflictConf or more
  // and each with a chain that contains It; both sides still count It as an ally. (A single one-sided claim is not a conflict.)
  const ok=id=>w.img[id].trust>=TH.doubleAgentTrust&&w.img[id].closeness>=TH.doubleAgentCloseness&&!w.departed[id];
  const fed=(x,y)=>w.beliefs.some(b=>b.holder===x&&b.subject===y&&CATALOG[b.pred].weight>=2&&b.c>=TH.conflictConf&&b.via.includes('it'));
  const agent=NPCS.some(x=>NPCS.some(y=>x<y&&ok(x)&&ok(y)&&fed(x,y)&&fed(y,x)));
  if(agent)out.push('DOUBLE AGENT!');
  return out;
}
// Labels that became true since the last call; they are queued once in state.world.ego (the UI pops them).
function earnEgo(state){
  const w=ensure(state),fresh=egoStyles(state).filter(l=>!w.egoDone.includes(l));
  // WRECKED: Marek's domains collapse (two at stage 2 or more) while he is still in town; leaving is RUINED!!.
  if(!w.departed.adam&&!w.egoDone.includes('WRECKED')&&DOMAIN_LIST.filter(d=>w.domains.adam[d]>=2).length>=2)fresh.push('WRECKED');
  for(const l of fresh){w.egoDone.push(l);w.ego.push(l)}
  return fresh;
}
const summaryKey=(state,npc)=>{const w=ensure(state);if(w.departed[npc])return 'departed';const m=maxStage(state,npc);return m>=3?'cut_off':m>=2?'shaken':m>=1?'whispered':'untouched'};
// portrait(state): the end-of-season data, no UI. Per NPC the final image, the key of what happened to them, whether they left.
function portrait(state){
  const w=ensure(state);
  return {day:state.day,styles:egoStyles(state),npcs:NPCS.map(id=>({npc:id,img:{...w.img[id]},summary:summaryKey(state,id),departed:!!w.departed[id],suspect:w.suspect[id],domains:{...w.domains[id]}}))};
}
Object.assign(WORLD_KIT,{egoStyles,earnEgo,portrait});
})();
