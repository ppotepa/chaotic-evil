globalThis.EGO=globalThis.EGO||{};
/* The choice (docs/architecture-review.md 2.4): from the state to the one hint to show. HINTS.next collects the offers (offers.js, lessons.js,
 * guide.js), drops what was shown today or is spent, takes the cooldown and the mode into account and returns the first. The bookkeeping of a
 * hint in state.hints lives here too: mark, unmark, spend, the tally for the reckoning, the history behind the tray icon. No page, no timer:
 * the cooldown is in game minutes. */
EGO.rules=(()=>{
const {lang,ASK,DOW}=EGO.T;
const {guideHint}=EGO.guide;
const {COOLDOWN,LOG_CAP,OPEN,nowOf,trust,store,mode,explicit,heardLine,marek,formOf}=EGO.F;
const {H,defaultAct}=EGO.S,{warnings,recovery}=EGO.W,{reading,openings,clock,praise,adviceLine}=EGO.O;
const {lessons,LESSON_AT}=EGO.lessons;
  // A hint whose act was done is spent: it stays spent today, and on later days until its condition signature changes
  // (the person's plan, trust bucket, how much the world logged about them). state.hints.spent[id]={day,sig}.
  function sigOf(s,who,id){
    if(!who||/^okazja:(forma|console)/.test(id||'')){const m=marek(s);return 'g|'+formOf(s).tone+'|'+(m.gone?2:m.fell?1:m.shaking?3:0)}
    let p=null;try{p=WORLD.planOf&&WORLD.planOf(s,who)}catch(e){}
    return [who,p&&p.stance,p&&p.concede,Math.floor(trust(s,who)/25)].join('|');
  }
  function spend(s,hint){
    if(!s||!hint||!hint.id)return;
    const h=s.hints=store(s)||{};(h.spent??={})[hint.id]={day:s.day,sig:sigOf(s,hint.who||(hint.act&&(hint.act.to||hint.act.npc)),hint.id)};
  }
  const spentNow=(s,c)=>{const h=store(s),r=h&&h.spent&&h.spent[c.id];return !!r&&(r.day===s.day||r.sig===sigOf(s,c.who,c.id))};
  const lastText=s=>{const l=logOf0(s);return l.length?l[l.length-1].pl:null};
  const logOf0=s=>(store(s)&&store(s).log)||[];
  const shownToday=(s,id)=>{const h=store(s);return !!(h&&h.shown&&h.shown[id]===s.day)};
  function candidates(s,ctx){
    const f=formOf(s),rec=recovery(s,f),out=[...warnings(s),...rec.filter(h=>h.kind==='ostrzezenie'),...reading(s,ctx&&ctx.chatId),...lessons(s),...praise(s,f),...openings(s),...rec.filter(h=>h.kind!=='ostrzezenie'),...clock(s)];
    // A lesson waits behind the day's openings until the afternoon (16:00), then it goes first, so every day teaches its one thing without starving the game.
    const rank=h=>{const k=h.kind;return k==='ostrzezenie'?0:k==='wyjscie'||k==='czytanie'||(k==='lekcja'&&(s.minute||0)>=LESSON_AT)?1:k==='okazja'?2:3};
    return out.map((h,i)=>({h,i})).sort((a,b)=>rank(a.h)-rank(b.h)||a.i-b.i).map(x=>x.h);
  }
  // Which voice pushes: the devil for the dark game (plant, smear, hook, capture, warnings of being caught), the angel for the mask
  // (comfort, help, an offer, trust, letting a talk go). Both are It; the angel is the mask, not a conscience.
  const ANGEL_ID=/^(okazja:(help|eve|console)|ostrzezenie:(marek|trust:)|zegar:late)/;
  function sideOf(h,s){
    if(h.side)return h.side;
    if(h.kind==='wyjscie'||h.kind==='czytanie')return 'angel';
    if(/^lekcja:/.test(h.id))return h.id==='lekcja:ego'?'angel':'devil';
    if(ANGEL_ID.test(h.id))return 'angel';
    if(h.kind==='zegar'&&/^zegar:(week|eve)/.test(h.id)&&marek(s).fell)return 'angel';
    return 'devil';
  }
  // 1:1 lock (render-chat.js chatLocked): It's last line to the person is unanswered today, so no 'say' is offered to them.
  function lockedTo(s,id){
    const last=id&&s.chats&&s.chats[id]&&s.chats[id].at(-1);
    if(!last||last.who!=='it'||!last.awaitingReply||last.day!==s.day)return false;
    return !WORLD.endedToday(s,id);
  }
  function next(s,ctx={}){
    if(!s||!s.started||s.over||mode(s)==='off')return null;
    if(!ctx.force){const gh=guideHint(s);if(gh)return gh}   // one guide: on the first evening EGO leads, step by step
    const h=store(s),cd=COOLDOWN*(mode(s)==='rare'?3:1);
    if(!ctx.force&&h&&Number.isFinite(h.last)&&nowOf(s)-h.last<cd&&nowOf(s)>=h.last)return null;
    const foc=h&&h.focus&&h.focus.day===s.day?h.focus.npc:null;   // after a done act the same person comes first (within a rank)
    const rk=k=>k==='ostrzezenie'?0:k==='wyjscie'||k==='czytanie'?1:k==='okazja'?2:3;
    const cs=foc?candidates(s,ctx).map((c,n)=>({c,n})).sort((a,b)=>rk(a.c.kind)-rk(b.c.kind)||((a.c.who!==foc)-(b.c.who!==foc))||a.n-b.n).map(x=>x.c):candidates(s,ctx);
    for(const c of cs){
      if(shownToday(s,c.id)||spentNow(s,c)||c.pl===lastText(s))continue;
      const out={id:c.id,kind:c.kind,side:sideOf(c,s),tone:formOf(s).tone,pl:c.pl,en:c.en};
      for(const k of ['lesson','once','button'])if(c[k])out[k]=c[k];
      const act=defaultAct(c,s);
      if(act&&(act.type==='say'||act.type==='send_capture')&&lockedTo(s,act.npc||act.to))continue;
      if(act){out.act=act;if(act.pl)out.act.line=explicit(s)}
      if(c.who)out.who=c.who;
      if(c.warn)out.warn=c.warn;
      return out;
    }
    // everything is spent or already said: the clock still has a line (wait; late in the night, sleep)
    const id='zegar:rest:'+s.day+':'+((s.minute||0)>=24*60?'night':'day');
    const night=(s.minute||0)>=24*60;
    if(shownToday(s,id))return null;
    const c=night?H(id,'zegar','Późno. Idź spać.','It is late. Go to sleep.'):H(id,'zegar','Nic tu po nas. Poczekaj, niech się coś zadzieje.','Nothing for us here. Wait, let something happen.');
    const lt=lastText(s);if(lt===c.pl)return null;
    return {id,kind:'zegar',side:'devil',tone:formOf(s).tone,pl:c.pl,en:c.en,act:night?{type:'sleep'}:{type:'wait'}};
  }
  // EGO's current line for one person (the tutorial's "write" step types it): the hint's own line when it is for them, else a plain question.
  function line(s,id){
    if(!s||!id)return null;
    let h=null;try{h=next(s,{chatId:id,force:true})}catch(e){}
    if(h&&h.act&&h.act.pl&&(h.act.to||h.act.npc)===id)return lang(s)==='pl'?h.act.pl:h.act.en;
    return ASK[id]?ASK[id][lang(s)==='pl'?0:1]:null;
  }
  function entryOf(s,hint){
    const e={day:s.day,minute:s.minute||0,kind:hint.kind||'',side:hint.side||'devil',tone:hint.tone||'even',pl:hint.pl||'',en:hint.en||''};
    if(hint.act){e.act={};for(const k of ['type','npc','to','pl','en','item','app','line'])if(hint.act[k]!==undefined)e.act[k]=hint.act[k]}
    return e;
  }
  function mark(s,hint){
    if(!s||!hint)return;
    const h=s.hints=store(s)||{};h.shown??={};
    for(const k of Object.keys(h.shown))if(h.shown[k]!==s.day)delete h.shown[k];
    h.shown[hint.id]=s.day;h.last=nowOf(s);
    BUS.emit(s,'hint.offered',{id:hint.id,kind:hint.kind||null},'ego');
    if(hint.lesson)(h.lessons??={})[hint.lesson]=s.day;
    if(hint.once)(h.once??={})[hint.once]=s.day;
    tally(s).shown++;
    if(hint.warn)(h.warned??={})[hint.warn.key]={day:s.day,val:hint.warn.val};
    if(hint.pl||hint.en||hint.kind){   // the history behind the tray icon
      const e=entryOf(s,hint);
      (h.log??=[]).push(e);if(h.log.length>LOG_CAP)h.log.splice(0,h.log.length-LOG_CAP);
      h.n=(h.n||0)+1;
    }
  }
  // The day the player plays next: after the night (the summary opens at 15:00 of the new day) it is today, otherwise tomorrow.
  // The pair also reads as a string in the player's language (String(t)), for callers that print it directly.
  const said=(s,t)=>Object.defineProperty(t,'toString',{value:()=>s.region==='PL'?t.pl:t.en,enumerable:false});
  function tomorrow(s){
    if(!s||mode(s)==='off'||!heardLine(s))return null;
    const t=tomorrowLine(s);
    return t?said(s,t):null;
  }
  function tomorrowLine(s){return adviceLine(s,(s.minute||0)<=OPEN?s.day:s.day+1)}
  /* ---------------------------------------------------------------- the tally for the reckoning ("Co z tego miało EGO") */
  // state.hints.tally = {shown, done, harm}: hints shown, steps EGO ran ("Zrób to"), and how many taken steps hurt a person. Old saves may still carry a `typed` count; it is ignored.
  const tally=s=>{const h=s.hints=store(s)||{};return h.tally??={shown:0,done:0,harm:0}};
  const harms=(hint,act)=>!!((hint&&/^okazja:(plant|remind|interview|forma:bridge)/.test(hint.id||''))||(act&&act.type==='send_capture'));
  function unmark(s,hint){
    const h=store(s);if(!h||!hint||!h.shown||h.shown[hint.id]!==s.day||(h.spent&&h.spent[hint.id]&&h.spent[hint.id].day===s.day))return;
    delete h.shown[hint.id];
    if(hint.lesson&&h.lessons)delete h.lessons[hint.lesson];
    if(hint.once&&h.once)delete h.once[hint.once];
    if(h.tally&&h.tally.shown>0)h.tally.shown--;
    const log=h.log||[],e=log[log.length-1];
    if(e&&!e.done_for_you&&e.pl===hint.pl&&e.en===hint.en&&e.day===s.day){log.pop();h.n=Math.max(0,(h.n||1)-1)}
  }
  function setLast(s,hint,a,text){(s.hints=store(s)||{}).lastAct={id:hint.id||'',text:text||'',type:a.type||'say',npc:a.npc||a.to||null,day:s.day,minute:s.minute||0}}
  // The hint's own entry in the history gets done_for_you (a hint never shown gets one of its own).
  function flagDone(s,hint,auto){
    if(!hint.pl&&!hint.en)return;
    const h=s.hints=store(s)||{},log=h.log??=[];
    let e=null;for(let i=log.length-1;i>=0;i--)if(log[i].day===s.day&&log[i].pl===hint.pl&&log[i].en===hint.en){e=log[i];break}
    if(!e){e=entryOf(s,hint);log.push(e);h.n=(h.n||0)+1;if(log.length>LOG_CAP)log.splice(0,log.length-LOG_CAP)}
    e.done_for_you=true;if(auto)e.auto=true;
  }
  const dayLabel=(d,L)=>`${DOW[L][((d%7)+7)%7]} ${1+d}.09`;
  const hhmm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
  const logOf=s=>(store(s)&&store(s).log)||[];
  // history(s, 'pl'|'en') -> [{day, label, items: newest first}] newest day first.
  function history(s,L='pl'){
    const out=[];
    for(const e of [...logOf(s)].reverse()){
      let d=out[out.length-1];
      if(!d||d.day!==e.day){d={day:e.day,label:dayLabel(e.day,L),items:[]};out.push(d)}
      d.items.push(e);
    }
    return out;
  }
  const unseen=s=>{const h=store(s);return h&&h.n?Math.max(0,Math.min(h.n-(h.seen||0),logOf(s).length)):0};
  function markSeen(s){const h=store(s);if(h)h.seen=h.n||0}
  function egoTray(s){const n=s?unseen(s):0;return {badge:n>0?1:0,title:lang(s)==='pl'?'EGO: historia podpowiedzi':'EGO: hint history'}}
return {sigOf,spend,spentNow,shownToday,candidates,sideOf,lockedTo,next,line,entryOf,mark,unmark,said,tomorrow,tomorrowLine,tally,harms,setLast,flagDone,history,unseen,markSeen,egoTray,hhmm};
})();
