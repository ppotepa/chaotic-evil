'use strict';
/* REPLIES: the offline voice picks a line for what the player's line does (docs/game-model.md 14b item 15).
 * act(state, npc, text, opts) -> {act, sub, about, value, via}      (REPLY_ACTS: the classifier, or the act EGO stored with its step)
 * line(state, npc, cls, outcome) -> [pl, en] | null                  outcome: open | yes | part | deflect | shut (what the plan decides)
 * neutral(state, npc) -> [pl, en]                                    the line of a person whose model gave nothing: it agrees to nothing
 * The variant is chosen by the line and the person (a hash, never a roll); a text the person already sent today is never chosen again. Pure. */
const REPLIES=(()=>{
const lang=st=>st.region==='PL'?0:1;
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0};
const low=s=>{s=String(s||'').trim();return s&&!/^[A-ZŁŚŻŹĆŃÓĄĘ]{2}/.test(s)?s[0].toLowerCase()+s.slice(1):s};
const strip=s=>String(s||'').replace(/[.!?]+$/,'');
// Casual Polish: no diacritics, lower case, but a first name keeps its capital letter in every case form ("do Ani", "z Jackiem"). The plain form of a name
// that is also a word ("ani") is capitalised only after a preposition or a verb that takes a person.
const NAMES=(()=>{let rx=null,map={};return ()=>{
  if(rx)return {rx,map};
  const forms=new Set();
  for(const f of Object.values(NAME_FORMS))for(const v of Object.values(f)){const k=plainWords(v);if(k!=='ani'){forms.add(k);map[k]=k[0].toUpperCase()+k.slice(1)}}
  rx=new RegExp('\\b('+[...forms].join('|')+')\\b','g');
  return {rx,map};
}})();
const PERSON_BEFORE=/\b(do|od|dla|z|ze|u|o|przy|za|na|po|bez|wobec|powiedz|napisz|napisze|powiem|daj|dam|oddam|wspomnij|wspomne|pokaze|pokaz) ani\b/g;
function casual(text){
  let t=plainWords(String(text||''));
  const N=NAMES();
  t=t.replace(N.rx,m=>N.map[m]);
  return t.replace(PERSON_BEFORE,(m,w)=>w+' Ani');
}
const lat=n=>(n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14))?'lata':'lat';

