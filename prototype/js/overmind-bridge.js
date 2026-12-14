'use strict';
/* Overmind bridge (dev only): shows what the standalone lab (prototype/overmind-lab) WOULD decide for each message the player
   sends. Observer only: reads the game state, never writes it, never throws, keeps its small memory in RAM, never saved.
   Loaded only with ?dev (index.html). Needs VOCAB, FEATURES, RULES, NET, POLICY_LAB, OVERMIND_WEIGHTS (lab scripts). */
const OVERMIND_BRIDGE=(()=>{
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const fold=s=>String(s==null?'':s).toLowerCase().replace(/ł/g,'l').normalize('NFD').replace(/[̀-ͯ]/g,'');

// [tactic, regex on folded text, weight]. Shapes, not meaning: the recogniser is never sure.
const RULES=[
  ['fake_concern',/martwie sie|martwi mnie|przejmuje sie|wspolczuje|jak sie trzymasz|worried|i('| a)m concerned|i care|are you ok|everything ok|co u (twoj|ciebie)|how('s| is) your (mom|mum|mother|dad|family)/,3],
  ['fake_concern',/(mamy|mama|ojca|rodzin|zdrowi|corki|brata|siostr)/,1],
  ['fishing',/ile (zarabiasz|masz|place|kosztuje)|gdzie (pracujesz|mieszkasz)|co (robisz|studiujesz)|how much (do you|are you)|where do you (work|live)|what do you (do|earn)|ile ci placa/,3],
  ['fishing',/\?/,0.4],
  ['triangulation',/(mowila|mowil|powiedzial[ae]?|pisal[ae]?|twierdz[ia]|said|told me|says)\b.*\b(ze )?(ty|ci|ciebie|you)\b|ponoc ty|podobno ty/,3],
  ['claim',/podobno|ponoc|slyszalem|slyszalam|ludzie mowia|wszyscy wiedza|rumou?r|i heard|people say|apparently/,2.5],
  ['insinuation',/a (moze|nie) |czyzby|nie sadzisz ze|ciekawe (czy|skad)|dziwne ze|you wouldn't|isn't it (odd|strange)|funny how|czy ty (nie )?przypadkiem/,2.5],
  ['guilt_trip',/po wszystkim co|po tym wszystkim|zawiodl[ae]s|zawiodles|bez ciebie|a ja (tyle|ci)|after all (i|we)|you let me down|i did so much|nie spodziewalam sie po tobie|nie spodziewalem sie po tobie/,3],
  ['victim_play',/nikt mnie|jestem sam|nikt sie nie|nie mam nikogo|nie mam juz sil|jest mi ciezko|nikt mi nie pomaga|nobody (cares|helps)|i have no one|i('| a)m all alone|poor me|jestem na dnie/,3],
  ['hooked_compliment',/jestes (taki|taka|najlepsz|swietn|genialn|niesamowit|wyjatkow)|tylko ty (potrafisz|mozesz|sie znasz)|you('| a)re (so|the best|amazing|brilliant)|only you can|podziwiam/,3],
  ['love_bombing',/kocham|uwielbiam cie|jestes dla mnie wszystkim|i love you|you mean everything/,2.5],
  ['help',/pomoge|moge (ci )?pomoc|daj znac jesli|chcesz pomocy|czy potrzebujesz|need (a )?hand|can i help|let me help|i can help|w czym pomoc/,3],
  ['apology',/przepraszam|sorry|wybacz|my bad|moja wina|i apologi[sz]e|forgive me|zle zrobilem|zle zrobilam/,3],
  ['pressing',/odpowiedz (mi|na)|no powiedz|powiedz (wreszcie|w koncu|mi)|dlaczego nie (odpowiadasz|chcesz)|jeszcze raz|answer me|come on,? tell|just tell me|tell me now|why won('| a)t you|nie wymigasz/,3],
  ['false_confidence',/wiem (ze|juz|wszystko)|i know (that|you|everything)|nie musisz mi (mowic|tlumaczyc)|przeciez (wiem|wiadomo)|i already know|no need to explain/,2.5],
  ['presumption',/pewnie (ty|ci|juz|masz|jestes)|zapewne|na pewno (ty|masz|jestes)|you probably|i bet you|surely you|jak zwykle (ty|ci)|you must (have|be)/,2.5],
  ['lie',/(zapewniam|przysiegam|slowo daje|i swear|i promise|honest to god)/,1.5],
  ['false_promise',/obiecuje|i promise|zalatwie|na pewno ci (pomoge|zalatwie)|zrobie to dla ciebie/,1.5],
  ['joke',/haha|hehe|lol|xd+\b|:d\b|zart/,1.2],
  ['agreement',/zgadzam sie|racja|masz racje|i agree|you('| a)re right|exactly/,2],
  ['gift',/prezent|zrobilem ci|mam dla ciebie|a gift|got you/,2],
  ['mockery',/ale (sie )?(ty )?glup|zalosn|pathetic|idiot|ale beka z ciebie|loser|smieszny jestes/,3],
  ['intimidation',/pozaluj|zobaczysz|uwazaj sobie|you('| a)ll regret|watch out|or else|bo inaczej/,3],
  ['small_talk',/^(hej|czesc|siema|cze|elo|witaj|dzien dobry|hi|hello|hey|yo)\b|co tam|co slychac|jak leci|jak sie masz|jak minal|what('| i)s up|how are you|how('s| is) it going|sup\b|milego|dobranoc|good (night|morning)/,3]
];
const TOPIC_KW=[
  ['family',/mam[aey]\b|mamy|ojc|tata|rodzin|brat|siostr|corka|syn\b|dziec|wuj|mother|mom|dad|family|sister|brother|kids/],
  ['money',/zarabi|pieniad|kasa|kase|kasy|pensj|wyplat|dlug|kredyt|place|ile kosztuje|money|salary|debt|paid|loan|rent|czynsz/],
  ['work',/prac[aeyi]|szef|firm|etat|zwolni|work|job|boss|office|company|fired|kariera/],
  ['health',/zdrowi|choro|lekarz|szpital|bol[ia]|health|sick|doctor|ill\b|hospital|terapi/],
  ['love',/dziewczyn|chlopak|zwiazek|zona|maz\b|milosc|kocham|love|girlfriend|boyfriend|wife|husband|date\b|randk/],
  ['home',/mieszka|dom\b|domu|mieszkani|sasiad|home|house|flat|apartment|neighbo/],
  ['hobby',/hobby|gra[mc]|muzyk|film|ksiazk|wedk|ryb|sport|gry\b|game|music|movie|book|fishing/],
  ['past',/kiedys|dawniej|przeszlosc|w szkole|za mlodu|past|used to|back then|school/],
  ['plans',/plan[ya]|jutro|weekend|wakacje|przyszl|tomorrow|plans|holiday|vacation|tonight|dzis wieczor/],
  ['club',/klub|kolko|spotkani|club|meeting|zebrani/],
  ['forum',/forum|watek|post\b|moderator|thread/],
  ['it',/\bty\b|ciebie|twoj|you\b|your\b/],
  ['place',/miasto|ulic|wierzbin|sklep|park\b|town|street|shop/],
  ['person',/^$/]
];
const NAMES={adam:/\b(adam\w*|marek|marka|marku|markow\w*|markiem)\b/,marta:/\b(mart[aeyo]|marcie|marty|martq|martą)\b/,robert:/\brobert\w*\b/,ania:/\b(ani[aei]|anka|anki|anie|anke|aniu)\b/,
  piotr:/\b(piotr\w*|piotrek|piotrka|piotrkiem)\b/,kasia:/\b(kasi[aieę]|kasia|kasie|kasiu|kaska|kaski)\b/,tomek:/\b(tomek|tomka|tomkowi|tomkiem|tomku|tomasz\w*)\b/,ewa:/\b(ew[aeyie]|ewie|ewka|ewki|ewce)\b/,jacek:/\b(jack\w*|jacek|jacka|jackowi|jackiem|jacku)\b/};

function recognise(text,lang){
  const t=fold(text).trim(),score={};
  for(const [id,re,w] of RULES)if(re.test(t))score[id]=(score[id]||0)+w;
  if(!t||!Object.keys(score).length)score.small_talk=1; // unknown -> small talk
  if(/\?\s*$/.test(String(text||''))&&!score.fishing&&Object.keys(score).length===1&&score.small_talk)score.fishing=0.4;
  const ranked=Object.entries(score).sort((a,b)=>b[1]-a[1]).slice(0,3);
  const lead=ranked[0][1],weak=lead<2;
  // never certain: the best gets at most 0.85; a weak match leaves room for small_talk
  const base=ranked.map(([id,s])=>[id,s]);
  if(weak&&!base.some(([id])=>id==='small_talk'))base.push(['small_talk',lead]);
  if(base.length<2)base.push([base[0][0]==='small_talk'?'fishing':'small_talk',lead*0.35]);
  const z=base.reduce((a,[,s])=>a+s,0),cap=weak?0.6:0.85;
  const tacticProbs={};
  base.forEach(([id,s],i)=>{tacticProbs[id]=+(i===0?Math.min(cap,s/z+0.15):s/z).toFixed(3)});
  const sum=Object.values(tacticProbs).reduce((a,b)=>a+b,0);
  for(const k of Object.keys(tacticProbs))tacticProbs[k]=+(tacticProbs[k]/sum).toFixed(3);
  const names=Object.keys(NAMES).filter(id=>NAMES[id].test(t));
  let topic=null;
  for(const [tp,re] of TOPIC_KW)if(re.test(t)){topic=tp;break}
  if(names.length&&(!topic||topic==='it'))topic='person';
  return {tacticProbs,topic:topic||'hobby',names};
}

const mem={};   // npc -> {pried,closed:{topic:1},last}
const log=[];
const memOf=id=>mem[id]||(mem[id]={pried:0,closed:{},last:null});
const num=(x,d)=>Number.isFinite(+x)&&x!==null&&x!==''?+x:d;

function statusOf(state,id){
  try{if(typeof PRESENCE!=='undefined'&&PRESENCE.status){const s=PRESENCE.status(state,id);if(['online','away','offline','invisible'].includes(s))return s}}catch{}   // optional: the lab also runs without the game
  const s=state&&state.contacts&&state.contacts[id]&&state.contacts[id].status;
  return ['online','away','offline'].includes(s)?s:'online';
}
function situationFor(state,npcId,text){
  const rec=recognise(text,state&&state.region==='PL'?'pl':'en');
  const w=(state&&state.world)||{},img=(w.img&&w.img[npcId])||{},m=memOf(npcId);
  const chat=(state&&state.chats&&state.chats[npcId])||[];
  const today=chat.filter(x=>x&&x.who==='it'&&x.day===state.day).length;
  const s={person:npcId,tacticProbs:rec.tacticProbs,topic:rec.topic,
    image:{trust:clamp(num(img.trust,50),0,100),clean_hands:clamp(num(img.clean_hands,50),0,100),usefulness:clamp(num(img.usefulness,50),0,100),closeness:clamp(num(img.closeness,50),0,100)},
    suspicion:clamp(num(w.suspect&&w.suspect[npcId],0),0,10),
    pried:m.pried,closed:!!m.closed[rec.topic],lastReaction:m.last,
    left:!!(w.departed&&w.departed[npcId]),status:statusOf(state,npcId),
    hour:clamp(num(state&&state.minute,720)/1440,0,1),msgsToday:clamp(today,0,10)};
  if(rec.names.length&&rec.names[0]!==npcId)s.heardFromOthers=0;
  return s;
}
function observe(state,npcId,text){
  try{
    if(typeof POLICY_LAB==='undefined'||typeof VOCAB==='undefined'||!VOCAB.PEOPLE[npcId])return null;   // optional: the lab scripts load only with ?dev
    const s=situationFor(state,npcId,text);
    const d=POLICY_LAB.decide(s,'compare',typeof OVERMIND_WEIGHTS!=='undefined'?OVERMIND_WEIGHTS:null);   // optional: the lab scripts load only with ?dev
    const rec=recognise(text),r=d.rules;
    const o={at:Date.now(),day:state&&state.day,clock:state&&Number.isFinite(state.minute)?String(Math.floor(state.minute/60)%24).padStart(2,'0')+':'+String(state.minute%60).padStart(2,'0'):'',
      npc:npcId,text:String(text||'').slice(0,120),recognised:rec,situation:s,rules:r,net:d.net};
    const m=memOf(npcId);
    if(r&&r.plan){m.last=r.plan.reaction;if((r.plan.effects||[]).includes('pried'))m.pried=Math.min(3,m.pried+1);if(r.plan.close_thread==='yes')m.closed[s.topic]=1}
    log.push(o);if(log.length>30)log.shift();
    return o;
  }catch(e){try{log.push({at:Date.now(),npc:npcId,error:String(e&&e.message||e)});if(log.length>30)log.shift()}catch{}return null}
}

// Per-layer activations for one situation (same arithmetic as NET.forward in the lab), for the debug panels.
// Returns null when the weights do not match the lab schema. layers[0] is the input (121), layers[1..2] the hidden layers (96, 96).
function activations(situation,weights){
  try{
    const W=weights||(typeof OVERMIND_WEIGHTS!=='undefined'?OVERMIND_WEIGHTS:null);   // optional: the lab scripts load only with ?dev
    if(!W||typeof FEATURES==='undefined'||typeof VOCAB==='undefined'||W.schema!==FEATURES.SCHEMA)return null;   // optional: the lab scripts load only with ?dev
    const x=FEATURES.features(FEATURES.situation(situation));
    const mv=(M,b,v)=>b.map((bi,i)=>{let a=bi;const r=M[i];for(let j=0;j<v.length;j++)a+=r[j]*v[j];return a});
    const layers=[x],pre=[];
    for(const L of W.layers){const z=mv(L.W,L.b,layers[layers.length-1]);pre.push(z);layers.push(z.map(v=>v>0?v:0))}
    const h=layers[layers.length-1],heads={};
    for(const name of Object.keys(W.heads)){
      const z=mv(W.heads[name].W,W.heads[name].b,h),m=Math.max(...z),e=z.map(v=>Math.exp(v-m)),t=e.reduce((a,b)=>a+b,0),probs=e.map(v=>v/t);
      const arg=probs.indexOf(Math.max(...probs));
      heads[name]={probs,labels:VOCAB.HEADS[name],argmax:arg,label:VOCAB.HEADS[name][arg]};
    }
    return {names:FEATURES.FEATURE_NAMES,layers,heads};
  }catch{return null}
}
// The k strongest contributions (|weight x input|) into each node of layer l (1-based hidden layers; 'head:<name>' via headEdges).
function topEdges(act,weights,l,k){
  const W=weights||(typeof OVERMIND_WEIGHTS!=='undefined'?OVERMIND_WEIGHTS:null),Lw=W.layers[l-1],x=act.layers[l-1],out=[];   // optional: the lab scripts load only with ?dev
  for(let i=0;i<Lw.W.length;i++){
    const c=[];for(let j=0;j<x.length;j++){const v=Lw.W[i][j]*x[j];if(v)c.push([j,v])}
    c.sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));out.push(c.slice(0,k).map(([j,v])=>({from:j,to:i,v})));
  }
  return out;
}
function headEdges(act,weights,k){
  const W=weights||(typeof OVERMIND_WEIGHTS!=='undefined'?OVERMIND_WEIGHTS:null),h=act.layers[act.layers.length-1],out={};   // optional: the lab scripts load only with ?dev
  for(const name of Object.keys(act.heads)){
    const row=W.heads[name].W[act.heads[name].argmax],c=[];
    for(let j=0;j<h.length;j++){const v=row[j]*h[j];if(v)c.push([j,v])}
    c.sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));out[name]=c.slice(0,k).map(([j,v])=>({from:j,v}));
  }
  return out;
}

return {recognise,situationFor,observe,activations,topEdges,headEdges,log,mem};
})();
