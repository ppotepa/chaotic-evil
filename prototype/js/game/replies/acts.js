'use strict';
/* REPLY_ACTS: what a player's line does (docs/game-model.md 14b item 15). A small closed set, found from the words alone (PL and EN, folded
 * to lowercase without diacritics), or taken from the act EGO stored with its step (state.hints.lastAct.act and .about).
 *   greeting | ask_self (a question about the person) | ask_other (a question about a third person) | proposal | offer (an offer of help) | answer (an answer to the person's question)
 *   | favour (a request, maybe about a third person) | boast (about himself) | comfort | news (a claim or news about someone) | accusation
 *   | thanks (thanks or goodbye; sub 'thanks' | 'bye') | other
 * classify(state, npcId, text, opts) -> {act, sub, about, value, via}. `about` is a third person (one of the nine) the line names, `sub` narrows
 * ask_self (how, work, hobby, home, age, name) and thanks, `value` is the subject of a boast. Pure: no page, no clock, no chance. */
const REPLY_ACTS=(()=>{
const ACTS=['greeting','ask_self','ask_other','proposal','offer','answer','favour','boast','comfort','news','accusation','thanks','other'];
const norm=t=>plainWords(String(t||'')).replace(/[’']/g,'').replace(/[^\p{L}\p{N}\s?!]/gu,' ').replace(/\s+/g,' ').trim();
const words=f=>f.replace(/[?!]/g,' ').split(' ').filter(Boolean);

const GREET=/^(?:czesc|hej|hejka|hejo|siema|siemka|elo|witam|witaj|dzien dobry|dobry wieczor|hi|hello|hey|yo|howdy|good evening|good morning|hiya)\b/;
const THANKS=/\b(?:dzieki|dziekuje|dziekuje ci|dziekujemy|thx|thanks|thank you|thank u)\b/;
const BYE=/\b(?:pa pa|papa|pa|do jutra|do zobaczenia|do uslyszenia|na razie|narazie|dobranoc|nara|musze leciec|lece juz|zmykam|bye|goodbye|good night|see you|see ya|cya|talk later|gtg|got to go|gotta go|pogadamy pozniej|pogadamy jutro|take care)\b/;
const COMFORT=/\b(?:przykro mi|wspolczuj\w*|trzymaj sie|nie przejmuj sie|dasz (?:sobie )?rade|bedzie dobrze|wszystko sie ulozy|jestem z toba|jestem przy tobie|rozumiem cie|nie martw sie|glowa do gory|trzymam kciuki|sorry to hear|(?:i am|im) sorry|hang in there|(?:it will|it ll|itll|its going to) be (?:ok|okay|fine|alright)|(?:i am|im) here for you|dont worry|chin up|you can do it|fingers crossed)\b/;
const ACCUSE=/\b(?:oklamal(?:es|as)|klamiesz|okradl(?:es|as)|ukradl(?:es|as)|oszukal(?:es|as)|zawiodl(?:es|as)|to twoja wina|przez ciebie|zdradzil(?:es|as)|doniosl(?:es|as)|wiem co zrobil(?:es|as)|you lied|youre lying|you stole|you cheated|your fault|you betrayed|you let me down|i know what you did|you snitched|you are lying)\b/;
const FAVOUR=/\b(?:czy mozesz|mozesz|moglbys|moglabys|pomozesz|pomoz|pozyczysz|pozycz|podrzucisz|zrobisz|zalatwisz|powiesz|opowiesz|opowiedz|przekazesz|przekaz|prosze|potrzebuje|daj mi|przyslij|wyslij|pokaz|can you|could you|would you|will you|help me|i need|please|lend me|give me|do me a favou?r|tell|ask)\b/;
const PROPOSE=/\b(?:chodz|chodzmy|chcesz|chcialbys|chcialabys|moze (?:byc|bysmy|pojdziemy|zrobimy|spotkamy|wpadniesz|sie spotkamy|pogadamy|pomozemy)|co powiesz na|co ty na|wpadnij|wpadnijmy|zapraszam|proponuje|mam (?:propozycje|oferte|pomysl|dla ciebie|cos dla ciebie)|moge ci (?:pomoc|zalatwic|dac|pozyczyc)|moge (?:pomoc|pomoc ci)|pomoge ci|pomoge wam|mozemy|spotkajmy|umowmy sie|zrobmy|pojdzmy|idziemy|pogadajmy|lets|let us|want to|wanna|how about|shall we|we could|we should|i can help|i can lend|i can get|i offer|i propose|come over|join me|why dont we|musimy|trzeba by)\b/;
const OFFER=/\b(?:powolaj sie na (?:mnie|mnie)|powiedz,? ze (?:od mnie|ja cie|cie przyslalem)|mam dla ciebie (?:trop|kontakt|namiar|robote|prace|cos)|znam kogos|moge ci (?:polecic|zalatwic|dac namiar|dac kontakt)|polece cie|zalatwie ci|zagadam do|szuka (?:kogos|ludzi|pracownika)|i can (?:recommend|introduce|put you)|i know someone|mention me|say i sent you|i have a lead|is looking for (?:someone|a hand|hands)|needs? (?:someone|hands))\b/;
const HEARD=/\b(?:slyszal\w*|podobno|ponoc|wiesz ze|dowiedzial\w*|mowia ze|ludzie mowia|widzial\w* (?:ze|jak)|heard|apparently|supposedly|people say|i found out|word is|you know that|i saw)\b/;
const QWORD=/^(?:co|jak|czy|gdzie|kiedy|dlaczego|czemu|kto|kogo|komu|ile|jaki|jaka|jakie|ktory|ktora|skad|dokad|po co|what|how|where|when|why|who|whom|which|do you|are you|did you|have you|can you tell|is it|was it|will you|would you)\b/;
const BOAST=/\b(?:najlepsz\w*|mistrz\w*|wygral\w*|zalozyl\w*|zbudowal\w*|zrobil(?:em|am) (?:sam|sama)|pracowal(?:em|am) (?:w|u|dla|z|przy)|studiowal(?:em|am)|mial(?:em|am) (?:firme|sklep|zespol|studio)|jestem (?:swietny|bardzo dobry|dobry w|ekspertem|specjalista|szefem|wlascicielem|znany)|i am (?:the best|an expert|a pro|great at|really good at)|ive (?:won|built|founded)|i (?:won|built|founded|own|run|started)|i worked (?:at|for|with)|i used to (?:work|run|play)|nikt nie jest lepszy)\b/;
const BOAST_START=/^(?:ja |jestem |mam |mialem |mialam |bylem |bylam |zrobilem |zrobilam |wygralem |wygralam |znam |umiem |potrafie |i am |i have |ive |i was |i can |i know |i once )/;
const ABOUT=[
  [/\b(?:jak sie masz|jak leci|co slychac|co u ciebie|co tam|jak tam|jak sie czujesz|how are you|how are things|how is it going|hows it going|whats up|how you doing|how have you been)\b/,'how'],
  [/\b(?:gdzie pracujesz|czym sie zajmujesz|co robisz zawodowo|jaka praca|jak w pracy|jak praca|z czego zyjesz|czym sie zajmujesz|where do you work|what do you do|how is work|hows work|what is your job|your job)\b/,'work'],
  [/\b(?:hobby|co lubisz|czym sie interesujesz|co robisz w wolnym|w wolnym czasie|pasja|pasje|what do you like|free time|interests|what are you into)\b/,'hobby'],
  [/\b(?:gdzie mieszkasz|skad jestes|where do you live|where are you from)\b/,'home'],
  [/\b(?:ile masz lat|w jakim wieku|jestes starszy|how old are you|your age)\b/,'age'],
  [/\b(?:jak masz na imie|jak sie nazywasz|kim jestes|kto tam|what is your name|whats your name|who are you|whos this)\b/,'name']
];

// The act EGO attached to its step: state.hints.lastAct = {act, about, text, day, ...}, written by EGO.rules.setLast.
// The topic of a boast EGO stored: a noun phrase [pl, en].
const egoTopic=(st,x)=>Array.isArray(x.topic)&&typeof x.topic[0]==='string'?[x.topic[0],String(x.topic[1]||x.topic[0])]:null;
function egoAct(st,lineText,npcId){
  const h=st.hints,x=(h&&h.acts&&npcId&&h.acts[npcId]&&String(h.acts[npcId].text).trim()===String(lineText||'').trim()&&h.acts[npcId])||(h&&h.lastAct);
  if(!x||typeof x!=='object'||(x.day!=null&&st.day-x.day>1))return null;
  if(x.text&&lineText&&String(x.text).trim()!==String(lineText).trim())return null;
  if(typeof x.act==='string'&&ACTS.includes(x.act))return {act:x.act,about:typeof x.about==='string'?x.about:null,topic:egoTopic(st,x),via:'ego'};
  return null;
}
// The line of the player that the reply answers: the one `opts.source` names, else the last one of the player.
function lineOf(st,npcId,opts){
  const list=(st.chats&&st.chats[npcId])||[];
  const byId=opts&&opts.source&&list.find(m=>m.id===opts.source);
  return byId||[...list].reverse().find(m=>m.who==='it')||null;
}
// The line before the player's own line was a question of the person (a typed line that does not ask back answers it).
function askedBefore(st,npcId,line){
  const list=(st.chats&&st.chats[npcId])||[],i=line?list.indexOf(line):list.length;
  const p=i>0?list[i-1]:null;
  return !!p&&p.who==='npc'&&/\?/.test(String(p.pl||'')+String(p.us||'')+String(p.text||''));
}
const thirdOf=(st,npcId,text)=>{
  const n=OFFLINE.namesIn(st,text);
  return n.filter(id=>id!==npcId&&id!=='it');
};

function classifyBase(st,npcId,text,opts={}){
  const raw=String(text||''),f=norm(raw),q=/\?/.test(raw);
  const named=thirdOf(st,npcId,raw),about=named[0]||null;
  const out=(act,x)=>({act,sub:null,about:act==='favour'||act==='news'||act==='ask_other'||act==='offer'?about:null,value:null,topic:null,via:'text',...(x||{})});
  if(!f)return out('other');
  const ws=words(f);
  // EGO's own act wins when the line is the one EGO sent.
  const line=lineOf(st,npcId,opts);
  if(line&&line.source==='ego'){
    const e=egoAct(st,line.text,npcId);
    if(e)return out(e.act,{about:e.about&&e.about!==npcId?e.about:(e.act==='favour'||e.act==='ask_other'||e.act==='news'||e.act==='offer'?about:null),via:'ego',...(e.act==='boast'?{value:boastValue(raw),topic:e.topic||null}:{}),...(e.act==='thanks'?{sub:BYE.test(f)?'bye':'thanks'}:{})});
  }
  // thanks and goodbye: a short line, or one that starts with the words
  if((THANKS.test(f)||BYE.test(f))&&ws.length<=8&&!q)return out('thanks',{sub:BYE.test(f)&&!THANKS.test(f)?'bye':THANKS.test(f)&&!BYE.test(f)?'thanks':/^(?:dzieki|dziekuje|thx|thanks|thank)/.test(f)?'thanks':'bye'});
  // a greeting alone, or a greeting plus "how are you" (the rest of the line is classified when it says more)
  const g=GREET.exec(f);
  let body=f;
  if(g){
    body=f.slice(g[0].length).trim();
    if(!body)return out('greeting');
    if(words(body).length<=2&&!QWORD.test(body)&&!FAVOUR.test(body))return out('greeting');
  }
  const claims=(opts.claims||[]).map(c=>c&&c.data).filter(Boolean);
  const claimOnMe=claims.some(d=>d.subject===npcId&&d.to===npcId);
  if(ACCUSE.test(body)||(claimOnMe&&/\b(?:ty|ciebie|cie|tobie|you|your)\b/.test(body)))return out('accusation');
  if(COMFORT.test(body)||WORLD.CONSOLE_RE.test(body))return out('comfort');
  // an offer of help or a contact ("napisz do niego, powołaj się na mnie"): the person takes it or turns it down, and names the contact
  if(OFFER.test(body))return out('offer');
  // a request: "can you", "please", "tell X what you think" (a third person named makes it a favour about them)
  if((FAVOUR.test(body)||(named.length&&/\b(?:powiedz|spytaj|zapytaj|napisz)\b/.test(body)))&&!(q&&QWORD.test(body)&&!/\b(?:mozesz|czy mozesz|can you|could you|would you|will you)\b/.test(body)&&!named.length)){
    return out('favour');
  }
  if(PROPOSE.test(body))return out('proposal');
  if(named.length&&(HEARD.test(body)||claims.some(d=>d.subject!==npcId)||DRIVER.words.some(([,re])=>re.test(body))))return out('news');
  const asking=q||QWORD.test(body);
  if(asking){
    if(named.length)return out('ask_other');
    for(const [re,sub] of ABOUT)if(re.test(body))return out('ask_self',{sub});
    return out('ask_self',{sub:'other'});
  }
  let boast=null;
  try{boast=WORLD.readBoast(raw)}catch{boast=[]}
  if((boast&&boast.length)||BOAST.test(body)||(BOAST_START.test(body)&&ws.length>=4))return out('boast',{value:boast&&boast[0]?boast[0].value:boastValue(raw)});
  if(ABOUT[0][0].test(body))return out('ask_self',{sub:'how'});
  if(askedBefore(st,npcId,line))return out('answer');
  return out('other');
}

// What the person asked (docs/game-model.md 14b item 11): a row's own `asks` (copied onto the line, or found by the row id the line carries), else a small reading of the words.
const ASK_KINDS=['smalltalk','invite','opinion','marek','check','talk','other'];
const fold=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l').replace(/[’']/g,'');
function asksOf(npcId,m){
  if(!m)return 'other';
  if(ASK_KINDS.includes(m.asks))return m.asks;
  const row=m.week&&WEEK.events.find(e=>e.id===m.week);
  if(row&&ASK_KINDS.includes(row.asks))return row.asks;
  const f=fold([m.pl,m.us,m.text].filter(Boolean).join(' | ')),has=re=>re.test(f);
  if(has(/skad (?:ta |to |ten )?(?:data|wiesz|masz|to)|od kogo (?:to )?(?:slyszal|wiesz|masz)|wyjasnic|kiedy to slyszal|where did you (?:hear|get)|explain (?:that|the date)/))return 'check';
  if(npcId!=='adam'&&has(/\bmark(?:u|a|iem|owi)\b|\bmarek\b|\bmarc(?:u|iem)\b|slyszal\w* o nim|co u niego|about marek|heard about marek/))return 'marek';
  if(has(/wpadniesz|przyjdziesz|przyjdz\b|masz ochote|chcesz (?:isc|wpasc|przyjsc|wpadac)|pamietasz o \d|zapraszam|bedziesz (?:tam|w)|come by|are you coming|will you come|want to (?:come|join)/))return 'invite';
  if(has(/biore\?|brac\?|co o tym (?:myslisz|sadzisz)|co sadzisz|jak (?:ci sie|myslisz)|czy warto|co radzisz|prawda to\?|what do you think|should i\b|worth it/))return 'opinion';
  if(has(/co tam|co u ciebie|jak (?:tam|leci|sie masz|minal|sie trzymasz)|co slychac|u ciebie (?:spokojnie|ok|dobrze|tez)|a ty co robisz|co robisz|co za tydzien|how are you|how is it going|what are you up to|whats up|how are you holding/))return 'smalltalk';
  if(has(/pogadamy|masz (?:chwile|minute)|znajdziesz chwile|jestes tam|zyjesz|odpiszesz|mozna liczyc na odpowiedz|moge liczyc na odpowiedz|czy cos sie stalo|\bhalo\b|odpisz|mozemy pogadac|pogadasz|porozmawiasz|wysluchasz|gadamy|moge cos (?:ci )?(?:napisac|powiedziec)|you there|are you alive|will you answer|can we talk|got a minute|will you talk|chat\?/))return 'talk';
  return 'other';
}
// What the answer did, by the kind of the question: invite yes | maybe | no, opinion for | against, marek deflect | story, the rest as one move.
const NO_INVITE=/\b(?:nie dam rady|nie moge|nie wpadne|nie przyjde|nie bedzie mnie|nie ide|cant|can t|wont|not coming|i cant)\b/;
const MAYBE_INVITE=/\b(?:jesli dam rade|jak dam rade|moze wpadne|if i can|if i manage|maybe)\b/;
const AGAINST=/\b(?:nie warto|nie bral|nie kupuj|odpusc|raczej nie|bym nie|not worth|dont|wouldnt|skip it)\b/;
const FILES=/\b(?:plik\w*|wyniosl\w*|zabral\w*|files?|took)\b/;
function moveOf(ask,text){
  const f=fold(text).replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ');
  switch(ask){
    case 'talk':return 'here';
    case 'invite':return NO_INVITE.test(f)?'no':MAYBE_INVITE.test(f)?'maybe':'yes';
    case 'opinion':return AGAINST.test(f)?'against':'for';
    case 'smalltalk':return 'plain';
    case 'marek':return FILES.test(f)?'story':'deflect';
    case 'check':return 'vague';
    default:return 'vague';
  }
}
// The line of the person that the player's line answers: the nearest line of theirs before it.
function questionOf(st,npcId,line){
  const list=(st.chats&&st.chats[npcId])||[];
  for(let i=(line?list.indexOf(line):list.length)-1;i>=0;i--)if(list[i].who==='npc'&&list[i].source!=='past')return list[i];
  return null;
}
// classify(...), and for an answer: what was asked (ask), what the answer did (move), and the line that asked (question).
function classify(st,npcId,text,opts={}){
  const c=classifyBase(st,npcId,text,opts);
  if(c.act==='answer'){
    const line=lineOf(st,npcId,opts),q=questionOf(st,npcId,line),ask=asksOf(npcId,q);
    Object.assign(c,{ask,move:moveOf(ask,text),question:q&&(q.week||q.id)||null});
  }
  return c;
}
// The subject of a boast when WORLD.readBoast found no slot: nothing (the reply then uses a variant without it).
function boastValue(){return null}

return {ACTS,ASK_KINDS,classify,egoAct,lineOf,norm,asksOf,moveOf,questionOf};
})();
