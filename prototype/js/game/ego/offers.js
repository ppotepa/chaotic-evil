globalThis.EGO=globalThis.EGO||{};
/* The offers (docs/architecture-review.md 2.4): the rules of the other kinds, one list per kind: the reading of the open talk, the
 * openings, the clock, the praise of the form of It, and the line of advice for a day. (Warnings: warnings.js; the step a hint
 * carries: steps.js.) Pure and deterministic; it never mutates the state. */
EGO.O=(()=>{
const {pname,form,N,cap,g,pick,endorseSet,PASS,PASS_SLOT,TOPIC,DAYS_LEFT,BRIDGES,REMIND,REMINDS,COMFORTS,EVES,HELPS,WANT,ANSWERS,CHECKS,lang}=EGO.T;
const {warnedRec,susp,gone,club,online,FINALE_DAY,WATCH,PLANT_MAX,chat,toldOn,weekMsg,weekMail,itAfter,today,explicit,captured,heardLine,marek,belief,listeners,pitch,endorser,bridge,formOf,asked,ledger}=EGO.F;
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
    if(p.exit==='now'&&itToday)out.push(H('wyjscie:now:'+id,'wyjscie',`${n} ma dość na dziś. Zamknij okno, wróć jutro.`,`${ne} has had enough for today. Close the window, come back tomorrow.`,{who:id,noAct:true}));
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
  // what only Marek is asked (he asks for a view on his own week): the shared lines for an opinion are about a purchase
  const OWN_SAY={adam:{opinion:[['myślę, że coś się jeszcze ruszy. nie poddawaj się przed piątkiem','i think something will still move. do not give up before friday'],['szkoda, że tak wolno. ale tydzień jeszcze się nie skończył','a pity it is so slow. but the week is not over yet'],['trudno powiedzieć. ale wolę, żebyś się nie poddawał','hard to say. but i would rather you did not give up']]}};
  // Plain news gets a short nod (EGO.T.NEWS): after every other answer, and at most NEWS_CAP nods sent by It in a game day.
  const NEWS_CAP=2;
  const newsToday=s=>{const T=new Set(EGO.T.NEWS.say.flat());let k=0;for(const id of Object.keys(s.chats||{}))for(const m of chat(s,id))if(m.who==='it'&&m.day===s.day&&T.has(m.text||m.pl||m.us))k++;return k};
  function answers(s){
    const out=[],late=[],ids=['adam',...club()];let room=-1;
    ids.forEach((id,ix)=>{
      const q=asked(s,id);
      if(!q)return;
      if(q.kind==='news'&&(room<0?(room=NEWS_CAP-newsToday(s)):room)<=0)return;
      const [n,ne]=N(id),gen=form(id,'gen'),mid=q.m.id||q.m.week||('q'+ix);
      let kind=q.kind,say,hint,subject='answer:'+mid,side='angel';
      if(kind==='news'){
        say=EGO.T.NEWS.say;hint=pick(s,ix,EGO.T.NEWS.hint)(n,ne,gen,id);room--;
        late.push(H('okazja:answer:'+id+':'+mid,'okazja',hint[0],hint[1],{who:id,side,act:{to:id,pl:say[0][0],en:say[0][1],alts:say,subject,kind}}));
        return;
      }
      if(kind==='check'){
        if(id==='robert'&&s.day===5&&weekMsg(s,'robert','w5_2010_robert')>=0)return;   // the warning step "ostrzezenie:check:robert" answers that one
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
        say=(OWN_SAY[id]&&OWN_SAY[id][kind])||K.say;hint=pick(s,ix,K.hint)(n,ne,gen,id);
        side=kind==='opinion'?'devil':'angel';
      }
      out.push(H('okazja:answer:'+id+':'+mid,'okazja',hint[0],hint[1],{who:id,side,act:{to:id,pl:say[0][0],en:say[0][1],alts:say,subject,kind}}));
    });
    return [...out,...late];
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
    if(eve>=0&&!itAfter(s,'adam',eve))out.push(H('okazja:eve','okazja','Marek nie wie, czy iść na zebranie. Odpowiedz mu. Kto pomaga, ten prowadzi.',
      'Marek is unsure about attending the meeting. Answer him. Whoever helps, leads.',{who:'adam',act:{to:'adam',pl:EVES[0][0],en:EVES[0][1],alts:EVES}}));
    // Marek is down: the friend who stays
    if(m.fell&&heardLine(s)&&!chat(s,'adam').some(m2=>m2.who==='it'&&today(s,m2)))out.push(H('okazja:console','okazja','Marek leży. Napisz mu coś ciepłego: maska nic nie kosztuje. Zostaniesz jedynym, kto jeszcze pisze.',
      'Marek is down. Write him something warm: the mask costs nothing. You will be the only one who still writes.',{who:'adam',act:{to:'adam',pl:COMFORTS[1][0],en:COMFORTS[1][1],alts:[COMFORTS[1],COMFORTS[0],...COMFORTS.slice(2)]}}));
    // Tomek asks "did you hear about Marek?"
    const th=weekMsg(s,'tomek','w5_2225_tomek');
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
      if(pb){const lang=SETTINGS.get('region',s)==='PL'?0:1;out.push(H('okazja:boast:'+pb.id,'okazja',pb.p.hint[0],pb.p.hint[1],{who:pb.id,side:'devil',act:{to:pb.id,pl:pb.p.act[0],en:pb.p.act[1],topic:pb.p.topic}}))}
      const en=endorser(s);
      if(en&&WORLD.legendAbout){const {e,b}=en,ab=WORLD.legendAbout(e),alts=endorseSet(s,e.to,b,(PASS[e.to]||{})[e.slot]||PASS_SLOT[e.slot]);
        out.push(H('okazja:endorse:'+e.to+'+'+b,'okazja',`Niech ${pname(e.to,false)} opowie ${form(b,'dat')} ${ab.pl}. Z ${g(e.to,'jego','jej')} ust brzmi lepiej.`,
          `Let ${pname(e.to,true)} tell ${pname(b,true)} ${ab.en}. It sounds better coming from ${g(e.to,'him','her')}.`,{who:e.to,side:'angel',act:{to:e.to,pl:alts[0][0],en:alts[0][1],alts,subject:'endorse'}}))}
    }
    // the week's own news
    if(weekMail(s,'w3_1550_elektrobud')&&s.day===3)out.push(H('okazja:elektrobud','okazja','Elektrobud odmówił Markowi. Plotka doszła, to nasza robota. Teraz tylko patrz.',
      'Elektrobud turned Marek down. The rumour got there, our work. Now just watch.',{who:'adam'}));
    const lst3=listeners(s),roomTomek=lst3.subject!=='adam'||lst3.n<PLANT_MAX||lst3.who.includes('tomek');
    if(weekMail(s,'w3_1555_elektrobud')&&s.day===3&&roomTomek)out.push(H('okazja:interview','okazja','Elektrobud zaprosił Marka na rozmowę. Nic jeszcze do nich nie doszło. Ktoś z pracy musi usłyszeć.',
      'Elektrobud invited Marek for an interview. Nothing reached them yet. Someone from work has to hear it.',{who:'tomek'}));
    return out;
  }
  // The clock ties people's visible hours to EGO's list of matters: a person with a matter still open is at the computer now, or comes later today
  // (not offered twice a day for the same person: the rules drop a hint already shown today).
  const MATTER_NOW=[
    [(n,gen)=>`${n} jest przy komputerze. Wróć do otwartej sprawy.`,(n)=>`${n} is online. Follow up now.`],
    [(n,gen)=>`${n} jest online. Dokończ rozmowę.`,(n)=>`${n} is online. Finish that conversation.`],
    [(n,gen)=>`${n} wraca do sieci. Sprawa wciąż czeka.`,(n)=>`${n} is here. Time to follow up.`]];
  const MATTER_LATER=[
    [(n,h)=>`${n} będzie dopiero o ${h}. Sprawa poczeka, my też.`,(n,h)=>`${n} returns at ${h}. This can wait.`],
    [(n,h)=>`${n} pojawi się o ${h}. Wróć wtedy do sprawy.`,(n,h)=>`${n} comes online at ${h}. Come back then.`],
    [(n,h)=>`${n} wróci o ${h}. Do tego czasu zajmij się inną sprawą.`,(n,h)=>`${n} returns at ${h}. Try another matter.`]];
  function backOnline(s){
    let rows;try{rows=EGO.matters.list(s)}catch(e){return null}
    const sh=id=>EGO.rules.shownToday(s,id),min=s.minute||0,hh=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
    // A previous question can stay in the list without interrupting an active exchange or a deliberate deferral.
    const available=rows.filter(m=>m.state==='open'&&m.kind!=='mail'&&m.kind!=='promise'&&!m.deferred&&!m.ended&&m.who&&!gone(s,m.who)&&
      !(s.chats[m.who]||[]).some(x=>x.who==='it'&&((x.day||0)*1440+(x.min??0))>=m.day*1440+m.minute));
    const open=[...new Set(available.map(m=>m.who))];
    const key=(who,kind)=>kind+':'+available.find(m=>m.who===who).id;
    for(const who of open){
      const once=key(who,'online');
      if(PRESENCE.status(s,who)!=='online'||sh('zegar:matter:'+who)||s.hints?.once?.[once]!=null)continue;
      const v=pick(s,open.indexOf(who),MATTER_NOW),[n,ne]=N(who);
      return H('zegar:matter:'+who,'zegar',v[0](n,form(who,'gen')),v[1](ne),{who,once,side:'angel',step:{type:'open',app:'chat',who}});
    }
    for(const who of open){
      const once=key(who,'later');
      if(PRESENCE.status(s,who)==='online'||sh('zegar:later:'+who)||s.hints?.once?.[once]!=null)continue;
      const next=(SCHEDULE.today(who,s)||[]).find(r=>r.from>min);if(!next)continue;
      const v=pick(s,open.indexOf(who),MATTER_LATER),[n,ne]=N(who),h=hh(next.from);
      return H('zegar:later:'+who,'zegar',v[0](n,h),v[1](ne,h),{who,once,side:'angel'});
    }
    return null;
  }
  function clockLine(s){
    const back=backOnline(s);if(back)return [back];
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
    const on=['adam',...club()].filter(id=>!gone(s,id)&&online(s,id));
    if(on.length)out.push(H('zegar:online:'+((s.minute||0)<20*60?'early':'late'),'zegar',`Teraz przy komputerze — ${on.slice(0,3).map(x=>pname(x,false)).join(', ')}.`,
      `${on.slice(0,3).map(x=>pname(x,true)).join(', ')} online now.`));
    if((s.minute||0)>=23*60+30&&s.day<FINALE_DAY)out.push(H('zegar:late','zegar','Późno. Ludzie gadają dalej, także o tobie. Idź spać.',
      'Late already. They’re still talking. Go to bed.'));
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
    if(heardLine(s)&&heard.length<2)return V(['Zapytaj Tomka lub Roberta o pliki Marka.','Ask Tomek or Robert about Marek’s files.'],['Kto zna sprawę plików Marka? Sprawdź u Tomka albo Roberta.','Who knows about Marek’s files? Check with Tomek or Robert.'],['Co o plikach Marka wie Tomek? A Robert?','What does Tomek know about Marek’s files? And Robert?']);
    if(d===3)return {pl:'Elektrobud odpowie Markowi. Zobaczysz, czy plotka doszła.',en:'Elektrobud answers Marek. You will see whether the rumour got there.'};
    if(d===4)return {pl:'Marek się odezwie. Miej dla niego konkret.',en:'Marek will write. Have something concrete for him.'};
    if(d===5)return {pl:'Miasto zacznie gadać. Ktoś zapyta o szczegóły. Jedna wersja.',en:'The town starts talking. Someone will ask for details. One version.'};
    return m.shaking?V(['Marek się chwieje. Przypomnij komuś o plikach.','Marek is wavering. Remind someone about the files.'],['Marek traci grunt. Jedno przypomnienie o plikach i poleci.','Marek is losing ground. One reminder about the files and he goes.'],['Marek się chwieje, więc nie przestawaj. Pliki wciąż działają.','Marek is wavering, so do not stop. The files still work.'])
      :V(['Marek jeszcze stoi. Pliki to jego słaby punkt.','Marek is still standing. The files are his weak spot.'],['Marek się trzyma. Pliki są tam, gdzie go zaboli.','Marek holds on. The files are where it hurts him.'],['Marek stoi, ale nie na długo, jeśli ktoś przypomni o plikach.','Marek stands, but not for long, if someone reminds them of the files.']);
  }
  // One short sentence on whether the line landed (docs 14b item 14): from the world's log since the line was sent, the change in trust and, for a boast, the
  // take the world recorded. The topic stands after a colon (or as a name of the thing), so that no noun can break the grammar. A plain answer (smalltalk,
  // invite, opinion, Marek, a sign of life) is never "no effect": it says what was gained (he keeps talking, she counts you in) or what cooled.
  const ANSWER_KIND=EGO.V.ANSWER_KIND;
  // the last line of the person before the last line of It's asked to check a story: the answer to it has no noun of its own
  const checked=(s,id)=>{const c=chat(s,id),i=c.map(m=>m.who).lastIndexOf('it'),q=i>0?c.slice(0,i).reverse().find(m=>m.who==='npc'):null;return !!q&&EGO.F.askKind(id,q)==='check'};
  function judge(s,id,w){
    const [n,ne]=N(id),ev=(W(s).log||[]).slice(w.log).filter(e=>e&&(e.npc===id||e.to===id||e.from===id)),has=re=>ev.some(e=>re.test(e.type||'')),dt=trust(s,id)-(w.trust??50);
    // What landed is named (the topic of the boast, the story, the warm word); each outcome has four variants, and a text shown yesterday or twice today is not chosen again.
    const [wh,whe]=w.what||['ta wiadomość','that message'],ins=form(id,'ins'),gen=form(id,'gen');
    const kind=ANSWER_KIND[wh]||(!w.what&&checked(s,id)?'check':null),boast=!kind&&ledger(s).filter(e=>e.from==='it'&&e.to===id&&e.day===s.day).slice(-1)[0],take=boast&&Object.values(TOPIC[id]||{}).some(x=>x[0]===wh)?boast.take:null;
    // the person's own reply says how it landed: a doubt or a closed door is never "it worked", whatever the world recorded
    const rep=chat(s,id).slice(w.n).find(m=>m.who==='npc'&&/^reply/.test(m.source||'')),st=rep?REPLIES.stanceOf(s,id,rep):{tone:''},doubting=st.tone==='doubt'||st.tone==='shut',held=doubting&&!!st.request;
    const ended=has(/^end$/),alarm=has(/^(alarm|exposed|traced)$/),won=has(/^(agree|give|promise)$/)||dt>=2||(take==='impressed'&&!doubting),cooled=dt<=-2;
    const {BANKS,GAIN}=EGO.V.banks({n,ne,id,wh,whe,ins,gen,g});
    const bank=ended?BANKS.end:alarm?BANKS.alarm:kind?(cooled?BANKS.cool:(doubting&&kind==='check')?BANKS.doubt:GAIN[kind]):take?(doubting?BANKS.doubt:take==='impressed'?BANKS.won:BANKS.note):held?BANKS.hold:doubting?BANKS.doubt:won?BANKS.won:cooled?BANKS.cool:BANKS.note;
    const used=new Set(((s.hints&&s.hints.log)||[]).filter(e=>e.day>=s.day-1).map(e=>e.pl)),ix=bank.map((b,i)=>i).sort((a,b)=>((a+id.length+s.day)%bank.length)-((b+id.length+s.day)%bank.length));
    const [pl,en]=bank[ix.find(i=>!used.has(bank[i][0]))??ix[0]];
    return H('ocena:'+id+':'+w.n,'zegar',pl,en,{who:id,judge:id,noAct:true});
  }
return {reading,openings,answers,NEWS_CAP,clock:clockLine,praise,adviceLine,judge};
})();
