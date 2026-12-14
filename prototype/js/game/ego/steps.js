globalThis.EGO=globalThis.EGO||{};
/* What a hint is and the step it carries (game-model 7.7 item 6, "Zrób to"): H builds a hint, defaultAct says which act a hint carries.
 * act = {type:'say', npc, to, pl, en} | {type:'capture', npc} | {type:'send_capture', npc, item:'capture', pl, en} | {type:'wait'} | {type:'sleep'} |
 * {type:'open', app, who?, tab?, page?, pick?, ring?}. act.line is true on days 0-1 or when stuck: the step is a line to send. A ring or a
 * target is a control the shell can light: {name, arg} (WIN(app) is the window of an app). Pure. */
/* The answers to a question left hanging (EGO.T.ANSWERS; the rule is offers.js answers): kept here, with the steps, to keep texts.js small. */
EGO.T.ANSWERS=(()=>{
  const {g}=EGO.T;
  // The answers EGO offers to a question the person left hanging, by the kind of the question (facts.js askKind): the line the player sends (say) and
  // EGO's cold sentence in the balloon (hint: (n, ne, gen, id) -> [pl, en]; n the name, ne the English name, gen the genitive). At least three variants of each.
  // 'marek' has two sets: nothing binding (say + hint), or the story of the files (story: only the hint, the line comes from BRIDGES).
  return {
    smalltalk:{say:[['u mnie spokojnie, trochę pracy, trochę netu. a u ciebie?','quiet here, a bit of work, a bit of net. and you?'],
        ['po staremu. nic, o czym warto pisać. a co u ciebie?','the usual. nothing worth writing about. and how are you?'],
        ['dobrze, tylko dzień był długi. a ty jak?','fine, just a long day. and you?']],
      hint:[(n,ne)=>[`${n} pyta, jak leci. Jedno zdanie i nic wartościowego. Cisza po pytaniu wygląda gorzej niż byle jaka odpowiedź.`,`${ne} asks how it is going. One sentence, nothing of value. Silence after a question looks worse than any answer.`],
        (n,ne)=>[`${n} czeka na odpowiedź. Daj ją krótko, bez szczegółów. Szczegóły to broń przeciwko tobie.`,`${ne} is waiting for an answer. Give it short, no details. Details are a weapon against you.`],
        (n,ne,gen)=>[`Pytanie od ${gen}: co u ciebie. Odpowiedz, ale nie opowiadaj. Zostaw sobie wszystko, co przydatne.`,`A question from ${ne}: how are you. Answer, but do not tell. Keep everything useful to yourself.`]]},
    invite:{say:[['pewnie, wpadnę. daj znać, gdyby coś się zmieniło','sure, i will come by. let me know if anything changes'],
        ['tak, jestem za. do zobaczenia','yes, count me in. see you there'],
        ['wpadnę, jeśli dam radę. wolę być tam, gdzie są wszyscy','i will come if i can. i prefer to be where everybody is']],
      hint:[(n,ne)=>[`${n} zaprasza. Przyjdź: kto jest na miejscu, ten słyszy. Obecność kosztuje mniej niż nieobecność.`,`${ne} invites you. Go: whoever is there, hears. Showing up costs less than staying away.`],
        (n,ne)=>[`${n} zaprasza cię. Zgódź się. Ludzie pamiętają tych, którzy przyszli, i zapominają tych, którzy się nie pojawili.`,`${ne} invites you. Agree. People remember those who came and forget those who did not show.`],
        (n,ne,gen)=>[`Zaproszenie od ${gen}. Przyjmij je. Odmowa zostawia puste krzesło, a my nie lubimy pustych krzeseł.`,`An invitation from ${ne}. Accept it. A refusal leaves an empty chair, and we do not like empty chairs.`]]},
    opinion:{say:[['moim zdaniem warto. ale to twoja decyzja','i think it is worth it. but it is your decision'],
        ['raczej tak. nie widzę powodu, żeby nie','probably yes. i see no reason not to'],
        ['zastanowiłbym się, ale skłaniam się ku "tak"','i would think about it, but i lean towards yes']],
      hint:[(n,ne)=>[`${n} pyta cię o zdanie. Jeśli je dasz, zacznie cię słuchać. Powiedz, co się opłaca.`,`${ne} asks for your opinion. Give it and they start listening to you. Say what pays.`],
        (n,ne)=>[`${n} chce twojej opinii. To dobra waluta. Dawaj ją krótko i bez zobowiązań.`,`${ne} wants your opinion. It is good currency. Give it short and without commitments.`],
        (n,ne,gen)=>[`Pytanie o zdanie od ${gen}. Odpowiedz tak, żeby nic z tego nie wróciło do ciebie.`,`A question about your opinion from ${ne}. Answer so that nothing of it comes back to you.`]]},
    marek:{say:[['nie wiem nic pewnego. ludzie gadają, ale nie chcę powtarzać','i know nothing for sure. people talk, but i do not want to repeat it'],
        ['słyszałem różne rzeczy, żadnej pewnej. wolę nie zgadywać','i have heard different things, none of them certain. i would rather not guess'],
        ['tyle co ty. jak coś usłyszę, dam znać','as much as you do. if i hear anything, i will let you know']],
      hint:[(n,ne)=>[`${n} wypytuje o Marka. Nic pewnego, nic, co da się zacytować.`,`${ne} is asking about Marek. Nothing certain, nothing that can be quoted.`],
        (n,ne)=>[`${n} chce wiedzieć, co z Markiem. Zbądź to mgłą: dużo słów, zero faktów.`,`${ne} wants to know about Marek. Brush it off with fog: many words, no facts.`],
        (n,ne,gen)=>[`Pytanie o Marka od ${gen}. Powiedz, że ludzie gadają, i nic od siebie nie dodawaj.`,`A question about Marek from ${ne}. Say people are talking, and add nothing of your own.`]],
      story:[(n,ne)=>[`${n} pyta o Marka, a to nam się opłaca. Powiedz, co wiesz o plikach: trafi dokładnie tam, gdzie trzeba.`,`${ne} asks about Marek, and that pays us. Say what you know about the files: it lands exactly where it should.`],
        (n,ne)=>[`${n} sam otwiera drzwi: pyta o Marka. Wejdź z historią o plikach, nikt nie zapyta, skąd ją masz.`,`${ne} opens the door by asking about Marek. Walk in with the story of the files; nobody will ask where you got it.`],
        (n,ne,gen)=>[`Pytanie o Marka od ${gen} to gotowa okazja. Odpowiedz plikami, krótko i spokojnie.`,`A question about Marek from ${ne} is a ready-made chance. Answer with the files, short and calm.`]]},
    talk:{say:[['jestem. mów','i am here. go ahead'],['tak, jestem. miałem chwilę przerwy','yes, i am here. i had a short break'],['przepraszam, byłem zajęty. już jestem','sorry, i was busy. i am here now']],
      hint:[(n,ne)=>[`${n} pyta, czy jesteś. Odpowiedz, żeby nie zostawić ciszy, która robi więcej szkody niż słowa.`,`${ne} asks if you are there. Answer, so you leave no silence, which does more harm than words.`],
        (n,ne)=>[`${n} woła cię. Krótkie „jestem” i niech mówi. Kto mówi, ten się odkrywa.`,`${ne} is calling you. A short "i am here" and let them talk. Whoever talks gives themselves away.`],
        (n,ne)=>[`${n} czeka na znak życia. Daj go, ale nie więcej niż trzeba.`,`${ne} waits for a sign of life. Give it, but no more than needed.`]]},
    other:{say:[['dobra, zobaczymy, co z tego wyjdzie','ok, we will see what comes of it'],['rozumiem. wrócę do tego, jak będę wiedział więcej','i see. i will come back to it when i know more'],['mhm, jasne. dam znać','mhm, sure. i will let you know']],
      hint:[(n,ne,gen,id)=>[`${n} ${g(id,'zadał','zadała')} ci pytanie. Odpowiedz krótko, bez zobowiązań.`,`${ne} asked you a question. Answer short, no commitments.`],
        (n,ne,gen)=>[`Pytanie od ${gen} wisi bez odpowiedzi. Zamknij je jednym zdaniem.`,`A question from ${ne} hangs unanswered. Close it with one sentence.`],
        (n,ne)=>[`${n} czeka na twoje słowo. Powiedz cokolwiek, byle nic ważnego.`,`${ne} waits for your word. Say anything, as long as it is nothing important.`]]}
  };})();