// Every slot a line may use, as [pl, en]; a slot with no value is simply absent and the lines that need it are skipped.
function slotsOf(st,npc,cls){
  const S={},P=PEOPLE_PROFILE[npc],W=REPLY_BANK.WANT[npc];
  if(W){S.want=[W.acc,W.en];S.wacc=[W.acc,W.en];S.wloc=[W.loc,W.en];S.want_nom=[W.nom,W.en]}
  if(P){
    const w=REPLY_BANK.WORK_OWN[npc]||P.work;
    S.work=[strip(low(w[0])),strip(low(w[1]))];
    S.home=[P.home[0],P.home[1]];
    S.age=[String(P.age),String(P.age)];S.lat=[lat(P.age),''];
    S.about=[P.about[0],P.about[1]];
    if(P.interests[0])S.hobby=[low(P.interests[0][0]),low(P.interests[0][1])];
    if(P.interests[1])S.hobby2=[low(P.interests[1][0]),low(P.interests[1][1])];
  }
  if(st.day<5)S.when=['do piątku','on Friday'];
  // The subject of a boast: the topic EGO's step carries (a noun phrase [pl, en]), or a single proper noun of a typed line ("Warszawa"); never the player's clause.
  if(Array.isArray(cls.topic)&&cls.topic[0])S.v=[cls.topic[0],cls.topic[1]||cls.topic[0]];
  else if(typeof cls.value==='string'&&/^\p{Lu}[\p{L}-]{2,}$/u.test(cls.value))S.v=[cls.value,cls.value];
  const x=cls.about;
  if(x&&PEOPLE[x]){
    const F=NAME_FORMS[x]||{};
    for(const c of ['nom','gen','dat','acc','ins','loc'])S['x:'+c]=[F[c]||PEOPLE[x].name,PEOPLE[x].en];
    S.x=S['x:nom'];
    const fact=ACQUAINT.knows(st,npc,x)?ACQUAINT.fact(st,x):'';
    if(fact)S.fact=[fact,ACQUAINT.fact({...st,region:'US'},x)];
  }
  return S;
}
const SLOT_RE=/\{(\w+)(?::(\w+))?\}/g;
const need=tpl=>[...tpl[0].matchAll(SLOT_RE)].map(m=>m[2]?m[1]+':'+m[2]:m[1]);
const fits=(tpl,S)=>need(tpl).every(k=>k in S);
function render(st,npc,tpl,S){
  const out=[0,1].map(i=>tpl[i].replace(SLOT_RE,(_,k,c)=>{const v=S[c?k+':'+c:k];return v?v[i]:''}));
  if(/^\{v\}/.test(tpl[0])&&out[0])out[0]=out[0][0].toUpperCase()+out[0].slice(1);
  if(/^\{v\}/.test(tpl[1])&&out[1]&&REPLY_BANK.PROPER.has(npc))out[1]=out[1][0].toUpperCase()+out[1].slice(1);
  if(!REPLY_BANK.PROPER.has(npc)){
    let pl=out[0];
    if(npc==='ania')pl=pl.replace(/([aeiouy])lem\b/g,'$1lam').replace(/lbym\b/g,'labym');
    out[0]=casual(pl);
  }
  return out;
}
// The texts this person already sent today (PL and EN), folded.
// everyone=true: the texts of all people today (no two people send the same words in one day, docs/game-model.md 14b item 17).
function usedToday(st,npc,everyone,week){
  const fold=t=>plainWords(String(t||'')).toLowerCase().replace(/\s+/g,' ').trim();
  const used=new Set();
  for(const id of everyone?Object.keys(st.chats||{}):[npc])for(const m of (st.chats&&st.chats[id])||[]){
    if(m.who==='it'||(m.day!==st.day&&!(week&&id===npc&&m.source!=='past')))continue;
    for(const t of [m.pl,m.us,m.text])if(t)used.add(fold(t));
  }
  return {has:p=>used.has(fold(p[0]))||used.has(fold(p[1]))};
}
// The first entry of the pools ([kind, list]), from a start fixed by the line and the person, that fits the slots and was not said today.
// The pair it returns carries .kind, the pool it came from ("open:boast", "yes:favour.about", "part:Q", "neutral" ...).
// First a text nobody sent today, then (when the pools ran out) one this person did not send today.
function pick(st,npc,pools,S,key){
  // a text this person already said in the week is chosen last (docs/game-model.md 14b item 15), then the rule of the day
  for(const mode of [[true,true],[false,true],[true,false],[false,false]]){
    const used=usedToday(st,npc,mode[0],mode[1]);
    for(const [kind,pool] of pools){
      const list=pool.filter(t=>fits(t,S));
      if(!list.length)continue;
      const start=hash(npc+'|'+st.day+'|'+key)%list.length;
      for(let i=0;i<list.length;i++){
        const out=render(st,npc,list[(start+i)%list.length],S);
        if(!used.has(out))return Object.assign(out,{kind});
      }
    }
  }
  // every variant of the act's own table was said today: the first that fits is said again, rather than words that answer another act
  for(const [kind,pool] of pools){
    const list=pool.filter(t=>fits(t,S));
    if(list.length)return Object.assign(render(st,npc,list[hash(npc+'|'+st.day+'|'+key)%list.length],S),{kind});
  }
  return null;
}
const own=(table,npc)=>table[REPLY_BANK.reg(npc)];

