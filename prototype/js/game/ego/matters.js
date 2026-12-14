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
const DAY=1440,END=25*60,CAP=40;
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
const doneForYou=(s,who,t)=>{const h=store(s);return ((h&&h.log)||[]).some(e=>e&&e.done_for_you&&e.act&&(e.act.to||e.act.npc)===who&&(e.day||0)*DAY+(e.minute||0)>=t)};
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
    const replied=mail.some(x=>x&&x.folder==='sent'&&m.fromId&&x.toId===m.fromId&&(x.day||0)*DAY+(Number.isFinite(x.min)?x.min:0)>=t);
    const st=replied?'done':now>dl?'lapsed':m.read?'open':'unread';
    const o={id:'m:mail:'+m.id,who:sender,day,minute,pl:m.subjectPL??m.subjectUS??'',en:m.subjectUS??m.subjectPL??'',kind:'mail',state:st,until:null,at:t,dl};
    if(withAct&&(st==='open'||st==='unread'))o.act={type:'open',app:'mail',id:m.id};
    out.push(o);
  }
  return out;
}
// The pledges of It: rows of kind 'promise', the deadline is the pledge's due.
function promises(s,now,withAct){
  let l=[];try{l=WORLD.pledgesOf(s)}catch(e){}
  return l.filter(p=>p&&p.to).map(p=>{
    const st=p.state==='kept'?'done':now>p.due?'lapsed':'open',at=(p.day||0)*DAY+(p.minute||0);
    const o={id:'m:pledge:'+p.id,who:p.to,day:p.day||0,minute:p.minute||0,pl:p.pl||p.en||'',en:p.en||p.pl||'',kind:'promise',state:st,until:p.due,at,dl:p.due};
    if(withAct&&st==='open')o.act={type:'open',app:'chat',who:p.to};
    return o;
  });
}
function build(s,withAct){
  if(!s||!s.chats)return [];
  const now=nowOf(s),out=[...letters(s,now,withAct),...promises(s,now,withAct)];
  let offers=null;
  for(const who of Object.keys(s.chats).sort()){
    if(!(s.contacts&&s.contacts[who]))continue;
    const c=chat(s,who),left=gone(s,who);
    c.forEach((m,i)=>{
      if(!isMatter(m))return;
      const day=Number.isFinite(m.day)?m.day:0,minute=minuteOf(m),t=day*DAY+minute;
      const until=Number.isFinite(m.until)?m.until:(day+1)*DAY+END;
      const done=c.slice(i+1).some(x=>x&&x.who==='it');
      let st;
      if(done)st=doneForYou(s,who,t)?'done_for_you':'done';
      else if(left||now>until)st='lapsed';
      else if(m.seenAt===null)st='unread';
      else st='open';
      let kind='other';try{kind=asksOf(m)||askKind(who,m)||'other'}catch(e){}
      const x={id:'m:'+who+':'+(m.id||i),who,day,minute,pl:m.pl??m.text??'',en:m.us??m.en??m.text??m.pl??'',kind,state:st,until:Number.isFinite(m.until)?m.until:null,at:t,dl:until};
      if(withAct){
        if(st==='unread')x.act={type:'read',npc:who};
        else if(st==='open'){if(!offers){try{offers=EGO.O.answers(s)}catch(e){offers=[]}}x.act=actFor(s,who,m,offers)}
      }
      out.push(x);
    });
  }
  const grp=x=>x.state==='open'||x.state==='unread'?0:x.state==='lapsed'?2:1;
  out.sort((a,b)=>grp(a)-grp(b)||(grp(a)===0?a.dl-b.dl:b.at-a.at)||(a.id<b.id?-1:a.id>b.id?1:0));
  return out.slice(0,CAP);
}
// One row per person for unread lines: the newest one, `more` counting the person's other unread lines.
function list(s){
  const all=build(s,true),unread=new Map();
  for(const x of all)if(x.state==='unread'&&x.kind!=='mail'){const g=unread.get(x.who)||[];g.push(x);unread.set(x.who,g)}
  const keep=new Map();for(const [w,g] of unread)keep.set(w,g.reduce((a,b)=>b.at>=a.at?b:a));
  return all.filter(x=>!(x.state==='unread'&&x.kind!=='mail')||keep.get(x.who)===x).map(x=>{const o={id:x.id,who:x.who,day:x.day,minute:x.minute,pl:x.pl,en:x.en,kind:x.kind,state:x.state,until:x.until};
    if(x.state==='unread'&&x.kind!=='mail')o.more=unread.get(x.who).length-1;
    if(x.act)o.act=x.act;return o});
}
function view(s,L){
  L=L||(s?lang(s):'pl');const en=L!=='pl',now=s?nowOf(s):0;
  return list(s).map(x=>({id:x.id,who:x.who,name:pname(x.who,en),time:`${DOW[en?'en':'pl'][((x.day%7)+7)%7]} ${1+x.day}.09 ${hhmm(x.minute)}`,
    text:en?x.en:x.pl,state:x.state,more:x.more||0,can:!!x.act,left:x.state==='open'&&x.until!=null?Math.max(0,x.until-now):null}));
}
// The rows the list shows as waiting: every open matter, and one per person for unread lines.
const openCount=s=>{const seen=new Set();let n=0;for(const x of build(s,false)){if(x.state==='open'||(x.state==='unread'&&x.kind==='mail'))n++;else if(x.state==='unread'&&!seen.has(x.who)){seen.add(x.who);n++}}return n};
const find=(s,id)=>list(s).find(x=>x.id===id)||null;
return {list,view,openCount,find,isMatter,PLEAS};
})();
