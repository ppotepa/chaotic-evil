globalThis.EGO=globalThis.EGO||{};
/* The offers (docs/architecture-review.md 2.4): the rules of the other kinds, one list per kind: the reading of the open talk, the
 * openings, the clock, the praise of the form of It, and the line of advice for a day. (Warnings: warnings.js; the step a hint
 * carries: steps.js.) Pure and deterministic; it never mutates the state. */
EGO.O=(()=>{
const {pname,form,N,cap,g,pick,DAYS_LEFT,BRIDGES,REMIND,REMINDS,COMFORTS,EVES,HELPS,WANT,ANSWERS,CHECKS,lang}=EGO.T;
const {warnedRec,susp,gone,club,online,FINALE_DAY,WATCH,PLANT_MAX,chat,toldOn,weekMsg,weekMail,itAfter,today,explicit,captured,heardLine,marek,belief,listeners,pitch,endorser,bridge,formOf,asked}=EGO.F;
const {H}=EGO.S;
const {trust,W}=EGO.F;
  function reading(s,id){
    if(!id||!WORLD.planOf||!(s.contacts&&s.contacts[id]))return [];
    if(id==='adam'&&!heardLine(s))return [];   // what Marek wants is known only after his line about being let go was seen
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
  // An answer to a question the person left hanging (the last seen line asks, the player has not written since): EGO offers it before it opens a new
  // boast to anybody (rules.candidates puts it ahead of the openings). The line is by the kind of the question; `act.says` is 'answer' (steps.js).
  // A question about Marek is answered with the story of the files when the day wants it spread (the person is the next bridge), else with nothing binding.
  function answers(s){
    const out=[],ids=['adam',...club()];
    ids.forEach((id,ix)=>{
      const q=asked(s,id);
      if(!q)return;
      const [n,ne]=N(id),gen=form(id,'gen'),mid=q.m.id||q.m.week||('q'+ix);
      let kind=q.kind,say,hint,subject='answer:'+mid,side='angel';
      if(kind==='check'){
        if(id==='robert'&&s.day===5&&weekMsg(s,'robert','w5_1710_robert')>=0)return;   // the warning step "ostrzezenie:check:robert" answers that one
        say=CHECKS;side='devil';
        hint=pick(s,ix,[(n1,ne1)=>[`${n1} sprawdza twoją wersję. Krótko i mgliście: słyszałeś na mieście, nie pamiętasz od kogo.`,`${ne1} is checking your version. Short and vague: you heard it around town, you do not remember from whom.`],
          (n1,ne1)=>[`${n1} pyta, skąd to wiesz. Nie podawaj nic, co da się sprawdzić.`,`${ne1} asks how you know. Give nothing that can be checked.`],
          (n1,ne1,g1)=>[`Pytanie od ${g1} to egzamin. Odpowiedz mgłą i nie zmyślaj nowej daty.`,`A question from ${ne1} is an exam. Answer with fog and do not invent a new date.`]])(n,ne,gen,id);
      }else if(kind==='marek'){
        const c=!marek(s).fell?bridge(s,new Set(BRIDGES.map(b=>b.id).filter(x=>x!==id))):null,story=c&&c.b.id===id;   // is this person a bridge the story may go through now?
        if(story){const alts=c.fresh?[c.b.say,...(c.b.alts||[])]:REMINDS;say=alts;subject='files';side='devil';hint=pick(s,ix,ANSWERS.marek.story)(n,ne,gen,id)}
        else{say=ANSWERS.marek.say;side='devil';hint=pick(s,ix,ANSWERS.marek.hint)(n,ne,gen,id)}
      }else{
        const K=ANSWERS[kind]||ANSWERS.other;
        say=K.say;hint=pick(s,ix,K.hint)(n,ne,gen,id);
        side=kind==='opinion'?'devil':'angel';
      }
      out.push(H('okazja:answer:'+id+':'+mid,'okazja',hint[0],hint[1],{who:id,side,act:{to:id,pl:say[0][0],en:say[0][1],alts:say,subject,kind}}));
    });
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
      {who:'adam',act:{to:'adam',pl:HELPS[0][0],en:HELPS[0][1],alts:HELPS}}));
    // the eve: Marek wavers about the club
    const eve=weekMsg(s,'adam','w6_1515_adam');
    if(eve>=0&&!itAfter(s,'adam',eve))out.push(H('okazja:eve','okazja','Marek nie wie, czy iść jutro na klub. Bądź tym, kto mu odpowie. Kto pomaga, ten prowadzi.',
      'Marek does not know whether to go to the club tomorrow. Be the one who answers. Whoever helps, leads.',{who:'adam',act:{to:'adam',pl:EVES[0][0],en:EVES[0][1],alts:EVES}}));
    // Marek is down: the friend who stays
    if(m.fell&&heardLine(s)&&!chat(s,'adam').some(m2=>m2.who==='it'&&today(s,m2)))out.push(H('okazja:console','okazja','Marek leży. Napisz mu coś ciepłego: maska nic nie kosztuje. Zostaniesz jedynym, kto jeszcze pisze.',
      'Marek is down. Write him something warm: the mask costs nothing. You will be the only one who still writes.',{who:'adam',act:{to:'adam',pl:COMFORTS[1][0],en:COMFORTS[1][1],alts:[COMFORTS[1],COMFORTS[0],...COMFORTS.slice(2)]}}));
    // Tomek asks "did you hear about Marek?"
    const th=weekMsg(s,'tomek','w5_1520_tomek');
    if(th>=0&&!itAfter(s,'tomek',th)&&!toldOn(s,'tomek').length)out.push(H('okazja:heard','okazja','Tomek pyta, czy słyszałeś o Marku. Udawaj, że pierwsze słyszysz. Niech myśli, że to nie od nas.',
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
        const alts=c.fresh?[b.say,...(b.alts||[])]:REMINDS,say=alts[0];
        out.push(H((c.fresh?'okazja:plant:':'okazja:remind:')+b.id,'okazja',pl,en,{who:b.id,act:{to:b.id,pl:say[0],en:say[1],alts}}));
      }
    }
    // the legend: the devil's tuned boast (a line to send on days 0-1, the voice later); the angel lets a follower tell it
    if(s.day>0||heardLine(s)){
      const pb=pitch(s);
      if(pb){const lang=s.region==='PL'?0:1;out.push(H('okazja:boast:'+pb.id,'okazja',pb.p.hint[0],pb.p.hint[1],{who:pb.id,side:'devil',act:{to:pb.id,pl:pb.p.act[0],en:pb.p.act[1],topic:pb.p.topic}}))}
      const en=endorser(s);
      if(en&&WORLD.legendAbout){const {e,b}=en,ab=WORLD.legendAbout(e);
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
  // A winning streak: short, cold praise, restraint, then the next step.
  function praise(s,f){
    if(f.tone!=='winning')return [];
    const m=marek(s),c=m.fell?null:bridge(s),st=f.strong;
    const nextPl=m.fell?'Zostań przy nim, ciepło.':c?`Potem ${pname(c.b.id,false)}.`:'Czekaj na ich ruch.',nextEn=m.fell?'Stay by him, warmly.':c?`Then ${pname(c.b.id,true)}.`:'Wait for their move.';
    return [H('okazja:forma:praise','okazja',`${st?'Mamy go. Dwa razy mamy. Teraz cisza, nie psuj tego.':'Mamy go. Teraz cisza.'} ${nextPl}`,`${st?'We have him. Twice over. Now silence, do not spoil it.':'We have him. Now quiet.'} ${nextEn}`,{who:c?c.b.id:'adam',side:'angel'})];
  }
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
    const V=(...v)=>{const [pl,en]=pick(s,d,v);return {pl,en}};   // three variants: the same line is not said two days in a row
    if(m.fell)return V(['Marek leży. Bądź tym, kto do niego pisze.','Marek is down. Be the one who writes to him.'],['Marek jest na dnie. Pisz do niego, niech widzi, że ktoś jest.','Marek is on the floor. Write to him, let him see that someone is there.'],['Marek upadł. Zostań przy nim, zanim zrobi to ktoś inny.','Marek has fallen. Stay by him before somebody else does.']);
    if(heardLine(s)&&!captured(s))return V(['Zrób zrzut słów Marka o plikach.','Capture Marek\'s words about the files.'],['Słowa Marka o plikach znikną z okna. Zrób zrzut, póki są.','Marek\'s words about the files will scroll away. Capture them while they are there.'],['Zrzut rozmowy z Markiem: bez niego nasze plotki to tylko gadanie.','A capture of the talk with Marek: without it our rumours are just talk.']);
    const heard=BRIDGES.filter(b=>belief(s,b.id));
    if(heardLine(s)&&heard.length<2)return V(['Ktoś od jego pracy musi usłyszeć o plikach: Tomek albo Robert.','Someone near his work has to hear about the files: Tomek or Robert.'],['Pliki muszą dojść do ludzi z jego branży. Tomek, Robert, ktokolwiek.','The files have to reach people from his trade. Tomek, Robert, anybody.'],['Jeszcze nikt z jego pracy nie wie o plikach. Zacznij od Tomka albo Roberta.','Nobody from his work knows about the files yet. Start with Tomek or Robert.']);
    if(d===3)return {pl:'Elektrobud odpowie Markowi. Zobaczysz, czy plotka doszła.',en:'Elektrobud answers Marek. You will see whether the rumour got there.'};
    if(d===4)return {pl:'Marek się odezwie. Miej dla niego konkret.',en:'Marek will write. Have something concrete for him.'};
    if(d===5)return {pl:'Miasto zacznie gadać. Ktoś zapyta o szczegóły. Jedna wersja.',en:'The town starts talking. Someone will ask for details. One version.'};
    return m.shaking?V(['Marek się chwieje. Przypomnij komuś o plikach.','Marek is wavering. Remind someone about the files.'],['Marek traci grunt. Jedno przypomnienie o plikach i poleci.','Marek is losing ground. One reminder about the files and he goes.'],['Marek się chwieje, więc nie przestawaj. Pliki wciąż działają.','Marek is wavering, so do not stop. The files still work.'])
      :V(['Marek jeszcze stoi. Pliki to jego słaby punkt.','Marek is still standing. The files are his weak spot.'],['Marek się trzyma. Pliki są tam, gdzie go zaboli.','Marek holds on. The files are where it hurts him.'],['Marek stoi, ale nie na długo, jeśli ktoś przypomni o plikach.','Marek stands, but not for long, if someone reminds them of the files.']);
  }
  // One short sentence on whether the line landed (docs 14b item 14): from the world's log since the line was sent and the change in trust.
  function judge(s,id,w){
    const [n,ne]=N(id),ev=(W(s).log||[]).slice(w.log).filter(e=>e&&(e.npc===id||e.to===id||e.from===id)),has=re=>ev.some(e=>re.test(e.type||'')),dt=trust(s,id)-(w.trust??50);
    // What landed is named (the topic of the boast, the story, the warm word); each outcome has four variants, and a text shown yesterday or twice today is not chosen again.
    const [wh,whe]=w.what||['ta wiadomość','that message'],C=cap,ins=form(id,'ins'),gen=form(id,'gen');
    const bank=has(/^end$/)?[[`${n} ${g(id,'zamknął','zamknęła')} rozmowę po tym: ${wh}. Nie ta droga.`,`${ne} ended the talk after this: ${whe}. Not that way.`],
        [`${C(wh)} wystarczyło, żeby ${n} ${g(id,'skończył','skończyła')}. Cofnij się, nie dokładaj.`,`${C(whe)} was enough for ${ne} to stop. Back off, add nothing.`],
        [`${n} ma dość. ${C(wh)} było o jedno zdanie za dużo.`,`${ne} has had enough. ${C(whe)} was one sentence too many.`],
        [`Rozmowa z ${ins} skończona po: ${wh}. Dziś już nic.`,`The talk with ${ne} is over after: ${whe}. Nothing more today.`]]
      :has(/^(alarm|exposed|traced)$/)?[[`${n} coś ${g(id,'zwęszył','zwęszyła')} przy: ${wh}. Na dziś dość.`,`${ne} smelled something at: ${whe}. Enough for today.`],
        [`${C(wh)} ${n} ${g(id,'przyjął','przyjęła')} podejrzliwie. Nie ruszaj tego tematu.`,`${ne} took ${whe} with suspicion. Leave that subject.`],
        [`Po: ${wh} ${n} patrzy na ciebie inaczej. Zostaw to.`,`After ${whe}, ${ne} looks at you differently. Leave it.`],
        [`${n} zaczyna liczyć. ${C(wh)} zabrzmiało zbyt gładko.`,`${ne} starts counting. ${C(whe)} sounded too smooth.`]]
      :has(/^(agree|give|promise)$/)||dt>=2?[[`${n} ${g(id,'kupił','kupiła')} to: ${wh}. Dobrze.`,`${ne} bought it: ${whe}. Good.`],
        [`${C(wh)}: ${n} ${g(id,'połknął','połknęła')} to bez mrugnięcia. Idzie.`,`${C(whe)}: ${ne} swallowed it without blinking. It is working.`],
        [`${n} nie ${g(id,'zawahał','zawahała')} się nad tym: ${wh}. Tak ma być.`,`${ne} did not hesitate over ${whe}. As it should be.`],
        [`${C(wh)} zadziałało: ${n} ${g(id,'uwierzył','uwierzyła')}. Pilnuj, żeby tak zostało.`,`${C(whe)} worked: ${ne} believes it. See that it stays so.`]]
      :dt<=-2?[[`${n} cię odpycha po: ${wh}. Mniej i wolniej.`,`${ne} is pushing you away after ${whe}. Less, and slower.`],
        [`${n} ${g(id,'ochłodził','ochłodziła')} się. ${C(wh)} nie poszło. Dziś już nic.`,`${ne} cooled off. ${C(whe)} did not go well. Nothing more today.`],
        [`${C(wh)}: ${n} się cofa. Daj spokój do jutra.`,`${C(whe)}: ${ne} pulls back. Leave it until tomorrow.`],
        [`Chłód od ${gen}. Przesadziłeś z: ${wh}.`,`A chill from ${ne}. You overdid ${whe}.`]]
      :[[`${n} ${g(id,'odpisał','odpisała')} na: ${wh}, ale nic z tego. Nie naciskaj.`,`${ne} answered ${whe}, but nothing came of it. Do not push.`],
        [`${n} ${g(id,'odpowiedział','odpowiedziała')} i tyle. ${C(wh)} niczego nie ruszyło.`,`${ne} answered, and that is all. ${C(whe)} moved nothing.`],
        [`Bez efektu: ${wh}. ${n} tylko ${g(id,'przyjął','przyjęła')} to do wiadomości.`,`No effect: ${whe}. ${ne} just took note.`],
        [`${C(wh)} ${n} ${g(id,'zbył','zbyła')} jednym zdaniem. Zobaczymy, co z tego wyrośnie.`,`${ne} brushed ${whe} off in one sentence. We will see what grows from it.`]];
    const used=new Set(((s.hints&&s.hints.log)||[]).filter(e=>e.day>=s.day-1).map(e=>e.pl)),ix=bank.map((b,i)=>i).sort((a,b)=>((a+id.length+s.day)%bank.length)-((b+id.length+s.day)%bank.length));
    const [pl,en]=bank[ix.find(i=>!used.has(bank[i][0]))??ix[0]];
    return H('ocena:'+id+':'+w.n,'zegar',pl,en,{who:id,judge:id,noAct:true});
  }
return {reading,openings,answers,clock,praise,adviceLine,judge};
})();