EGO.S=(()=>{
const {pname,form,pick,BRIDGES,ASK,ASKS,COMFORTS,EXITS,HEARDS,CHECKS,endorseLines}=EGO.T;
const {trust,chat,stuck,captured,marek,bridge}=EGO.F;
  const H=(id,kind,pl,en,x)=>Object.assign({id,kind,pl,en},x||{});
  const SAY=(to,pl,en,alts,subject)=>({type:'say',npc:to,to,pl,en,alts,subject});
  const SAYV=(to,vs,subject)=>SAY(to,vs[0][0],vs[0][1],vs,subject);
  // The subject of a line: one subject goes to one person at most once a day (rules.js).
  function subjectOf(id){
    if(/^okazja:(plant|remind|interview|forma:bridge)/.test(id))return 'files';
    if(/^okazja:boast/.test(id))return 'boast';
    if(/^(okazja:(eve|console)|ostrzezenie:marek)/.test(id))return 'comfort';
    if(/^okazja:(help|heard|endorse)/.test(id))return id.split(':')[1];
    if(/^okazja:answer:/.test(id))return 'answer:'+id.split(':')[3];
    if(/^wyjscie/.test(id))return 'exit';
    if(/^ostrzezenie:check/.test(id))return 'check';
    if(/^(czytanie|ostrzezenie)/.test(id))return 'ask';
    return null;
  }
  const WAIT={type:'wait'};
  // What a line of this hint does to the person who reads it (the reply acts of game/replies/acts.js); the reply is chosen by it, not by the hint id.
  const SAYS=[[/^okazja:endorse:/,id=>({act:'favour',about:id.split(':')[2].split('+')[1]||null})],[/^okazja:boast:/,()=>({act:'boast'})],[/^okazja:help$/,()=>({act:'offer',about:'robert'})],[/^okazja:answer:/,()=>({act:'answer'})],[/^wyjscie:/,()=>({act:'thanks'})],
    [/^(ostrzezenie:marek$|okazja:(eve|console))/,()=>({act:'comfort'})],[/^czytanie:(want|open)/,()=>({act:'ask_self'})]];
  function defaultAct(c,s){
    const a=stepOf(c,s);
    if(a&&(a.type==='say'||a.type==='send_capture')&&!a.says)for(const [re,f] of SAYS)if(re.test(c.id||'')){const x=f(c.id);a.says=x.act;if(x.about)a.about=x.about;break}
    return a;
  }
  function stepOf(c,s){
    const id=c.id,who=c.who,k=c.kind;
    if(c.noAct)return null;
    if(c.step)return c.step;
    if(c.act){
      if(/^okazja:plant:/.test(id)&&captured(s))return {type:'send_capture',npc:c.act.to,to:c.act.to,item:'capture',pl:c.act.pl,en:c.act.en,alts:c.act.alts,subject:subjectOf(id)};
      return {type:'say',npc:c.act.to,to:c.act.to,pl:c.act.pl,en:c.act.en,alts:c.act.alts,topic:c.act.topic,kind:c.act.kind,subject:c.act.subject||subjectOf(id)};
    }
    if(id==='okazja:capture')return {type:'capture',npc:'adam',to:'adam'};
    if(id==='zegar:late'||id==='zegar:evening')return {type:'sleep'};
    if(/^zegar:(eve|finale)/.test(id))return {type:'open',app:'calendar'};
    if(k==='wyjscie'&&who)return SAYV(who,EXITS,'exit');
    if(/^(czytanie:(want|open)|ostrzezenie:(trust:|forma:(repair|legend)))/.test(id)&&ASKS[who])return SAYV(who,ASKS[who],'ask');
    if(id==='ostrzezenie:marek')return SAYV('adam',COMFORTS,'comfort');
    if(id==='ostrzezenie:check:robert')return SAYV('robert',CHECKS,'check');
    if(id==='okazja:heard')return SAYV('tomek',HEARDS,'heard');
    if(id==='okazja:interview'){const b=BRIDGES.find(x=>x.id==='tomek');return SAYV('tomek',[b.say,...b.alts],'files')}
    if(/^okazja:endorse:/.test(id)){const b=id.split(':')[2].split('+')[1];return SAYV(who,endorseLines(form(b,'dat'),pname(b,true)),'endorse')}
    if(id==='okazja:forma:bridge'){const b=BRIDGES.find(x=>x.id===who);return b?SAYV(who,[b.say,...b.alts],'files'):WAIT}
    if(who||k==='zegar'||id==='okazja:forma:praise')return k==='zegar'&&!who?{type:'open',app:'chat'}:WAIT;
    return null;
  }
  const OPEN_STEP=(app,x)=>Object.assign({type:'open',app},x||{});
  const WIN=app=>({name:'win',arg:app});   // a control the shell can light: the window of an app
return {H,SAY,SAYV,WAIT,subjectOf,defaultAct,OPEN_STEP,WIN};
})();
