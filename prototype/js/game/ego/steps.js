globalThis.EGO=globalThis.EGO||{};
/* What a hint is and the step it carries (game-model 7.7 item 6, "Zrób to"): H builds a hint, defaultAct says which act a hint carries.
 * act = {type:'say', npc, to, pl, en} | {type:'capture', npc} | {type:'send_capture', npc, item:'capture', pl, en} | {type:'wait'} | {type:'sleep'} |
 * {type:'open', app, who?, tab?, page?, pick?, ring?}. act.line is true on days 0-1 or when stuck: the step is a line to send. A ring or a
 * target is a control the shell can light: {name, arg} (WIN(app) is the window of an app). Pure. */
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
    if(/^wyjscie/.test(id))return 'exit';
    if(/^ostrzezenie:check/.test(id))return 'check';
    if(/^(czytanie|ostrzezenie)/.test(id))return 'ask';
    return null;
  }
  const WAIT={type:'wait'};
  // What a line of this hint does to the person who reads it (the reply acts of game/replies/acts.js); the reply is chosen by it, not by the hint id.
  const SAYS=[[/^okazja:endorse:/,id=>({act:'favour',about:id.split(':')[2].split('+')[1]||null})],[/^okazja:boast:/,()=>({act:'boast'})],[/^wyjscie:/,()=>({act:'thanks'})],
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
      return {type:'say',npc:c.act.to,to:c.act.to,pl:c.act.pl,en:c.act.en,alts:c.act.alts,subject:c.act.subject||subjectOf(id)};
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
