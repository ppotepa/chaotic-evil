'use strict';
/* The Overmind in play (docs/game-model.md 10): each game hour the town acts on its own, so the world moves without the player.
   OVERMIND_PLAY.hour runs on the bus event hour.struck, during play, "Czekaj" and the night offstage alike (clock.js emits it on
   every full hour of every tick), so waiting and stepping give the same world.
   Each hour at most two agenda acts, chosen per person from their state (suspicion of It, trust, beliefs they hold, Marek's
   domains, a talk they ended today, mood, need, the hour and their presence), seeded by the world seed (no Math.random):
     gossip   one belief hop to a circle mate (WORLD.spread; only what It planted, never a new claim)
     verify   a person who doubts It asks a friend to confirm a story It told (the SUSPECT op: heard elsewhere -1; It told the
              friend too, or the friend holds a story of another kind, +1)
     warn     a suspicious person warns a circle mate (WORLD.warnOne, the day tick's own rule); the warned cools toward It
     write_it a message to It: help (the fallen), confront (high suspicion), question ("słyszałeś o Marku?"), news (trust),
              small talk (high trust). At most one an hour and six a day, only from contacts who are online in the live window;
              delivered by CLOCK.schedule a few minutes later with its motive. The line comes from the bank below; when the model
              is on, the opener is voiced by LLMHOOK.reply with @OPEN by:<npc> why:<motive> (state.opening, world.js frameOf).
     brag     the legend (game-model 8.3a): pass on what Artur claimed about his past ("mówił, że robił w Warszawie"); an admirer inflates it,
              a doubter laughs at it and carries it_boasts (WORLD.legendPass); the two compare notes, so two versions of one slot collide here
     write_it also proof: a doubter asks It to prove a boast ("pokażesz te okładki?"), inside the same write budget
     status   the description line follows their state ("nie teraz", "zmęczony", "co za tydzień")
     pressure when nothing reached It for three hours of the live window, the director raises one event that fits the state.
   Everything is logged in state.world.log as {type:'agenda', npc, act, target, motive, day, minute}.
   Globals used at call time: WORLD, CLOCK, PRESENCE, CATALOG_DATA, NAME_FORMS, PEOPLE, LLMHOOK (all optional but WORLD). */
