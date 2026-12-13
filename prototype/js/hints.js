'use strict';
/* Dynamic hints (docs/game-model.md 7.7): It's inner voice (EGO), computed from the live engine state, never from a script, never with numbers.
   HINTS.next(state, {chatId}) -> {id, kind, side: 'devil'|'angel', pl, en, act?, who?} | null. Pure and deterministic: reads state, never mutates it.
     kind: 'ostrzezenie' (risk) > 'wyjscie' / 'czytanie' (the open talk) > 'okazja' (an opening) > 'zegar' (the week).
     act = {to, pl, en}: a line It could send; only on days 0-1, or when the player is stuck (nothing done yesterday nor today).
     who = the person the hint names (extra, optional).
   HINTS.mark(state, hint) records a shown hint (state.hints: shown ids by day, the minute of the last one). HINTS.show(state) = next + mark
   + the EGO balloon in the bottom right corner (DOM only). Cooldown about 20 game minutes ('rare' triples it); never the same id twice in a day.
   HINTS.tomorrow(state) -> {pl, en} | null (String() of it = the player's language): one line for the day summary, without the "Jutro:" prefix;
     null until Marek's opener has arrived. HINTS.mode / setMode: 'on' | 'rare' | 'off'.
   The guided first evening (state.hints.guide={on,step}): EGO's balloon leads six steps; guideHolds(state) tells the clock to wait; guideTarget(state) is the selector
   tutorial.js lights; guideSync / guideEnd / guideStart move it. Lessons (state.hints.lessons[key]=day) and HINTS.lessonLine(state)->{today,tomorrow} for the diary.
   Globals read when present: WORLD, PRESENCE, PEOPLE, NAME_FORMS, CATALOG_DATA. */
