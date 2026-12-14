'use strict';
/* Aktowka (Briefcase), the first part: the circles, the labels, It's knowledge and the model built from it, and the words of the window. The parts share helpers through BRIEFCASE_KIT; the object Briefcase is assembled in briefcase.js. */
const BRIEFCASE_KIT={};
(()=>{
const D=CATALOG_DATA,CAT=D.CATALOG,GRAPH=D.TOWN_GRAPH,NPCS=D.NPC_IDS;
const STALE_DAYS=4,TOLD_C=55,WRONG_BY=25;
const CIRCLES={club:['marta','ania','piotr','kasia','ewa'],work:['adam','tomek','robert','jacek','boss_elektrobud','hr_bielak','editor_wojcik','constable_nowak'],family:['mother_teresa','father_stefan','neighbour_halina','priest_henryk']};
const CIRCLE_ORDER=['club','work','family','town'];
const circleOf=id=>CIRCLE_ORDER.find(c=>(CIRCLES[c]||[]).includes(id))||'town';
const wordOf=c=>c>=70?'sure':c>=45?'likely':'rumour';
const SRC=['told','heard','seen','informant','stalk'];
const LABELS={slow_on_the_uptake:['wolno kojarzy','slow on the uptake'],idiot:['niezbyt lotny','not very bright'],useless_ruins_things:['psuje robotę','ruins things'],bad_at_his_trade:['słaby w fachu','bad at the trade'],evasive:['wymija odpowiedzi','evasive'],liar:['kłamie','lies'],two_faced:['dwulicowy','two-faced'],flatterer:['podlizuje się','flatterer'],arrogant:['zadziera nosa','arrogant'],gossip:['plotkuje','gossips'],slow_to_repay:['późno oddaje','slow to repay'],shady:['kręci z pieniędzmi','shady with money'],swindler:['oszukuje na pieniądzach','swindles'],took_club_money:['wziął pieniądze klubu','took club money'],stingy:['sknera','stingy'],borrowed_and_kept:['pożyczył i zatrzymał','borrowed and kept'],keeps_others_things:['trzyma cudze rzeczy','keeps others’ things'],thief:['kradnie','steals'],fence:['paser','fence'],looking_for_work:['szuka pracy','looking for work'],was_let_go:['stracił pracę','was let go'],'fired.for_cause':['wyrzucony z pracy','fired for cause'],took_files:['zabrał pliki z pracy','took files'],sold_the_firm:['sprzedał firmę','sold the firm'],likes_a_drink:['lubi wypić','likes a drink'],drinks:['pije','drinks'],drunkard:['pije za dużo','drinks too much'],smokes_weed:['pali trawkę','smokes weed'],gambles_away_money:['przegrywa pieniądze','gambles money away'],flirts:['flirtuje','flirts'],cheats:['zdradza','cheats'],breaks_up_couples:['rozbija pary','breaks up couples'],after_the_money:['leci na pieniądze','after the money'],short_tempered:['wybuchowy','short-tempered'],aggressive:['agresywny','aggressive'],threatened_someone:['komuś groził','threatened someone'],beat_someone_up:['pobił kogoś','beat someone up'],tells_the_boss:['donosi szefowi','tells the boss'],informer:['donosiciel','informer'],sold_the_club:['sprzedał klub','sold the club'],lustration_name:['zapisany w teczce','named in a file'],derelict:['osoba na dnie','derelict'],con_artist:['naciągacz','con artist'],snake:['wąż','snake'],waste_of_time:['strata czasu','waste of time']};
const lang=()=>SETTINGS.get('region')==='PL'?0:1;
const predLabel=(id,l)=>(LABELS[id]||[String(id).replace(/[._]/g,' '),String(id).replace(/[._]/g,' ')])[l==null?lang():l];

/* ------------------------------------------------------------------ It's knowledge */
function facts(state){
  const w=state.world||{},out=new Map();
  const put=f=>{if(!f||!CAT[f.pred]||!f.holder||!f.subject||f.holder===f.subject||f.holder==='it')return;
    const k=f.holder+'|'+f.subject+'|'+f.pred,o=out.get(k);
    if(!o||f.day>o.day||(f.day===o.day&&f.c>o.c))out.set(k,{denied:false,gone:false,hops:1,...f});};
  for(const e of w.log||[])if(e.type==='claim'&&e.from==='it')put({holder:e.to,subject:e.subject,pred:e.pred,c:TOLD_C,src:'told',hops:1,day:e.day??0});
  for(const e of (state.briefcase&&state.briefcase.known)||[])put({...e,src:SRC.includes(e.src)?e.src:'heard',c:Math.max(0,Math.min(100,Math.round(e.c??50)))});
  return [...out.values()].sort((a,b)=>a.day-b.day||(a.holder+a.subject+a.pred<b.holder+b.subject+b.pred?-1:1));
}
const lastChatDay=(state,id)=>Math.max(0,...((state.chats||{})[id]||[]).map(m=>m.day??0));
const hasChat=(state,id)=>((state.chats||{})[id]||[]).length>0;

function stateOf(it,state,ctx){
  const w=state.world||{},dep=w.departed||{};
  if(it.gone||[it.person,it.about].some(x=>x&&dep[x]))return 'orphan';
  if(state.day-it.day>STALE_DAYS||(it.hops||1)>=2||it.denied)return 'stale';
  if(it.kind==='fact'&&ctx.facts.some(g=>g!==it.fact&&g.holder===it.fact.holder&&g.subject===it.fact.subject&&g.pred!==it.fact.pred&&g.day>it.fact.day&&CAT[g.pred].category===CAT[it.fact.pred].category))return 'stale';
  return 'current';
}

function model(state,opts={}){
  const w=state.world||{},dep=w.departed||{},F=facts(state),day=state.day||0;
  const items=[];
  for(const id of NPCS){
    if(!state.contacts||!state.contacts[id])continue;
    items.push({id:'p:'+id,kind:'profile',person:id,about:null,src:'profile',day:lastChatDay(state,id),hops:1});
    if(hasChat(state,id))items.push({id:'c:'+id,kind:'chat',person:id,about:null,src:'chat',day:lastChatDay(state,id),hops:1});
  }
  for(const cap of Object.values(w.caps||{}).sort((a,b)=>a.id<b.id?-1:1))
    if(cap.npc&&(cap.owners||[]).includes('it'))items.push({id:'s:'+cap.id,kind:'capture',person:cap.npc,about:null,src:'capture',day:cap.day??0,hops:1,cap:cap.id});
  for(const f of F)items.push({id:'f:'+f.holder+'|'+f.subject+'|'+f.pred,kind:'fact',person:f.holder,about:f.subject,pred:f.pred,src:f.src,day:f.day,hops:f.hops,c:f.c,denied:f.denied,gone:f.gone,fact:f});
  const ctx={facts:F};
  for(const it of items){it.state=stateOf(it,state,ctx);if(it.kind==='fact')it.word=wordOf(it.c);}
  // nodes: It, the nine, side characters only when It knows something about them
  const ids=new Set(NPCS.filter(id=>state.contacts&&state.contacts[id]));
  for(const f of F){ids.add(f.holder);ids.add(f.subject)}
  for(const it of items)if(it.person)ids.add(it.person);
  const nodes=[{id:'it',kind:'it',circle:'it',departed:false}].concat([...ids].filter(id=>CAT&&(D.NPC_IDS.includes(id)||D.SIDE_IDS.includes(id))).sort((a,b)=>CIRCLE_ORDER.indexOf(circleOf(a))-CIRCLE_ORDER.indexOf(circleOf(b))||(a<b?-1:1)).map(id=>({id,kind:D.NPC_IDS.includes(id)?'npc':'side',circle:circleOf(id),departed:!!dep[id]})));
  const have=new Set(nodes.map(n=>n.id));
  const rel=[];
  for(const a of [...have].sort())for(const b of GRAPH[a]||[])if(a<b&&have.has(b)){
    const ca=circleOf(a),cb=circleOf(b);
    rel.push({a,b,kind:ca==='family'||cb==='family'?'family':ca==='work'&&cb==='work'?'coworkers':'friends'});
  }
  const groups=new Map();
  for(const it of items)if(it.kind==='fact'){const k=it.fact.holder+'>'+it.fact.subject;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(it)}
  const edges=[...groups.entries()].sort((x,y)=>x[0]<y[0]?-1:1).map(([k,list])=>{
    list.sort((p,q)=>q.c-p.c||(p.pred<q.pred?-1:1));const top=list[0];
    return {id:k,from:top.fact.holder,to:top.fact.subject,preds:list.map(i=>({pred:i.pred,c:i.c,word:i.word,src:i.src,state:i.state,day:i.day,hops:i.hops})),
      c:top.c,word:top.word,state:top.state,src:top.src};
  });
  const out={day,nodes,relations:rel,edges,items:items.sort((a,b)=>(a.person<b.person?-1:a.person>b.person?1:0)||b.day-a.day||(a.id<b.id?-1:1)),hints:hints(state,F,items,have,dep)};
  if(opts.truth)out.truth=truthOf(state,F);
  return out;
}

function hints(state,F,items,have,dep){
  const w=state.world||{},out=[],seen=new Set(),live=F.filter(f=>!f.gone&&!dep[f.holder]&&!dep[f.subject]);
  const add=(h,key)=>{if(seen.has(key))return;seen.add(key);out.push(h)};
  const holds=new Set(live.map(f=>f.holder+'|'+f.subject+'|'+f.pred));
  for(const f of live)if(f.c>=45&&(CAT[f.pred].weight>=2))add({kind:'weak',ids:[f.holder,f.subject],pred:f.pred},'w|'+f.holder+'|'+f.subject);
  for(const f of live){
    if(f.pred==='gossip'&&f.c>=45)add({kind:'gossip',ids:[f.subject],pred:'gossip',self:true},'g|'+f.subject);
    if(f.c<45||f.pred==='gossip')continue;
    const n=(GRAPH[f.holder]||[]).find(x=>x!==f.subject&&x!=='it'&&have.has(x)&&!dep[x]&&!holds.has(x+'|'+f.subject+'|'+f.pred));
    if(n)add({kind:'gossip',ids:[f.holder,n],pred:f.pred},'g|'+f.holder);
  }
  const told=F.filter(f=>f.src==='told');
  for(const q of w.log||[])if(q.type==='question'&&told.some(f=>f.holder===q.holder&&f.subject===q.subject&&f.pred===q.pred)&&!dep[q.holder])add({kind:'verify',ids:[q.holder],pred:q.pred},'v|'+q.holder);
  for(const f of F)if(f.checked&&!dep[f.holder])add({kind:'verify',ids:[f.holder],pred:f.pred},'v|'+f.holder);
  const order={weak:0,gossip:1,verify:2};
  return out.sort((a,b)=>order[a.kind]-order[b.kind]||(a.ids.join()<b.ids.join()?-1:1)).filter((h,i,arr)=>arr.slice(0,i).filter(x=>x.kind===h.kind).length<6);
}

function truthOf(state,F){
  const w=state.world||{},dep=w.departed||{},B=(w.beliefs||[]).filter(b=>!dep[b.holder]&&b.c>=30);
  const key=b=>b.holder+'|'+b.subject+'|'+(b.pred);
  const edges=B.map(b=>({from:b.holder,to:b.subject,pred:b.pred,c:b.c,word:wordOf(b.c)})).sort((a,b)=>key(a)<key(b)?-1:1);
  const wrong=[];
  for(const f of F){
    const real=(w.beliefs||[]).find(b=>b.holder===f.holder&&b.subject===f.subject&&b.pred===f.pred);
    if(!real||real.c<30||Math.abs(real.c-f.c)>=WRONG_BY)wrong.push(f.holder+'|'+f.subject+'|'+f.pred);
  }
  return {edges,wrong};
}

// Called by stalking, informants and talks (and tests) when It learns something: who holds which belief about whom.
function learn(state,e){
  if(!e||!CAT[e.pred]||!e.holder||!e.subject||e.holder===e.subject)return null;
  state.briefcase=state.briefcase||{known:[]};
  const rec={holder:e.holder,subject:e.subject,pred:e.pred,c:e.c??55,src:SRC.includes(e.src)?e.src:'heard',hops:e.hops||1,day:e.day??state.day};
  for(const k of ['denied','gone','checked'])if(e[k])rec[k]=true;
  state.briefcase.known.push(rec);
  return rec;
}

/* ------------------------------------------------------------------ text */
const T=L;   // the one two-language helper (state.js)
const STATE_WORD={current:['Aktualny','Up-to-date'],stale:['Wymaga aktualizacji','Needs updating'],orphan:['Sierota','Orphan']};
const CONF_WORD={sure:['pewne','sure'],likely:['chyba','probably'],rumour:['plotka','rumour']};
const SRC_WORD={profile:['Profil','Profile'],chat:['Rozmowa','Conversation'],capture:['Zrzut','Capture'],told:['Powiedziane przez ciebie','Told by you'],heard:['Usłyszane','Heard'],seen:['Zobaczone','Seen'],informant:['Informator','Informant'],stalk:['Stalking','Stalking']};
const KIND_WORD={profile:['Profil','Profile'],chat:['Rozmowa','Conversation'],capture:['Zrzut','Capture']};
const sw=s=>STATE_WORD[s][lang()],cw=w=>CONF_WORD[w][lang()],srcw=s=>(SRC_WORD[s]||SRC_WORD.heard)[lang()];
const CIRCLE_WORD={club:['klub','club'],work:['praca','work'],family:['rodzina','family'],town:['miasto','town']};
const REL_WORD={friends:['znajomi','friends'],family:['rodzina','family'],coworkers:['współpracownicy','coworkers']};
// People are shown with their Polish names in both languages; the player with the name he chose.
const playerName=()=>itName();
function nm(id){
  if(id==='it')return playerName();
  if(state.contacts&&state.contacts[id])return state.contacts[id].name;
  const s=D&&D.SIDE.find(x=>x.id===id);return s?s.name[0]:id;
}
function itemName(it){
  if(it.kind==='fact')return T('Wie o: ','Knows of: ')+nm(it.about)+' — '+predLabel(it.pred);
  return KIND_WORD[it.kind][lang()];
}
function hintText(h){
  const a=nm(h.ids[0]),b=h.ids[1]?nm(h.ids[1]):'',p=h.pred?predLabel(h.pred):'';
  switch(h.kind){
    case 'weak':return T(`Słabe ogniwo: ${a} źle myśli o ${b} (${p}). Tu pęknie łatwiej.`,`Weak link: ${a} thinks badly of ${b} (${p}). It breaks here more easily.`);
    case 'gossip':return h.self?T(`Droga plotki: ${a} plotkuje i poniesie dalej.`,`Gossip path: ${a} gossips and will carry it on.`):T(`Droga plotki: ${a} wie i zna ${b}, który jeszcze nie wie.`,`Gossip path: ${a} knows and is close to ${b}, who does not know yet.`);
    case 'verify':return T(`${a} sprawdzi: pyta, skąd to wiesz.`,`${a} will check: asks how you know.`);
    default:return '';
  }
}
function edgeTip(e){
  const list=e.preds.map(p=>`${predLabel(p.pred)} (${cw(p.word)}; ${srcw(p.src)}${p.hops>=2?', '+T('z drugiej ręki','second-hand'):''})`).join('; ');
  return `${nm(e.from)} → ${nm(e.to)}: ${list}. ${sw(e.state)}.`;
}
// browser API: a headless game has no location
const isDev=()=>typeof location!=='undefined'&&/[?&]dev\b/.test(location.search||'');

Object.assign(BRIEFCASE_KIT,{T,nm,REL_WORD,lang,predLabel,cw,edgeTip,itemName,srcw,sw,model,playerName,D,circleOf,GRAPH,CIRCLE_WORD,hints,hintText,isDev,learn,facts,STALE_DAYS});
})();