function openPools(st,npc,cls,S){
  const O=REPLY_BANK.OPEN,r=REPLY_BANK.reg(npc),g=k=>O[k]?O[k][r]:null;
  const known=cls.about&&ACQUAINT.knows(st,npc,cls.about);
  let keys=[];
  switch(cls.act){
    case 'greeting':keys=['greeting'];break;
    case 'ask_self':keys=[...(cls.sub&&O['ask_self.'+cls.sub]?['ask_self.'+cls.sub]:[]),'ask_self'];break;
    case 'ask_other':keys=cls.about?(known?['ask_other']:['ask_other.unknown']):['ask_self'];break;
    case 'favour':keys=cls.about?(known?['favour.about']:['ask_other.unknown','favour.about']):['favour'];break;
    case 'boast':keys=(cls.value||cls.topic)?['boast.value','boast']:['boast'];break;
    case 'thanks':keys=['thanks.'+(cls.sub==='bye'?'bye':'thanks')];break;
    case 'news':keys=['news'];break;
    default:keys=[O[cls.act]?cls.act:'other'];
  }
  const mk=f=>k=>f(k)?['open:'+k,f(k)]:null;
  return keys.map(mk(g)).filter(Boolean);
}
// PART and YES go by GROUP (Q, P, offer, S); DEFLECT and SHUT by TABLE (one table per act).
const outcomePools=(name,table,npc,cls)=>{
  const key=(name==='part'?REPLY_BANK.GROUP:REPLY_BANK.TABLE)[cls.act]||'S',r=REPLY_BANK.reg(npc);
  return [[name+':'+key,table[key][r]]];
};
// The reply to an ANSWER: by what the person asked (cls.ask) and what the answer did (cls.move), from REPLY_ANSWERS. After "I am here, go on" the person
// says what was on their mind: the line of theirs that waits in the queue as the continuation of that question (the week row's `follows`; it is taken out of the queue, the
// pair carries .takes), else a trouble of their own. A person never answers an answer with a new empty question.
function answerLine(st,npc,cls){
  const A=REPLY_ANSWERS,S=slotsOf(st,npc,cls),r=REPLY_BANK.reg(npc),cell=cls.ask+'.'+cls.move,key='answer|'+(cls.question||'')+'|'+cell+'|'+((st.chats&&st.chats[npc])||[]).length;
  if(cls.move==='here'){
    const row=cls.question&&WEEK.events.find(x=>x.from===npc&&x.follows===cls.question),e=row&&(st.queue||[]).find(x=>x.id===row.id);
    if(e){const f=TALK_ORDER.form(st,e);return Object.assign([f.pl??f.en??'',f.en??f.pl??''],{kind:'answer:talk.here:pending',takes:e.id})}
    const own=(A.TROUBLE[npc]||[]);
    return own.length?pick(st,npc,[['answer:talk.here',own]],S,key):null;
  }
  const pools=[];
  if(A.BY[npc]&&A.BY[npc][cell])pools.push(['answer:'+cell+':own',A.BY[npc][cell]]);
  const C=A.CELL[cell]||A.CELL['other.vague'];
  pools.push(['answer:'+cell,C[r]]);
  return pick(st,npc,pools,S,key);
}
function pickLine(st,npc,cls,outcome){
  if(cls.act==='answer'&&cls.ask&&(outcome==='open'||outcome==='part')){const a=answerLine(st,npc,cls);if(a)return a}
  const S=slotsOf(st,npc,cls),key=cls.act+'|'+(cls.sub||'')+'|'+(cls.about||'')+'|'+(st.chats&&st.chats[npc]?st.chats[npc].length:0);
  if(outcome==='yes'){
    const T=REPLY_BANK.YES,r=REPLY_BANK.reg(npc);
    const k=cls.act==='favour'?(cls.about?['favour.about','favour']:['favour']):cls.act==='offer'?['offer']:['proposal'];
    const pools=k.map(x=>['yes:'+x,T[x][r]]);
    return pick(st,npc,pools,S,key);
  }
  // A line that the person's own data or the named person answers is answered, whatever the plan gives away with it (the GIVE op carries the fact).
  const answered=(cls.act==='ask_self'&&['how','work','hobby','home','age'].includes(cls.sub))||(cls.about&&['ask_other','favour','news'].includes(cls.act));
  if(outcome==='part'&&!answered){
    if(REPLY_BANK.GROUP[cls.act]!=='S')return pick(st,npc,outcomePools('part',REPLY_BANK.PART,npc,cls),S,key);
    // greeting-like and statement-like lines: a reaction to what the line did, then the person's own want
    const r=REPLY_BANK.reg(npc),R=REPLY_BANK.REACT[REPLY_BANK.REACT[cls.act]?cls.act:'other'][r],tails=REPLY_BANK.PART.S[r];
    const joined=tails.flatMap(t=>R.map(re=>[re[0]+' '+t[0],re[1]+' '+t[1]]));
    return pick(st,npc,[['part:react',joined]],S,key);
  }
  if(outcome==='deflect')return pick(st,npc,outcomePools('deflect',REPLY_BANK.DEFLECT,npc,cls),S,key);
  if(outcome==='shut')return pick(st,npc,outcomePools('shut',REPLY_BANK.SHUT,npc,cls),S,key);
  return pick(st,npc,openPools(st,npc,cls,S),S,key);
}
// The outcome that chose the line is stored with it (st.replyNotes) and read by EGO's verdict, so that the verdict never contradicts the reply.
function noteOutcome(st,npc,pair,cls,outcome){
  try{
    const L=st.replyNotes||(st.replyNotes=[]);
    const eff=(/^(open|yes|part|deflect|shut)\b/.exec(pair.kind||'')||[])[1]||outcome;   // the table the line came from is the outcome it speaks
    L.push({npc,day:st.day,pl:pair[0],outcome:eff,act:cls.act,kind:pair.kind||''});
    if(L.length>80)L.splice(0,L.length-80);
  }catch(e){}
}
function line(st,npc,cls,outcome){
  const pair=pickLine(st,npc,cls,outcome);
  if(pair)noteOutcome(st,npc,pair,cls,outcome);
  return pair;
}
const REQUEST=['favour','proposal','offer'];
// stanceOf(state, npc, msg) -> {tone: 'doubt' | 'shut' | '', request}: how the person's line stood to the player's. By the stored outcome (deflect, shut, or an open
// answer to a request that was not granted); a line the state has no note of (a keyword answer) goes by its text (toneOf).
function stanceOf(st,npc,msg){
  const pl=(msg&&(msg.pl||msg.text))||'',n=((st&&st.replyNotes)||[]).filter(x=>x.npc===npc&&x.pl===pl).pop();
  if(!n)return {tone:toneOf(npc,pl),request:false};
  const request=REQUEST.includes(n.act);
  const tone=n.outcome==='shut'?'shut':n.outcome==='deflect'?'doubt':(request&&n.outcome==='open')?'doubt':'';
  return {tone,request,outcome:n.outcome};
}
// toneOf(npc, text) -> 'doubt' (a line of the DEFLECT tables), 'shut' (SHUT) or '': whether a person's line doubted, shrugged or closed the door.
const TONE_RX={};
function toneOf(npc,text){
  const r=REPLY_BANK.reg(npc),nf=s=>plainWords(String(s||'')).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
  const reEsc=w=>w.replace(/[.*+?^${}()|[\]\\]/g,m=>'\\'+m);
  if(!TONE_RX[r]){
    const mk=(tone,T)=>Object.values(T).flatMap(x=>(x[r]||[]).map(p=>[tone,new RegExp('^'+nf(p[0].replace(SLOT_RE,' ZZ ')).split(' ').map(w=>w==='zz'?'.{0,60}':reEsc(w)).join(' ')+'$')]));
    TONE_RX[r]=[...mk('doubt',REPLY_BANK.DEFLECT),...mk('shut',REPLY_BANK.SHUT)];
  }
  const f=nf(text),hit=TONE_RX[r].find(([,re])=>re.test(f));
  return hit?hit[0]:'';
}
// A text the person has already sent today: for the keyword answers, which are chosen without the pools.
const saidToday=(st,npc,pair)=>usedToday(st,npc).has(pair);
function neutral(st,npc){
  const S={},pool=[['neutral',own(REPLY_BANK.NEUTRAL,npc)]];
  return pick(st,npc,pool,S,'neutral|'+(st.modelFails||0))||Object.assign(render(st,npc,own(REPLY_BANK.NEUTRAL,npc)[0],S),{kind:'neutral'});
}
// Every variant the person may say, rendered, with the table it comes from: {label, pair}. A sample third person and a sample subject fill the slots.
function variants(st,npc,about){
  const cls={act:'other',about:about||(npc==='piotr'?'kasia':'piotr'),topic:['koncerty w dużych salach','gigs in big halls']},S=slotsOf(st,npc,cls),r=REPLY_BANK.reg(npc),out=[];
  const add=(label,list)=>{for(const t of list||[])if(fits(t,S))out.push({label,pair:render(st,npc,t,S)})};
  for(const k of Object.keys(REPLY_BANK.OPEN))add('open:'+k,REPLY_BANK.OPEN[k][r]);
  for(const T of ['YES','PART','DEFLECT','SHUT'])for(const k of Object.keys(REPLY_BANK[T]))add(T.toLowerCase()+':'+k,REPLY_BANK[T][k][r]);
  for(const k of Object.keys(REPLY_BANK.REACT))add('react:'+k,REPLY_BANK.REACT[k][r]);
  add('neutral',REPLY_BANK.NEUTRAL[r]);
  add('bye',Object.values(REPLY_BANK.BYE[r]));
  return out;
}
// An answer after the fact (docs/game-model.md 7.9): the person's short remark before the reply. deadline = the moment has passed (general words: the line
// may be about any moment); old = a light note of the delay. c = the casual six, p = Marta, Kasia and Ewa.
const LATE={
  deadline:{c:[['teraz to juz po ptakach','bit late for that now'],['to juz nieaktualne, ale dzieki','that is off now, but thanks'],['po czasie, ale dzieki','a bit after the fact, but thanks'],
      ['troche za pozno, juz po wszystkim','a bit too late, it is all over'],['no to juz po sprawie','well, that ship has sailed']],
    p:[['Teraz to już po czasie.','It is a bit late for that now.'],['To już nieaktualne, ale dziękuję.','That is no longer on, but thank you.'],
      ['Trochę za późno, ta chwila już minęła.','A little too late, the moment has passed.'],['Spóźniona odpowiedź, ale dobrze, że piszesz.','A late answer, but good that you write.']]},
  old:{c:[['no, wreszcie','finally'],['myslalem, ze juz nie odpiszesz','thought you would never write back'],['dlugo to trwalo','that took a while'],['o, zyjesz','oh, you are alive']],
    p:[['Wreszcie odpowiedź.','An answer at last.'],['Myślałam, że już nie odpiszesz.','I thought you would never write back.'],['Trochę to trwało.','That took a while.'],
      ['Dobrze, że jednak piszesz.','Good that you write after all.']]}
};
// late(state, npc, kind) -> [pl, en]: from a start drawn by the engine's seed, the first variant nobody began a line with this week.
function late(st,npc,kind){
  const pool=(LATE[kind]||LATE.old)[REPLY_BANK.reg(npc)],fold=t=>plainWords(String(t||'')).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
  const lines=[],own=[];for(const id of Object.keys(st.chats||{}))for(const m of st.chats[id]||[])if(m.who==='npc')for(const t of [m.pl,m.us,m.text])if(t){
    lines.push(fold(t));if(id===npc)own.push(fold(t));
  }
  const start=Math.floor(WORLD.roll(st,st.day,npc,'late',kind)*pool.length);
  let pick=null;
  // When the whole town has used the pool, still avoid the same speaker repeating a greeting.
  for(const used of [lines,own])for(let i=0;i<pool.length&&!pick;i++){const r=render(st,npc,pool[(start+i)%pool.length],{});if(!r.some(t=>used.some(x=>x.startsWith(fold(t)))))pick=r}
  return pick||render(st,npc,pool[start],{});
}
const act=(st,npc,text,opts)=>REPLY_ACTS.classify(st,npc,text,opts||{});
return {act,line,neutral,saidToday,slotsOf,variants,toneOf,stanceOf,casual,late,LATE};
})();
