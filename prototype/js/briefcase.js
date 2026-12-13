'use strict';
/* Aktówka (Briefcase): It's map of the town (docs/briefcase.md).
   model(state, opts) is pure: it builds {nodes, edges, items, hints} from what It knows only: its own claims
   (world.log), captures it owns, chats, and entries added with Briefcase.learn (state.briefcase.known).
   It never reads the town's real beliefs unless opts.truth is set (dev mode, the reckoning later). */
const Briefcase=(()=>{
const D=typeof CATALOG_DATA!=='undefined'?CATALOG_DATA:null,CAT=D?D.CATALOG:{},GRAPH=D?D.TOWN_GRAPH:{},NPCS=D?D.NPC_IDS:[];
const STALE_DAYS=4,TOLD_C=55,WRONG_BY=25;
const CIRCLES={club:['marta','ania','piotr','kasia','ewa'],work:['adam','tomek','robert','jacek','boss_elektrobud','hr_bielak','editor_wojcik','constable_nowak'],family:['mother_teresa','father_stefan','neighbour_halina','priest_henryk']};
const CIRCLE_ORDER=['club','work','family','town'];
const circleOf=id=>CIRCLE_ORDER.find(c=>(CIRCLES[c]||[]).includes(id))||'town';
const wordOf=c=>c>=70?'sure':c>=45?'likely':'rumour';
const SRC=['told','heard','seen','informant','stalk'];
const LABELS={slow_on_the_uptake:['wolno kojarzy','slow on the uptake'],idiot:['niezbyt lotny','not very bright'],useless_ruins_things:['psuje robotę','ruins things'],bad_at_his_trade:['słaby w fachu','bad at the trade'],evasive:['wymija odpowiedzi','evasive'],liar:['kłamie','lies'],two_faced:['dwulicowy','two-faced'],flatterer:['podlizuje się','flatterer'],arrogant:['zadziera nosa','arrogant'],gossip:['plotkuje','gossips'],slow_to_repay:['późno oddaje','slow to repay'],shady:['kręci z pieniędzmi','shady with money'],swindler:['oszukuje na pieniądzach','swindles'],took_club_money:['wziął pieniądze klubu','took club money'],stingy:['sknera','stingy'],borrowed_and_kept:['pożyczył i zatrzymał','borrowed and kept'],keeps_others_things:['trzyma cudze rzeczy','keeps others’ things'],thief:['kradnie','steals'],fence:['paser','fence'],looking_for_work:['szuka pracy','looking for work'],was_let_go:['stracił pracę','was let go'],'fired.for_cause':['wyrzucony z pracy','fired for cause'],took_files:['zabrał pliki z pracy','took files'],sold_the_firm:['sprzedał firmę','sold the firm'],likes_a_drink:['lubi wypić','likes a drink'],drinks:['pije','drinks'],drunkard:['pije za dużo','drinks too much'],smokes_weed:['pali trawkę','smokes weed'],gambles_away_money:['przegrywa pieniądze','gambles money away'],flirts:['flirtuje','flirts'],cheats:['zdradza','cheats'],breaks_up_couples:['rozbija pary','breaks up couples'],after_the_money:['leci na pieniądze','after the money'],short_tempered:['wybuchowy','short-tempered'],aggressive:['agresywny','aggressive'],threatened_someone:['komuś groził','threatened someone'],beat_someone_up:['pobił kogoś','beat someone up'],tells_the_boss:['donosi szefowi','tells the boss'],informer:['donosiciel','informer'],sold_the_club:['sprzedał klub','sold the club'],lustration_name:['zapisany w teczce','named in a file'],derelict:['osoba na dnie','derelict'],con_artist:['naciągacz','con artist'],snake:['wąż','snake'],waste_of_time:['strata czasu','waste of time']};
const lang=()=>typeof state!=='undefined'&&state&&state.region==='PL'?0:1;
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
const T=(pl,en)=>lang()?en:pl;
const STATE_WORD={current:['Aktualny','Up-to-date'],stale:['Wymaga aktualizacji','Needs updating'],orphan:['Sierota','Orphan']};
const CONF_WORD={sure:['pewne','sure'],likely:['chyba','probably'],rumour:['plotka','rumour']};
const SRC_WORD={profile:['Profil','Profile'],chat:['Rozmowa','Conversation'],capture:['Zrzut','Capture'],told:['Powiedziane przez ciebie','Told by you'],heard:['Usłyszane','Heard'],seen:['Zobaczone','Seen'],informant:['Informator','Informant'],stalk:['Stalking','Stalking']};
const KIND_WORD={profile:['Profil','Profile'],chat:['Rozmowa','Conversation'],capture:['Zrzut','Capture']};
const sw=s=>STATE_WORD[s][lang()],cw=w=>CONF_WORD[w][lang()],srcw=s=>(SRC_WORD[s]||SRC_WORD.heard)[lang()];
const CIRCLE_WORD={club:['klub','club'],work:['praca','work'],family:['rodzina','family'],town:['miasto','town']};
const REL_WORD={friends:['znajomi','friends'],family:['rodzina','family'],coworkers:['współpracownicy','coworkers']};
// People are shown with their Polish names in both languages; the player with the name he chose.
const playerName=()=>typeof itName==='function'?itName():'Artur';
function nm(id){
  if(id==='it')return playerName();
  if(typeof state!=='undefined'&&state.contacts&&state.contacts[id])return state.contacts[id].name;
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
const esc2=s=>typeof esc==='function'?esc(s):String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const isDev=()=>typeof location!=='undefined'&&/[?&]dev\b/.test(location.search||'');

/* ------------------------------------------------------------------ window */
const ui={view:'map',sel:null,note:false,truth:false};
const COLOR={sure:'#1f7a3a',likely:'#c07a00',rumour:'#6a7fa0'},DASH={sure:'',likely:'6 3',rumour:'1.5 3'},TRUTH='#8a2be2';
const CIRCLE_FILL={it:'#f4ae22',club:'#cfe7c8',work:'#c8d9f0',family:'#f0d4c8',town:'#e3dfcf'};
function layout(nodes){
  const ring=nodes.filter(n=>n.id!=='it'),pos={it:[260,190]};
  ring.forEach((n,i)=>{const a=-Math.PI/2+i*2*Math.PI/Math.max(1,ring.length);pos[n.id]=[260+Math.cos(a)*205,190+Math.sin(a)*140]});
  return pos;
}
function curve(p,q,bend,r1,r2){
  const dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len;
  const a=[p[0]+ux*r1,p[1]+uy*r1],b=[q[0]-ux*(r2+3),q[1]-uy*(r2+3)];
  const c=[(a[0]+b[0])/2-uy*bend,(a[1]+b[1])/2+ux*bend];
  return {d:`M${a[0].toFixed(1)} ${a[1].toFixed(1)}Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`,mid:[(a[0]+2*c[0]+b[0])/4,(a[1]+2*c[1]+b[1])/4]};
}
function mapSvg(m){
  const pos=layout(m.nodes),R=n=>n.id==='it'?20:14,nodeBy=Object.fromEntries(m.nodes.map(n=>[n.id,n]));
  let s=`<svg class="bc-svg" viewBox="0 0 520 380" role="img" aria-label="${esc2(T('Mapa powiązań','Link map'))}"><defs>${Object.keys(COLOR).map(k=>`<marker id="bcA-${k}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="${COLOR[k]}"/></marker>`).join('')}<marker id="bcA-truth" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="${TRUTH}"/></marker></defs>`;
  for(const r of m.relations){const p=pos[r.a],q=pos[r.b];s+=`<line class="bc-rel" x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" data-tip="${esc2(nm(r.a)+' — '+nm(r.b)+': '+REL_WORD[r.kind][lang()])}"/>`}
  for(const n of m.nodes)if(n.id!=='it')s+=`<line class="bc-spoke" x1="260" y1="190" x2="${pos[n.id][0]}" y2="${pos[n.id][1]}"/>`;
  if(ui.truth&&m.truth)for(const e of m.truth.edges){const c=curve(pos[e.from]||pos.it,pos[e.to]||pos.it,-26,14,14);
    s+=`<path d="${c.d}" class="bc-truth" stroke="${TRUTH}" marker-end="url(#bcA-truth)" data-tip="${esc2('['+T('prawda','truth')+'] '+nm(e.from)+' → '+nm(e.to)+': '+predLabel(e.pred)+' ('+cw(e.word)+')')}"/>`}
  for(const e of m.edges){
    if(!pos[e.from]||!pos[e.to])continue;
    const c=curve(pos[e.from],pos[e.to],22,R(nodeBy[e.from]),R(nodeBy[e.to])),sel=ui.sel&&(e.from===ui.sel||e.to===ui.sel);
    const wrong=ui.truth&&m.truth&&e.preds.some(p=>m.truth.wrong.includes(e.from+'|'+e.to+'|'+p.pred));
    s+=`<g class="bc-edge${e.state!=='current'?' old':''}${sel?' sel':''}${wrong?' wrong':''}" data-tip="${esc2(edgeTip(e))}"><path d="${c.d}" fill="none" stroke="${COLOR[e.word]}" stroke-dasharray="${DASH[e.word]}" marker-end="url(#bcA-${e.word})"/><path d="${c.d}" class="hit"/><text x="${c.mid[0].toFixed(1)}" y="${c.mid[1].toFixed(1)}">${esc2(predLabel(e.preds[0].pred)+(e.preds.length>1?' +'+(e.preds.length-1):''))}</text></g>`;
  }
  for(const n of m.nodes){
    const p=pos[n.id],r=R(n);
    s+=`<g class="bc-node${ui.sel===n.id?' sel':''}${n.departed?' gone':''}" data-bc="node" data-id="${n.id}" tabindex="0"><circle cx="${p[0]}" cy="${p[1]}" r="${r}" fill="${CIRCLE_FILL[n.circle]}"/>${n.departed?`<path d="M${p[0]-6} ${p[1]-6}l12 12m0-12l-12 12"/>`:`<text class="ini" x="${p[0]}" y="${p[1]+4}">${esc2(nm(n.id)[0])}</text>`}<text class="nm" x="${p[0]}" y="${p[1]+r+11}">${esc2(nm(n.id))}</text></g>`;
  }
  const nuP=new Set(m.items.filter(i=>(ui.nu||new Set()).has(i.id)).map(i=>i.person));
  for(const n of m.nodes)if(nuP.has(n.id)&&pos[n.id])s+=`<text class="bc-newmark" x="${pos[n.id][0]+(n.id==='it'?22:16)}" y="${pos[n.id][1]-10}" font-size="9" fill="#b04a00" font-weight="bold">${esc2(T('nowe','new'))}</text>`;
  return s+'</svg>';
}
/* "nowe": what changed since the briefcase was last open (illustration only). A signature per item (id, day, state, confidence word);
   the baseline is the saved set of the previous visit, refreshed when the window was not rendered for a few seconds. */
const sigOf=it=>it.id+'@'+it.day+'/'+it.state+'/'+(it.word||'');
function fresh(m){
  const now=typeof Date!=='undefined'?Date.now():0;
  state.briefcase=state.briefcase||{known:[]};
  if(!ui.baseline||now-(ui.last||0)>3000){ui.baseline=state.briefcase.seen?new Set(state.briefcase.seen):null;state.briefcase.seen=m.items.map(sigOf)}
  ui.last=now;
  const out=new Set();
  if(ui.baseline)for(const it of m.items)if(!ui.baseline.has(sigOf(it)))out.add(it.id);
  return out;
}
const NEW_TAG=()=>`<small class="bc-new" style="color:#b04a00;font-weight:bold"> ${esc2(T('nowe','new'))}</small>`;
function listHtml(m){
  const nu=ui.nu||new Set();
  const rows=m.items.map(it=>`<tr class="${it.state}"><td>${esc2(itemName(it))}${nu.has(it.id)?NEW_TAG():''}</td><td>${esc2(nm(it.person))}</td><td>${esc2(srcw(it.src))}${it.kind==='fact'?' ('+esc2(cw(it.word))+')':''}</td><td>${esc2(sw(it.state))}</td><td>${esc2(dateText(it.day))}</td></tr>`).join('');
  return `<div class="bc-list"><table><thead><tr><th>${T('Nazwa','Name')}</th><th>${T('Osoba','Person')}</th><th>${T('Źródło','Source')}</th><th>${T('Stan','State')}</th><th>${T('Data','Date')}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
/* ------------------------------------------------------------------ the file card (Teczka, director-review 6.4) */
const FEM=['marta','ania','kasia','ewa'];
const fem=id=>FEM.includes(id);
const PF=typeof PEOPLE_FILE!=='undefined'?PEOPLE_FILE:{};
const pick=p=>Array.isArray(p)?p[lang()]:String(p||'');
// "knowsIt" is written about the player in the third person; the card speaks to him.
function toYou(s){
  return lang()?s.replace(/\bit\b/g,'you'):s.replace(/ z nim\b/g,' z tobą').replace(/\b(Poznała|Zna) go\b/g,'$1 cię').replace(/\bmu kiedyś\b/g,'ci kiedyś').replace(/\bPożyczył mu\b/g,'Pożyczył ci');
}
const joinList=a=>a.join(', ');
function imageWords(state,id){
  const im=state.world&&state.world.img&&state.world.img[id];
  if(!im)return T('Dopiero cię poznaje; nic jeszcze o tobie nie sądzi.','Still getting to know you; no opinion of you yet.');
  const he=fem(id);
  const trust=im.trust>=65?T('Ufa ci.','Trusts you.'):im.trust>=45?T('Ufa ci ostrożnie.','Trusts you carefully.'):T('Nie ufa ci.','Does not trust you.');
  const close=im.closeness>=65?T('Czuje się z tobą blisko.','Feels close to you.'):im.closeness>=40?T('Zna cię z rozmów.','Knows you from talking.'):T('Trzyma dystans.','Keeps a distance.');
  const use=im.usefulness>=65?T('Widzi w tobie pomoc.','Sees you as a help.'):im.usefulness<35?T('Nie widzi z ciebie pożytku.','Sees no use in you.'):'';
  const clean=im.clean_hands>=70?T('Uważa cię za uczciwego.','Thinks you are honest.'):im.clean_hands<45?T('Ma wątpliwości co do ciebie.','Has doubts about you.'):'';
  return [trust,close,use,clean].filter(Boolean).join(' ');
}
function holdsLines(state,id,m){
  const w=state.world||{},he=fem(id),out=[];
  const caps=Object.values(w.caps||{}).filter(c=>c.npc===id&&(c.owners||[]).includes('it')).length;
  if(caps)out.push(T(`Zrzuty rozmów: ${caps}`,`Chat captures: ${caps}`));
  const told=(m?m.items:model(state).items).filter(i=>i.kind==='fact'&&i.about===id&&i.src==='told');
  if(told.length){
    const by={};for(const i of told)(by[i.pred]=by[i.pred]||[]).push(nm(i.person));
    out.push(T('Co o '+(he?'niej':'nim')+' powiedziałeś: ','What you told about '+(he?'her':'him')+': ')+Object.entries(by).map(([p,who])=>predLabel(p)+' ('+joinList(who)+')').join('; '));
  }
  return out;
}
// The fields of a person's file: [{k,label,lines}]; empty ones are left out. Pure and read-only; no numbers of hidden stats.
function fileFields(state,id,m){
  const out=[],add=(k,label,lines)=>{lines=(Array.isArray(lines)?lines:[lines]).filter(x=>x&&String(x).trim());if(lines.length)out.push({k,label,lines})};
  const w=state.world||{};
  if(id==='it'){
    const prof=typeof IT_PROFILE!=='undefined'?IT_PROFILE:null,said=(Array.isArray(w.legend)?w.legend:[]).filter(e=>e&&e.from==='it');
    add('who',T('Kim jesteś','Who you are'),playerName());
    add('legend',T('Twoja legenda','Your legend'),prof?pick(prof.about):'');
    const told={};for(const e of said)if(e.to&&typeof e.value==='string'&&e.value&&!/\d/.test(e.value))(told[e.to]=told[e.to]||new Set()).add(e.value);
    const lines=Object.entries(told).map(([to,v])=>nm(to)+': '+joinList([...v]));
    add('told',T('Komu co opowiedziałeś','Who you told what'),lines.length?lines:T('Jeszcze nikomu nie opowiadałeś o sobie.','You have not told anyone about yourself yet.'));
    return out;
  }
  const P=typeof PEOPLE!=='undefined'?PEOPLE[id]:null,f=PF[id]||{},side=D&&D.SIDE.find(x=>x.id===id),he=fem(id);
  if(P){
    const who=[];
    if(P.age)who.push(T(P.age+' lat','age '+P.age)+(P.home?', '+pick(P.home):''));
    if(P.work)who.push(T('Praca: ','Work: ')+pick(P.work));
    if(P.interests&&P.interests.length)who.push(T('Lubi: ','Likes: ')+P.interests.map(pick).join(', '));
    if(P.about)who.push((lang()?'“':'„')+pick(P.about)+'”');
    if(!who.length&&P.role)who.push(pick(P.role));
    add('who',T('Kim jest','Who they are'),who);
    add('knows',T('Skąd się znacie','How you know each other'),P.knowsIt?toYou(pick(P.knowsIt)):'');
  }else if(side){
    add('who',T('Kim jest','Who they are'),nm(id));
  }
  add('want',T('Czego chce','What they want'),f.want?pick(f.want):'');
  const circle=circleOf(id),know=(GRAPH[id]||[]).filter(x=>x!==id&&x!=='it').map(nm);
  add('circle',T('Z kim trzyma','Who they hold with'),[T('Krąg: ','Circle: ')+CIRCLE_WORD[circle][lang()],know.length?T('Zna: ','Knows: ')+joinList(know):'']);
  add('when',T('Kiedy bywa','When they are around'),f.routine?pick(f.routine):'');
  add('style',T('Jak pisze','How they write'),f.style?pick(f.style):'');
  const hold=holdsLines(state,id,m);
  add('holds',T('Co '+(he?'na nią':'na niego')+' masz','What you have on '+(he?'her':'him')),hold.length?hold:T('Na razie nic.','Nothing yet.'));
  add('image',T('Co o tobie myśli','What they think of you'),imageWords(state,id));
  return out;
}
function fileHtml(state,id,m){
  const fields=fileFields(state,id,m),title=id==='it'?T('Twoja teczka: legenda','Your file: the legend'):T('Teczka: ','File: ')+nm(id);
  const items=(m?m.items:[]).filter(i=>i.person===id||i.about===id).filter(i=>(ui.nu||new Set()).has(i.id));
  return `<h4>${esc2(title)}</h4><div class="bc-file" data-file="${esc2(id)}">${fields.map(x=>`<div class="bc-field" data-field="${x.k}"><b>${esc2(x.label)}</b>${x.lines.map(l=>`<p>${esc2(l)}</p>`).join('')}</div>`).join('')}${items.length?`<div class="bc-field"><b>${T('Nowe','New')}</b>${items.map(i=>`<p>${esc2(itemName(i))}${NEW_TAG()}</p>`).join('')}</div>`:''}</div>`;
}
const dateText=d=>typeof dateAt==='function'?dateAt(d):T('dzień ','day ')+d;
function sideHtml(m){
  const sel=ui.sel&&m.nodes.find(n=>n.id===ui.sel);
  let s='';
  // "Gdzie uderzyć" only when there is something to act on
  if(m.hints.length)s+=`<h4>${T('Gdzie uderzyć','Where to strike')}</h4><ul class="bc-hints">${m.hints.map(h=>`<li class="${h.kind}" data-bc="node" data-id="${h.ids[0]}">${esc2(hintText(h))}</li>`).join('')}</ul>`;
  s+=sel?fileHtml(state,sel.id,m):`<h4>${T('Teczki','Files')}</h4><p class="bc-dim">${T('Kliknij osobę na mapie, by otworzyć jej teczkę.','Click a person on the map to open their file.')}</p>`;
  return s;
}
// A true count with a true label: how many files (people) and how many chat captures you hold.
function countText(m){
  const people=m.nodes.filter(n=>n.kind==='npc').length,caps=m.items.filter(i=>i.kind==='capture').length;
  return T('Teczki: ','Files: ')+people+T(' · zrzuty: ',' · captures: ')+caps;
}
function html(){
  const m=model(state,isDev()&&ui.truth?{truth:true}:{}),dev=isDev();
  ui.nu=fresh(m);
  const legend=['club','work','family','town'].map(c=>`<i style="background:${CIRCLE_FILL[c]}"></i>${CIRCLE_WORD[c][lang()]}`).join(' ');
  const keys=`<span class="bc-key"><b class="k-sure"></b>${cw('sure')} <b class="k-likely"></b>${cw('likely')} <b class="k-rumour"></b>${cw('rumour')}</span>`;
  return `<div class="bc"><div class="bc-bar"><button data-bc="view" data-v="map" class="${ui.view==='map'?'on':''}">${T('Mapa','Map')}</button><button data-bc="view" data-v="list" class="${ui.view==='list'?'on':''}">${T('Lista','List')}</button><span class="bc-gap"></span>${dev?`<label class="bc-dev"><input type="checkbox" data-bc="truth" ${ui.truth?'checked':''}> ${T('Pokaż prawdę (debug)','Show truth (debug)')}</label>`:''}<span class="bc-count">${esc2(countText(m))}</span></div><div class="bc-main"><div class="bc-view">${ui.view==='map'?mapSvg(m):listHtml(m)}</div><aside class="bc-side">${sideHtml(m)}</aside></div><div class="bc-foot"><span id="bcTip" class="bc-tip">${T('Najedź na linię, aby zobaczyć, co o niej wiesz.','Hover a line to see what you know about it.')}</span><span class="bc-legend">${legend} ${keys}</span></div></div>`;
}
function open(focus){
  if(focus!=null)ui.sel=focus;
  if(typeof openApp==='function')openApp('briefcase');
}
function rerender(){if(typeof renderApp==='function'&&document.getElementById('win-briefcase'))renderApp('briefcase')}
if(typeof document!=='undefined'&&typeof document.addEventListener==='function'){
  document.addEventListener('click',e=>{
    const b=e.target.closest&&e.target.closest('[data-bc]');if(!b||!b.closest('#win-briefcase'))return;
    switch(b.dataset.bc){case 'view':ui.view=b.dataset.v;break;case 'node':ui.sel=ui.sel===b.dataset.id?null:b.dataset.id;break;case 'truth':ui.truth=!!b.checked;break;}
    rerender();
  });
  document.addEventListener('mouseover',e=>{
    const t=e.target.closest&&e.target.closest('#win-briefcase [data-tip]'),tip=document.getElementById('bcTip');
    if(t&&tip)tip.textContent=t.dataset.tip;
  });
}
return {model,learn,open,html,predLabel,hintText,facts,ui,STALE_DAYS,fileFields,fileHtml,countText};
})();
function briefcaseHtml(){return Briefcase.html()}
