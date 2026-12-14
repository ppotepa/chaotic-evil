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
        ['dobrze, tylko dzień był długi. a ty jak?','fine, just a long day. and you?'],
        ['jakoś leci. nic nowego. a u ciebie?','getting by. nothing new. and you?'],
        ['tak sobie, ale bez narzekania. a ty co porabiasz?','so so, but no complaints. what are you up to?'],
        ['spokojnie, zwykły dzień. a u ciebie jak?','calm, an ordinary day. how about you?'],
        ['bez zmian, trochę tego, trochę tamtego. a u ciebie?','no change, a bit of this, a bit of that. and you?']],
      hint:[(n,ne)=>[`${n} pyta, co słychać. Jedno zdanie wystarczy.`,`${ne} asks how you are. One sentence will do.`],
        (n,ne)=>[`${n} czeka. Odpisz krótko. Szczegóły mogą się zemścić.`,`${ne} is waiting. Keep it short. Details can backfire.`],
        (n,ne,gen)=>[`Pytanie od ${gen}. Odpowiedz zdawkowo. Zachowaj coś dla siebie.`,`${ne} asks how things are. Keep something back.`]]},
    invite:{say:[['pewnie, wpadnę. daj znać, gdyby coś się zmieniło','sure, i will come by. let me know if anything changes'],
        ['tak, jestem za. do zobaczenia','yes, count me in. see you there'],
        ['wpadnę, jeśli dam radę. wolę być tam, gdzie są wszyscy','i will come if i can. i prefer to be where everybody is'],
        ['jasne, postaram się być','sure, i will try to be there'],
        ['wchodzę w to. daj tylko znać, o której','i am in. just tell me what time'],
        ['dobrze, będę. dzięki, że pamiętasz','ok, i will be there. thanks for remembering'],
        ['chętnie, jeśli nic mi nie wypadnie','gladly, if nothing comes up']],
      hint:[(n,ne)=>[`${n} zaprasza. Idź, to się czegoś dowiesz.`,`${ne} invites you. Go. You might hear something.`],
        (n,ne)=>[`${n} zaprasza. Zgódź się. Ludzie pamiętają, kto przyszedł.`,`${ne} invites you. Say yes. People remember who came.`],
        (n,ne,gen)=>[`Zaproszenie od ${gen}. Przyjmij. Puste krzesło rzuca się w oczy.`,`An invitation from ${ne}. Accept it. Empty chairs stand out.`]]},
    opinion:{say:[['moim zdaniem warto. ale to twoja decyzja','i think it is worth it. but it is your decision'],
        ['raczej tak. nie widzę powodu, żeby nie','probably yes. i see no reason not to'],
        ['zastanowiłbym się, ale skłaniam się ku "tak"','i would think about it, but i lean towards yes'],
        ['chyba warto. ale decyzja należy do ciebie','i think it is worth it. but the decision is yours'],
        ['ja bym to wziął, ale nie naciskam','i would take it, but i am not pushing'],
        ['wygląda dobrze, choć ja bym się nie spieszył','looks good, though i would not rush'],
        ['nie widzę w tym nic złego. zdecyduj po swojemu','i see nothing wrong with it. decide your own way']],
      hint:[(n,ne)=>[`${n} pyta o zdanie. Teraz masz posłuch.`,`${ne} wants your opinion. You have an audience.`],
        (n,ne)=>[`${n} chce opinii. Odpowiedz bez zobowiązań.`,`${ne} asks your opinion. Make no promises.`],
        (n,ne,gen)=>[`Pytanie od ${gen}. Wyraź zdanie. Ostrożnie ze szczegółami.`,`${ne} wants advice. Watch what you say.`]]},
    marek:{say:[['nie wiem nic pewnego. ludzie gadają, ale nie chcę powtarzać','i know nothing for sure. people talk, but i do not want to repeat it'],
        ['słyszałem różne rzeczy, żadnej pewnej. wolę nie zgadywać','i have heard different things, none of them certain. i would rather not guess'],
        ['tyle co ty. jak coś usłyszę, dam znać','as much as you do. if i hear anything, i will let you know'],
        ['plotki słyszałem, ale nic pewnego. nie będę zgadywać','i have heard rumours, nothing certain. i will not guess'],
        ['wiem tyle, że ludzie gadają. resztę zostawiam sobie','all i know is that people talk. i keep the rest to myself'],
        ['nie mam nic pewnego, więc wolę milczeć','i have nothing certain, so i would rather keep quiet'],
        ['różnie się mówi, ale to nie moja sprawa. nie powtarzam','people say different things, but it is not my business. i do not repeat it']],
      hint:[(n,ne)=>[`${n} wypytuje o Marka. Ostrożnie ze słowami.`,`${ne} asks about Marek. Choose your words carefully.`],
        (n,ne)=>[`${n} pyta o Marka. Pamiętaj, ile naprawdę wiesz.`,`${ne} asks about Marek. How much do you really know?`],
        (n,ne,gen)=>[`Pytanie o Marka od ${gen}. Oddziel plotki od faktów.`,`${ne} asks about Marek. Separate rumours from facts.`]],
      story:[(n,ne)=>[`${n} pyta o Marka. Wspomnij o plikach.`,`${ne} asks about Marek. Mention the files.`],
        (n,ne)=>[`${n} wypytuje o Marka. Pamiętasz, co mówił o plikach?`,`${ne} asks about Marek. Remember what he said about the files?`],
        (n,ne,gen)=>[`Pytanie od ${gen}. Wróć do słów Marka o plikach.`,`${ne} is asking. Recall Marek’s words about the files.`]]},
    talk:{say:[['jestem. mów','i am here. go ahead'],['tak, jestem. miałem chwilę przerwy','yes, i am here. i had a short break'],['przepraszam, byłem zajęty. już jestem','sorry, i was busy. i am here now'],
        ['hej, jestem. co tam?','hey, i am here. what is it?'],
        ['słucham, jestem przy komputerze','i am listening, i am at the computer'],
        ['tak, tu jestem. o co chodzi?','yes, i am right here. what is it about?'],
        ['jestem na miejscu. mów, co się dzieje','i am here. tell me what is going on']],
      hint:[(n,ne)=>[`${n} pyta, czy jesteś. Przerwij ciszę.`,`${ne} asks if you’re there. Break the silence.`],
        (n,ne)=>[`${n} cię woła. Daj znak i słuchaj.`,`${ne} is calling. Answer, then listen.`],
        (n,ne)=>[`${n} czeka na znak życia. Wystarczy słowo.`,`${ne} is waiting. One word will do.`]]},
    other:{say:[['dobra, zobaczymy, co z tego wyjdzie','ok, we will see what comes of it'],['rozumiem. wrócę do tego, jak będę wiedział więcej','i see. i will come back to it when i know more'],['mhm, jasne. dam znać','mhm, sure. i will let you know'],
        ['okej, przemyślę to','ok, i will think it over'],
        ['dobra. odezwę się, jak coś się wyjaśni','fine. i will get in touch when something clears up'],
        ['jasne, tak zrobimy. dzięki za wiadomość','sure, let us do that. thanks for the message'],
        ['no dobrze. zobaczymy, jak będzie','well ok. we will see how it goes'],
        ['rozumiem, dzięki. wrócimy do tego','i see, thanks. we will come back to it']],
      hint:[(n,ne,gen,id)=>[`${n} pyta. Odpowiedz krótko, bez zobowiązań.`,`${ne} is asking. Keep it brief. Promise nothing.`],
        (n,ne,gen)=>[`Pytanie od ${gen} wciąż czeka. Odpowiedz jednym zdaniem.`,`${ne} still needs an answer. One sentence.`],
        (n,ne)=>[`${n} czeka na odpowiedź. Tylko bez zwierzeń.`,`${ne} is waiting. Keep your secrets.`]]}
  };})();