const OVERMIND_PLAY=(()=>{
const OPEN=15*60,END=25*60,DAY_MIN=1440;
const PER_HOUR=2,WRITE_HOUR=1,WRITE_DAY=6,WRITE_PERSON=2,QUIET=180,OWN_GAP=90;
const NIGHT=0.35;   // offstage acts outside the live window happen at this share of the evening rate
// Chance per hour that a person who can do the act does it (the evening rate).
const RATE={warn:0.55,verify:0.4,gossip:0.3,brag:0.3,proof:0.3,status:0.035,help:0.5,confront:0.35,question:0.25,news:0.1,small:0.05};
const PRIORITY=['write_it','pressure','warn','verify','gossip','brag','status'];
const FEMALE=['marta','ania','kasia','ewa'];

const W=()=>typeof WORLD!=='undefined'?WORLD:null;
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
function presence(st,id){return typeof PRESENCE!=='undefined'&&PRESENCE.status?PRESENCE.status(st,id):(st.contacts?.[id]?.status||'offline')}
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
  const p=(typeof PEOPLE!=='undefined'&&PEOPLE[id])||null,side=(typeof CATALOG_DATA!=='undefined'?CATALOG_DATA.SIDE:[]).find(s=>s.id===id);
  return p?[p.name,p.en]:side?side.name:[id,id];
};
const form=(id,c)=>(typeof NAME_FORMS!=='undefined'&&NAME_FORMS[id]?.[c])||nameOf(id)[0];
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

/* ------------------------------------------------------------------ candidates */
// A candidate act: {npc, act, rate, prio, run()} where run() does it and returns the log entry (or null when it no longer fits).
function candidates(st,a){
  const w=W().ensure(st),out=[],isLive=live(st),day=st.day;
  for(const id of npcs()){
    if(w.departed[id]||!awake(st,id))continue;
    const s=sus(st,id),t=trust(st,id),circle=W().neighbours(id).filter(n=>n!==id&&!w.departed[n]&&W().circleMates(id,n));
    const cast=circle.filter(n=>npcs().includes(n));
    // warn: a suspicious person warns a circle mate who suspects It less (the day tick's rule)
    if(s>=W().TH.warnAt){
      const to=cast.filter(n=>(w.suspect[n]||0)<s-1&&!(w.alarm&&w.alarm['warn:'+day+':'+id+':'+n])).sort();
      if(to.length)out.push({npc:id,act:'warn',rate:RATE.warn,run:()=>{
        const b=to[Math.floor(draw(st,id,'warn-to')*to.length)],r=W().warnOne(st,id,b,day);
        if(!r.ok)return null;
        W().imgDelta(st,b,'trust',-3,day);
        return log(st,{npc:id,act:'warn',target:b,motive:`${id} doubts It (suspicion ${s}) and warns ${b}`,level:r.level});
      }});
    }
    // verify: a doubter (or someone who ended a talk with It today, or caught a clash) checks a story It told with a friend
    const clash=w.log.some(e=>e.type==='alarm'&&e.npc===id&&e.day>=day-1);
    if((s>=1||endedToday(st,id)||clash)&&!a.verified[dayKey(st,id)]){
      const stories=passable(st,id).filter(b=>(b.via||[]).includes('it'));
      const friends=cast.filter(n=>awake(st,n)).sort();
      if(stories.length&&friends.some(f=>stories.some(b=>b.subject!==f&&!a.verified[id+'|'+b.subject+'|'+b.pred+'|'+f])))out.push({npc:id,act:'verify',rate:RATE.verify*(endedToday(st,id)||clash?1.5:1),run:()=>verify(st,a,id,stories,friends)});
    }
    // gossip: one hop of something It planted, to a circle mate
    const hops=[];
    for(const b of passable(st,id))for(const n of circle)if(n!==b.subject&&W().hopCheck(st,b.subject,b.pred,id,n,day).ok&&!W().holds(st,n,b.subject,b.pred))hops.push({b,n});
    if(hops.length)out.push({npc:id,act:'gossip',rate:RATE.gossip,run:()=>{
      const h=hops[Math.floor(draw(st,id,'gossip-to')*hops.length)];
      const r=W().spread(st,h.b.subject,h.b.pred,id,h.n,{day});
      if(!r.ok)return null;
      return log(st,{npc:id,act:'gossip',target:h.n,motive:`${id} passes on what they heard about ${h.b.subject}`,subject:h.b.subject,pred:r.pred});
    }});
    // brag: pass on (or laugh at) what Artur claimed about his past, to a circle mate who has not heard that value of the slot
    const L=Array.isArray(w.legend)?w.legend:[];
    const tales=[];
    for(const e of L.filter(x=>x.to===id))for(const n of cast)if(!a.bragged[e.id+'|'+n]&&!L.some(x=>x.to===n&&x.slot===e.slot&&W().sameValue(e.slot,x.base,e.base)))tales.push({e,n});
    if(tales.length)out.push({npc:id,act:'brag',rate:RATE.brag,run:()=>{
      const t=tales[Math.floor(draw(st,id,'brag-to')*tales.length)];
      a.bragged[t.e.id+'|'+t.n]=1;
      const r=W().legendPass(st,id,t.n,t.e.id,{day});
      if(!r.ok)return null;
      const line=r.line[SETTINGS.get('region',st)==='PL'?'pl':'en'];
      return log(st,{npc:id,act:'brag',target:t.n,motive:r.mock?`${id} laughs at what Artur claimed and tells ${t.n}`:`${id} passes on what Artur claimed about his past to ${t.n}`,
        slot:t.e.slot,value:r.entry.value,mock:r.mock,clash:r.clash,text:line});
    }});
    // status: the description line follows the state, once a day
    if(st.contacts?.[id]&&!a.status[dayKey(st,id)]&&!['ruined','cutoff'].includes(st.contacts[id].descKind)){
      const pick=s>=3||endedToday(st,id)?['busy',STATUS.busy]:fallen(st,id)||W().deriveMood(st,id)==='tense'||st.minute>=23*60?['tired',STATUS.tired(id)]
        :id==='marta'&&day>=5?['meeting',STATUS.meeting]:day>=2?['week',STATUS.week]:null;
      const cur=st.contacts[id].desc;
      if(pick&&!(Array.isArray(cur)&&cur[0]===pick[1][0]))out.push({npc:id,act:'status',rate:RATE.status*(pick[0]==='busy'||pick[0]==='tired'?3:1),run:()=>{
        a.status[dayKey(st,id)]=pick[0];
        const at=Math.min(st.minute+1+Math.floor(draw(st,id,'status-at')*9),END);
        if(typeof CLOCK!=='undefined')CLOCK.schedule(st,{id:'as'+day+'_'+st.minute+'_'+id,day,minute:at,kind:'status',from:id,pl:pick[1][0],en:pick[1][1],motive:pick[0]});
        return log(st,{npc:id,act:'status',target:null,motive:`${id} sets the status: ${pick[0]}`,text:pick[1][0]});
      }});
    }
    // write_it: only contacts, online now, in the live window, not just after their own line and not over the budgets
    if(isLive&&st.minute<=END-30&&isContact(st,id)&&!endedToday(st,id)&&(a.per[dayKey(st,id)]||0)<WRITE_PERSON&&!queuedFrom(st,id)){
      const p=presence(st,id),last=lastLineAt(st,id);
      if((last==null||absOf(st)-last>=OWN_GAP)&&(p==='online'||(p==='invisible'&&s>=3))){
        const wr=writeKind(st,a,id,s,t);
        if(wr&&(p==='online'||wr.kind==='confront'))out.push({npc:id,act:'write_it',rate:RATE[wr.kind],run:()=>writeIt(st,a,id,wr)});
      }
    }
  }
  return out;
}
// What a person would write to It now, by their state (first that fits): help, confront, question, news, small talk.
function writeKind(st,a,id,s,t){
  const w=W().ensure(st),day=st.day;
  if(fallen(st,id)){
    if(a.asked[id+'|help|'+day])return null;
    // no request to talk on a day when both have written already: the line continues (a sentence of news from the person's own week) or there is none
    if(exchangedToday(st,id)){
      const own=OWN_NEWS[id],i=a.news[id+':n']||0;
      return own&&i<own.length&&!a.news[dayKey(st,id)]?{kind:'news',own:own[i],i,motive:`${id} goes on after the talk with a sentence of their own week`}:null;
    }
    return {kind:'help',motive:id==='adam'?'his life fell apart this week; he turns to It for help':`${id} is down and asks It for help`};
  }
  if(s>=3&&!a.asked[id+'|confront|'+day]&&!a.asked[id+'|confront|'+(day-1)]){   // a confrontation every other day at most
    const b=passable(st,id).find(b=>(b.via||[]).includes('it'));
    return {kind:'confront',subject:b?b.subject:null,motive:`${id} suspects It (${s}) and confronts it`+(b?` about ${b.subject}`:'')};
  }
  const doubt=(Array.isArray(w.legend)?w.legend:[]).find(e=>e.to===id&&e.from==='it'&&e.take==='doubtful'&&!a.asked[id+'|proof|'+e.id]);
  if(doubt&&!a.asked[id+'|proof|'+day])return {kind:'proof',entry:doubt,motive:`${id} doubts what It claimed about its past (${doubt.slot}: ${doubt.value}) and asks for proof`};
  const heard=passable(st,id).find(b=>b.via&&b.via.length&&b.via[0]!=='it'&&npcs().includes(b.subject)&&knows(st,b.subject)&&!a.asked[id+'|q|'+b.subject]);
  if(heard&&t>=40)return {kind:'question',subject:heard.subject,from:heard.via[0],motive:`heard about ${heard.subject} from ${heard.via[0]}; wants It's take`};
  if(t>=65&&!a.news[dayKey(st,id)]){
    const gone=Object.keys(w.departed).filter(n=>n!==id&&w.departed[n]&&w.departed[n].day>=day-1&&knows(st,n)).sort()[0];
    if(gone)return {kind:'news',subject:gone,departed:true,motive:`${id} trusts It and tells it ${gone} left town`};
    const life=[...w.log].reverse().find(e=>e.type==='life'&&e.npc!==id&&knows(st,e.npc)&&e.day>=day-1&&e.stage>=2&&!a.asked[id+'|n|'+e.npc+'|'+e.domain]);
    if(life)return {kind:'news',subject:life.npc,domain:life.domain,motive:`${id} trusts It and brings news about ${life.npc}`};
    const own=OWN_NEWS[id];
    if(own){const i=a.news[id+':n']||0;if(i<own.length)return {kind:'news',own:own[i],i,motive:`${id} trusts It and shares their own news`}}
  }
  if(t>=70&&!a.asked[id+'|small|'+day]&&!a.asked[id+'|small|'+(day-1)])return {kind:'small',i:(a.asked[id+'|small:n']||0),motive:`${id} likes It and wants to chat`};
  return null;
}
/* What a person may ask It again. Every question line (with a ? in it) is kept in a.asks[id] {evId, day, topic}. A person who owes It nothing writes
   when no earlier question of theirs is unanswered and unseen; the same question unanswered is asked once more, after two days, in other words that refer to
   the first ("pytałam już, ale ..."), and never a third time. gate returns {block} or {reask}. */
/* A new trace of a subject reached a person since a day: a spread of it to them, or a life event of the subject (stage 2 and up) on a later day. Day granularity. */
function traceSince(st,id,subject,sinceAbs){
  const w=W().ensure(st),d0=Math.floor(sinceAbs/DAY_MIN);
  return w.log.some(e=>e.day>d0&&((e.type==='spread'&&e.subject===subject&&e.to===id)||(e.type==='life'&&e.npc===subject&&e.stage>=2)));
}
// both wrote today: the player and this person (a line of the past does not count)
const exchangedToday=(st,id)=>{const c=(st.chats?.[id]||[]).filter(m=>m.source!=='past'&&(m.day??st.day)===st.day);return c.some(m=>m.who==='it')&&c.some(m=>m.who==='npc')};
const owes=(st,id)=>!!(st.presence&&st.presence.queue&&st.presence.queue[id]);
function topicOf(wr){return wr.kind==='help'||wr.kind==='small'||wr.kind==='proof'?wr.kind:wr.subject?'about:'+wr.subject:null}
function gate(st,a,id,wr){
  const chat=st.chats?.[id]||[],lastIt=(()=>{for(let i=chat.length-1;i>=0;i--)if(chat[i].who==='it')return i;return -1})();
  const open=(a.asks[id]||[]).map(e=>{const i=chat.findIndex(m=>m.week===e.evId);return {e,i,seen:i>=0&&chat[i].seenAt!==null,answered:i>=0&&i<lastIt}}).filter(x=>!x.answered);
  if(open.some(x=>!x.seen))return {block:true};   // an earlier question of theirs is unanswered and unseen: wait
  const topic=topicOf(wr);
  const same=topic?open.filter(x=>x.e.topic===topic):[];
  if(same.length>=2)return {block:true};
  if(same.length===1)return st.day-same[0].e.day>=2?{reask:true}:{block:true};
  // a question about a person that the player answered is not asked again, unless a new trace of that person reached this one since: then the line refers to the answer
  if(topic&&/^about:/.test(topic)&&wr.kind!=='confront'){
    // the person's own earlier question about the subject, from the agenda or from a row of the week, that the player answered
    const sub=topic.slice(6),forms=['nom','gen','dat','acc','ins','loc'].map(c=>foldWords(form(sub,c)));
    const asked=m=>m.who==='npc'&&/^(agenda|followup|week)$/.test(m.source||'')&&/\?/.test(m.pl||m.text||'')&&forms.some(f=>new RegExp('(^| )'+f+'( |$)').test(foldWords(m.pl||m.text||'')));
    let at=-1,n=0;chat.forEach((m,i)=>{if(i<lastIt&&asked(m)&&chat.slice(i+1).some(y=>y.who==='it')){at=i;n++}});
    if(n>=2)return {block:true};   // asked twice and answered twice: that is enough for one week
    if(at>=0){
      if(!traceSince(st,id,sub,(chat[at].day??st.day)*DAY_MIN))return {block:true};
      const ans=chat.slice(at+1).find(m=>m.who==='it');
      return {after:true,nothing:!!ans&&NOTHING.test(foldWords(ans.text||ans.pl||''))};
    }
  }
  return {};
}
// the answer the player gave was "I know nothing": the new question says so
const NOTHING=/nie wiem|nic pewnego|nie chce powtarzac|nie zgadywac|tyle co ty|nic nie slyszal/;
const AFTER=(id,pl,en,nothing)=>{
  const low=s=>s.charAt(0).toLowerCase()+s.slice(1);
  const pre=nothing?['mówiłeś, że nic nie wiesz, ale ','you said you know nothing, but ']:['wiem, co mówiłeś, ale ','I know what you said, but '];
  return PROPER.includes(id)?[sentences(pre[0]+low(pl)),pre[1]+low(en)]:[fold(pre[0])+pl,lowI(pre[1])+low(en)];
};
const REASK=(id,pl,en)=>{
  const low=s=>s.charAt(0).toLowerCase()+s.slice(1),pre=g(id,'pytałem','pytałam')+' już, ale zapytam jeszcze raz: ';
  return PROPER.includes(id)?[pre.charAt(0).toUpperCase()+pre.slice(1)+low(pl),'I asked already, but once more: '+low(en)]:[fold(pre)+pl,'asked already, but once more: '+en];
};
function writeIt(st,a,id,wr){
  const day=st.day;
  if((a.writes[day]||0)>=WRITE_DAY)return null;
  if(owes(st,id))return null;   // the person owes It nothing before they have been answered: no new line while It waits for theirs
  const gt=gate(st,a,id,wr);
  if(gt.block)return null;
  const l=line(wr.kind,st,id,wr);
  if(!l)return null;
  let [pl,en]=l;
  if(gt.reask)[pl,en]=REASK(id,pl,en);
  if(gt.after)[pl,en]=AFTER(id,pl,en,gt.nothing);
  if(wrote(a,id,pl))return null;
  (a.mine[id]??=[]).push(foldWords(pl));
  remember(st,a,pl);
  const at=Math.min(st.minute+3+Math.floor(draw(st,id,'write-at')*10),END-1);
  const evId='ag'+day+'_'+st.minute+'_'+id;
  // a request to talk that is overtaken (both have written by the time it is due) turns into a sentence of the person's own week (talk-order form: open)
  const own=wr.kind==='help'&&OWN_NEWS[id]&&OWN_NEWS[id][a.news[id+':n']||0],cont=own?reg(id,own):null;
  const e=typeof CLOCK!=='undefined'?CLOCK.schedule(st,{id:evId,day,minute:at,kind:'chat',from:id,to:'it',pl,en,motive:wr.motive,...(cont?{forms:{open:{pl:cont[0],en:cont[1]}}}:{})}):null;
  if(!e)return null;
  if(cont)a.news[id+':n']=(a.news[id+':n']||0)+1;   // that sentence of their week is spent, used or not
  a.writes[day]=(a.writes[day]||0)+1;
  a.per[dayKey(st,id)]=(a.per[dayKey(st,id)]||0)+1;
  if(/\?/.test(pl))(a.asks[id]??=[]).push({evId,day,topic:topicOf(wr)||wr.kind});
  if(wr.kind==='help'||wr.kind==='confront')a.asked[id+'|'+wr.kind+'|'+day]=1;
  if(wr.kind==='question')a.asked[id+'|q|'+wr.subject]=1;
  if(wr.kind==='proof'){a.asked[id+'|proof|'+wr.entry.id]=1;a.asked[id+'|proof|'+day]=1}
  if(wr.kind==='news'){a.news[dayKey(st,id)]=1;if(wr.own)a.news[id+':n']=(a.news[id+':n']||0)+1;if(wr.domain)a.asked[id+'|n|'+wr.subject+'|'+wr.domain]=1}
  if(wr.kind==='small'){a.asked[id+'|small|'+day]=1;a.asked[id+'|small:n']=(a.asked[id+'|small:n']||0)+1}
  const rec=log(st,{npc:id,act:'write_it',target:'it',motive:wr.motive,kind:wr.kind,id:evId,at});
  voice(st,e);
  return rec;
}
// A friend confirms (they hold the same story from another chain), contradicts (they hold another kind of story about the same
// person) or knows nothing. The change of suspicion goes through the engine's SUSPECT op and its limits.
function verify(st,a,id,stories,friends){
  const w=W().ensure(st),day=st.day;
  const asked=(b,f)=>a.verified[id+'|'+b.subject+'|'+b.pred+'|'+f];
  const pairs=[];for(const b of stories)for(const f of friends)if(f!==b.subject&&!asked(b,f))pairs.push({b,f});
  if(!pairs.length)return null;
  const {b,f}=pairs[Math.floor(draw(st,id,'verify')*pairs.length)];
  a.verified[dayKey(st,id)]=1;a.verified[id+'|'+b.subject+'|'+b.pred+'|'+f]=1;   // each story is checked with each friend once
  const C=W().CATALOG,mine=C[b.pred];
  const theirs=w.beliefs.filter(x=>x.holder===f&&x.subject===b.subject);
  let result='unknown',delta=0;
  const same=theirs.filter(x=>x.pred===b.pred&&!(x.via||[]).includes(id));
  if(same.some(x=>(x.via||[])[0]==='it'))result='echo',delta=1;            // It told the friend the same thing: It tells everyone
  else if(same.length)result='confirmed',delta=-1;                        // the friend heard it elsewhere
  else if(theirs.some(x=>x.pred!==b.pred&&C[x.pred]&&mine&&C[x.pred].category!==mine.category&&x.c>=W().TH.conflictConf))result='contradicted',delta=1;
  let applied=false;
  if(delta&&!(delta<0&&!(w.suspect[id]>0))){const r=W().applyOps(st,[{kind:'SUSPECT',data:{npc:id,delta}}],{day});applied=r.applied.length>0}
  const lg=W().legendCompare?W().legendCompare(st,id,f,{day,via:'verify'}):{ok:false,slots:[]};   // they compare what It told them about its past too
  return log(st,{npc:id,act:'verify',target:f,motive:`${id} asks ${f} to confirm what It said about ${b.subject}`,subject:b.subject,pred:b.pred,result,applied,...(lg.ok?{clash:lg.slots}:{})});
}

/* ------------------------------------------------------------------ the director's pressure */
const weekday=day=>(5+day)%7;   // day 0 = Friday 1 Sep 2006; 0 = Sunday
const POOL=[
  {id:'club_reminder',fit:st=>st.day>=4&&st.day<7,kind:'mail',from:'club',
    subject:['Przypomnienie: spotkanie w piątek','Reminder: Friday meeting'],
    text:['W piątek o 18:00 spotkanie klubu Piksel w sali 2 domu kultury. Prosimy o potwierdzenie obecności. Zarząd klubu','The Pixel Club meets on Friday at 6pm in room 2 of the community hall. Please confirm you are coming. The club board']},
  {id:'hall_notice',fit:st=>weekday(st.day)>=1&&weekday(st.day)<=5,kind:'mail',from:'hall',
    subject:['Zmiana godzin sekretariatu','Office hours change'],
    text:['Uprzejmie informujemy, że w tym tygodniu sekretariat domu kultury czynny jest do 17:00. Sekretariat','Please note that this week the community hall office is open until 5pm. The office']},
  {id:'forum_swap',fit:()=>true,kind:'post',from:'jacek',channel:'forum',
    subject:['[Forum Piksel] Giełda części: co macie na zbyciu?','[Pixel Forum] Parts swap: what have you got to spare?'],
    text:['Zbieram listę na sobotnią giełdę. Wpisujcie, co oddacie albo sprzedacie. J.','Collecting a list for the Saturday swap. Post what you will give away or sell. J.']},
  {id:'forum_quiet',fit:st=>fallen(st,'adam'),kind:'post',from:'jacek',channel:'forum',
    subject:['[Forum Piksel] Ktoś ma kontakt z marek_84?','[Pixel Forum] Anyone in touch with marek84?'],
    text:['Nie loguje się od paru dni, a miał oddać mi płytę. Jak ktoś go widzi, niech da znać. J.','He has not logged in for days and still has my CD. If anyone sees him, let me know. J.']},
  {id:'elektrobud_offer',fit:st=>!fallen(st,'adam'),kind:'mail',from:'elektrobud',
    subject:['Promocja wrześniowa','September offer'],
    text:['Nagrywarki DVD i pamięci USB w cenach hurtowych do końca września. Elektrobud, sklep i serwis','DVD burners and USB sticks at wholesale prices until the end of September. Elektrobud, shop and service']},
  {id:'firm_notice',fit:st=>st.day>=2,kind:'mail',from:'firm',
    subject:['Ankieta po zmianach w firmie','Survey after the changes at the firm'],
    text:['Net-SERWIS prosi byłych i obecnych klientów o krótką opinię o naszych usługach. Dział kadr','Net-Service asks former and current customers for a short opinion of our services. HR department']}
];
function pressure(st,a){
  if(!live(st)||st.minute>END-60||typeof CLOCK==='undefined')return null;   // not in the last hour, when It is going to sleep
  const t=absOf(st),open=st.day*DAY_MIN+OPEN;
  const since=Math.max(a.reach?a.reach.at:open,open,a.pressAt);
  if(t-since<QUIET)return null;
  if((st.queue||[]).some(e=>(e.to||'it')==='it'&&(e.kind==='chat'||e.kind==='mail')&&e.day*DAY_MIN+e.minute-t<=30))return null;
  const fit=POOL.filter(p=>!a.pool.includes(p.id)&&p.fit(st));
  if(!fit.length)return null;
  return {npc:'director',act:'pressure',rate:1,run:()=>{
    const p=fit[Math.floor(draw(st,'director','pool')*fit.length)];
    const at=Math.min(st.minute+2+Math.floor(draw(st,'director','at')*8),END);
    const e=CLOCK.schedule(st,{id:'ap'+st.day+'_'+st.minute+'_'+p.id,day:st.day,minute:at,kind:p.kind,from:p.from,to:'it',channel:p.channel,
      subject_pl:p.subject[0],subject_en:p.subject[1],pl:p.text[0],en:p.text[1],motive:'director: quiet for three hours'});
    if(!e)return null;
    a.pool.push(p.id);a.pressAt=t;
    return log(st,{npc:'director',act:'pressure',target:'it',motive:`nothing reached It for ${Math.round((t-since)/60)} hours: ${p.id}`,event:p.id,id:e.id,at});
  }};
}

/* ------------------------------------------------------------------ the model voices openers */
const sayText=r=>{const s=r&&Array.isArray(r.ops)&&r.ops.find(o=>o&&o.kind==='SAY');return s&&s.data&&typeof s.data.text==='string'&&s.data.text.trim()?s.data.text.trim():null};
// When the model is on, the opener is asked for at once with @OPEN by:<npc> why:<motive>; its SAY replaces the bank line if the
// message is still queued. With the model off nothing happens (the bank line stands), so play stays deterministic.
function voice(st,e){
  const on=typeof CLOCK!=='undefined'&&typeof CLOCK.modelOn==='function'&&CLOCK.modelOn();
  const hook=typeof LLMHOOK!=='undefined'&&LLMHOOK&&typeof LLMHOOK.reply==='function'?LLMHOOK.reply:null;
  if(!on||!hook||!e)return null;
  const ghost={...st,opening:{npc:e.from,why:e.motive}};
  return Promise.resolve().then(()=>hook(ghost,e.from,e.motive,{channel:'chat',opener:true})).then(r=>{
    const text=sayText(r);if(!text)return null;
    const q=(st.queue||[]).find(x=>x.id===e.id);if(!q)return null;   // already delivered: the bank line stands
    q.pl=q.en=text;q.voiced=true;
    return text;
  }).catch(()=>null);
}

/* ------------------------------------------------------------------ the hour */
function draw(st,who,what){return W().rng([W().ensure(st).seed,'agenda',st.day,st.minute,who,what].join('|'))()}
// hour(state, h): at most two acts, at most one that writes to It. Returns the log entries of this hour.
function hour(st,h){
  if(!st||st.over||!W())return [];
  const a=book(st),t=absOf(st),n=reachCount(st);
  if(!a.reach||a.reach.n!==n)a.reach={n,at:t};
  const cands=candidates(st,a);
  const press=pressure(st,a);if(press)cands.push(press);
  const night=live(st)?1:NIGHT;
  const kept=[];
  for(const c of cands){
    const u=draw(st,c.npc,c.act);
    const rate=c.act==='pressure'?1:c.act==='write_it'?c.rate:c.rate*night;
    if(u<rate)kept.push({c,u});
  }
  kept.sort((x,y)=>PRIORITY.indexOf(x.c.act)-PRIORITY.indexOf(y.c.act)||x.u-y.u||(x.c.npc<y.c.npc?-1:1));
  const done=[];let writes=0;
  for(const {c} of kept){
    if(done.length>=PER_HOUR)break;
    if(c.act==='write_it'&&writes>=WRITE_HOUR)continue;
    if(c.act==='pressure'&&writes)continue;             // a message is already on its way to It
    if(done.some(d=>d.npc===c.npc&&c.npc!=='director'))continue;   // one act a person an hour
    const r=c.run();
    if(!r)continue;
    if(c.act==='write_it')writes++;
    done.push(r);
  }
  return done;
}
const api={traceSince,exchangedToday,AFTER,hour,candidates,reachCount,voice,line,gate,REASK,POOL,RATE,PER_HOUR,WRITE_HOUR,WRITE_DAY,QUIET};
BUS.on('hour.struck',(e,st)=>hour(st,e.data.hour));
return api;
})();
if(typeof module!=='undefined'&&module.exports)module.exports={OVERMIND_PLAY};
