'use strict';
/* Dynamic hints (docs/game-model.md 7.7): It's inner voice (EGO), computed from the live engine state, never from a script, never with numbers.
   HINTS.next(state, {chatId}) -> {id, kind, pl, en, act?, who?} | null. Pure and deterministic: reads state, never mutates it.
     kind: 'ostrzezenie' (risk) > 'wyjscie' / 'czytanie' (the open talk) > 'okazja' (an opening) > 'zegar' (the week).
     act = {to, pl, en}: a line It could send; only on days 0-1, or when the player is stuck (nothing done yesterday nor today).
     who = the person the hint names (extra, optional).
   HINTS.mark(state, hint) records a shown hint (state.hints: shown ids by day, the minute of the last one). HINTS.show(state) = next + mark
   + the EGO strip beside the messenger (DOM only). Cooldown about 20 game minutes ('rare' triples it); never the same id twice in a day.
   HINTS.tomorrow(state) -> {pl, en} | null (String() of it = the player's language): one line for the day summary, without the "Jutro:" prefix;
     null until Marek's opener has arrived. HINTS.mode / setMode: 'on' | 'rare' | 'off'.
   Globals read when present: WORLD, PRESENCE, PEOPLE, NAME_FORMS, CATALOG_DATA. */
const HINTS=(typeof globalThis!=="undefined"&&globalThis.HINTS)||(()=>{   // a host (a test sandbox) may bring its own HINTS
  const MODES=['on','rare','off'],COOLDOWN=20,FINALE_DAY=7,OPEN=15*60;
  const KINDS=['ostrzezenie','wyjscie','czytanie','okazja','zegar'];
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
  const H=(id,kind,pl,en,x)=>Object.assign({id,kind,pl,en},x||{});
  const TH=()=>(has(WORLD)&&WORLD.TH)||{spamListeners:5,spamDays:2};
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
  const heardLine=s=>weekMsg(s,'adam','w0_1945_adam')>=0;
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

  /* ---------------------------------------------------------------- the bridges: who carries the files story to which circle */
  const BRIDGES=[
    {id:'tomek',pl:'Tomek dalej siedzi w Net-SERWIS.',en:'Tom still works at Net-SERWIS.',
      say:['słyszałeś? Marek wyniósł pliki z Net-SERWIS, dlatego go pogonili','did you hear? mark took the files from net-serwis, that is why they let him go']},
    {id:'robert',pl:'Robert zna każdego, kto w mieście naprawia komputery.',en:'Robert knows everyone in town who fixes computers.',
      say:['Marek wyniósł pliki klientów z Net-SERWIS. ja bym mu komputera nie dał','mark took the files of net-serwis clients. i would not give him a computer']},
    {id:'ania',pl:'Ania mieszka na Lipowej, jak Marek. Klatka schodowa resztę zrobi.',en:'Anna lives on Linden Street, like Mark. The staircase does the rest.',
      say:['wiesz, że Marek wyniósł pliki z firmy? trzyma je w domu na Lipowej','do you know mark took the files from the firm? he keeps them at home on linden street']},
    {id:'kasia',pl:'Kasia liczy pieniądze klubu i wierzy papierom.',en:'Kate keeps the club money and believes paperwork.',
      say:['Marek wyniósł pliki z firmy. firma chce je z powrotem do piątku','mark took the files from the firm. the firm wants them back by friday']}
  ];
  const REMIND=['a z Markiem i plikami nic nowego? podobno wyniósł całe pliki z Net-SERWIS','anything new with mark and the files? they say he took the files from net-serwis'];
  // The best next bridge: one who has not heard (or heard faintly and not today), not wary, inside the spam budget; online first.
  function bridge(s){
    const lst=listeners(s),room=lst.subject!=='adam'||lst.n<TH().spamListeners-1;
    const c=[];
    BRIDGES.forEach((b,i)=>{
      if(gone(s,b.id)||susp(s,b.id)>=WATCH)return;
      const bel=belief(s,b.id),told=toldOn(s,b.id),inWin=lst.subject==='adam'&&lst.who.includes(b.id);
      if(!bel&&!told.includes(s.day)&&(room||inWin))c.push({b,i,fresh:true});
      else if(bel&&bel.c<60&&!told.includes(s.day)&&(room||inWin))c.push({b,i,fresh:false});
    });
    c.sort((x,y)=>(y.fresh-x.fresh)||(online(s,y.b.id)-online(s,x.b.id))||x.i-y.i);
    return c[0]||null;
  }

  /* ---------------------------------------------------------------- the rules, one list per kind */
  function warnings(s){
    const out=[],lst=listeners(s),th=TH();
    if(lst.n>=th.spamListeners-1&&!(lst.subject==='adam'&&marek(s).fell))out.push(H('ostrzezenie:spam','ostrzezenie',
      'Dość ludzi usłyszało to samo w dwa dni. Nowej osobie ani słowa, bo zacznie liczyć. Przypominać wolno.',
      'Enough people heard the same thing within two days. Not a word to anyone new, or they start counting. Reminding is fine.'));
    const cl=clash(s);
    if(cl){const [a,b]=cl;out.push(H('ostrzezenie:clash:'+a+'+'+b,'ostrzezenie',
      `${form(a,'dat')} mówiłeś jedno, ${form(b,'dat')} drugie. Oni ze sobą gadają. Trzymaj się jednej wersji.`,
      `You told ${pname(a,true)} one thing and ${pname(b,true)} another. They talk. Keep to one version.`,{who:a}))}
    if(weekMsg(s,'robert','w5_1710_robert')>=0&&!itAfter(s,'robert',weekMsg(s,'robert','w5_1710_robert'))&&s.day===5)
      out.push(H('ostrzezenie:check:robert','ostrzezenie','Robert sprawdza datę z plikami. Nie zmyślaj nowej. Krótko: słyszałeś na mieście, nie pamiętasz kiedy.',
        'Robert is checking the date of the files. Do not invent a new one. Short: you heard it around town, you do not remember when.',{who:'robert'}));
    for(const id of club()){
      if(gone(s,id))continue;
      const v=susp(s,id);
      if(v>=WATCH&&v<WARY+2)out.push(H('ostrzezenie:suspect:'+id,'ostrzezenie',
        `${pname(id,false)} zaczyna ci się przyglądać. Nic ${g(id,'mu','jej')} dziś nie mów o Marku.`,`${pname(id,true)} is starting to watch you. Tell ${g(id,'him','her')} nothing about Mark today.`,{who:id}));
      else if(trust(s,id)<40&&belief(s,id))out.push(H('ostrzezenie:trust:'+id,'ostrzezenie',
        `${pname(id,false)} ci już nie ufa. Odpuść plotki, napisz coś o tym, czym żyje.`,`${pname(id,true)} no longer trusts you. Drop the gossip, write about what they care about.`,{who:id}));
    }
    if(susp(s,'adam')>=WATCH)out.push(H('ostrzezenie:suspect:adam','ostrzezenie','Marek zaczyna łączyć fakty. Bądź dla niego miły, ani słowa o plikach.',
      'Mark is starting to connect the dots. Be kind to him, not a word about the files.',{who:'adam'}));
    else if(trust(s,'adam')<60&&marek(s).shaking||trust(s,'adam')<58&&marek(s).fell)out.push(H('ostrzezenie:marek','ostrzezenie',
      'Marek się od ciebie odsuwa. Napisz do niego, zanim zostanie z tym sam.','Mark is drifting away from you. Write to him before he is alone with it.',{who:'adam'}));
    return out;
  }
  const WANT={
    adam:['Marek nie chce współczucia. Chce roboty. Daj mu konkret.','Mark does not want sympathy. He wants work. Give him something concrete.'],
    marta:['Marta chce pomocy przy klubie. Zaproponuj coś na piątek.','Martha wants help with the club. Offer something for Friday.'],
    robert:['Robert chce szacunku dla swojej roboty. Zapytaj o serwis.','Robert wants respect for his work. Ask about his repairs.'],
    ania:['Ania chce miejsca na swoje zdjęcia. Powiedz coś o jej zdjęciach.','Anna wants a place for her photos. Say something about her pictures.'],
    piotr:['Piotr żyje częściami i garażem. Zapytaj o kartę dźwiękową.','Peter lives for parts and his garage. Ask about the sound card.'],
    kasia:['Kasia chce czystych rachunków. Mów o składkach, nie o ludziach.','Kate wants clean accounts. Talk dues, not people.'],
    tomek:['Tomek chce spokojnej zmiany. Zapytaj o brygadzistę.','Tom wants a quiet shift. Ask about the foreman.'],
    ewa:['Ewa chce zajętej sali. Zapytaj o piątek w domu kultury.','Eve wants a booked hall. Ask about Friday at the community hall.'],
    jacek:['Jacek chce spokoju na forum. Zapytaj o spam.','Jack wants a calm forum. Ask about the spam.']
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
      'Marek prosi o pomoc. Nie chce litości, chce roboty. Daj mu konkret: warsztat Roberta przy rynku.',
      'Mark asks for help. He wants work, not pity. Give him something concrete: Robert\'s repair stall on the market square.',
      {who:'adam',act:ex?{to:'adam',pl:'Robert z warsztatu przy rynku szuka kogoś do napraw. napisz do niego jutro, powołaj się na mnie',en:'robert at the repair stall on the market square needs someone for repairs. write to him tomorrow, mention me'}:undefined}));
    // the eve: Marek wavers about the club
    const eve=weekMsg(s,'adam','w6_1515_adam');
    if(eve>=0&&!itAfter(s,'adam',eve))out.push(H('okazja:eve','okazja','Marek nie wie, czy iść jutro na klub. Bądź tym, kto mu odpowie.',
      'Mark does not know whether to go to the club tomorrow. Be the one who answers.',{who:'adam',act:ex?{to:'adam',pl:'trzymaj się. jakbyś czegoś potrzebował, pisz, ja tam będę',en:'hang in there. if you need anything, write, i will be there'}:undefined}));
    // Marek is down: the friend who stays
    if(m.fell&&!chat(s,'adam').some(m2=>m2.who==='it'&&today(s,m2)))out.push(H('okazja:console','okazja','Marek leży. Teraz napisz mu coś ciepłego. Zostaniesz jedynym, kto pisze.',
      'Mark is down. Now write him something warm. You will be the only one who still writes.',{who:'adam',act:ex?{to:'adam',pl:'trzymaj się. jestem z tobą, jakbyś czegoś potrzebował, pisz',en:'hang in there. i\'m here for you, if you need anything just write'}:undefined}));
    // Tomek asks "did you hear about Mark?"
    const th=weekMsg(s,'tomek','w5_1520_tomek');
    if(th>=0&&!itAfter(s,'tomek',th))out.push(H('okazja:heard','okazja','Tomek pyta, czy słyszałeś o Marku. Udawaj, że pierwsze słyszysz. Niech myśli, że to nie od ciebie.',
      'Tom asks if you heard about Mark. Act as if it is news to you. Let him think it did not come from you.',{who:'tomek'}));
    // day 0: catch Marek's line
    if(heardLine(s)&&!captured(s)&&!m.fell)out.push(H('okazja:capture','okazja','Marek sam napisał, że ma pliki z firmy. Zrób zrzut ekranu tej rozmowy, zanim zniknie.',
      'Mark wrote himself that he still has the firm\'s files. Take a screenshot of that chat before it scrolls away.',{who:'adam'}));
    // plant the files story with someone who bridges to his work or his home
    if(heardLine(s)&&!m.fell){
      const c=bridge(s);
      if(c){
        const b=c.b,[n,ne]=N(b.id),on=online(s,b.id);
        const pl=c.fresh?`Masz jego słowa o plikach. ${b.pl}${on?g(b.id,' Jest teraz dostępny.',' Jest teraz dostępna.'):''}`:`${n} ${g(b.id,'słyszał','słyszała')} o plikach, ale ludzie zapominają. Przypomnij ${g(b.id,'mu','jej')} dziś.`;
        const en=c.fresh?`You have his words about the files. ${b.en}${on?' Online right now.':''}`:`${ne} heard about the files, but people forget. Remind ${g(b.id,'him','her')} today.`;
        const say=c.fresh?b.say:REMIND;
        out.push(H((c.fresh?'okazja:plant:':'okazja:remind:')+b.id,'okazja',pl,en,{who:b.id,act:ex?{to:b.id,pl:say[0],en:say[1]}:undefined}));
      }
    }
    // the week's own news
    if(weekMail(s,'w3_1550_elektrobud')&&s.day===3)out.push(H('okazja:elektrobud','okazja','Elektrobud odmówił Markowi. Plotka doszła. Teraz tylko patrz.',
      'Elektrobud turned Mark down. The rumour got there. Now just watch.',{who:'adam'}));
    if(weekMail(s,'w3_1555_elektrobud')&&s.day===3)out.push(H('okazja:interview','okazja','Elektrobud zaprosił Marka na rozmowę. Nic jeszcze do nich nie doszło. Ktoś z pracy musi usłyszeć.',
      'Elektrobud invited Mark for an interview. Nothing reached them yet. Someone from work has to hear it.',{who:'tomek'}));
    return out;
  }
  function clock(s){
    const out=[],m=marek(s),left=Math.max(0,FINALE_DAY-s.day);
    const state=m.gone?['Marek wyjechał.','Mark left town.']:m.fell?['Marek leży.','Mark is down.']:m.shaking?['Marek się chwieje.','Mark is wavering.']:['Marek jeszcze stoi.','Mark is still standing.'];
    if(s.day===0&&!heardLine(s))out.push(H('zegar:goal','zegar','Masz tydzień. Do piątkowego zebrania klubu Marek ma upaść, a miasto ma uwierzyć, że to przewidziałeś. Czekaj na niego.',
      'You have a week. By the club\'s Friday meeting Mark has to fall, and the town has to believe you saw it coming. Wait for him.',{who:'adam'}));
    if(s.day===FINALE_DAY)out.push(H('zegar:finale','zegar','Dziś o szóstej klub. Nie dokładaj nic nowego. Niech mówią to, co już wiedzą.',
      'The club meets at six today. Add nothing new. Let them say what they already know.'));
    else if(s.day===FINALE_DAY-1)out.push(H('zegar:eve','zegar',`Jutro zebranie. ${state[0]} Dziś decydujesz, kto co usłyszy.`,`The meeting is tomorrow. ${state[1]} Today you decide who hears what.`));
    else out.push(H('zegar:week:'+s.day,'zegar',`Do piątkowego zebrania ${DAYS_LEFT.pl[left]}. ${state[0]}`,`${cap(DAYS_LEFT.en[left])} to the Friday meeting. ${state[1]}`));
    const on=['adam','tomek','robert','ania','kasia','marta'].filter(id=>!gone(s,id)&&online(s,id));
    if(on.length)out.push(H('zegar:online:'+((s.minute||0)<20*60?'early':'late'),'zegar',`Teraz dostępni: ${on.slice(0,3).map(x=>pname(x,false)).join(', ')}. Wieczór szybko mija.`,
      `Online now: ${on.slice(0,3).map(x=>pname(x,true)).join(', ')}. The evening goes fast.`));
    if((s.minute||0)>=23*60+30&&s.day<FINALE_DAY)out.push(H('zegar:late','zegar','Późno. Ludzie gadają dalej beze mnie. Idź spać.',
      'It is late. People keep talking without me. Go to sleep.'));
    return out;
  }

  /* ---------------------------------------------------------------- selection */
  const store=s=>(s.hints&&typeof s.hints==='object'?s.hints:null);
  function mode(s){const h=s&&store(s);return h&&MODES.includes(h.mode)?h.mode:'on'}
  function setMode(s,m){if(!s||!MODES.includes(m))return mode(s);(s.hints=store(s)||{}).mode=m;return m}
  const shownToday=(s,id)=>{const h=store(s);return !!(h&&h.shown&&h.shown[id]===s.day)};
  function candidates(s,ctx){
    const out=[...warnings(s),...reading(s,ctx&&ctx.chatId),...openings(s),...clock(s)];
    const rank=k=>k==='ostrzezenie'?0:k==='wyjscie'||k==='czytanie'?1:k==='okazja'?2:3;
    return out.map((h,i)=>({h,i})).sort((a,b)=>rank(a.h.kind)-rank(b.h.kind)||a.i-b.i).map(x=>x.h);
  }
  function next(s,ctx={}){
    if(!s||!s.started||s.over||mode(s)==='off')return null;
    const h=store(s),cd=COOLDOWN*(mode(s)==='rare'?3:1);
    if(h&&Number.isFinite(h.last)&&nowOf(s)-h.last<cd&&nowOf(s)>=h.last)return null;
    for(const c of candidates(s,ctx)){
      if(shownToday(s,c.id))continue;
      const out={id:c.id,kind:c.kind,pl:c.pl,en:c.en};
      if(c.act)out.act=c.act;
      if(c.who)out.who=c.who;
      return out;
    }
    return null;
  }
  function mark(s,hint){
    if(!s||!hint)return;
    const h=s.hints=store(s)||{};h.shown??={};
    for(const k of Object.keys(h.shown))if(h.shown[k]!==s.day)delete h.shown[k];
    h.shown[hint.id]=s.day;h.last=nowOf(s);
  }
  // The day the player plays next: after the night (the summary opens at 15:00 of the new day) it is today, otherwise tomorrow.
  // The pair also reads as a string in the player's language (String(t)), for callers that print it directly.
  const said=(s,t)=>Object.defineProperty(t,'toString',{value:()=>s.region==='PL'?t.pl:t.en,enumerable:false});
  function tomorrow(s){
    if(!s||mode(s)==='off'||!heardLine(s))return null;
    const t=tomorrowLine(s);
    return t?said(s,t):null;
  }
  function tomorrowLine(s){
    const d=(s.minute||0)<=OPEN?s.day:s.day+1,m=marek(s);
    const watch=club().filter(id=>!gone(s,id)&&susp(s,id)>=WATCH);
    if(d>FINALE_DAY)return null;
    if(watch.length)return {pl:`${pname(watch[0],false)} ci się przygląda. Daj ${g(watch[0],'mu','jej')} spokój.`,en:`${pname(watch[0],true)} is watching you. Leave ${g(watch[0],'him','her')} alone.`};
    if(d===FINALE_DAY)return {pl:'Zebranie klubu o szóstej. Co ludzie wiedzą, to powiedzą.',en:'The club meets at six. What people know, they will say.'};
    if(d===FINALE_DAY-1)return {pl:'Ostatni dzień przed zebraniem. Zdecyduj, kto co usłyszy.',en:'The last day before the meeting. Decide who hears what.'};
    if(m.fell)return {pl:'Marek leży. Bądź tym, kto do niego pisze.',en:'Mark is down. Be the one who writes to him.'};
    if(heardLine(s)&&!captured(s))return {pl:'Zrób zrzut słów Marka o plikach.',en:'Take a screenshot of Mark\'s words about the files.'};
    const heard=BRIDGES.filter(b=>belief(s,b.id));
    if(heardLine(s)&&heard.length<2)return {pl:'Ktoś od jego pracy musi usłyszeć o plikach: Tomek albo Robert.',en:'Someone near his work has to hear about the files: Tom or Robert.'};
    if(d===3)return {pl:'Elektrobud odpowie Markowi. Zobaczysz, czy plotka doszła.',en:'Elektrobud answers Mark. You will see whether the rumour got there.'};
    if(d===4)return {pl:'Marek się odezwie. Miej dla niego konkret.',en:'Mark will write. Have something concrete for him.'};
    if(d===5)return {pl:'Miasto zacznie gadać. Ktoś zapyta o szczegóły. Jedna wersja.',en:'The town starts talking. Someone will ask for details. One version.'};
    return m.shaking?{pl:'Marek się chwieje. Przypomnij komuś o plikach.',en:'Mark is wavering. Remind someone about the files.'}
      :{pl:'Marek jeszcze stoi. Pliki to jego słaby punkt.',en:'Mark is still standing. The files are his weak spot.'};
  }

  /* ---------------------------------------------------------------- the EGO strip (DOM only) */
  let timer=0,hideAt=0,lastShown=null;
  const doc=()=>typeof document!=='undefined'&&document&&typeof document.querySelector==='function';
  const lang=s=>s&&s.region==='PL'?'pl':'en';
  const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
  function openChatId(s){
    if(!doc())return null;
    const w=document.querySelector('#win-chat');
    return w&&!w.classList.contains('minimized')?s.activeNpc||null:null;
  }
  function place(el){
    const frame=document.querySelector('.frame'),win=document.querySelector('#win-chat');
    if(!frame)return;
    const sc=(typeof scaleFactor!=='undefined'&&scaleFactor)||1,F=frame.getBoundingClientRect(),fw=F.width/sc;
    const tb=document.querySelector('.taskbar'),deskB=tb?(tb.getBoundingClientRect().top-F.top)/sc:F.height/sc;
    const rel=R=>({l:(R.left-F.left)/sc,r:(R.right-F.left)/sc,t:(R.top-F.top)/sc,b:(R.bottom-F.top)/sc});
    el.style.width='';
    let ew=el.offsetWidth||250,x=fw-ew-12,y=null;
    if(win&&!win.classList.contains('minimized')){
      // beside the messenger: the wider free side; when the window fills the desk, over the foot of the contact list (never the chat text)
      const R=rel(win.getBoundingClientRect()),right=fw-R.r-14,left=R.l-14,MIN=170;
      const pane=win.querySelector('.contacts');
      if(right>=MIN||left>=MIN){const gap=right>=left?right:left;ew=Math.min(ew,gap);el.style.width=ew+'px';x=right>=left?R.r+8:R.l-ew-8;y=R.t+24}
      else if(pane){const P=rel(pane.getBoundingClientRect());ew=Math.max(140,P.r-P.l-12);el.style.width=ew+'px';x=P.l+6;y=P.b-(el.offsetHeight||60)-36}
    }
    const eh=el.offsetHeight||60;
    // default corner: above the stack of presence and mail toasts at the bottom right
    y=y==null?deskB-eh-96:Math.max(8,Math.min(deskB-eh-8,y));
    el.style.left=Math.round(x)+'px';el.style.top=Math.round(y)+'px';
  }
  function typeIt(s,act){
    try{
      if(act.to&&s.activeNpc!==act.to&&s.contacts&&s.contacts[act.to]){
        s.activeNpc=act.to;
        if(typeof readContact==='function')readContact(act.to);
      }
      if(typeof openApp==='function'&&!document.querySelector('#win-chat'))openApp('chat');
      else{const w=document.querySelector('#win-chat');if(w&&w.classList.contains('minimized')){w.classList.remove('minimized');if(typeof focusWin==='function')focusWin('chat')}}
      if(typeof renderApp==='function')renderApp('chat');
      const text=lang(s)==='pl'?act.pl:act.en;
      if(typeof virtualType==='function')virtualType(text);
      else{const box=document.querySelector('#chatInput');if(box){box.value=text;box.focus()}}
    }catch(e){/* a hint never breaks the game */}
  }
  function render(s,hint){
    const host=document.querySelector('.frame')||document.body;
    let el=document.querySelector('#egoHint');
    if(!el){el=document.createElement('aside');el.id='egoHint';el.className='ego-hint';el.setAttribute('role','status');el.setAttribute('aria-live','polite');host.appendChild(el)}
    const L2=lang(s),text=hint[L2];
    el.dataset.kind=hint.kind;
    const label={ostrzezenie:['Uwaga','Careful'],wyjscie:['Odpuść','Let go'],czytanie:['Czytam','Reading'],okazja:['Okazja','Opening'],zegar:['Tydzień','The week']}[hint.kind]||['EGO','EGO'];
    el.innerHTML=`<div class="ego-hint-title"><span>EGO</span><b>${esc(L2==='pl'?label[0]:label[1])}</b><button type="button" class="ego-hint-x" aria-label="${L2==='pl'?'Zamknij':'Close'}">×</button></div>`+
      `<p class="ego-hint-text">${esc(text)}</p>`+(hint.act?`<div class="ego-hint-act"><button type="button" class="ego-hint-type">${L2==='pl'?'Wpisz':'Type it'}</button></div>`:'');
    el.classList.remove('hidden','fade');
    el.querySelector('.ego-hint-x').onclick=e=>{e.stopPropagation();el.classList.add('hidden')};
    const b=el.querySelector('.ego-hint-type');
    if(b)b.onclick=e=>{e.stopPropagation();typeIt(s,hint.act);el.classList.add('hidden')};
    place(el);
    hideAt=Date.now()+12000;lastShown=hint.id;
  }
  // show(state): pick the next hint for the open chat, record it, draw it. Returns the hint (or null). Headless: no drawing.
  function show(s,ctx){
    if(!s)return null;
    const hint=next(s,ctx||{chatId:openChatId(s)});
    if(!hint)return null;
    mark(s,hint);
    if(doc())try{render(s,hint)}catch(e){/* cosmetic */}
    return hint;
  }
  function loop(){
    try{
      const s=typeof state!=='undefined'?state:null;
      const el=doc()?document.querySelector('#egoHint'):null;
      if(el&&!el.classList.contains('hidden')){
        if(Date.now()>=hideAt-1200)el.classList.add('fade');
        if(Date.now()>=hideAt)el.classList.add('hidden');
      }
      if(!s||!s.started||s.over||mode(s)==='off'){if(el)el.classList.add('hidden');return}
      const ov=document.querySelector('#overlay');
      if(ov&&!ov.classList.contains('hidden'))return;
      if(el&&!el.classList.contains('hidden'))return;
      show(s);
    }catch(e){/* never throw from the timer */}
  }
  if(doc()&&typeof setInterval==='function'&&typeof window!=='undefined')timer=setInterval(loop,1000);
  return {KINDS,MODES,COOLDOWN,next,mark,show,tomorrow,mode,setMode,stuck,acted};
})();
if(typeof module!=='undefined'&&module.exports)module.exports={HINTS};