/* A short reaction to plain news of a person (a line that asks nothing; offers.js answers): no facts, no names, no promises. */
EGO.T.NEWS={say:[['no proszę. dobrze, że piszesz','well, look at that. good that you write'],
    ['brzmi nieźle. trzymam kciuki','sounds good. fingers crossed'],
    ['o, fajnie. daj znać, jak wyszło','oh, nice. let me know how it went'],
    ['ha, to ci się trafiło. no to powodzenia','ha, look at that. good luck then'],
    ['dzięki, że mówisz. miło to czytać','thanks for telling me. nice to read'],
    ['no to masz zajęcie. trzymaj się','well, that keeps you busy. take care'],
    ['ciekawe. jakoś to będzie, zobaczysz','interesting. it will work out, you will see']],
  hint:[(n,ne,gen,id)=>[`${n} opowiada o sobie. Okaż odrobinę uwagi.`,`${ne} is opening up. Show some interest.`],
    (n,ne)=>[`${n} ma nowiny. Odpowiedz ciepło. Może usłyszysz więcej.`,`${ne} has news. Be kind. You might hear more.`],
    (n,ne,gen)=>[`Nowina od ${gen}. Odpisz. Cisza wygląda na urazę.`,`News from ${ne}. Reply. Silence looks like a grudge.`]]};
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
  // The variants of a line in the order they should be tried, from the saved chats only: what this person was never told and nobody was told today
  // goes first (least used overall first), what they were told goes last, the longest ago first. Ties keep the written order.
  const NORM=x=>String(x||'').toLowerCase().replace(/[\s.,!?]+/g,' ').trim();
  function order(s,to,vs){
    if(!s||!vs||vs.length<2)return vs;
    const use=new Map();
    let t=0;
    for(const id of Object.keys(s.chats||{}))for(const m of s.chats[id])if(m.who==='it'){
      t++;
      for(const x of [m.text,m.pl,m.us]){const k=NORM(x);if(!k)continue;const u=use.get(k)||{to:false,today:false,n:0,last:-1};
        if(id===to)u.to=true;if(m.day===s.day)u.today=true;u.n++;u.last=Math.max(u.last,((m.day||0)*1440)+(m.minute||0)+t/1e4);use.set(k,u)}
    }
    const key=v=>{const u=use.get(NORM(v[0]))||use.get(NORM(v[1]))||{to:false,today:false,n:0,last:-1};return [u.to?1:0,u.today?1:0,u.to?0:u.n,u.last]};
    return vs.map((v,i)=>({v,i,k:key(v)})).sort((a,b)=>{for(let j=0;j<4;j++)if(a.k[j]!==b.k[j])return a.k[j]-b.k[j];return a.i-b.i}).map(x=>x.v);
  }
  function defaultAct(c,s){
    const a=stepOf(c,s);
    if(a&&a.type==='say'&&a.alts&&a.alts.length>1&&a.pl){const o=order(s,a.npc||a.to,a.alts);a.alts=o;a.pl=o[0][0];a.en=o[0][1]}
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
return {H,SAY,SAYV,WAIT,subjectOf,order,defaultAct,OPEN_STEP,WIN};
})();
