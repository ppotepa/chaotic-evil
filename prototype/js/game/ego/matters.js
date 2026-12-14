globalThis.EGO=globalThis.EGO||{};
/* EGO's list of matters: every line of a person that expects an answer from It, with what became of it. Derived from the chats each time
 * (nothing is kept in the save but what the lines and EGO's history already hold). Pure and deterministic; no page, no timer.
 * A matter is a person's line (who 'npc') that has `asks`, a question mark, an announcement that expects an answer (WORLD.expectsAnswer), or an
 * invitation or plea of the list PLEAS. Lines of the past never; a person's reply only with a question mark, never the neutral fallback.
 * A letter in the inbox that expects an answer (a question mark, the same announcements, or a week row with `asks`) is a matter of kind 'mail':
 * unread (not opened), open (opened), done (a sent letter to its sender came after it), lapsed (same deadline as a chat matter). News, bills
 * and notices are not matters. The act opens the mail on that letter.
 * What It promised (WORLD.pledgesOf, game/world/pledges.js) is a matter of kind 'promise': open (before its due, not kept), done (kept), lapsed (past due).
 * EGO.matters.list(s) -> [{id, who, day, minute, pl, en, kind, state, until, act}]   state: open | unread | done | done_for_you | lapsed
 * (unread lines of one person are one row: the newest, with `more` = the person's other unread lines)
 * EGO.matters.view(s, lang) -> [{id, who, name, time, text, state, more, can, left}]        the list shaped for the history popup
 * EGO.matters.openCount(s) -> the number of open and unread matters (the tray's badge) */
