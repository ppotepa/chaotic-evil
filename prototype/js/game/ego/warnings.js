globalThis.EGO=globalThis.EGO||{};
/* The warnings (kind 'ostrzezenie'): risk, in the order of the rules, and the recovery of a losing streak (form of It). Each takes the state
 * and returns the hints it would make now. Pure and deterministic; it never mutates the state. */
EGO.W=(()=>{
const {pname,form,N,g,pick,SLOT_PL,SLOT_EN}=EGO.T;
const {W,warnOk,TH,heardLine,susp,trust,gone,club,store,WARY,WATCH,weekMsg,itAfter,today,marek,belief,listeners,clash,same,legendClash,bridge}=EGO.F;
const {H}=EGO.S;
  const onceDone=(s,key)=>{const h=store(s);return !!(h&&h.once&&h.once[key]!==undefined)};
  // The winning odds, when the ending module can say (ENDING.outlook(state) -> {state:'ok'|'no_win'|'lost'}); EGO tells the truth about them, once per state.
  function outlook(s){
    try{const o=ENDING.outlook(s);return o&&(o.state==='no_win'||o.state==='lost')?o.state:null}catch(e){return null}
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
    if(!onceDone(s,'rude')&&(W(s).causes||[]).some(c=>c&&c.kind==='rude'))out.push(H('ostrzezenie:rude','ostrzezenie',
      'Obrażasz ludzi. Zamykają rozmowę i mniej ci ufają, a przy złych słowach nikt nic nie zdradzi. Pisz uprzejmie.',
      'You are insulting people. They end the talk and trust you less, and nobody gives anything away to rude words. Write politely.',{once:'rude'}));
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
    else if(heardLine(s)&&(trust(s,'adam')<60&&marek(s).shaking||trust(s,'adam')<58&&marek(s).fell)&&warnOk(s,'marek',100-trust(s,'adam')))out.push(H('ostrzezenie:marek','ostrzezenie',
      'Marek się od ciebie odsuwa. Napisz do niego, zanim przygarnie go ktoś inny. Dobre słowo nic nie kosztuje, a zostanie nam dłużny.','Marek is drifting away from you. Write to him before someone else takes him in. A kind word costs nothing, and he will owe us.',{who:'adam',warn:{key:'marek',val:100-trust(s,'adam')}}));
    return out;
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
return {onceDone,warnings,recovery};
})();