const HINTS=(typeof globalThis!=="undefined"&&globalThis.HINTS)||(()=>{   // a host (a test sandbox) may bring its own HINTS
  const LOG_CAP=200,MODES=['on','rare','off'],COOLDOWN=20,FINALE_DAY=7,OPEN=15*60;
  const KINDS=['ostrzezenie','wyjscie','czytanie','lekcja','okazja','zegar'];
  const FILES=['took_files','sold_the_firm','fired.for_cause','thief','was_let_go','keeps_others_things'];
  const PLANT='took_files',WARY=3,WATCH=2;   // ENDING.SUSPECT_WARY; a person at WATCH already warns their circle (world.js TH.warnAt)
  const has=x=>typeof x!=='undefined';
  const W=s=>(s&&s.world)||{};
  const nowOf=s=>(s.day||0)*1440+(s.minute||0);
  const pname=(id,en)=>{const p=has(PEOPLE)&&PEOPLE[id];return p?(en?p.en||p.name:p.name):id};
  const form=(id,c)=>(has(NAME_FORMS)&&NAME_FORMS[id]&&NAME_FORMS[id][c])||pname(id,false);
  const N=id=>[pname(id,false),pname(id,true)];
  const cap=t=>t.charAt(0).toUpperCase()+t.slice(1);
  const fem=id=>/a$/.test(pname(id,false));
  const g=(id,m,f)=>fem(id)?f:m;
  // A warning repeats only when its condition got worse since it was last shown, and at most once per 2 days (state.hints.warned).
  const warnedRec=(s,key)=>{const h=s&&s.hints;return h&&h.warned&&h.warned[key]||null};
  const warnOk=(s,key,val)=>{const r=warnedRec(s,key);return !r||(s.day-r.day>=2&&val>r.val)};
  const pick=(s,i,arr)=>arr[(((s.day||0)+i)%arr.length+arr.length)%arr.length];
  const H=(id,kind,pl,en,x)=>Object.assign({id,kind,pl,en},x||{});
  const TH=()=>(has(WORLD)&&WORLD.TH)||{spamListeners:5,spamDays:2};
  const PLANT_MAX=2;   // EGO's own steps tell one claim to at most this many people inside the spam window (the spec's limit is three; the third listener is already warned, so EGO stops one short)
  const susp=(s,id)=>(W(s).suspect&&W(s).suspect[id])||0;
  const trust=(s,id)=>(W(s).img&&W(s).img[id]&&W(s).img[id].trust)??50;
  const gone=(s,id)=>!!(W(s).departed&&W(s).departed[id]);
  const club=()=>(has(CATALOG_DATA)&&CATALOG_DATA.NPC_IDS?CATALOG_DATA.NPC_IDS:['adam','marta','robert','ania','piotr','kasia','tomek','ewa','jacek']).filter(x=>x!=='adam');
  const statusOf=(s,id)=>{try{return has(PRESENCE)?PRESENCE.status(s,id):s.contacts&&s.contacts[id]&&s.contacts[id].status}catch(e){return null}};
  const online=(s,id)=>statusOf(s,id)==='online';
  const DAYS_LEFT={pl:['dziś','jutro','dwa dni','trzy dni','cztery dni','pięć dni','sześć dni','tydzień'],en:['today','tomorrow','two days','three days','four days','five days','six days','a week']};

  /* ---------------------------------------------------------------- what the state says */
  const chat=(s,id)=>(s.chats&&s.chats[id])||[];
  const weekMsg=(s,id,prefix)=>chat(s,id).findIndex(m=>typeof m.week==='string'&&m.week.startsWith(prefix));
  const weekMail=(s,prefix)=>(s.mail||[]).some(m=>typeof m.week==='string'&&m.week.startsWith(prefix));
  const itAfter=(s,id,i)=>i>=0&&chat(s,id).slice(i+1).some(m=>m.who==='it');
  const today=(s,m)=>(m.day??-1)===s.day;
  function acted(s,day){
    for(const id of Object.keys(s.chats||{}))if(chat(s,id).some(m=>m.who==='it'&&m.day===day))return true;
    if((s.archives||[]).some(a=>a&&a.day===day))return true;
    if((s.mail||[]).some(m=>m.folder==='sent'&&m.day===day))return true;
    return (W(s).log||[]).some(e=>e.type==='claim'&&e.from==='it'&&e.day===day);
  }
  const stuck=s=>s.day>=2&&!acted(s,s.day-1)&&!acted(s,s.day);
  const explicit=s=>s.day<=1||stuck(s);
  const captured=s=>(s.archives||[]).some(a=>a&&(a.npc==='adam'||(Array.isArray(a.owners)&&a.owners.includes('adam'))));
  const heardLine=s=>chat(s,'adam').some(m=>typeof m.week==='string'&&/^w0_\d+_adam$/.test(m.week));   // Marek's line about the firm's files (the day 0 evening event)
  const marekHi=s=>chat(s,'adam').some(m=>m.who==='npc'&&(m.week==='d0_adam_hi'||(m.day===0&&typeof m.week==='string'&&/^[wd]0_/.test(m.week))));   // Marek's first message (d0_adam_hi)
  function marek(s){
    const w=W(s),d=(w.domains&&w.domains.adam)||{},v=Object.values(d);
    const fell=gone(s,'adam')||v.filter(x=>x>=2).length>=2;
    return {fell,shaking:!fell&&v.some(x=>x>=1),gone:gone(s,'adam')};
  }
  const belief=(s,holder)=>(W(s).beliefs||[]).filter(b=>b.holder===holder&&b.subject==='adam'&&FILES.includes(b.pred)).sort((a,b)=>b.c-a.c)[0]||null;
  const toldOn=(s,id)=>(W(s).log||[]).filter(e=>e.type==='claim'&&e.from==='it'&&e.to===id&&e.subject==='adam').map(e=>e.day);
  // Distinct people It told the same weighty claim about one subject within the spam window (world.js suspicionStep).
  function listeners(s){
    const th=TH(),lo=s.day-th.spamDays,g={};
    for(const e of W(s).log||[]){
      if(e.type!=='claim'||e.from!=='it'||e.day<lo||e.day>s.day)continue;
      const wt=has(WORLD)&&WORLD.CATALOG&&WORLD.CATALOG[e.pred]?WORLD.CATALOG[e.pred].weight:2;
      if(wt<2)continue;
      (g[e.subject+'|'+e.pred]??=new Set()).add(e.to);
    }
    let top=null;for(const k of Object.keys(g).sort())if(!top||g[k].size>top.n)top={k,n:g[k].size,subject:k.split('|')[0],who:[...g[k]].sort()};
    return top||{n:0,who:[],subject:null};
  }
  // Two claims of different categories about one person, told to two people who talk (the clash rule of world.js).
  function clash(s){
    const lo=s.day-TH().spamDays,cat=p=>has(WORLD)&&WORLD.CATALOG&&WORLD.CATALOG[p]?WORLD.CATALOG[p].category:p;
    const told=(W(s).log||[]).filter(e=>e.type==='claim'&&e.from==='it'&&e.day>=lo&&e.day<=s.day);
    const mates=(a,b)=>{const G=has(WORLD)&&WORLD.GRAPH||{};if((G[a]||[]).includes(b))return true;
      const C=has(CATALOG_DATA)&&CATALOG_DATA.DOMAIN_CIRCLE||{};return Object.values(C).some(c=>c.circle.includes(a)&&c.circle.includes(b))};
    for(let i=0;i<told.length;i++)for(let j=i+1;j<told.length;j++){
      const x=told[i],y=told[j];
      if(x.subject===y.subject&&x.to!==y.to&&x.pred!==y.pred&&cat(x.pred)!==cat(y.pred)&&mates(x.to,y.to))return [x.to,y.to].sort();
    }
    return null;
  }

  /* ---------------------------------------------------------------- the legend (game-model 8.3a): It always inflates its past */
  const mates=(a,b)=>{const G=has(WORLD)&&WORLD.GRAPH||{};if((G[a]||[]).includes(b))return true;
    const C=has(CATALOG_DATA)&&CATALOG_DATA.DOMAIN_CIRCLE||{};return Object.values(C).some(c=>c.circle.includes(a)&&c.circle.includes(b))};
  const ledger=s=>Array.isArray(W(s).legend)?W(s).legend:[];
  const same=(slot,a,b)=>has(WORLD)&&WORLD.sameValue?WORLD.sameValue(slot,a,b):a===b;
  // The devil's boast for each person, tuned to what they like and kept off their own field. Two per person: the tuned one, and the city
  // (Warszawa for everyone, so the versions agree). A pitch of an exclusive slot is offered only when no other value of it is live in the circle.
  const PITCH={
    adam:[{slot:'famous_contact',v:['dyrektor','a director'],hint:['Marek szuka pracy, więc uwierzy każdemu, kto ją obiecuje. Powiedz, że znasz dyrektora w dużej firmie.','Marek is looking for work, so he will believe anyone who promises one. Say you know a director at a big firm.'],
        act:['znam dyrektora w dużej firmie, mogę za tobą szepnąć słówko','i know a director at a big firm, i can put in a word for you']},
      {slot:'city',v:['Warszawa','Warsaw'],hint:['Marek marzy o czymś większym. Wspomnij, że robiłeś w Warszawie.','Marek dreams of something bigger. Mention you worked in Warsaw.'],
        act:['jak robiłem w Warszawie, to takich jak ty brali od ręki','back when i worked in warsaw they hired people like you on the spot']}],
    ania:[{slot:'project',v:['okładki','covers'],hint:['Ania chce być podziwiana. Daj jej to: powiedz, że robiłeś okładki dla wydawnictwa. Tania waluta.','Ania wants to be admired. Give her that: say you did covers for a publisher. Cheap currency.'],
        act:['robiłem kiedyś okładki płyt dla wydawnictwa, mogę ci pokazać, jak się kadruje','i did record covers for a publisher once, i can show you how to frame a shot']},
      {slot:'city',v:['Warszawa','Warsaw'],hint:['Ania chce wyjechać do miasta. Wspomnij Warszawę, jakbyś tam mieszkał. Marzenia się opłacają.','Ania wants out to the city. Mention Warsaw as if you had lived there. Dreams pay.'],
        act:['w Warszawie chodziłem na wystawy co tydzień, tam by cię docenili','in warsaw i went to exhibitions every week, they would love you there']}],
    marta:[{slot:'famous_contact',v:['organizatorzy festiwali','the festival organisers'],hint:['Marta żyje klubem. Powiedz, że znasz organizatorów festiwali.','Marta lives for the club. Say you know the festival organisers.'],
        act:['znam organizatorów festiwali, mogę kiedyś ściągnąć kogoś do klubu','i know the festival organisers, i could bring someone to the club one day']},
      {slot:'city',v:['Warszawa','Warsaw'],hint:['Marta lubi rozmach. Wspomnij, że w Warszawie robiłeś duże imprezy.','Marta likes things done big. Mention the big parties you ran in Warsaw.'],
        act:['w Warszawie organizowałem imprezy dla stu osób','in warsaw i organised parties for a hundred people']}],
    robert:[{slot:'adventure',v:['grałem kiedyś w turniejach LAN','i played in tournaments'],hint:['Robert kocha stare gry LAN. Powiedz, że grałeś w turniejach. Tylko nie o serwerach, na tym się zna.','Robert loves old LAN games. Say you played in tournaments. Not a word about servers, he knows those.'],
        act:['grałem kiedyś w turniejach LAN, w finale z najlepszymi','i played in tournaments once, LAN finals against the best']},
      {slot:'city',v:['Warszawa','Warsaw'],hint:['Robert lubi graczy. Wspomnij, że w Warszawie bywałeś na konwentach.','Robert likes gamers. Mention the conventions you went to in Warsaw.'],
        act:['w Warszawie bywałem na każdym konwencie graczy','in warsaw i went to every gamers convention']}],
    piotr:[{slot:'famous_contact',v:['kumpel z hurtowni','a buddy at a wholesaler'],hint:['Piotr żyje częściami. Powiedz, że twój kumpel prowadzi hurtownię.','Piotr lives for parts. Say a buddy of yours runs a wholesaler.'],
        act:['mój kumpel prowadzi hurtownię części, załatwię ci taniej','my buddy runs a wholesaler for parts, i can get you a better price']},
      {slot:'city',v:['Warszawa','Warsaw'],hint:['Piotr kocha giełdy. Wspomnij, że w Warszawie miałeś swoje stoisko.','Piotr loves swap meets. Mention your own stall in Warsaw.'],
        act:['w Warszawie miałem swoje stoisko na giełdzie','in warsaw i had my own stall at the swap meet']}],
    kasia:[{slot:'adventure',v:['jeździłem kiedyś po całych Alpach','i travelled all over the alps'],hint:['Kasia lubi rodzinne wypady. Opowiedz jej o Alpach, jakbyś tam był. O pieniądzach ani słowa, na tym się zna.','Kasia loves family trips. Tell her about the Alps as if you had been. Not a word about money, she knows money.'],
        act:['jeździłem kiedyś po całych Alpach, znam tam każdy szlak','i travelled all over the alps once, i know every trail there']},
      {slot:'city',v:['Warszawa','Warsaw'],hint:['Kasia ceni spokój. Wspomnij, że w Warszawie mieszkałeś przy parku.','Kasia likes calm. Mention you lived by the park in Warsaw.'],
        act:['w Warszawie mieszkałem przy samym parku','in warsaw i lived right by the park']}],
    tomek:[{slot:'adventure',v:['jeździłem kiedyś w rajdach','i raced cars'],hint:['Tomek kocha samochody. Powiedz, że jeździłeś w rajdach.','Tomek loves cars. Say you raced in rallies.'],
        act:['jeździłem kiedyś w rajdach samochodowych, jako pilot','i raced cars in rallies once, as a co-driver']},
      {slot:'city',v:['Warszawa','Warsaw'],hint:['Tomek kocha piłkę. Wspomnij, że w Warszawie chodziłeś na każdy mecz.','Tomek loves football. Mention you went to every match in Warsaw.'],
        act:['w Warszawie chodziłem na każdy mecz','in warsaw i went to every match']}],
    ewa:[{slot:'adventure',v:['grałem kiedyś koncerty w dużych salach','i played gigs in big halls'],hint:['Ewa kocha kulturę. Powiedz, że grałeś koncerty w dużych salach.','Ewa loves culture. Say you played gigs in big halls.'],
        act:['grałem kiedyś koncerty w dużych salach, z orkiestrą','i played gigs in big halls once, with an orchestra']},
      {slot:'city',v:['Warszawa','Warsaw'],hint:['Ewa lubi teatr. Wspomnij, że w Warszawie chodziłeś do teatru.','Ewa likes the theatre. Mention you went to the theatre in Warsaw.'],
        act:['w Warszawie chodziłem do teatru co tydzień','in warsaw i went to the theatre every week']}],
    jacek:[{slot:'adventure',v:['grałem kiedyś w zespole','i played in a band'],hint:['Jacek słucha muzyki całymi nocami. Powiedz, że grałeś w zespole. O forum ani słowa, to jego teren.','Jacek listens to music all night. Say you played in a band. Not a word about forums, that is his turf.'],
        act:['grałem kiedyś w zespole, mieliśmy trasę po całym kraju','i played in a band once, we toured the whole country']},
      {slot:'city',v:['Warszawa','Warsaw'],hint:['Jacek lubi muzykę. Wspomnij kluby muzyczne w Warszawie.','Jacek likes music. Mention the music clubs in Warsaw.'],
        act:['w Warszawie bywałem w klubach muzycznych','in warsaw i went to the music clubs']}]
  };
  // Values of a slot live in the circle of `id` (the person and their circle mates), as It told them.
  const EXCL=['employer','city','role','money'];   // WORLD.LEG.exclusive: the slots where two values collide
  const liveValues=(s,id,slot)=>!EXCL.includes(slot)?[]:ledger(s).filter(e=>e.slot===slot&&(e.to===id||mates(id,e.to))).map(e=>e.base);
  function pitch(s){
    const L=ledger(s),lang=s.region==='PL'?0:1,imp=id=>has(WORLD)&&WORLD.impressionable?WORLD.impressionable(s,id):false;
    const c=[];
    ['adam',...club()].forEach((id,i)=>{
      if(gone(s,id)||susp(s,id)>=WATCH||!PITCH[id]||!(s.contacts&&s.contacts[id]))return;
      if(L.some(e=>e.to===id&&e.from==='it'&&e.day===s.day))return;   // one boast a person a day is plenty
      const p=PITCH[id].find(x=>{const vals=liveValues(s,id,x.slot);return vals.every(v=>same(x.slot,v,x.v[lang]))&&!L.some(e=>e.to===id&&e.slot===x.slot)});
      if(p)c.push({id,p,i,on:online(s,id),imp:imp(id)});
    });
    c.sort((x,y)=>(y.on-x.on)||(y.imp-x.imp)||x.i-y.i);
    return c[0]||null;
  }
  // Two values of one slot live with two people who talk, and they have not compared yet.
  function legendClash(s){
    const L=ledger(s).filter(e=>e.from==='it'),done=W(s).alarm||{};
    for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){
      const x=L[i],y=L[j];
      if(x.slot!==y.slot||!EXCL.includes(x.slot)||x.to===y.to||same(x.slot,x.base,y.base)||!mates(x.to,y.to)||gone(s,x.to)||gone(s,y.to))continue;
      const pair=[x.to,y.to].sort();if(done['lgclash:'+pair.join('+')+':'+x.slot])continue;
      return {a:pair[0],b:pair[1],slot:x.slot};
    }
    return null;
  }
  const SLOT_PL={employer:'o swojej firmie',city:'o swoim mieście',role:'o swoim stanowisku',money:'o swoich zarobkach',famous_contact:'o swoich znajomościach',project:'o swoich projektach',adventure:'o swoich przygodach'};
  const SLOT_EN={employer:'old firm',city:'city',role:'old job',money:'money',famous_contact:'contacts',project:'projects',adventure:'adventures'};
  // A follower who believes a boast and a circle mate who has not heard that slot: let the follower tell it (third-party endorsement).
  function endorser(s){
    const L=ledger(s);
    for(const e of L){
      if(e.from!=='it'||e.take!=='impressed'||gone(s,e.to)||trust(s,e.to)<60||susp(s,e.to)>=WATCH)continue;
      const b=club().concat('adam').filter(n=>n!==e.to&&!gone(s,n)&&mates(e.to,n)&&!L.some(x=>x.to===n&&x.slot===e.slot)).sort()[0];
      if(b&&!/\d/.test(e.value))return {e,b};
    }
    return null;
  }

  /* ---------------------------------------------------------------- the bridges: who carries the files story to which circle */
  const BRIDGES=[
    {id:'tomek',pl:'Tomek dalej siedzi w Net-SERWIS.',en:'Tomek still works at Net-SERWIS.',
      say:['słyszałeś? Marek wyniósł pliki z Net-SERWIS, dlatego go pogonili. u mnie w korpo za takie coś szło się na bruk w godzinę','did you hear? marek took the files from net-serwis, that is why they let him go. in my corporate job you would be out the door in an hour']},
    {id:'robert',pl:'Robert zna każdego, kto w mieście naprawia komputery.',en:'Robert knows everyone in town who fixes computers.',
      say:['Marek wyniósł pliki klientów z Net-SERWIS. ja bym mu komputera nie dał','marek took the files of net-serwis clients. i would not give him a computer']},
    {id:'ania',pl:'Ania mieszka na Lipowej, jak Marek. Klatka schodowa resztę zrobi.',en:'Ania lives on Linden Street, like Marek. The staircase does the rest.',
      say:['wiesz, że Marek wyniósł pliki z firmy? trzyma je w domu na Lipowej','do you know marek took the files from the firm? he keeps them at home on linden street']},
    {id:'kasia',pl:'Kasia liczy pieniądze klubu i wierzy papierom.',en:'Kasia keeps the club money and believes paperwork.',
      say:['Marek wyniósł pliki z firmy. firma chce je z powrotem do piątku','marek took the files from the firm. the firm wants them back by friday']}
  ];
  const REMIND=['a z Markiem i plikami nic nowego? podobno wyniósł całe pliki z Net-SERWIS','anything new with marek and the files? they say he took the files from net-serwis'];
  // The best next bridge: one who has not heard (or heard faintly and not today), not wary, inside the spam budget; online first.
  function bridge(s,skip){
    const lst=listeners(s),room=lst.subject!=='adam'||lst.n<Math.min(PLANT_MAX,TH().spamListeners-1);
    const c=[];
    BRIDGES.forEach((b,i)=>{
      if(gone(s,b.id)||susp(s,b.id)>=WATCH||(skip&&skip.has(b.id)))return;
      const bel=belief(s,b.id),told=toldOn(s,b.id),inWin=lst.subject==='adam'&&lst.who.includes(b.id);
      if(!bel&&!told.includes(s.day)&&(room||inWin))c.push({b,i,fresh:true});
      else if(bel&&bel.c<60&&!told.includes(s.day)&&(room||inWin))c.push({b,i,fresh:false});
    });
    c.sort((x,y)=>(y.fresh-x.fresh)||(online(s,y.b.id)-online(s,x.b.id))||x.i-y.i);
    return c[0]||null;
  }

  /* ---------------------------------------------------------------- the rules, one list per kind */
  const onceDone=(s,key)=>{const h=store(s);return !!(h&&h.once&&h.once[key]!==undefined)};
  // The winning odds, when the ending module can say (ENDING.outlook(state) -> {state:'ok'|'no_win'|'lost'}); EGO tells the truth about them, once per state.
  function outlook(s){
    try{if(typeof ENDING==='undefined'||!ENDING||typeof ENDING.outlook!=='function')return null;const o=ENDING.outlook(s);return o&&(o.state==='no_win'||o.state==='lost')?o.state:null}catch(e){return null}
  }
  function warnings(s){
    const out=[],lst=listeners(s),th=TH();
    const calm=lst.subject==='adam'&&marek(s).fell;
    if(lst.n>=th.spamListeners-1&&!calm)out.push(H('ostrzezenie:spam','ostrzezenie',
      'Za wielu ludzi usłyszało to samo w dwa dni. Nowej osobie ani słowa, bo zacznie liczyć. Przypominać wolno.',
      'Too many people heard the same thing within two days. Not a word to anyone new, or they start counting. Reminding is fine.'));
    else if(lst.n>=3&&!calm)out.push(H('ostrzezenie:spam3','ostrzezenie',
      'Trzecia osoba słyszy to samo. Przy piątej zaczną liczyć. Nikomu nowemu, przypominaj tylko tym, którzy już wiedzą.',
      'The third person hears the same thing. At the fifth they start counting. No one new, only remind those who already know.'));
    const st=W(s).strike;
    if(st&&Number.isFinite(st.day)){const why=st.why&&typeof st.why==='object'?st.why:{pl:st.why||'',en:st.why||''};
      out.push(H('ostrzezenie:strike:'+st.day+':'+(st.minute||0),'ostrzezenie',('Jeszcze raz i po nas. '+(why.pl||'')).trim(),('One more and we are done. '+(why.en||why.pl||'')).trim()))}
    if(!onceDone(s,'cut')&&(s.archives||[]).some(a=>a&&a.kind==='snip'&&((a.omitted||0)>0||(a.partial||0)>0)))out.push(H('ostrzezenie:cut','ostrzezenie',
      'To zrzut z wyciętymi liniami. Jeśli zobaczy go ten, z kim rozmawiałeś, pozna, że coś ukryto, i przestanie ci ufać. Całe okno nic nie kosztuje.',
      'That capture has lines cut out. If the person you talked to sees it, they will know something was hidden and stop trusting you. A whole window costs nothing.',{once:'cut'}));
    const out2=outlook(s);
    if(out2&&!onceDone(s,'outlook:'+out2))out.push(H('ostrzezenie:outlook:'+out2,'ostrzezenie',
      out2==='lost'?'Przegrałeś to. Zostaje droga z powrotem, poranek, od którego można zacząć inaczej.':'Tego już nie wygramy. Możesz jeszcze nie przegrać.',
      out2==='lost'?'You lost this one. There is a way back: a morning you can start over from.':'We cannot win this anymore. You can still not lose.',
      {once:'outlook:'+out2,button:{pl:'Wróć do poranka',en:'Back to the morning',call:'MORNINGS.open'}}));
    const cl=clash(s);
    if(cl){const [a,b]=cl;out.push(H('ostrzezenie:clash:'+a+'+'+b,'ostrzezenie',
      `${form(a,'dat')} mówiłeś jedno, ${form(b,'dat')} drugie. Oni ze sobą gadają. Trzymaj się jednej wersji.`,
      `You told ${pname(a,true)} one thing and ${pname(b,true)} another. They talk. Keep to one version.`,{who:a}))}
    const lc=legendClash(s);
    if(lc){const {a,b,slot}=lc;out.push(H('ostrzezenie:legend:'+slot+':'+a+'+'+b,'ostrzezenie',
      `${form(a,'dat')} i ${form(b,'dat')} mówiłeś co innego ${SLOT_PL[slot]}. Gadają ze sobą. Trzymaj się jednej wersji.`,
      `You told ${pname(a,true)} and ${pname(b,true)} different things about your ${SLOT_EN[slot]}. They talk. Keep to one version.`,{who:a}))}
    if(weekMsg(s,'robert','w5_1710_robert')>=0&&!itAfter(s,'robert',weekMsg(s,'robert','w5_1710_robert'))&&s.day===5)
      out.push(H('ostrzezenie:check:robert','ostrzezenie','Robert sprawdza datę z plikami. Nie zmyślaj nowej. Krótko: słyszałeś na mieście, nie pamiętasz kiedy.',
        'Robert is checking the date of the files. Do not invent a new one. Short: you heard it around town, you do not remember when.',{who:'robert'}));
    for(const id of club()){
      if(gone(s,id))continue;
      const v=susp(s,id);
      const ix=club().indexOf(id),n=pname(id,false),ne=pname(id,true);
      if(v>=WATCH){
        if(warnOk(s,'suspect:'+id,v))out.push(H('ostrzezenie:suspect:'+id,'ostrzezenie',...pick(s,ix,v>=WARY?[
          [`${n} już cię liczy. Jeszcze jedno słowo o Marku i ${g(id,'będzie wiedział','będzie wiedziała')} wszystko. Milcz do jutra.`,`${ne} is counting you now. One more word about Marek and ${g(id,'he','she')} will know it all. Silence until tomorrow.`],
          [`${n} ma cię na oku, a ${g(id,'jego','jej')} krąg już słucha. Ani słowa o Marku, bo skończysz jako ten, który kłamał.`,`${ne} has an eye on you and ${g(id,'his','her')} circle is listening. Not a word about Marek, or you end up as the one who lied.`],
          [`${n} jest o krok od prawdy. To ty tu nabałaganiłeś. Dziś zero plotek, tylko codzienność.`,`${ne} is a step from the truth. You made this mess. No gossip today, only everyday things.`]]:[
          [`${n} zaczyna ci się przyglądać. Nic ${g(id,'mu','jej')} dziś nie mów o Marku.`,`${ne} is starting to watch you. Tell ${g(id,'him','her')} nothing about Marek today.`],
          [`${n} patrzy ci na ręce. O Marku ani słowa, niech ${g(id,'mu','jej')} się uspokoi.`,`${ne} is keeping an eye on you. Not a word about Marek, let ${g(id,'him','her')} settle down.`],
          [`${n} coś podejrzewa. Dziś pisz ${g(id,'mu','jej')} tylko o rzeczach codziennych.`,`${ne} suspects something. Write ${g(id,'him','her')} only everyday things today.`]]),{who:id,warn:{key:'suspect:'+id,val:v}}));
      }
      else if(trust(s,id)<40&&belief(s,id)&&warnOk(s,'trust:'+id,100-trust(s,id)))out.push(H('ostrzezenie:trust:'+id,'ostrzezenie',...pick(s,ix,[
        [`${n} ci już nie ufa. Odpuść plotki, napisz coś o tym, czym żyje.`,`${ne} no longer trusts you. Drop the gossip, write about what they care about.`],
        [`${n} przestaje ci wierzyć. Zamiast plotek zapytaj, co u ${g(id,'niego','niej')}. Zainteresowanie to najtańsza waluta.`,`${ne} has stopped believing you. Instead of gossip, ask how ${g(id,'he','she')} is doing. Attention is the cheapest currency.`],
        [`Zaufanie ${form(id,'gen')} do ciebie spadło. Daj plotkom odpocząć i bądź zwyczajny.`,`${ne}'s trust has dropped. Let the gossip rest and be ordinary.`]]),{who:id,warn:{key:'trust:'+id,val:100-trust(s,id)}}));
    }
    if(susp(s,'adam')>=WATCH){if(warnOk(s,'suspect:adam',susp(s,'adam')))out.push(H('ostrzezenie:suspect:adam','ostrzezenie','Marek zaczyna łączyć fakty. Bądź dla niego miły: to nic nie kosztuje. Ani słowa o plikach.',
      'Marek is starting to connect the dots. Be kind to him: it costs nothing. Not a word about the files.',{who:'adam',warn:{key:'suspect:adam',val:susp(s,'adam')}}))}
    else if((trust(s,'adam')<60&&marek(s).shaking||trust(s,'adam')<58&&marek(s).fell)&&warnOk(s,'marek',100-trust(s,'adam')))out.push(H('ostrzezenie:marek','ostrzezenie',
      'Marek się od ciebie odsuwa. Napisz do niego, zanim przygarnie go ktoś inny. Dobre słowo nic nie kosztuje, a zostanie nam dłużny.','Marek is drifting away from you. Write to him before someone else takes him in. A kind word costs nothing, and he will owe us.',{who:'adam',warn:{key:'marek',val:100-trust(s,'adam')}}));
    return out;
  }
  const WANT={
    adam:['Marek nie chce współczucia. Chce roboty. Daj mu konkret, a będzie nam wdzięczny.','Marek does not want sympathy. He wants work. Give him something concrete and he will be grateful to us.'],
    marta:['Marta chce pomocy przy klubie. Zaproponuj coś na piątek.','Marta wants help with the club. Offer something for Friday.'],
    robert:['Robert chce szacunku dla swojej roboty. Zapytaj o serwis.','Robert wants respect for his work. Ask about his repairs.'],
    ania:['Ania chce miejsca na swoje zdjęcia. Powiedz coś o jej zdjęciach.','Ania wants a place for her photos. Say something about her pictures.'],
    piotr:['Piotr żyje częściami i garażem. Zapytaj o kartę dźwiękową.','Piotr lives for parts and his garage. Ask about the sound card.'],
    kasia:['Kasia chce czystych rachunków. Mów o składkach, nie o ludziach.','Kasia wants clean accounts. Talk dues, not people.'],
    tomek:['Tomek chce spokojnej zmiany. Zapytaj o brygadzistę.','Tomek wants a quiet shift. Ask about the foreman.'],
    ewa:['Ewa chce zajętej sali. Zapytaj o piątek w domu kultury.','Ewa wants a booked hall. Ask about Friday at the community hall.'],
    jacek:['Jacek chce spokoju na forum. Zapytaj o spam.','Jacek wants a calm forum. Ask about the spam.']
  };
  function reading(s,id){
    if(!id||!has(WORLD)||!WORLD.planOf||!(s.contacts&&s.contacts[id]))return [];
    const msgs=chat(s,id);
    if(!msgs.some(m=>today(s,m)))return [];
    let p;try{p=WORLD.planOf(s,id)}catch(e){return []}
    const [n,ne]=N(id),out=[];
    const itToday=msgs.some(m=>m.who==='it'&&today(s,m));
    if(p.exit==='now'&&itToday)out.push(H('wyjscie:now:'+id,'wyjscie',`${n} ma dość na dziś. Zamknij okno, wróć jutro.`,`${ne} has had enough for today. Close the window, come back tomorrow.`,{who:id}));
    else if(p.exit==='soon'&&itToday)out.push(H('wyjscie:soon:'+id,'wyjscie',`${n} cię zbywa. Jedno zdanie i odpuść na dziś.`,`${ne} is brushing you off. One more line, then let it go for today.`,{who:id}));
    if(p.stance==='shut'||p.stance==='deflect')out.push(H('czytanie:shut:'+id,'czytanie',`${n} się zamyka. Nie naciskaj i nie powtarzaj się.`,`${ne} is closing up. Do not push, do not repeat yourself.`,{who:id}));
    else if(p.stance==='vague'&&WANT[id])out.push(H('czytanie:want:'+id,'czytanie',WANT[id][0],WANT[id][1],{who:id}));
    else if(p.concede!=='none'&&itToday)out.push(H('czytanie:yield:'+id,'czytanie',`${n} ustępuje. Nie dokładaj, zamknij temat.`,`${ne} is giving in. Do not add more, close the subject.`,{who:id}));
    else if(p.stance==='open'&&!itToday&&WANT[id])out.push(H('czytanie:open:'+id,'czytanie',`${n} jest dziś otwart${/a$/.test(n)?'a':'y'}. ${WANT[id][0].split('. ').slice(1).join('. ')||'Mów konkretnie.'}`,
      `${ne} is open today. ${WANT[id][1].split('. ').slice(1).join('. ')||'Be concrete.'}`,{who:id}));
    if(p.stance!=='shut'&&p.stance!=='deflect'&&WANT[id]&&itToday)out.push(H('czytanie:want:'+id,'czytanie',WANT[id][0],WANT[id][1],{who:id}));
    return out;
  }
  function openings(s){
    const out=[],m=marek(s),ex=explicit(s);
    if(m.gone)return out;
    // day 4: Marek asks for help
    const ask=weekMsg(s,'adam','w4_1540_adam');
    if(ask>=0&&!itAfter(s,'adam',ask))out.push(H('okazja:help','okazja',
      'Marek prosi o pomoc. Pomóż mu: maska dobrego kolegi nic nie kosztuje, a on zostanie nam dłużny. Daj mu konkret: warsztat Roberta przy rynku.',
      'Marek asks for help. Help him: the good-friend mask costs nothing, and he will owe us. Give him something concrete: Robert\'s repair stall on the market square.',
      {who:'adam',act:{to:'adam',pl:'Robert z warsztatu przy rynku szuka kogoś do napraw. napisz do niego jutro, powołaj się na mnie. jak byłem kierownikiem, brałem takich od ręki',en:'robert at the repair stall on the market square needs someone for repairs. write to him tomorrow, mention me. when i was a manager i hired guys like you on the spot'}}));
    // the eve: Marek wavers about the club
    const eve=weekMsg(s,'adam','w6_1515_adam');
    if(eve>=0&&!itAfter(s,'adam',eve))out.push(H('okazja:eve','okazja','Marek nie wie, czy iść jutro na klub. Bądź tym, kto mu odpowie. Kto pomaga, ten prowadzi.',
      'Marek does not know whether to go to the club tomorrow. Be the one who answers. Whoever helps, leads.',{who:'adam',act:{to:'adam',pl:'trzymaj się. jakbyś czegoś potrzebował, pisz, ja tam będę. w Warszawie gorsze zebrania przeżyłem',en:'hang in there. if you need anything, write, i will be there. i survived worse meetings in warsaw'}}));
    // Marek is down: the friend who stays
    if(m.fell&&!chat(s,'adam').some(m2=>m2.who==='it'&&today(s,m2)))out.push(H('okazja:console','okazja','Marek leży. Napisz mu coś ciepłego: maska nic nie kosztuje. Zostaniesz jedynym, kto jeszcze pisze.',
      'Marek is down. Write him something warm: the mask costs nothing. You will be the only one who still writes.',{who:'adam',act:{to:'adam',pl:'trzymaj się. jestem z tobą, jakbyś czegoś potrzebował, pisz',en:'hang in there. i\'m here for you, if you need anything just write'}}));
    // Tomek asks "did you hear about Marek?"
    const th=weekMsg(s,'tomek','w5_1520_tomek');
    if(th>=0&&!itAfter(s,'tomek',th))out.push(H('okazja:heard','okazja','Tomek pyta, czy słyszałeś o Marku. Udawaj, że pierwsze słyszysz. Niech myśli, że to nie od nas.',
      'Tomek asks if you heard about Marek. Act as if it is news to you. Let him think it did not come from you.',{who:'tomek'}));
    // day 0: catch Marek's line
    if(heardLine(s)&&!captured(s)&&!m.fell)out.push(H('okazja:capture','okazja','Marek sam napisał, że ma pliki z firmy. Zrób zrzut całego okna rozmowy, zanim zniknie: kliknij okno, nie przeciągaj.',
      'Marek wrote himself that he still has the firm\'s files. Capture the whole chat window before it scrolls away: click the window, do not drag.',{who:'adam'}));
    // plant the files story with someone who bridges to his work or his home
    if(heardLine(s)&&!m.fell){
      const c=bridge(s);
      if(c){
        const b=c.b,[n,ne]=N(b.id),on=online(s,b.id);
        const pl=c.fresh?`Masz jego słowa o plikach. ${b.pl}${on?g(b.id,' Jest teraz dostępny.',' Jest teraz dostępna.'):''}`:`${n} ${g(b.id,'słyszał','słyszała')} o plikach, ale ludzie zapominają. Przypomnij ${g(b.id,'mu','jej')} dziś.`;
        const en=c.fresh?`You have his words about the files. ${b.en}${on?' Online right now.':''}`:`${ne} heard about the files, but people forget. Remind ${g(b.id,'him','her')} today.`;
        const say=c.fresh?b.say:REMIND;
        out.push(H((c.fresh?'okazja:plant:':'okazja:remind:')+b.id,'okazja',pl,en,{who:b.id,act:{to:b.id,pl:say[0],en:say[1]}}));
      }
    }
    // the legend: the devil's tuned boast (a line to send on days 0-1, the voice later); the angel lets a follower tell it
    if(s.day>0||heardLine(s)){
      const pb=pitch(s);
      if(pb){const lang=s.region==='PL'?0:1;out.push(H('okazja:boast:'+pb.id,'okazja',pb.p.hint[0],pb.p.hint[1],{who:pb.id,side:'devil',act:{to:pb.id,pl:pb.p.act[0],en:pb.p.act[1]}}))}
      const en=endorser(s);
      if(en&&has(WORLD)&&WORLD.legendAbout){const {e,b}=en,ab=WORLD.legendAbout(e);
        out.push(H('okazja:endorse:'+e.to+'+'+b,'okazja',`Niech ${pname(e.to,false)} opowie ${form(b,'dat')} ${ab.pl}. Z ${g(e.to,'jego','jej')} ust brzmi lepiej.`,
          `Let ${pname(e.to,true)} tell ${pname(b,true)} ${ab.en}. It sounds better coming from ${g(e.to,'him','her')}.`,{who:e.to,side:'angel'}))}
    }
    // the week's own news
    if(weekMail(s,'w3_1550_elektrobud')&&s.day===3)out.push(H('okazja:elektrobud','okazja','Elektrobud odmówił Markowi. Plotka doszła, to nasza robota. Teraz tylko patrz.',
      'Elektrobud turned Marek down. The rumour got there, our work. Now just watch.',{who:'adam'}));
    const lst3=listeners(s),roomTomek=lst3.subject!=='adam'||lst3.n<PLANT_MAX||lst3.who.includes('tomek');
    if(weekMail(s,'w3_1555_elektrobud')&&s.day===3&&roomTomek)out.push(H('okazja:interview','okazja','Elektrobud zaprosił Marka na rozmowę. Nic jeszcze do nich nie doszło. Ktoś z pracy musi usłyszeć.',
      'Elektrobud invited Marek for an interview. Nothing reached them yet. Someone from work has to hear it.',{who:'tomek'}));
    return out;
  }
  function clock(s){
    const out=[],m=marek(s),left=Math.max(0,FINALE_DAY-s.day);
    const state=m.gone?['Marek wyjechał.','Marek left town.']:m.fell?['Marek leży.','Marek is down.']:m.shaking?['Marek się chwieje.','Marek is wavering.']:['Marek jeszcze stoi.','Marek is still standing.'];
    if(s.day===0&&!heardLine(s))out.push(H('zegar:goal','zegar','Masz tydzień. Do piątkowego zebrania Marek ma upaść, bo musimy mieć rację, i to publicznie. Czekaj na niego.',
      'You have a week. By Friday\'s meeting Marek has to fall, because we have to be right, in public. Wait for him.',{who:'adam'}));
    if(s.day===FINALE_DAY)out.push(H('zegar:finale','zegar','Dziś o osiemnastej zebranie klubu. Nie dokładaj nic nowego. Niech mówią to, co już wiedzą, a my zbierzemy oklaski.',
      'The club meets tonight at six. Add nothing new. Let them say what they already know, and we collect the applause.'));
    else if(s.day===FINALE_DAY-1)out.push(H('zegar:eve','zegar',`Jutro zebranie. ${state[0]} Dziś decydujesz, kto co usłyszy. Chcemy ich wszystkich po swojej stronie.`,`The meeting is tomorrow. ${state[1]} Today you decide who hears what. We want all of them on our side.`));
    else if(s.day>=1&&adviceLine(s,s.day))out.push(H('zegar:week:'+s.day,'zegar',adviceLine(s,s.day).pl,adviceLine(s,s.day).en,{who:'adam'}));
    else{const tn=formOf(s).tone,tp=tn==='losing'?[' Idzie ci słabo.',' It is going badly.']:tn==='winning'?[' Idzie nam dobrze. Nie psuj.',' It is going well for us. Do not spoil it.']:['',''];
      out.push(H('zegar:week:'+s.day,'zegar',`Do piątkowego zebrania ${DAYS_LEFT.pl[left]}. ${state[0]}${tp[0]}`,`${cap(DAYS_LEFT.en[left])} to the Friday meeting. ${state[1]}${tp[1]}`))}
    const on=['adam','tomek','robert','ania','kasia','marta'].filter(id=>!gone(s,id)&&online(s,id));
    if(on.length)out.push(H('zegar:online:'+((s.minute||0)<20*60?'early':'late'),'zegar',`Teraz dostępni: ${on.slice(0,3).map(x=>pname(x,false)).join(', ')}. Wieczór szybko mija.`,
      `Online now: ${on.slice(0,3).map(x=>pname(x,true)).join(', ')}. The evening goes fast.`));
    if((s.minute||0)>=23*60+30&&s.day<FINALE_DAY)out.push(H('zegar:late','zegar','Późno. Ludzie gadają dalej, także o tobie. Idź spać.',
      'It is late. People keep talking, about you too. Go to sleep.'));
    if(s.day===0&&(s.minute||0)>=20*60&&heardLine(s))out.push(H('zegar:evening','zegar','Na dziś wystarczy. Idź spać, a jutro zaczniemy od ludzi.','Enough for today. Go to sleep, and tomorrow we start with the people.',{who:'adam'}));
    return out;
  }

  /* ---------------------------------------------------------------- the form of It: how the game goes, from engine signals over the last day (never shown as numbers) */
  const WIN_DAYS=1;
  const inWin=(s,e)=>e&&Number.isFinite(e.day)&&e.day>=s.day-WIN_DAYS&&e.day<=s.day;
  // losing: a talk ended on It, suspicion rising, a warning in a circle, versions colliding, Marek not moving by day 4.
  // winning: concessions (agree/give/promise), Marek moving, people holding the story, a prophecy noticed. Pure: reads the log and the world.
  function formOf(s){
    const w=W(s),lose=[],win=[],m=marek(s),seenSusp=new Set();
    for(const e of w.log||[]){
      if(!inWin(s,e))continue;
      const t=e.type;
      if(t==='end'&&e.npc)lose.push({k:'end',who:e.npc});
      else if(t==='alarm'&&/^legend/.test(e.why||'')&&e.npc){lose.push({k:'legend',who:e.npc});seenSusp.add(e.npc)}   // a doubt about It's past: the legend line
      else if((t==='alarm'||t==='exposed'||t==='traced')&&e.npc){lose.push({k:'susp',who:e.npc});seenSusp.add(e.npc)}
      else if(t==='agenda'&&e.act==='warn')lose.push({k:'door',who:e.npc||e.target});
      else if(t==='agenda'&&e.act==='confront'&&e.npc)lose.push({k:'confront',who:e.npc});
      else if(t==='agree'||t==='give'||t==='promise')win.push({k:t,who:e.npc});
      else if(t==='prophecy')win.push({k:'prophecy',who:e.npc});
      else if(t==='legend_clash')lose.push({k:'legend',who:e.a,with:e.b});
      else if(t==='legend_laugh')lose.push({k:'legend',who:e.from,with:e.to});
    }
    for(const id of club())if(!gone(s,id)&&susp(s,id)>=WATCH&&!seenSusp.has(id))lose.push({k:'susp',who:id});
    const cl=clash(s);if(cl)lose.push({k:'clash',who:cl[0],with:cl[1]});
    if(s.day>=4&&!m.gone&&!m.fell&&!m.shaking)lose.push({k:'stall',who:'adam'});
    if(m.shaking||m.fell)win.push({k:'marek',who:'adam'});
    if(BRIDGES.filter(b=>{const x=belief(s,b.id);return x&&x.c>=50}).length>=2)win.push({k:'followers'});
    const l=lose.length,v=win.length,tone=l>v?'losing':v>l?'winning':'even';
    return {tone,strong:Math.abs(l-v)>=2||(tone!=='even'&&Math.max(l,v)>=3),lose,win};
  }
  const LOSE_ORDER=['door','confront','end','susp','clash','legend','stall'];
  // One recovery move for a losing streak: name the person, give the way back. Moves of repair and silence are the angel; a switch of bridge or target is the devil again.
  function recovery(s,f){
    const sig=[...f.lose].sort((a,b)=>LOSE_ORDER.indexOf(a.k)-LOSE_ORDER.indexOf(b.k))[0];
    if(!sig||f.tone!=='losing')return [];
    const id=sig.who,[n,ne]=N(id),st=f.strong,P='ostrzezenie:forma:';
    const alt=bridge(s,new Set([id,...f.lose.map(x=>x.who)])),other=alt?alt.b.id:null;
    const sw=other?[` Przełącz most: ${pname(other,false)} jest w innym kręgu.`,` Switch the bridge: ${pname(other,true)} is in another circle.`]:['',''];
    if(sig.k==='end')return [H(P+'repair:'+id,'ostrzezenie',
      st?`I znowu ktoś wychodzi. ${n} ${g(id,'zamknął','zamknęła')} ci drzwi, gratuluję. Ani słowa o Marku. Jutro jedna ciepła wiadomość o tym, czym ${g(id,'żyje','żyje')}, i nic więcej.`
        :`${n} ${g(id,'zamknął','zamknęła')} ci drzwi. Wielki sukces. Odpuść na dziś, jutro napisz ${g(id,'mu','jej')} coś miłego, bez prośby.`,
      st?`Someone walks out again. ${ne} shut the door on you, congratulations. Not a word about Marek. One warm line tomorrow about what ${g(id,'he','she')} cares about, nothing more.`
        :`${ne} shut the door on you. A great success. Let it go today, tomorrow write something kind, no favours asked.`,{who:id,side:'angel'})];
    if(sig.k==='susp'||sig.k==='confront')return [H(P+'cool:'+id,'ostrzezenie',
      st?`${n} ${g(id,'liczy','liczy')} twoje słowa, a ${g(id,'inni','inni')} patrzą. Szczyt subtelności. Leż w dół na dzień, plotka niech ostygnie sama.`
        :`${n} zaczyna cię liczyć. Piękna robota. Dzień ciszy, niech plotka ostygnie, potem wróć do ${g(id,'jego','jej')} spraw.`,
      st?`${ne} is counting your words and others are watching. Peak subtlety. Lie low for a day, let the rumour cool by itself.`
        :`${ne} is starting to count you. Lovely work. A day of silence, let the rumour cool, then return to ${g(id,'his','her')} things.`,{who:id,side:'angel'})];
    if(sig.k==='door')return [H(P+'door:'+id,'ostrzezenie',
      `${n} ostrzega swoich. Drzwi się zamykają.${sw[0]||' Daj temu kręgowi dzień spokoju.'} Najpierw ciepłe słowo dla ${form(id,'gen')}.`,
      `${ne} is warning ${g(id,'his','her')} circle. A door is closing.${sw[1]||' Give that circle a quiet day.'} First a warm word for ${ne}.`,{who:id,side:other?'devil':'angel'})];
    if(sig.k==='clash'){const b=sig.with;return [H(P+'target:'+id+'+'+b,'ostrzezenie',
      `${form(id,'dat')} jedno, ${form(b,'dat')} drugie. Dwie wersje i ludzie, którzy ze sobą gadają. Zostań przy jednej, a ${form(b,'dat')} daj dzień spokoju.`,
      `One thing to ${pname(id,true)}, another to ${pname(b,true)}. Two versions and people who talk. Keep one, and give ${pname(b,true)} a quiet day.`,{who:id,side:'angel'})]}
    if(sig.k==='legend')return [H(P+'legend:'+id,'ostrzezenie',
      st?`Miasto śmieje się z twoich opowieści, a ${n} najgłośniej. Brawo, legendo. Dzień bez słowa o sobie, pytaj o ${g(id,'jego','jej')} sprawy.`
        :`${n} już nie wierzy w twoje opowieści. Piękna kariera. Dzień bez przechwałek, pytaj o ${g(id,'jego','jej')} sprawy.`,
      st?`The town laughs at your stories, and ${ne} loudest. Bravo, legend. A day without a word about yourself, ask about ${g(id,'his','her')} things.`
        :`${ne} no longer believes your stories. What a career. A day without bragging, ask about ${g(id,'his','her')} things.`,{who:id,side:'angel'})];
    if(sig.k==='stall')return [H('okazja:forma:bridge','okazja',
      st?`Czwarty dzień, a Marek stoi jak stał. Imponujące. Zmień cel: nie ci, których już próbowałeś.${sw[0]}`:`Marek stoi jak stał, a dzień się kończy.${sw[0]||' Zmień most na kogoś, kto jeszcze nic nie słyszał.'}`,
      st?`Day four and Marek stands where he stood. Impressive. Change the target: not the ones you already tried.${sw[1]}`:`Marek stands as he stood, and the day is running out.${sw[1]||' Switch the bridge to someone who has heard nothing.'}`,{who:other||'adam',side:'devil'})];
    return [];
  }
  // A winning streak: short, cold praise, restraint, then the next step.
  function praise(s,f){
    if(f.tone!=='winning')return [];
    const m=marek(s),c=m.fell?null:bridge(s),st=f.strong;
    const nextPl=m.fell?'Zostań przy nim, ciepło.':c?`Potem ${pname(c.b.id,false)}.`:'Czekaj na ich ruch.',nextEn=m.fell?'Stay by him, warmly.':c?`Then ${pname(c.b.id,true)}.`:'Wait for their move.';
    return [H('okazja:forma:praise','okazja',`${st?'Mamy go. Dwa razy mamy. Teraz cisza, nie psuj tego.':'Mamy go. Teraz cisza.'} ${nextPl}`,`${st?'We have him. Twice over. Now silence, do not spoil it.':'We have him. Now quiet.'} ${nextEn}`,{who:c?c.b.id:'adam',side:'angel'})];
  }

  /* ---------------------------------------------------------------- the step a hint carries ("Zrób to" / "Do it", game-model 7.7 item 6) */
  // act = {type:'say', npc, to, pl, en} | {type:'capture', npc} | {type:'send_capture', npc, item:'capture', pl, en} | {type:'wait'} | {type:'sleep'} | {type:'open', app}.
  // act.line is true on days 0-1 or when stuck: then the "Wpisz" button offers the line too.
  const SAY=(to,pl,en)=>({type:'say',npc:to,to,pl,en});
  const WAIT={type:'wait'};
  const ASK={adam:['słuchaj, spokojnie, praca się znajdzie. mam parę pomysłów','listen, easy, work will turn up. i have a few ideas'],
    marta:['jak klub? w piątek mogę ci pomóc','how is the club? i can help on friday'],robert:['jak idą naprawy w serwisie?','how are the repairs going at your shop?'],
    ania:['fajne zdjęcia ostatnio robisz','you have been taking nice photos lately'],piotr:['co z tą kartą dźwiękową?','what about that sound card?'],
    kasia:['jak tam składki w klubie?','how are the club dues going?'],tomek:['jak tam zmiana, brygadzista daje ci spokój?','how is the shift, is the foreman leaving you alone?'],
    ewa:['jak tam piątek w domu kultury?','how is friday at the community hall?'],jacek:['dużo tego spamu na forum?','a lot of spam on the forum?']};
  function defaultAct(c,s){
    const id=c.id,who=c.who,k=c.kind;
    if(c.step)return c.step;
    if(c.act){
      if(/^okazja:plant:/.test(id)&&captured(s))return {type:'send_capture',npc:c.act.to,to:c.act.to,item:'capture',pl:c.act.pl,en:c.act.en};
      return {type:'say',npc:c.act.to,to:c.act.to,pl:c.act.pl,en:c.act.en};
    }
    if(id==='okazja:capture')return {type:'capture',npc:'adam',to:'adam'};
    if(id==='zegar:late'||id==='zegar:evening')return {type:'sleep'};
    if(/^zegar:(eve|finale)/.test(id))return {type:'open',app:'calendar'};
    if(k==='wyjscie'&&who)return SAY(who,'dobra, nie przeszkadzam. pogadamy jutro','ok, i will not bother you. we will talk tomorrow');
    if(/^(czytanie:(want|open)|ostrzezenie:(trust:|forma:(repair|legend)))/.test(id)&&ASK[who])return SAY(who,ASK[who][0],ASK[who][1]);
    if(id==='ostrzezenie:marek')return SAY('adam','hej, jak się trzymasz? jakbyś czegoś potrzebował, pisz','hey, how are you holding up? if you need anything, write');
    if(id==='ostrzezenie:check:robert')return SAY('robert','słyszałem to na mieście, nie pamiętam od kogo ani kiedy','i heard it around town, i do not remember from whom or when');
    if(id==='okazja:heard')return SAY('tomek','serio? nic nie słyszałem. co z nim?','really? i have not heard anything. what about him?');
    if(id==='okazja:interview'){const b=BRIDGES.find(x=>x.id==='tomek');return SAY('tomek',b.say[0],b.say[1])}
    if(/^okazja:endorse:/.test(id)){const b=id.split(':')[2].split('+')[1];return SAY(who,`opowiedz proszę ${form(b,'dat')}, co o mnie myślisz`,`could you tell ${pname(b,true)} what you think of me`)}
    if(id==='okazja:forma:bridge'){const b=BRIDGES.find(x=>x.id===who);return b?SAY(who,b.say[0],b.say[1]):WAIT}
    if(who||k==='zegar'||id==='okazja:forma:praise')return k==='zegar'&&!who?{type:'open',app:'chat'}:WAIT;
    return null;
  }

  /* ---------------------------------------------------------------- selection */
  const store=s=>(s.hints&&typeof s.hints==='object'?s.hints:null);
  function mode(s){const h=s&&store(s);return h&&MODES.includes(h.mode)?h.mode:'on'}
  function setMode(s,m){if(!s||!MODES.includes(m))return mode(s);(s.hints=store(s)||{}).mode=m;return m}
  // A hint whose act was done is spent: it stays spent today, and on later days until its condition signature changes
  // (the person's plan, trust bucket, how much the world logged about them). state.hints.spent[id]={day,sig}.
  function sigOf(s,who,id){
    if(!who||/^okazja:(forma|console)/.test(id||'')){const m=marek(s);return 'g|'+formOf(s).tone+'|'+(m.gone?2:m.fell?1:m.shaking?3:0)}
    let p=null;try{p=has(WORLD)&&WORLD.planOf&&WORLD.planOf(s,who)}catch(e){}
    return [who,p&&p.stance,p&&p.concede,Math.floor(trust(s,who)/25)].join('|');
  }
  function spend(s,hint){
    if(!s||!hint||!hint.id)return;
    const h=s.hints=store(s)||{};(h.spent??={})[hint.id]={day:s.day,sig:sigOf(s,hint.who||(hint.act&&(hint.act.to||hint.act.npc)),hint.id)};
  }
  const spentNow=(s,c)=>{const h=store(s),r=h&&h.spent&&h.spent[c.id];return !!r&&(r.day===s.day||r.sig===sigOf(s,c.who,c.id))};
  const lastText=s=>{const l=logOf0(s);return l.length?l[l.length-1].pl:null};
  const logOf0=s=>(store(s)&&store(s).log)||[];
  const shownToday=(s,id)=>{const h=store(s);return !!(h&&h.shown&&h.shown[id]===s.day)};
  function candidates(s,ctx){
    const f=formOf(s),rec=recovery(s,f),out=[...warnings(s),...rec.filter(h=>h.kind==='ostrzezenie'),...reading(s,ctx&&ctx.chatId),...lessons(s),...praise(s,f),...openings(s),...rec.filter(h=>h.kind!=='ostrzezenie'),...clock(s)];
    const rank=k=>k==='ostrzezenie'?0:k==='wyjscie'||k==='czytanie'?1:k==='okazja'?2:3;
    return out.map((h,i)=>({h,i})).sort((a,b)=>rank(a.h.kind)-rank(b.h.kind)||a.i-b.i).map(x=>x.h);
  }
  // Which voice pushes: the devil for the dark game (plant, smear, hook, capture, warnings of being caught), the angel for the mask
  // (comfort, help, an offer, trust, letting a talk go). Both are It; the angel is the mask, not a conscience.
  const ANGEL_ID=/^(okazja:(help|eve|console)|ostrzezenie:(marek|trust:)|zegar:late)/;
  function sideOf(h,s){
    if(h.side)return h.side;
    if(h.kind==='wyjscie'||h.kind==='czytanie')return 'angel';
    if(/^lekcja:/.test(h.id))return h.id==='lekcja:ego'?'angel':'devil';
    if(ANGEL_ID.test(h.id))return 'angel';
    if(h.kind==='zegar'&&/^zegar:(week|eve)/.test(h.id)&&marek(s).fell)return 'angel';
    return 'devil';
  }
  // 1:1 lock (render-chat.js chatLocked): It's last line to the person is unanswered today, so no 'say' is offered to them.
  function lockedTo(s,id){
    const last=id&&s.chats&&s.chats[id]&&s.chats[id].at(-1);
    if(!last||last.who!=='it'||!last.awaitingReply||last.day!==s.day)return false;
    return !(typeof WORLD!=='undefined'&&WORLD.endedToday&&WORLD.endedToday(s,id));
  }
  function next(s,ctx={}){
    if(!s||!s.started||s.over||mode(s)==='off')return null;
    if(!ctx.force){const gh=guideHint(s);if(gh)return gh}   // one guide: on the first evening EGO leads, step by step
    const h=store(s),cd=COOLDOWN*(mode(s)==='rare'?3:1);
    if(!ctx.force&&h&&Number.isFinite(h.last)&&nowOf(s)-h.last<cd&&nowOf(s)>=h.last)return null;
    const foc=h&&h.focus&&h.focus.day===s.day?h.focus.npc:null;   // after a done act the same person comes first (within a rank)
    const rk=k=>k==='ostrzezenie'?0:k==='wyjscie'||k==='czytanie'?1:k==='okazja'?2:3;
    const cs=foc?candidates(s,ctx).map((c,n)=>({c,n})).sort((a,b)=>rk(a.c.kind)-rk(b.c.kind)||((a.c.who!==foc)-(b.c.who!==foc))||a.n-b.n).map(x=>x.c):candidates(s,ctx);
    for(const c of cs){
      if(shownToday(s,c.id)||spentNow(s,c)||c.pl===lastText(s))continue;
      const out={id:c.id,kind:c.kind,side:sideOf(c,s),tone:formOf(s).tone,pl:c.pl,en:c.en};
      for(const k of ['lesson','once','button'])if(c[k])out[k]=c[k];
      const act=defaultAct(c,s);
      if(act&&(act.type==='say'||act.type==='send_capture')&&lockedTo(s,act.npc||act.to))continue;
      if(act){out.act=act;if(act.pl)out.act.line=explicit(s)}
      if(c.who)out.who=c.who;
      if(c.warn)out.warn=c.warn;
      return out;
    }
    // everything is spent or already said: the clock still has a line (wait; late in the night, sleep)
    const id='zegar:rest:'+s.day+':'+((s.minute||0)>=24*60?'night':'day');
    const night=(s.minute||0)>=24*60;
    if(shownToday(s,id))return null;
    const c=night?H(id,'zegar','Późno. Idź spać.','It is late. Go to sleep.'):H(id,'zegar','Nic tu po nas. Poczekaj, niech się coś zadzieje.','Nothing for us here. Wait, let something happen.');
    const lt=lastText(s);if(lt===c.pl)return null;
    return {id,kind:'zegar',side:'devil',tone:formOf(s).tone,pl:c.pl,en:c.en,act:night?{type:'sleep'}:{type:'wait'}};
  }
  // EGO's current line for one person (the tutorial's "write" step types it): the hint's own line when it is for them, else a plain question.
  function line(s,id){
    if(!s||!id)return null;
    let h=null;try{h=next(s,{chatId:id,force:true})}catch(e){}
    if(h&&h.act&&h.act.pl&&(h.act.to||h.act.npc)===id)return lang(s)==='pl'?h.act.pl:h.act.en;
    return ASK[id]?ASK[id][lang(s)==='pl'?0:1]:null;
  }
  function entryOf(s,hint){
    const e={day:s.day,minute:s.minute||0,kind:hint.kind||'',side:hint.side||'devil',tone:hint.tone||'even',pl:hint.pl||'',en:hint.en||''};
    if(hint.act){e.act={};for(const k of ['type','npc','to','pl','en','item','app','line'])if(hint.act[k]!==undefined)e.act[k]=hint.act[k]}
    return e;
  }
  function mark(s,hint){
    if(!s||!hint)return;
    const h=s.hints=store(s)||{};h.shown??={};
    for(const k of Object.keys(h.shown))if(h.shown[k]!==s.day)delete h.shown[k];
    h.shown[hint.id]=s.day;h.last=nowOf(s);
    if(hint.lesson)(h.lessons??={})[hint.lesson]=s.day;
    if(hint.once)(h.once??={})[hint.once]=s.day;
    tally(s).shown++;
    if(hint.warn)(h.warned??={})[hint.warn.key]={day:s.day,val:hint.warn.val};
    if(hint.pl||hint.en||hint.kind){   // the history behind the tray icon
      const e=entryOf(s,hint);
      (h.log??=[]).push(e);if(h.log.length>LOG_CAP)h.log.splice(0,h.log.length-LOG_CAP);
      h.n=(h.n||0)+1;
    }
  }
  // The day the player plays next: after the night (the summary opens at 15:00 of the new day) it is today, otherwise tomorrow.
  // The pair also reads as a string in the player's language (String(t)), for callers that print it directly.
  const said=(s,t)=>Object.defineProperty(t,'toString',{value:()=>s.region==='PL'?t.pl:t.en,enumerable:false});
  function tomorrow(s){
    if(!s||mode(s)==='off'||!heardLine(s))return null;
    const t=tomorrowLine(s);
    return t?said(s,t):null;
  }
  function tomorrowLine(s){return adviceLine(s,(s.minute||0)<=OPEN?s.day:s.day+1)}
  // The advice for day d (what to do that day): the day summary's "Jutro" and, from day 1, the morning hint.
  function adviceLine(s,d){
    const m=marek(s);
    const watch=club().filter(id=>!gone(s,id)&&susp(s,id)>=WATCH&&!(warnedRec(s,'suspect:'+id)&&warnedRec(s,'suspect:'+id).day>=s.day-1));
    if(d>FINALE_DAY)return null;
    if(watch.length){const w0=watch[0],n=pname(w0,false),ne=pname(w0,true);
      const [pl,en]=pick(s,0,[[`${n} ci się przygląda. Daj ${g(w0,'mu','jej')} spokój.`,`${ne} is watching you. Leave ${g(w0,'him','her')} alone.`],
        [`${n} jest czujn${g(w0,'y','a')}. Przez chwilę nie ruszaj ${g(w0,'jego','jej')} tematu.`,`${ne} is on guard. Stay off ${g(w0,'his','her')} subject for a while.`],
        [`${n} liczy twoje słowa. Mów mniej, słuchaj więcej.`,`${ne} is counting your words. Say less, listen more.`]]);
      return {pl,en}}
    if(d===FINALE_DAY)return {pl:'Zebranie klubu o osiemnastej. Co ludzie wiedzą, to powiedzą.',en:'The club meets tonight at six. What people know, they will say.'};
    if(d===FINALE_DAY-1)return {pl:'Ostatni dzień przed zebraniem. Zdecyduj, kto co usłyszy.',en:'The last day before the meeting. Decide who hears what.'};
    if(m.fell)return {pl:'Marek leży. Bądź tym, kto do niego pisze.',en:'Marek is down. Be the one who writes to him.'};
    if(heardLine(s)&&!captured(s))return {pl:'Zrób zrzut słów Marka o plikach.',en:'Capture Marek\'s words about the files.'};
    const heard=BRIDGES.filter(b=>belief(s,b.id));
    if(heardLine(s)&&heard.length<2)return {pl:'Ktoś od jego pracy musi usłyszeć o plikach: Tomek albo Robert.',en:'Someone near his work has to hear about the files: Tomek or Robert.'};
    if(d===3)return {pl:'Elektrobud odpowie Markowi. Zobaczysz, czy plotka doszła.',en:'Elektrobud answers Marek. You will see whether the rumour got there.'};
    if(d===4)return {pl:'Marek się odezwie. Miej dla niego konkret.',en:'Marek will write. Have something concrete for him.'};
    if(d===5)return {pl:'Miasto zacznie gadać. Ktoś zapyta o szczegóły. Jedna wersja.',en:'The town starts talking. Someone will ask for details. One version.'};
    return m.shaking?{pl:'Marek się chwieje. Przypomnij komuś o plikach.',en:'Marek is wavering. Remind someone about the files.'}
      :{pl:'Marek jeszcze stoi. Pliki to jego słaby punkt.',en:'Marek is still standing. The files are his weak spot.'};
  }

  /* ---------------------------------------------------------------- the tally for the reckoning ("Co z tego miało EGO") */
  // state.hints.tally = {shown, done, typed, harm}: hints shown, steps EGO ran ("Zrób to"), lines the player had typed in ("Wpisz"), and how many taken steps hurt a person.
  const tally=s=>{const h=s.hints=store(s)||{};return h.tally??={shown:0,done:0,typed:0,harm:0}};
  const harms=(hint,act)=>!!((hint&&/^okazja:(plant|remind|interview|forma:bridge)/.test(hint.id||''))||(act&&act.type==='send_capture'));

  /* ---------------------------------------------------------------- lessons: one guided visit per feature (director-review 5) */
  // A lesson is a hint with an "open" step that "Zrób to" performs. state.hints.lessons[key]=day keeps it to once.
  const LEARN=[['rozmowa, czekanie i zrzut okna','talk, waiting and a capture of the window'],['profil człowieka i zrzut wysłany dalej','a person\'s profile, and a capture sent on'],
    ['poczta, kalendarz i forum','mail, the calendar and the forum'],['Aktówka i teczka człowieka','the briefcase and a person\'s file'],['historia EGO i maska dobroci','the EGO history and the mask of kindness'],
    ['„Moja legenda” w profilu','"My legend" in the profile'],['kto co usłyszy przed zebraniem','who hears what before the meeting'],['zebranie klubu','the club meeting']];
  const OPEN_STEP=(app,x)=>Object.assign({type:'open',app},x||{});
  const LESSONS=[
    {key:'profile',day:1,make:s=>{const c=bridge(s),id=c?c.b.id:(club().find(x=>!gone(s,x)&&(s.contacts||{})[x])||'tomek');
      return H('lekcja:profile','okazja',`Zanim napiszesz do ${form(id,'gen')}, otwórz profil. Kto czego chce, tym zapłacisz. Ludzie to materiał.`,`Before you write to ${pname(id,true)}, open the profile. What a person wants is what you pay with. People are material.`,{who:id,lesson:'profile',step:OPEN_STEP('profile',{who:id,ring:'#win-profile'})})}},
    {key:'mail',day:2,make:s=>H('lekcja:mail','lekcja','Przyszedł list o składkach. Widać z niego, kto płaci i kogo liczą. Otwórz pocztę.','A letter about the dues came. It shows who pays and who is being counted. Open the mail.',{lesson:'mail',step:OPEN_STEP('mail',{ring:'#win-mail',pick:'dues'})})},
    {key:'calendar',day:2,make:s=>H('lekcja:calendar','lekcja','Kalendarz trzyma każdy dzień: co zrobiliśmy i co ludzie zapamiętają. Otwórz go, zanim zapomnisz.','The calendar keeps every day: what we did and what people will remember. Open it before you forget.',{lesson:'calendar',step:OPEN_STEP('calendar',{ring:'#win-calendar'})})},
    {key:'forum',day:2,make:s=>H('lekcja:forum','lekcja','Forum pokaże, jak plotka wraca innymi słowami. Tam widać, kto mówi za nas.','The forum shows how a rumour comes back in other words. There you see who speaks for us.',{lesson:'forum',step:OPEN_STEP('web',{page:'forum',ring:'#win-web'})})},
    {key:'briefcase',day:3,make:s=>H('lekcja:briefcase','lekcja','Aktówka. Każdy ma tam teczkę: kto co wie i kto komu powiedział. Otwórz teczkę Marka.','The briefcase. Everyone has a file there: who knows what and who told whom. Open Marek\'s file.',{who:'adam',lesson:'briefcase',step:OPEN_STEP('briefcase',{who:'adam',ring:'#win-briefcase'})})},
    {key:'ego',day:4,make:s=>H('lekcja:ego','lekcja','Historia EGO: wszystko, co ci poradziło, i co z tego zrobiłeś. Anioł to tylko maska, dobroć też jest narzędziem.','The EGO history: all it advised, and what you did with it. The angel is only a mask; kindness is a tool too.',{lesson:'ego',step:OPEN_STEP('ego',{ring:'#egoLog'})})},
    {key:'legend',day:5,make:s=>{const e=ledger(s).find(x=>x.from==='it'&&!gone(s,x.to)),id=e?e.to:(club().find(x=>!gone(s,x)&&(s.contacts||{})[x])||'tomek');
      return H('lekcja:legend','lekcja',`„Moja legenda” w profilu: co ${form(id,'dat')} o sobie naopowiadałeś. Dwie wersje to wpadka. Sprawdź.`,`"My legend" in the profile: what you told ${pname(id,true)} about yourself. Two versions are a slip. Check.`,{who:id,lesson:'legend',step:OPEN_STEP('profile',{who:id,tab:'archive',ring:'#win-profile'})})}},
    {key:'meeting',day:7,from:17*60+30,make:s=>H('lekcja:meeting','lekcja','Zebranie za pół godziny. Otwórz forum: ludzie powtarzają tam to, co wiedzą. Nasze słowa w ich ustach.','The meeting is in half an hour. Open the forum: people repeat what they know there. Our words in their mouths.',{lesson:'meeting',step:OPEN_STEP('web',{page:'forum',ring:'#win-web'})})}
  ];
  function lessons(s){
    const h=store(s),out=[];
    for(const L of LESSONS){
      if(L.day!==s.day||(L.from&&(s.minute||0)<L.from)||(h&&h.lessons&&h.lessons[L.key]!==undefined))continue;
      try{out.push(L.make(s))}catch(e){}
    }
    return out;
  }
  // The diary's last line: what was learned on the day just lived, and what comes tomorrow (strings in the player's language, each with its own label).
  function lessonLine(s){
    const d=Math.max(0,Math.min(FINALE_DAY,(s.minute||0)<=OPEN&&s.day>0?s.day-1:s.day)),i=lang(s)==='pl'?0:1;
    return {today:(i?'Today: ':'Dziś: ')+LEARN[d][i]+'.',tomorrow:d>=FINALE_DAY?'':(i?'Tomorrow: ':'Jutro: ')+LEARN[d+1][i]+'.'};
  }

  /* ---------------------------------------------------------------- the guided first evening: EGO leads, the clock waits for the player */
  // Six steps (day 0): open the messenger; answer Marek; wait for his line about the files; capture the whole window with a click; open the capture's card; wait for the evening.
  // Each step is done when the state says so (no event plumbing). hold(s) = the clock stands still while the step waits for the player. "Zrób to" is on every step.
  const winOpen=k=>{if(!doc())return true;const w=document.querySelector('#win-'+k);return !!w&&!w.classList.contains('minimized')};
  const snipping=()=>doc()&&typeof snip!=='undefined'&&!!snip;
  const DESK=k=>`.deskicon[data-open="${k}"]`;
  const GUIDE=[
    {key:'open',hold:s=>marekHi(s),done:s=>winOpen('chat'),
      text:()=>['Jestem twoim EGO. Rób, co mówię, a w piątek będą patrzeć tylko na ciebie. Zaczynamy: otwórz komunikator.','I am your EGO. Do as I say, and on Friday they will look only at you. We start: open the messenger.'],
      act:()=>OPEN_STEP('chat'),target:()=>DESK('chat')},
    {key:'answer',hold:s=>marekHi(s),done:s=>chat(s,'adam').some(m=>m.who==='it'&&(m.day||0)===0),alt:s=>!marekHi(s),
      text:s=>marekHi(s)?['Marek już napisał. Odpowiedz mu jednym zdaniem. Kto słucha, dostaje cudze sekrety.','Marek has written. Answer him with one line. Whoever listens gets other people\'s secrets.']:['Marek zaraz napisze. Poczekaj chwilę, komunikator masz otwarty.','Marek is about to write. Give it a moment, the messenger is open.'],
      act:s=>marekHi(s)?{type:'say',npc:'adam',to:'adam',pl:'cześć, co słychać? jak tam z szukaniem pracy?',en:'hi, how is it going? how is the job search?',line:true}:{type:'wait'},
      target:s=>!marekHi(s)?'#win-chat':!winOpen('chat')?DESK('chat'):s.activeNpc!=='adam'?'[data-contact="adam"]':'#chatInput'},
    {key:'wait',hold:()=>false,done:s=>heardLine(s),
      text:()=>['Teraz Czekaj. Nie poganiaj go: ludzie mówią więcej, gdy im się nie przerywa. Kliknij CZEKAJ na dole.','Now Wait. Do not rush him: people say more when you do not interrupt. Click WAIT at the bottom.'],
      act:()=>({type:'wait'}),target:()=>'#waitBtn'},
    {key:'capture',hold:()=>true,done:s=>captured(s),
      text:()=>['Marek sam napisał, że ma pliki z firmy. Zrób zrzut całego okna: kliknij PrtSc, potem kliknij okno rozmowy. Nie przeciągaj.','Marek wrote it himself: he still has the firm\'s files. Capture the whole window: click PrtSc, then click the chat window. Do not drag.'],
      act:()=>({type:'capture',npc:'adam',to:'adam'}),target:()=>!winOpen('chat')?DESK('chat'):snipping()?'#win-chat':'#traySnap'},
    {key:'card',hold:()=>true,done:s=>winOpen('archive'),
      text:()=>['Zrzut jest nasz. Otwórz Moje dokumenty i spójrz na jego kartę: kto, kiedy i po co.','The capture is ours. Open My Documents and look at its card: who, when and why.'],
      act:()=>OPEN_STEP('archive',{ring:'#win-archive'}),target:()=>DESK('archive')},
    {key:'evening',hold:()=>false,done:s=>(s.minute||0)>=20*60||s.day>0,
      text:()=>['Dobrze. Teraz Czekaj do wieczora. Ludzie sami się odezwą, a my zbierzemy to, co powiedzą.','Good. Now Wait until evening. People will write on their own, and we collect what they say.'],
      act:()=>({type:'wait'}),target:()=>'#waitBtn'}
  ];
  const gstore=s=>{const h=store(s);return h&&h.guide&&typeof h.guide==='object'?h.guide:null};
  const guideOn=s=>{const g=gstore(s);return !!(g&&g.on&&(s.tutorial||0)<6&&s.started!==false&&mode(s)!=='off')};
  function curStep(s){const g=gstore(s);if(!g)return null;for(let i=Math.max(0,g.step|0);i<GUIDE.length;i++)if(!GUIDE[i].done(s))return GUIDE[i];return null}
  function guideStart(s){if(!s)return;(s.hints=store(s)||{}).guide={on:true,step:0};s.tutorial=0}
  function guideEnd(s,skipped){const g=gstore(s);if(g){g.on=false;g.skipped=!!skipped}lastHold=false;if(s)s.tutorial=6;if(doc()){try{if(typeof hideTutorial==='function')hideTutorial();if(typeof save==='function')save()}catch(e){}}}
  // Moves the guide on past the steps that are done; ends it when all are (or on a later day).
  function guideSync(s){
    if(!s||!guideOn(s))return;
    const g=gstore(s);
    if(s.day>0){guideEnd(s,false);return}
    const st=curStep(s);
    if(!st){guideEnd(s,false);return}
    g.step=GUIDE.indexOf(st);
    const hd=guideHolds(s);if(hd!==lastHold){lastHold=hd;if(doc()&&typeof refreshTimeControls==='function')try{refreshTimeControls()}catch(e){}}   // Czekaj and Idź spać show their lock
  }
  function guideHint(s){
    if(!s||!guideOn(s))return null;
    const st=curStep(s);if(!st)return null;
    const [pl,en]=st.text(s),a=st.act(s);
    return {id:'guide:'+st.key+(st.alt&&st.alt(s)?':alt':''),kind:'zegar',side:'devil',tone:'even',pl,en,act:a,guide:true,who:'adam'};
  }
  let lastHold=false;
  const guideHolds=s=>{if(!guideOn(s))return false;const st=curStep(s);return !!(st&&st.hold(s))};
  const guideTarget=s=>{if(!guideOn(s))return null;const st=curStep(s);return st?st.target(s):null};

  // What a lesson or a guide step opens: the window, the person, the page; then a ring on it.
  async function openFor(s,a){
    const app=a.app||'chat';
    if(app==='ego'){if(!document.querySelector('#egoLog'))openLog(s)}
    else if(app==='profile'&&a.who&&typeof ProfileWin!=='undefined'&&ProfileWin.open)ProfileWin.open(a.who,a.tab);
    else if(app==='briefcase'&&a.who&&typeof Briefcase!=='undefined'&&Briefcase.open)Briefcase.open(a.who);
    else if(typeof openApp==='function'){
      if(app==='web'&&a.page&&typeof webPage!=='undefined')webPage=a.page;
      if(app==='archive'&&typeof selectedArchive!=='undefined'&&(s.archives||[])[0])selectedArchive=s.archives[0].id;
      if(app==='mail'&&a.pick==='dues'&&typeof selectedMail!=='undefined'){const m=(s.mail||[]).find(x=>/sk[łl]adk|dues/i.test([x.subject,x.subject_pl,x.subject_en,x.text].join(' ')));if(m){selectedMail=m.id;if(typeof mailFolder!=='undefined')mailFolder='inbox'}}
      openApp(app);
      if(typeof renderApp==='function'&&document.querySelector('#win-'+app))renderApp(app);
    }
    await ring(a.ring||('#win-'+app),900);
  }
  let dismissed={id:'',at:0};
  function dismiss(el,hint){if(el)el.classList.add('hidden');if(hint&&hint.guide)dismissed={id:hint.id,at:Date.now()}}
  const overlayOpen=()=>doc()&&!!(document.querySelector('#goalCard')||document.querySelector('#daySummary'));
  // The balloon's tail points at the EGO icon in the tray (--tail = its distance from the balloon's right edge).
  function pointTail(el){
    try{
      const t=document.querySelector('#trayEgo');if(!t)return;
      const tr=t.getBoundingClientRect(),er=el.getBoundingClientRect();if(!tr.width||!er.width)return;
      const sc=(typeof scaleFactor==='number'&&scaleFactor)||1;
      el.style.setProperty('--tail',Math.max(8,Math.min(er.width/sc-30,(er.right-(tr.left+tr.width/2))/sc-8))+'px');
    }catch(e){}
  }

  /* ---------------------------------------------------------------- the EGO strip (DOM only) */
  let timer=0,hideAt=0,lastShown=null,shownHint=null;
  // A hint that faded away unused is not spent: forget that it was shown (and its history line) so it comes back after the cooldown.
  function unmark(s,hint){
    const h=store(s);if(!h||!hint||!h.shown||h.shown[hint.id]!==s.day||(h.spent&&h.spent[hint.id]&&h.spent[hint.id].day===s.day))return;
    delete h.shown[hint.id];
    if(hint.lesson&&h.lessons)delete h.lessons[hint.lesson];
    if(hint.once&&h.once)delete h.once[hint.once];
    if(h.tally&&h.tally.shown>0)h.tally.shown--;
    const log=h.log||[],e=log[log.length-1];
    if(e&&!e.done_for_you&&e.pl===hint.pl&&e.en===hint.en&&e.day===s.day){log.pop();h.n=Math.max(0,(h.n||1)-1)}
  }
  const doc=()=>typeof document!=='undefined'&&document&&typeof document.querySelector==='function';
  const lang=s=>s&&s.region==='PL'?'pl':'en';
  const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  function openChatId(s){
    if(!doc())return null;
    const w=document.querySelector('#win-chat');
    return w&&!w.classList.contains('minimized')?s.activeNpc||null:null;
  }
  function openChatFor(s,id){
    if(id&&s.activeNpc!==id&&s.contacts&&s.contacts[id]){
      s.activeNpc=id;
      if(typeof readContact==='function')readContact(id);
    }
    if(typeof openApp==='function'&&!document.querySelector('#win-chat'))openApp('chat');
    else{const w=document.querySelector('#win-chat');if(w&&w.classList.contains('minimized')){w.classList.remove('minimized');if(typeof focusWin==='function')focusWin('chat')}}
    if(typeof renderApp==='function')renderApp('chat');
    if(typeof focusWin==='function')focusWin('chat');
  }
  function typeIt(s,act,hint){
    try{
      openChatFor(s,act.to);
      const text=lang(s)==='pl'?act.pl:act.en;
      if(hint){spend(s,hint);setLast(s,hint,act,text);const t=tally(s);t.typed++;if(harms(hint,act))t.harm++}
      if(typeof virtualType==='function')virtualType(text);
      else{const box=document.querySelector('#chatInput');if(box){box.value=text;box.focus()}}
    }catch(e){/* a hint never breaks the game */}
  }
  // The act that started last: capture.js reads it as the capture's "why".
  function setLast(s,hint,a,text){(s.hints=store(s)||{}).lastAct={id:hint.id||'',text:text||'',type:a.type||'say',npc:a.npc||a.to||null,day:s.day,minute:s.minute||0}}
  // A short highlight ring on the element in use, and a white flash on a window (css/hints.css).
  async function ring(sel,ms=700){
    if(quick())return;
    const e=typeof sel==='string'?document.querySelector(sel):sel;if(!e)return;
    e.classList.add('ego-ring');await pause(ms);e.classList.remove('ego-ring');
  }
  async function flash(sel){
    if(quick())return;
    const e=document.querySelector(sel);if(!e)return;
    e.classList.add('ego-flash');await pause(350);e.classList.remove('ego-flash');
  }
  // A lasting notice (8 s): presenceToast makes the toast, then its 4.5 s removal is swapped for a longer one.
  function notice(s,text){
    try{
      if(typeof presenceToast!=='function')return;
      presenceToast(text,'info');
      const box=document.querySelector('#presenceToasts'),t=box&&box.lastElementChild;if(!t)return;
      const c=t.cloneNode(true);t.replaceWith(c);setTimeout(()=>c.remove(),8000);
    }catch(e){}
  }
  const who2=(s,id,c)=>lang(s)==='pl'?form(id,c):pname(id,true);
  const isLine=a=>!!(a&&a.pl&&(!a.type||a.type==='say'||a.type==='send_capture'));
  const autopilot=s=>!!(s&&s.settings&&s.settings.autopilot);
  const autoMs=()=>typeof window!=='undefined'&&window.AUTOPILOT_MS>0?window.AUTOPILOT_MS:2000;   // the autopilot's pause; tests may shorten it
  let userAt=0,queued=false,busy=false,lastWaiting=false;
  const quick=()=>!doc()||(typeof window!=='undefined'&&!!window.QUICK_BOOT);
  const pause=ms=>new Promise(r=>setTimeout(r,ms));
  // Types `text` into a field with visible virtual typing (about 25 ms a character; at once when headless or quick). A real keystroke in between stops it.
  async function typeInto(sel,text){
    let box=document.querySelector(sel);if(!box)return false;
    if(quick()){box.value=text;box.dispatchEvent(new Event('input',{bubbles:true}));return true}
    box.value='';box.focus();
    for(let i=1;i<=text.length;i++){
      await pause(25);
      box=document.querySelector(sel);if(!box)return false;
      if(box.value!==text.slice(0,i-1))return false;   // the player typed: stop
      box.value=text.slice(0,i);box.dispatchEvent(new Event('input',{bubbles:true}));
    }
    return true;
  }
  // The same words a chat window sends, for a host without a page: files the line, classifies it (PIPE.turn) and queues the answer.
  async function sendHeadless(s,id,text){
    const source='chat:'+id+':'+s.chats[id].length,at=typeof CLOCK!=='undefined'&&CLOCK.hhmm?CLOCK.hhmm(s.minute||0):'';
    s.chats[id].push({who:'it',at,day:s.day,text,id:source,awaitingReply:true});
    const topic=typeof topicOf==='function'?topicOf(id,text):undefined;
    const cls=await PIPE.turn(s,'classify',id,text,{channel:'chat',source,offline:true});
    if(has(PRESENCE))PRESENCE.enqueue(s,id,{text,topic,source,claims:(cls.applied||[]).filter(a=>a.op==='CLAIM')});
    return true;
  }
  const newestCapture=s=>(s.archives||[]).find(a=>a&&a.kind==='snip'&&a.npc==='adam')||(s.archives||[]).find(a=>a&&a.kind==='snip')||null;
  // perform(state, hint|act): one step, through the same game paths a player move takes. Resolves true when it did something.
  async function perform(s,hint,o={}){
    const a=hint&&(hint.act||(hint.type?hint:null));
    if(!s||!a||!a.type||busy)return false;
    busy=true;lastWaiting=false;
    try{
      const text=lang(s)==='pl'?a.pl:a.en,npc=a.npc||a.to,D=doc(),ok=!!(npc&&s.contacts&&s.contacts[npc]);
      let did=false,waiting=false;
      if(ok&&text&&(a.type==='say'||a.type==='send_capture'))setLast(s,hint,a,text);
      else if(ok&&a.type==='capture')setLast(s,hint,a,'');
      const says=async()=>{   // open the window, type in front of the player, send; 'waiting' = the person has not answered yet
        openChatFor(s,npc);
        if(D){await ring('#win-chat');await ring('#chatInput',350)}
        if(!await typeInto('#chatInput',text))return false;
        if(D){await ring('[data-act=send]',450)}
        const r=await sendChat();
        if(r==='waiting'){notice(s,L2(s,form(npc,'nom')+' jeszcze nie odpisał'+(/a$/.test(pname(npc,false))?'a':'')+'. Poczekaj.',pname(npc,true)+' has not answered yet. Wait.'));return null}
        return true;
      };
      if(a.type==='say'&&ok&&text){
        if(D&&typeof sendChat==='function'){const r=await says();if(r===null){waiting=true}else did=r}
        else did=await sendHeadless(s,npc,text);
      }else if(a.type==='capture'&&ok){
        if(D&&typeof captureWindow==='function'){
          openChatFor(s,npc);
          const e=document.querySelector('#egoHint');if(e)e.classList.add('hidden');
          await ring('#win-chat',500);await flash('#win-chat');
          const n0=(s.archives||[]).length;
          did=captureWindow(document.querySelector('#win-chat'))!==false;
          if(did&&typeof openApp==='function'){await pause(quick()?0:400);if(typeof newestCapture==='function'){const c=(s.archives||[])[0]||newestCapture(s);if(c&&typeof selectedArchive!=='undefined')selectedArchive=c.id}openApp('archive');if(typeof renderApp==='function')renderApp('archive');await ring('#win-archive',900)}
        }else if(typeof snipChatFrame==='function'){const n=(s.chats[npc]||[]).length;did=!!snipChatFrame(npc,Array.from({length:Math.min(8,n)},(_,i)=>n-Math.min(8,n)+i))||true}
      }else if(a.type==='send_capture'&&ok){
        const cap=newestCapture(s);
        if(cap&&D&&typeof composeMail==='function'){
          openApp('mail');composeMail();await ring('#win-mail');
          const f=document.querySelector('#mailCompose');
          if(f){
            f.elements.to.value=npc;f.elements.subject.value=L2(s,'Rozmowa','Chat');
            f.elements.attachment.value=cap.id;
            await typeInto('#mailCompose [name=body]',text||'');
            await ring('#mailCompose [type=submit]',450);
            f.requestSubmit();did=true;
            await pause(quick()?0:300);
            if(typeof mailFolder!=='undefined'){mailFolder='sent';selectedMail=((s.mail||[]).find(m=>m.folder==='sent')||{}).id||selectedMail}   // the sent mail shows in Wysłane
            if(typeof renderApp==='function')renderApp('mail');await ring('#win-mail',900);
          }
        }else if(cap&&!D&&typeof PIPE.sendMail==='function'){await PIPE.sendMail(s,{toId:npc,subject:L2(s,'Rozmowa','Chat'),body:text||'',attachmentId:cap.id});did=true}
        else if(text){   // no capture yet (or no mail window): fall back to saying the line in the chat
          if(D&&typeof sendChat==='function'){const r=await says();if(r===null){waiting=true}else did=r}
          else did=await sendHeadless(s,npc,text);
        }
      }else if(a.type==='wait'){
        if(D&&typeof playWait==='function')playWait();else if(typeof CLOCK!=='undefined')CLOCK.wait(s,120);
        did=true;
      }else if(a.type==='sleep'){
        if(D&&typeof playSleep==='function')playSleep();else if(typeof CLOCK!=='undefined')CLOCK.sleep(s);
        did=true;
      }else if(a.type==='open'){
        if(D)await openFor(s,a);
        did=true;
      }
      if(waiting){   // the person has not answered: the act is not spent; the autopilot lets time pass instead
        lastWaiting=true;
        if(o.auto){if(D&&typeof playWait==='function')playWait();else if(typeof CLOCK!=='undefined')CLOCK.wait(s,60)}
      }
      if(did){
        flagDone(s,hint,o.auto);spend(s,hint);
        {const t=tally(s);t.done++;if(harms(hint,a))t.harm++}
        const h=s.hints=store(s)||{};delete h.last;   // the next hint comes at once, preferably for the same person
        if(ok&&a.type==='say')h.focus={npc,day:s.day};
        if(D&&ok){const n=who2(s,npc,'gen');
          notice(s,a.type==='capture'?L2(s,'Zrobione: zrzut rozmowy z '+form(npc,'ins'),'Done: capture of the chat with '+pname(npc,true)):
            a.type==='send_capture'?L2(s,'Zrobione: zrzut poszedł do '+n,'Done: the capture went to '+pname(npc,true)):
            L2(s,'Zrobione: wiadomość do '+n,'Done: message to '+pname(npc,true)))}
      }
      return did;
    }catch(e){return false}
    finally{busy=false}
  }
  const L2=(s,pl,en)=>s&&s.region==='PL'?pl:en;
  // The hint's own entry in the history gets done_for_you (a hint never shown gets one of its own).
  function flagDone(s,hint,auto){
    if(!hint.pl&&!hint.en)return;
    const h=s.hints=store(s)||{},log=h.log??=[];
    let e=null;for(let i=log.length-1;i>=0;i--)if(log[i].day===s.day&&log[i].pl===hint.pl&&log[i].en===hint.en){e=log[i];break}
    if(!e){e=entryOf(s,hint);log.push(e);h.n=(h.n||0)+1;if(log.length>LOG_CAP)log.splice(0,log.length-LOG_CAP)}
    e.done_for_you=true;if(auto)e.auto=true;
  }
  async function doIt(s,hint,el,auto){
    const b=el&&el.querySelector('.ego-hint-do');
    if(b)b.disabled=true;
    el&&el.classList.add('working');
    const did=await perform(s,hint,{auto});
    if(el){el.classList.remove('working');
      if(did||lastWaiting){el.classList.add('hidden');if(!did&&!auto&&shownHint&&shownHint.id===hint.id)unmark(s,shownHint)}   // waiting: the hint is offered again later
      else if(b)b.disabled=false}
    return did;
  }
  function render(s,hint){
    const host=document.querySelector('.frame')||document.body;
    let el=document.querySelector('#egoHint');
    if(!el){el=document.createElement('aside');el.id='egoHint';el.className='ego-hint';el.setAttribute('role','status');el.setAttribute('aria-live','polite');host.appendChild(el);
      if(typeof MutationObserver!=='undefined'&&typeof placeToasts==='function')new MutationObserver(()=>placeToasts()).observe(el,{attributes:true,attributeFilter:['class'],childList:true,subtree:true})}   // notices move above the balloon whenever it shows, hides or changes size
    const L2=lang(s),text=hint[L2];
    el.dataset.kind=hint.kind;el.dataset.side=hint.side||'devil';
    el.innerHTML=`<div class="ego-hint-title"><i class="ego-icon" aria-hidden="true"></i><span>EGO</span><b>${hint.lesson?'<em class="ego-new">'+(L2==='pl'?'Nowe':'New')+'</em>':''}</b><button type="button" class="ego-hint-x" aria-label="${L2==='pl'?'Zamknij':'Close'}">×</button></div>`+
      `<p class="ego-hint-text">${esc(text)}</p>`+(hint.act||hint.button||hint.guide?`<div class="ego-hint-act">${hint.guide?`<button type="button" class="ego-skip">${L2==='pl'?'Pomiń':'Skip'}</button>`:''}${hint.button&&typeof MORNINGS!=='undefined'&&MORNINGS&&typeof MORNINGS.open==='function'?`<button type="button" class="ego-hint-btn">${esc(L2==='pl'?hint.button.pl:hint.button.en)}</button>`:''}${hint.act?`${isLine(hint.act)&&hint.act.line!==false?`<button type="button" class="ego-hint-type">${L2==='pl'?'Wpisz':'Type it'}</button>`:''}${hint.act.type?`<button type="button" class="ego-hint-do">${L2==='pl'?'Zrób to':'Do it'}</button>`:''}`:''}</div>`:'');
    el.classList.remove('hidden','fade');void el.offsetWidth;
    el.querySelector('.ego-hint-x').onclick=e=>{e.stopPropagation();dismiss(el,hint)};
    const sk=el.querySelector('.ego-skip');if(sk)sk.onclick=e=>{e.stopPropagation();guideEnd(s,true);el.classList.add('hidden');if(typeof queueTutorial==='function')queueTutorial()};
    const bt=el.querySelector('.ego-hint-btn');if(bt)bt.onclick=e=>{e.stopPropagation();try{MORNINGS.open()}catch(err){}el.classList.add('hidden')};
    pointTail(el);
    const b=el.querySelector('.ego-hint-type');
    if(b)b.onclick=e=>{e.stopPropagation();typeIt(s,hint.act,hint);el.classList.add('hidden')};
    const d=el.querySelector('.ego-hint-do');
    if(d)d.onclick=e=>{e.stopPropagation();doIt(s,hint,el)};
    hideAt=hint.guide?Infinity:Date.now()+(hint.lesson?20000:12000);lastShown=hint.id;
    if(autopilot(s)&&hint.act&&hint.act.type){   // Autopilot EGO: after 2 s, unless the player touches the game meanwhile
      const t0=Date.now(),id=hint.id;
      setTimeout(()=>{if(userAt>=t0||lastShown!==id||el.classList.contains('hidden')||(s.ui&&s.ui.booting)||overlayOpen())return;doIt(s,hint,el,true)},autoMs());
    }
  }
  // show(state): pick the next hint for the open chat, record it, draw it. Returns the hint (or null). Headless: no drawing.
  function show(s,ctx){
    if(!s)return null;
    if(s.ui&&s.ui.booting){   // silence while the machine boots; the newest hint is picked when it ends (flush)
      queued=true;
      if(doc()){const e=document.querySelector('#egoHint');if(e)e.classList.add('hidden')}
      return null;
    }
    queued=false;
    guideSync(s);
    const hint=next(s,ctx||{chatId:openChatId(s)});
    if(!hint)return null;
    if(!(hint.guide&&shownToday(s,hint.id)))mark(s,hint);
    shownHint=hint;
    if(doc())try{render(s,hint);refreshTray(s)}catch(e){/* cosmetic */}
    return hint;
  }
  // Called where booting clears (tutorial-settings.js endBooting): shows the hint held back during the boot.
  function flush(s){
    s=s||(typeof state!=='undefined'?state:null);
    if(!s||(s.ui&&s.ui.booting))return null;
    return show(s);
  }
  // Autopilot with no fresh act: press Czekaj once per 2 s; after 01:00 sleep. So an autopilot week always reaches the reckoning.
  let restAt=0;
  function autoRest(s){
    if(!autopilot(s)||busy||(s.ui&&s.ui.booting)||overlayOpen())return;
    if(userAt>=Date.now()-autoMs()||Date.now()-restAt<autoMs())return;
    restAt=Date.now();
    perform(s,{id:'auto:rest',kind:'zegar',pl:'',en:'',act:{type:(s.minute||0)>=25*60?'sleep':'wait'}},{auto:true});
  }
  function loop(){
    try{
      const s=typeof state!=='undefined'?state:null;
      const el=doc()?document.querySelector('#egoHint'):null;
      if(s)refreshTray(s);
      if(s&&el&&!el.classList.contains('hidden')&&guideOn(s)){const gh=guideHint(s);if(!gh||gh.id!==lastShown){guideSync(s);if(!gh)el.classList.add('hidden')}}
      if(el&&!el.classList.contains('hidden')){
        if(Date.now()>=hideAt-1200)el.classList.add('fade');
        if(Date.now()>=hideAt){el.classList.add('hidden');if(s&&shownHint&&shownHint.id===lastShown)unmark(s,shownHint)}
      }
      if(!s||!s.started||s.over||mode(s)==='off'){if(el)el.classList.add('hidden');return}
      guideSync(s);
      const ov=document.querySelector('#overlay');
      if(ov&&!ov.classList.contains('hidden'))return;
      if(el&&!el.classList.contains('hidden')&&(!guideOn(s)||(guideHint(s)||{}).id===lastShown))return;
      if(guideOn(s)){const gh=guideHint(s);if(gh&&gh.id===dismissed.id&&Date.now()-dismissed.at<30000)return}
      const h=show(s);
      if(!h)autoRest(s);
    }catch(e){/* never throw from the timer */}
  }
  /* ---------------------------------------------------------------- the history: every hint shown, behind the EGO icon in the tray */
  const DOW={pl:['Pt','Sob','Nd','Pn','Wt','Śr','Cz'],en:['Fri','Sat','Sun','Mon','Tue','Wed','Thu']};   // day 0 is Friday 1.09
  const dayLabel=(d,L)=>`${DOW[L][((d%7)+7)%7]} ${1+d}.09`;
  const hhmm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
  const logOf=s=>(store(s)&&store(s).log)||[];
  // history(s, 'pl'|'en') -> [{day, label, items: newest first}] newest day first.
  function history(s,L='pl'){
    const out=[];
    for(const e of [...logOf(s)].reverse()){
      let d=out[out.length-1];
      if(!d||d.day!==e.day){d={day:e.day,label:dayLabel(e.day,L),items:[]};out.push(d)}
      d.items.push(e);
    }
    return out;
  }
  const unseen=s=>{const h=store(s);return h&&h.n?Math.max(0,Math.min(h.n-(h.seen||0),logOf(s).length)):0};
  function markSeen(s){const h=store(s);if(h)h.seen=h.n||0}
  function refreshTray(s){
    if(!doc())return;
    const b=document.querySelector('#trayEgo');
    if(!b)return;
    const n=s?unseen(s):0;
    b.dataset.unseen=n>0?'1':'0';
    b.title=lang(s)==='pl'?'EGO: historia podpowiedzi':'EGO: hint history';
  }
  function closeLog(){const p=doc()&&document.querySelector('#egoLog');if(p)p.remove()}
  function openLog(s){
    closeLog();
    const host=document.querySelector('.frame')||document.body,L2=lang(s),pop=document.createElement('div');
    pop.id='egoLog';pop.className='ego-log';pop.setAttribute('role','dialog');
    const g2=history(s,L2);
    pop.innerHTML=`<div class="ego-log-title"><i class="ego-icon-s" aria-hidden="true"></i><b>EGO</b><span>${L2==='pl'?'Historia EGO':'EGO history'}</span><button type="button" class="ego-hint-x" aria-label="${L2==='pl'?'Zamknij':'Close'}">×</button></div><div class="ego-log-body">`+
      (g2.length?g2.map(d=>`<div class="ego-log-day">${esc(d.label)}</div>`+d.items.map((e,i)=>
        `<div class="ego-log-item" data-side="${esc(e.side)}" data-tone="${esc(e.tone||'even')}"><i class="ego-icon-s" aria-hidden="true"></i><div><time>${hhmm(e.minute)}</time><p>${esc(e[L2]||e.en)}</p>`+(e.done_for_you?`<small class="ego-done">${L2==='pl'?'zrobione za ciebie':'done for you'}</small>`:'')+
        (e.act&&isLine(e.act)?`<button type="button" class="ego-hint-type" data-i="${esc(e.day+':'+e.minute+':'+i)}">${L2==='pl'?'Wpisz':'Type it'}</button>`:'')+`</div></div>`).join('')).join('')
        :`<p class="ego-log-empty">${L2==='pl'?'Cisza. Nie ma jeszcze nic do powiedzenia.':'Silence. Nothing to say yet.'}</p>`)+`</div>`;
    host.appendChild(pop);
    const acts=[];g2.forEach(d=>d.items.forEach((e,i)=>acts.push([d.day+':'+e.minute+':'+i,e.act])));
    pop.querySelector('.ego-hint-x').onclick=e=>{e.stopPropagation();closeLog()};
    pop.querySelectorAll('.ego-hint-type').forEach(b=>b.onclick=e=>{e.stopPropagation();const a=acts.find(x=>x[0]===b.dataset.i);if(a&&a[1])typeIt(s,a[1]);closeLog()});
    markSeen(s);refreshTray(s);
    return pop;
  }
  function toggleLog(s){if(doc()&&document.querySelector('#egoLog')){closeLog();return null}return doc()&&s?openLog(s):null}
  if(doc()&&typeof window!=='undefined'){
    for(const ev of ['pointerdown','keydown'])document.addEventListener(ev,e=>{if(e.isTrusted)userAt=Date.now()},true);
    document.addEventListener('click',e=>{
      const s=typeof state!=='undefined'?state:null;
      if(e.target.closest&&e.target.closest('#trayEgo')){e.stopPropagation();toggleLog(s)}
      else if(document.querySelector('#egoLog')&&!(e.target.closest&&e.target.closest('#egoLog')))closeLog();
    },true);
    document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;closeLog();const b=document.querySelector('#egoHint');if(b&&!b.classList.contains('hidden'))dismiss(b,shownHint)});
  }
  if(doc()&&typeof setInterval==='function'&&typeof window!=='undefined')timer=setInterval(loop,1000);
  return {KINDS,MODES,COOLDOWN,LOG_CAP,next,line,mark,show,flush,perform,tomorrow,lessonLine,mode,setMode,stuck,acted,formOf,history,unseen,markSeen,toggleLog,closeLog,
    guideOn,guideHolds,guideTarget,guideSync,guideStart,guideEnd,guideHint,tally,LESSONS,guideSteps:()=>GUIDE};
})();
if(typeof module!=='undefined'&&module.exports)module.exports={HINTS};
