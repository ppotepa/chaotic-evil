'use strict';
/* The Overmind in play, the shared base: tunable numbers, the agenda book and log, people's state, names, registers and the line banks, the chance draw and the model's voicing of openers. The parts share helpers through PLAY_KIT; the public object OVERMIND_PLAY is assembled in game/play/hour.js. See that file for the full description of the acts. */
const PLAY_KIT={};
(()=>{
const OPEN=15*60,END=25*60,DAY_MIN=1440;
const PER_HOUR=2,WRITE_HOUR=1,WRITE_DAY=6,WRITE_PERSON=2,QUIET=180,OWN_GAP=90;
const NIGHT=0.35;   // offstage acts outside the live window happen at this share of the evening rate
// Chance per hour that a person who can do the act does it (the evening rate).
const RATE={warn:0.55,verify:0.4,gossip:0.3,brag:0.3,proof:0.3,status:0.035,help:0.5,confront:0.35,question:0.25,news:0.1,small:0.05};
const PRIORITY=['write_it','pressure','warn','verify','gossip','brag','status'];
const FEMALE=['marta','ania','kasia','ewa'];

const W=()=>WORLD;
const npcs=()=>W().NPCS;
const absOf=st=>st.day*DAY_MIN+st.minute;
const live=st=>st.minute>=OPEN&&st.minute<=END;

/* ------------------------------------------------------------------ bookkeeping (saved in state.world.agenda) */
function book(st){
  const w=W().ensure(st);
  const a=(w.agenda&&typeof w.agenda==='object')?w.agenda:(w.agenda={});
  a.writes??={};a.per??={};a.asked??={};a.news??={};a.status??={};a.pool??=[];a.verified??={};a.bragged??={};a.reach??=null;a.pressAt??=-1e9;a.said??={day:-1,texts:[]};a.mine??={};a.asks??={};
  return a;
}
const dayKey=(st,id)=>st.day+':'+id;
function log(st,e){
  const w=W().ensure(st);
  const rec={type:'agenda',npc:e.npc,act:e.act,target:e.target??null,motive:e.motive||'',day:st.day,minute:st.minute};
  for(const k of Object.keys(e))if(!(k in rec))rec[k]=e[k];
  w.log.push(rec);
  return rec;
}
// What has reached It so far: people's lines, the inbox and the street (forum, paper).
function reachCount(st){
  let n=0;
  for(const id of Object.keys(st.chats||{}))for(const m of st.chats[id]||[])if(m&&m.who==='npc')n++;
  n+=(st.mail||[]).filter(m=>m&&m.folder!=='sent').length;
  n+=(st.street||[]).length;
  return n;
}

/* ------------------------------------------------------------------ people's state */
function presence(st,id){return PRESENCE.status(st,id)}
function awake(st,id){
  const w=W().ensure(st);if(w.departed[id])return false;
  const h=Math.floor(st.minute/60)%24;
  if(h>=8&&h<23)return true;
  if(!live(st))return false;   // the small hours: the town sleeps
  const s=presence(st,id);return s==='online'||s==='invisible';
}
const sus=(st,id)=>W().ensure(st).suspect[id]||0;
const trust=(st,id)=>W().ensure(st).img[id]?.trust??50;
function fallen(st,id){
  const d=W().ensure(st).domains[id]||{},v=Object.values(d);
  return v.some(x=>x>=3)||v.filter(x=>x>=2).length>=2;
}
const endedToday=(st,id)=>{const w=W().ensure(st);return !!(w.ended&&w.ended[id]===st.day)};
const isContact=(st,id)=>!!(st.contacts?.[id]&&!st.contacts[id].stranger&&st.chats?.[id]);
// Beliefs a person may pass on: held with confidence, about someone else, planted by It somewhere up the chain (or seeded by the week).
function passable(st,id){
  const w=W().ensure(st),min=W().TH.minHopConf;
  return w.beliefs.filter(b=>b.holder===id&&b.subject!==id&&b.c>=min&&((b.via||[]).includes('it')||b.week)).sort((x,y)=>y.c-x.c||(x.subject+x.pred<y.subject+y.pred?-1:1));
}
// Absolute minute of a person's last line to It (null if none).
function lastLineAt(st,id){
  const msgs=st.chats?.[id]||[];
  for(let i=msgs.length-1;i>=0;i--){
    const m=msgs[i];if(m.who!=='npc')continue;
    let x=Number.isFinite(m.min)?m.min:null;
    if(x==null){const r=/^(\d\d):(\d\d)$/.exec(m.at||'');if(r){x=+r[1]*60+ +r[2];if(x<10*60)x+=DAY_MIN}}
    return x==null?null:(m.day??st.day)*DAY_MIN+x;
  }
  return null;
}
// A message from this person to It already waits in the queue for the next hours (an authored week event, or ours).
const queuedFrom=(st,id,within=120)=>(st.queue||[]).some(e=>e.from===id&&(e.to||'it')==='it'&&(e.kind==='chat')&&e.day*DAY_MIN+e.minute-absOf(st)<=within);

/* ------------------------------------------------------------------ names and lines */
const nameOf=id=>{
  const p=PEOPLE[id]||null,side=CATALOG_DATA.SIDE.find(s=>s.id===id);
  return p?[p.name,p.en]:side?side.name:[id,id];
};
const form=(id,c)=>(NAME_FORMS[id]?.[c])||nameOf(id)[0];
const g=(id,m,f)=>FEMALE.includes(id)?f:m;
const DOMAIN_WORD={work:['w pracy','at work'],money:['z pieniędzmi','with money'],home:['w domu','at home'],friends:['ze znajomymi','with friends'],
  club:['w klubie','at the club'],institutions:['z urzędami','with the authorities'],digital:['na forum','on the forum'],street:['na mieście','around town']};
// Each person's own small news (no claims about anyone): what fills their week.
const OWN_NEWS={
  adam:[['przeglądam ogłoszenia w kurierze. może coś się trafi','going through the ads in the Courier. maybe something turns up'],['posprzątałem wreszcie piwnicę, same stare płyty główne','finally cleaned the basement, nothing but old motherboards']],
  marta:[['ewa jeszcze raz potwierdziła salę na piątek. będzie nas chyba dziesięcioro','Ewa confirmed the room for Friday again. there might be ten of us'],['drukuję listę obecności na piątek, dopisać cię?','printing the attendance list for Friday, shall I add you?']],
  robert:[['dwa laptopy dziś w serwisie, jeden zalany herbatą','two laptops in the shop today, one drowned in tea'],['postawiłem nowy serwer pod forum, chodzi jak złoto','set up a new box for the forum, runs like a dream']],
  ania:[['wywołałam zdjęcia z ostatniego spotkania, wyszły lepiej niż myślałam','got the prints from the last meeting, better than I thought'],['kupiłam nowy film do aparatu, w piątek robię zdjęcia','bought a new roll of film, taking pictures on Friday']],
  piotr:[['trafiłem na giełdzie zasilacz za grosze','found a power supply at the swap meet for peanuts'],['skręcam komputer dla kuzyna z części, które leżały w garażu','building my cousin a PC out of parts from the garage']],
  kasia:[['zamknęłam wrześniowe rozliczenie klubu, wszystko się zgadza','closed the club books for September, everything adds up'],['bank znowu podniósł opłatę za konto klubu, masakra','the bank raised the club account fee again, ugh']],
  tomek:[['na zmianie spokój, szef wziął wolne','quiet shift, the boss took the day off'],['dostałem grafik na przyszły tydzień, same popołudnia','got next week\'s schedule, all afternoons']],
  ewa:[['w domu kultury malują korytarz, ale sala 2 zostaje dla klubu','they are painting the hall corridor, but room 2 stays the club\'s'],['zapisałam klub w kalendarzu sali do grudnia','put the club in the hall calendar until December']],
  jacek:[['zrobiłem na forum dział z ogłoszeniami, zajrzyj','made a classifieds section on the forum, take a look'],['wyrzuciłem dziś trzech spamerów z forum','kicked three spammers off the forum today']]
};
/* A person's register: Marta, Kasia and Ewa write correct Polish with a capital; the others write casually, without diacritics. */
const PROPER=['marta','kasia','ewa'];
const FOLD={ą:'a',ć:'c',ę:'e',ł:'l',ń:'n',ó:'o',ś:'s',ź:'z',ż:'z',Ą:'A',Ć:'C',Ę:'E',Ł:'L',Ń:'N',Ó:'O',Ś:'S',Ź:'Z',Ż:'Z'};
const fold=t=>t.replace(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g,c=>FOLD[c]);
const sentences=t=>t.charAt(0).toUpperCase()+t.slice(1).replace(/([.?!]\s+)(\p{Ll})/gu,(m,a,b)=>a+b.toUpperCase());
// English too: the proper three write sentences with capitals, the casual six keep a lower-case "i"
const lowI=t=>t.replace(/\bI\b(?=[\s']|$)/g,'i');
const reg=(id,p)=>PROPER.includes(id)?[sentences(p[0]),sentences(p[1])]:[fold(p[0]),lowI(p[1])];
// Who the player knows: Marek from the first message, anyone else once a line was exchanged (a person who never wrote to It is not named).
const knows=(st,id)=>id==='adam'||((st.chats&&st.chats[id])||[]).length>0;
// What was said today (any person): no two people send the same words in one day. Saved in the agenda book.
function usedToday(st){const a=book(st);return a.said&&a.said.day===st.day?a.said.texts:[]}
function remember(st,a,pl){if(!a.said||a.said.day!==st.day)a.said={day:st.day,texts:[]};a.said.texts.push(pl)}
// The variant for this person that nobody used today (the start is seeded by person and day; the memory decides).
// The same words in another register or case are the same words.
const foldWords=t=>plainWords(String(t||'')).replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
// What this person already wrote to It in the week (a.mine[id], folded): a person never repeats an agenda text.
const wrote=(a,id,pl)=>((a.mine&&a.mine[id])||[]).includes(foldWords(pl));
function pick(st,id,kind,pool){
  const a=book(st),used=usedToday(st).map(foldWords),start=Math.floor(draw(st,id,'v:'+kind)*pool.length);
  for(let k=0;k<pool.length;k++){const c=reg(id,pool[(start+k)%pool.length]);if(!used.includes(foldWords(c[0]))&&!wrote(a,id,c[0]))return c}
  for(let k=0;k<pool.length;k++){const c=reg(id,pool[(start+k)%pool.length]);if(!wrote(a,id,c[0]))return c}   // another person used it today; this one never did
  return null;   // every variant was used by this person already: nothing more to say in these words
}
const POOL_HELP=[
  ['nie wiem, co robić. wszystko mi się sypie. znajdziesz chwilę?','I don\'t know what to do. everything is falling apart. got a minute?'],
  ['mam ciężki dzień i nie mam z kim pogadać. masz chwilę?','rough day and nobody to talk to. got a minute?'],
  ['wszystko jakoś się posypało, nie ogarniam. możemy pogadać?','everything somehow fell apart and I can\'t cope. can we talk?'],
  ['potrzebuję kogoś, kto mnie wysłucha. jesteś tam?','I need someone who will listen. are you there?'],
  ['kiepsko jest u mnie ostatnio. pogadasz ze mną?','things have been bad on my end lately. will you talk to me?']];
const POOL_HELP_ADAM=[
  ['nie wiem już, co ludzie o mnie mówią, ale wszystko mi się sypie. możemy pogadać?','I don\'t even know what people say about me any more, but everything is falling apart. can we talk?'],
  ['nikt nie oddzwania, nie mam roboty, a teraz jeszcze to. masz chwilę?','nobody calls back, no job, and now this too. got a minute?'],
  ['ostatnio wszystko mi się wali. pogadamy?','everything keeps collapsing lately. shall we talk?'],
  ['od kilku dni nic mi nie wychodzi. możemy pogadać?','nothing has worked for me for days. can we talk?'],
  ['nie mam do kogo zadzwonić, więc piszę do ciebie. masz minutę?','nobody to call, so I am writing to you. got a minute?'],
  ['jakoś nie daję rady sam z tym wszystkim. porozmawiasz ze mną?','I am not coping with all of this alone. will you talk to me?']];
const POOL_CONFRONT=[
  ['słuchaj, różne rzeczy słyszę o tym, co opowiadasz ludziom. o co ci chodzi?','listen, I keep hearing about the things you tell people. what are you up to?'],
  ['ludzie powtarzają mi twoje historie. co ty właściwie robisz?','people keep repeating your stories to me. what exactly are you doing?'],
  ['coś mi tu nie gra w tym, co ostatnio gadasz. wyjaśnisz?','something does not add up in what you have been saying lately. will you explain?'],
  ['wiesz, że wszystko się rozchodzi? po co to robisz?','you know everything gets around, right? why are you doing this?']];
const confrontAbout=sub=>[
  [`powiedz mi wprost: to ty mówiłeś ludziom o ${form(sub,'loc')}?`,`tell me straight: was it you telling people about ${nameOf(sub)[1]}?`],
  [`czy to prawda, że rozpowiadałeś coś o ${form(sub,'loc')}? pytam wprost`,`is it true you were spreading something about ${nameOf(sub)[1]}? I am asking straight`],
  [`ktoś mi powiedział, że to od ciebie wiadomo coś o ${form(sub,'loc')}. zgadza się?`,`someone told me what is known about ${nameOf(sub)[1]} comes from you. is that right?`]];
const questionAbout=(sub,from)=>{
  const f=from?[form(from,'nom'),nameOf(from)[1]]:null,fem=from&&FEMALE.includes(from)?'a':'';
  const sp=form(sub,'loc'),se=nameOf(sub)[1];
  const out=[
    [`słyszałeś o ${sp}? ludzie coś gadają i nie wiem, co o tym myśleć`,`did you hear about ${se}? people are saying something and I don't know what to make of it`],
    [`co właściwie wiesz o ${sp}? różne rzeczy do mnie dochodzą`,`what do you actually know about ${se}? I keep hearing different things`],
    [`wiesz coś o ${sp}? chcę sprawdzić, zanim w to uwierzę`,`do you know anything about ${se}? I want to check before I believe it`]];
  if(f)out.unshift([`słyszałeś o ${sp}? ${f[0]} mi coś mówił${fem} i nie wiem, co o tym myśleć`,`did you hear about ${se}? ${f[1]} told me something and I don't know what to make of it`],
    [`${f[0]} wspomniał${fem} coś o ${sp}. wiesz, o co chodzi?`,`${f[1]} mentioned something about ${se}. do you know what it is about?`]);
  return out;
};
const POOL_SMALL=[
  // the short visit is spoken in the person's gender (see smallPool)
  ['co tam u ciebie? ja dziś bez sił','how are you doing? I\'m wiped out today'],
  ['co za tydzień, co? jeszcze tylko do piątku','what a week, huh? just until Friday'],
  ['nudzi mi się. gadamy?','I\'m bored. chat?'],
  ['jak ci mija wieczór? u mnie nic ciekawego','how is your evening going? nothing much here'],
  ['długi dzień za mną. a ty co robisz?','long day behind me. what are you up to?'],
  ['wpadłem tylko zapytać, jak się trzymasz','just dropped in to ask how you are holding up'],
  ['cisza dzisiaj, aż dziwnie. u ciebie też?','so quiet today it is odd. same on your side?']];
function line(kind,st,id,x){
  switch(kind){
    case 'help':return pick(st,id,'help',id==='adam'?POOL_HELP_ADAM:POOL_HELP);
    case 'confront':return pick(st,id,'confront',x&&x.subject&&knows(st,x.subject)?confrontAbout(x.subject):POOL_CONFRONT);
    case 'question':return pick(st,id,'question',questionAbout(x.subject,knows(st,x.from)?x.from:null));
    case 'news':return x&&x.departed
      ?pick(st,id,'gone',[[`wiesz, że ${form(x.subject,'nom')} wyjechał${FEMALE.includes(x.subject)?'a':''}? tak po prostu`,`did you know ${nameOf(x.subject)[1]} left town? just like that`],
        [`${form(x.subject,'nom')} podobno wyjechał${FEMALE.includes(x.subject)?'a':''} z miasta. słyszałeś?`,`apparently ${nameOf(x.subject)[1]} left town. did you hear?`]])
      :x&&x.domain?pick(st,id,'life',[[`słyszałeś o ${form(x.subject,'loc')}? coś się u ${g(x.subject,'niego','niej')} dzieje ${DOMAIN_WORD[x.domain][0]}`,`did you hear about ${nameOf(x.subject)[1]}? there is trouble for ${g(x.subject,'him','her')} ${DOMAIN_WORD[x.domain][1]}`],
        [`u ${g(x.subject,'niego','niej')} ${DOMAIN_WORD[x.domain][0]} chyba coś nie tak. wiesz coś o ${form(x.subject,'loc')}?`,`something seems off for ${g(x.subject,'him','her')} ${DOMAIN_WORD[x.domain][1]}. do you know anything about ${nameOf(x.subject)[1]}?`]])
      :reg(id,x.own);
    case 'proof':{const t=W().legendLine(x.entry,'proof');return [t.pl,t.en]}
    case 'small':return pick(st,id,'small',POOL_SMALL.map(p=>[FEMALE.includes(id)?p[0].replace('wpadłem','wpadłam'):p[0],p[1]]));
  }
  return ['hej','hey'];
}
const STATUS={
  busy:['nie teraz','not now'],
  tired:id=>[g(id,'zmęczony','zmęczona'),'tired'],
  week:['co za tydzień','what a week'],
  meeting:['piątek 18:00, sala 2','Friday 6pm, room 2']
};

/* ------------------------------------------------------------------ the model voices openers */
const sayText=r=>{const s=r&&Array.isArray(r.ops)&&r.ops.find(o=>o&&o.kind==='SAY');return s&&s.data&&typeof s.data.text==='string'&&s.data.text.trim()?s.data.text.trim():null};
// When the model is on, the opener is asked for at once with @OPEN by:<npc> why:<motive>; its SAY replaces the bank line if the
// message is still queued. With the model off nothing happens (the bank line stands), so play stays deterministic.
function voice(st,e){
  const on=CLOCK.modelOn();
  const hook=typeof LLMHOOK.reply==='function'?LLMHOOK.reply:null;   // optional: the reply slot is empty without a model
  if(!on||!hook||!e)return null;
  // say: the bank line the model's opener replaces, in the game's language, so the model voices that news and invents none.
  const bank=SETTINGS.get('region',st)==='PL'?e.pl:e.en;
  const ghost={...st,opening:{npc:e.from,why:e.motive,say:typeof bank==='string'&&bank.trim()?bank:null}};
  return Promise.resolve().then(()=>{
    // A skip may have delivered the opener before this microtask. Do not spend a request on it.
    if(st.over||!st.queue.includes(e))return null;
    return hook(ghost,e.from,e.motive,{channel:'chat',opener:true});
  }).then(r=>{
    const text=sayText(r),q=st.queue.includes(e)&&!st.over?e:null,used=!!(text&&q);
    // optional: the model client sets LLMHOOK.done (the dataset's verdict of the opener), a headless game has none
    if(r&&r.callId&&LLMHOOK.done)LLMHOOK.done(r.callId,{applied:used?[{op:'SAY'}]:[],dropped:used?[]:[{op:'SAY',reason:text?'delivered':'no_line'}],via:'model'});
    if(!used)return null;   // no line, or already delivered: the bank line stands
    q.pl=q.en=text;q.voiced=true;
    return text;
  }).catch(()=>null);
}

function draw(st,who,what){return W().rng([W().ensure(st).seed,'agenda',st.day,st.minute,who,what].join('|'))()}
Object.assign(PLAY_KIT,{log,W,live,npcs,awake,sus,trust,RATE,draw,endedToday,dayKey,passable,line,pick,STATUS,fallen,END,isContact,WRITE_PERSON,queuedFrom,presence,lastLineAt,absOf,OWN_GAP,OWN_NEWS,knows,DAY_MIN,wrote,foldWords,form,PROPER,sentences,fold,lowI,g,WRITE_DAY,remember,reg,voice,OPEN,QUIET,book,reachCount,NIGHT,PRIORITY,PER_HOUR,WRITE_HOUR});
})();