EGO.matters=(()=>{
const {pname,DOW,lang}=EGO.T;
const {chat,gone,store,askKind,explicit}=EGO.F;
const {defaultAct}=EGO.S;
const DAY=1440,END=25*60;
const fold=x=>String(x||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ł/g,'l');
// Invitations and pleas without a question mark (folded text, Polish and English).
const PLEAS=['jakby ktos chcial','jakbys chcial','if anyone wants','if you want','nie wiem co','nie wiem czy','no idea what','dont know if','wpadnij','drop by','come by','daj znac','let me know',
  'zerknij','take a look','odezwij','get back to me','write back','pomoz mi','help me','moge cos','can i'];
const textOf=m=>[m.pl,m.us,m.en,m.text].filter(Boolean).join(' ');
let rows=null;
const rowOf=id=>{if(!id)return null;if(!rows){rows=new Map();for(const e of (globalThis.WEEK&&globalThis.WEEK.events)||[])if(e&&e.id)rows.set(e.id,e)}return rows.get(id)||null};
const asksOf=m=>m.asks||(rowOf(m.week)||{}).asks||null;
const expects=t=>{try{return !!WORLD.expectsAnswer(t)}catch(e){return false}};
// Is this line of a person a matter?
function isMatter(m){
  if(!m||m.who!=='npc'||m.source==='past')return false;
  const src=String(m.source||''),t=textOf(m);
  if(src.startsWith('reply'))return src!=='reply.fallback'&&/\?/.test(t);
  if(asksOf(m)||/\?/.test(t)||expects(t))return true;
  const f=fold(t);return PLEAS.some(p=>f.includes(p));
}
const minuteOf=m=>{
  if(Number.isFinite(m.min))return m.min;
  const r=/^(\d\d?):(\d\d)$/.exec(String(m.at||''));if(!r)return 0;
  const h=+r[1];return (h<3?h+24:h)*60+ +r[2];
};
const nowOf=s=>(s.day||0)*DAY+(s.minute||0);
// EGO's step for an open matter: the answer offer for that person and that line, else opening the chat.
function actFor(s,who,m,offers){
  const mid=m.id||m.week;
  const o=offers.find(h=>h.who===who&&(h.id==='okazja:answer:'+who+':'+mid||(m.week&&h.id==='okazja:answer:'+who+':'+m.week)));
  if(o){
    let a=null;try{a=defaultAct(o,s)}catch(e){}
    if(a){const R=EGO.rules;const f=R&&R.fresh?R.fresh(s,a):a;if(f){if(f.pl)f.line=explicit(s);return f}}
  }
  return {type:'open',app:'chat',who};
}
// The letters of the inbox that expect an answer.
const isLetter=m=>{
  if(!m||m.folder!=='inbox')return false;
  const t=[m.subjectPL,m.subjectUS,m.pl,m.us,m.text].filter(Boolean).join(' ');
  return !!(asksOf(m)||/\?/.test(t)||expects(t));
};
function letters(s,now,withAct){
  const out=[],mail=Array.isArray(s.mail)?s.mail:[];
  for(const m of mail){
    if(!isLetter(m)||m.id==null)continue;
    const day=Number.isFinite(m.day)?m.day:0,minute=Number.isFinite(m.min)?m.min:0,t=day*DAY+minute,dl=(day+1)*DAY+END;
    const sender=m.fromId&&s.contacts&&s.contacts[m.fromId]?m.fromId:(m.from||m.fromId||'');
    const id='m:mail:'+m.id;
    const linked=mail.find(x=>x&&x.folder==='sent'&&x.matterId===id);
    const legacy=mail.some(x=>x&&x.folder==='sent'&&!Object.prototype.hasOwnProperty.call(x,'matterId')&&m.fromId&&x.toId===m.fromId&&(x.day||0)*DAY+(Number.isFinite(x.min)?x.min:0)>=t);
    const sent=linked||legacy;
    const st=sent?(linked&&sent.source==='ego'?'done_for_you':'done'):now>dl?'lapsed':m.read?'open':'unread';
    const o={id,who:sender,day,minute,pl:m.subjectPL??m.subjectUS??'',en:m.subjectUS??m.subjectPL??'',kind:'mail',state:st,until:null,at:t,dl};
    if(sent){const when=(sent.day||0)*DAY+(Number.isFinite(sent.min)?sent.min:0);if(when>dl)o.late=true;if(linked)o.source=sent.source}
    if(s.hints?.filed?.[id]){o.state='done';o.filed=true}
    if(s.hints?.deferred?.[id]!=null)o.deferred=true;
      if(withAct&&(o.state==='open'||o.state==='unread'))o.act={type:'open',app:'mail',id:m.id};
    out.push(o);
  }
  return out;
}
// The pledges of It: rows of kind 'promise', the deadline is the pledge's due.
function promises(s,now,withAct){
  let l=[];try{l=WORLD.pledgesOf(s)}catch(e){}
  return l.filter(p=>p&&p.to).map(p=>{
    const st=p.state==='kept'?'done':now>p.due?'lapsed':'open',at=(p.day||0)*DAY+(p.minute||0),id='m:pledge:'+p.id;
    const o={id,who:p.to,day:p.day||0,minute:p.minute||0,pl:p.pl||p.en||'',en:p.en||p.pl||'',kind:'promise',state:st,until:p.due,at,dl:p.due};
    if(s.hints?.deferred?.[id]!=null)o.deferred=true;
    if(withAct&&st==='open')o.act={type:'open',app:'chat',who:p.to};
    return o;
  });
}
function build(s,withAct,timedOnly=false){
  if(!s||!s.chats)return [];
  const now=nowOf(s),out=timedOnly?[]:[...letters(s,now,withAct),...promises(s,now,withAct)];
  let offers=null;
  for(const who of Object.keys(s.chats).sort()){
    if(!(s.contacts&&s.contacts[who]))continue;
    const c=chat(s,who),left=gone(s,who);
    c.forEach((m,i)=>{
      if(timedOnly&&(!Number.isFinite(m?.until)||m.until<now))return;
      if(!isMatter(m))return;
      const day=Number.isFinite(m.day)?m.day:0,minute=minuteOf(m),t=day*DAY+minute;
      const until=Number.isFinite(m.until)?m.until:(day+1)*DAY+END;
      const id='m:'+who+':'+(m.id||i);
      const linked=c.slice(i+1).find(x=>x&&x.who==='it'&&x.matterId===id);
      const legacy=c.slice(i+1).find(x=>x&&x.who==='it'&&!Object.prototype.hasOwnProperty.call(x,'matterId'));
      const answered=linked||legacy;
      let st;
      if(answered)st=linked&&answered.source==='ego'?'done_for_you':'done';
      else if(left||now>until)st='lapsed';
      else if(m.seenAt===null)st='unread';
      else st='open';
      let kind='other';try{kind=asksOf(m)||askKind(who,m)||'other'}catch(e){}
      const x={id,who,day,minute,pl:m.pl??m.text??'',en:m.us??m.en??m.text??m.pl??'',kind,state:st,until:Number.isFinite(m.until)?m.until:null,at:t,dl:until};
      if(answered&&linked){const when=(answered.day||0)*DAY+(Number.isFinite(answered.min)?answered.min:minuteOf(answered));if(when>until)x.late=true;x.source=answered.source}
      if(s.hints?.filed?.[id]){x.state='done';x.filed=true}
      if(s.hints?.deferred?.[id]!=null)x.deferred=true;
      try{x.ended=!!WORLD.endedToday(s,who)}catch(e){x.ended=false}
      if(withAct){
        if(x.state==='unread')x.act={type:'read',npc:who};
        else if(x.state==='open'){if(!offers){try{offers=EGO.O.answers(s)}catch(e){offers=[]}}x.act=x.ended?{type:'open',app:'chat',who}:actFor(s,who,m,offers)}
      }
      out.push(x);
    });
  }
  const grp=x=>x.state==='open'||x.state==='unread'?0:x.state==='lapsed'?2:1;
  out.sort((a,b)=>grp(a)-grp(b)||(grp(a)===0?a.dl-b.dl:b.at-a.at)||(a.id<b.id?-1:a.id>b.id?1:0));
  return out;
}
// Every underlying row; used by target selection and explicit archive actions.
function all(s){return build(s,true).map(x=>({...x}));}
// One row per person for unread chat lines: earliest deadline first, with all child ids retained.
function list(s){
  const rows=build(s,true),unread=new Map();
  for(const x of rows)if(x.state==='unread'&&x.kind!=='mail'){const key=x.who+'|'+!!x.deferred,g=unread.get(key)||[];g.push(x);unread.set(key,g)}
  const keep=new Map();for(const [key,g] of unread){g.sort((a,b)=>a.dl-b.dl||a.at-b.at);const rep=g[0];rep.more=g.length-1;rep.children=g.map(x=>x.id);keep.set(key,rep)}
  return rows.filter(x=>!(x.state==='unread'&&x.kind!=='mail')||keep.get(x.who+'|'+!!x.deferred)===x);
}
function view(s,L,items=list(s)){
  L=L||(s?lang(s):'pl');const en=L!=='pl',now=s?nowOf(s):0;
  return items.map(x=>({id:x.id,who:x.who,name:pname(x.who,en),time:`${DOW[en?'en':'pl'][((x.day%7)+7)%7]} ${1+x.day}.09 ${hhmm(x.minute)}`,
    text:en?x.en:x.pl,state:x.state,more:x.more||0,can:!!x.act,left:(x.state==='open'||x.state==='unread')&&x.until!=null?Math.max(0,x.until-now):null}));
}
// A timed chat stays in Matters after an explicit deferral. It no longer interrupts the next skip.
function urgent(s,beforeSkip=false){
  // Outside the guided handoff, reserve the final ten game minutes (30 beats) for the urgent reminder.
  // An explicit time skip must expose the deadline even earlier, before it can jump over it.
  if(!s?.started||s.over||EGO.F.mode(s)==='off')return null;
  const row=build(s,false,true).find(x=>x.until!=null&&x.kind!=='promise'&&x.kind!=='mail'&&
    (x.state==='open'||x.state==='unread')&&!x.deferred&&!x.ended);
  if(!row)return null;
  const h=s.hints;
  const handoff=h?.guide&&!h.guide.skipped&&(h.guide.on||(s.day===0&&row.who==='piotr'));
  if(!beforeSkip&&!handoff&&h?.deadlineNotice!==row.id&&row.until-nowOf(s)>10)return null;
  const line=chat(s,row.who).find((m,i)=>'m:'+row.who+':'+(m.id||i)===row.id);
  if(!line)return null;
  row.act=row.state==='unread'?{type:'read',npc:row.who}:actFor(s,row.who,line,EGO.O.answers(s));
  return row;
}
function defer(s,id){
  const row=build(s,false).find(x=>x.id===id);
  if(!row||!(row.state==='open'||row.state==='unread'))return false;
  (s.hints??={}).deferred??={};s.hints.deferred[id]=nowOf(s);
  delete s.hints.last;
  return true;
}
function resume(s,id){if(!s?.hints?.deferred||s.hints.deferred[id]==null)return false;delete s.hints.deferred[id];return true}
function file(s,id,yes=true){const x=build(s,false).find(r=>r.id===id);if(!x||x.kind==='promise')return false;(s.hints??={}).filed??={};if(yes){if(x.state!=='open'&&x.state!=='unread')return false;s.hints.filed[id]=true}else{if(!s.hints.filed[id])return false;delete s.hints.filed[id]}return true}
// Pending active rows collapse unread chat groups once, but deferred rows stay inspectable.
const openCount=s=>{const seen=new Set();let n=0;for(const x of build(s,false)){if(x.deferred)continue;if(x.state==='open'||(x.state==='unread'&&x.kind==='mail'))n++;else if(x.state==='unread'&&!seen.has(x.who)){seen.add(x.who);n++}}return n};
const find=(s,id)=>list(s).find(x=>x.id===id)||all(s).find(x=>x.id===id)||null;
function targets(s,who){return build(s,false).filter(x=>x.who===who&&x.kind!=='mail'&&['open','unread'].includes(x.state)).sort((a,b)=>a.dl-b.dl||a.at-b.at).map(x=>({id:x.id,kind:x.kind,who:x.who,state:x.state,pl:x.pl,en:x.en,until:x.until,deferred:!!x.deferred}));}
return {list,all,view,openCount,find,isMatter,urgent,defer,resume,targets,file,PLEAS};
})();
