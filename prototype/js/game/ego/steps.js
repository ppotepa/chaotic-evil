globalThis.EGO=globalThis.EGO||{};
/* What a hint is and the step it carries (game-model 7.7 item 6, "Zrób to"): H builds a hint, defaultAct says which act a hint carries.
 * act = {type:'say', npc, to, pl, en} | {type:'capture', npc} | {type:'send_capture', npc, item:'capture', pl, en} | {type:'wait'} | {type:'sleep'} |
 * {type:'open', app, who?, tab?, page?, pick?, ring?}. act.line is true on days 0-1 or when stuck: the step is a line to send. A ring or a
 * target is a control the shell can light: {name, arg} (WIN(app) is the window of an app). Pure. */
EGO.S=(()=>{
const {pname,form,pick,BRIDGES,ASK}=EGO.T;
const {trust,chat,stuck,captured,marek,bridge}=EGO.F;
  const H=(id,kind,pl,en,x)=>Object.assign({id,kind,pl,en},x||{});
  const SAY=(to,pl,en)=>({type:'say',npc:to,to,pl,en});
  const WAIT={type:'wait'};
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
  const OPEN_STEP=(app,x)=>Object.assign({type:'open',app},x||{});
  const WIN=app=>({name:'win',arg:app});   // a control the shell can light: the window of an app
return {H,SAY,WAIT,defaultAct,OPEN_STEP,WIN};
})();
