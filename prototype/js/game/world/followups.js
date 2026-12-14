'use strict';
/* World, being ignored: the unanswered record, the follow-up a person sends and when it is due, in their own words. */
(()=>{
const {GAP_MIN,NPCS,ensure,imgDelta,last,msgAbs,msgMinute,note,roll,textOf}=WORLD_KIT;
/* People remember being ignored (docs/game-model.md 14a.7). A talk a person opened that It never answered is a fact in w.unanswered[npc]
   {n, since:{day,minute,i}, what, snub, followed}. Each full day it lowers closeness and trust a little (capped by SNUB_MAX days),
   and the person follows up once. Answering clears it; the reply frame then carries one dry remark (settled). */
const SNUB_MAX=3;
function trailingRun(state,msgs){
  let s=msgs.length;while(s>0&&msgs[s-1].who!=='it')s--;
  if(s>=msgs.length)return null;
  const a=msgs[s-1],b=msgs[s];
  const brk=s===0||(a.day??state.day)!==(b.day??state.day)||(()=>{const ta=msgAbs(state,a),tb=msgAbs(state,b);return ta!=null&&tb!=null&&tb-ta>GAP_MIN})();
  return brk?{s,n:msgs.length-s}:null;
}
function ignoredStep(state,w,day){
  const un=(w.unanswered??={});
  for(const npc of NPCS){
    const msgs=state.chats?.[npc]||[],run=w.departed[npc]?null:trailingRun(state,msgs);
    const cur=un[npc];
    if(!run){if(cur&&!cur.settled)delete un[npc];continue}
    const first=msgs[run.s],fday=first.day??day,fmin=msgMinute(first)??0;
    const text=textOf(state,first)||'';
    // what: the latest line of the run that expects an answer (the question still open), else the first line
    const asks=msgs.slice(run.s).filter(m=>m.who!=='it'&&expectsAnswer(textOf(state,m)||'')).pop(),what=(asks?textOf(state,asks):text).replace(/\s+/g,' ').trim().slice(0,120).trim();
    const e=cur&&!cur.settled?cur:(un[npc]={n:0,since:{day:fday,minute:fmin,i:run.s},what,snub:0,followed:false});
    e.n=run.n;e.since={day:fday,minute:fmin,i:run.s};e.what=what;
    const days=day-fday;
    if(days<1)continue;
    if(e.snub<SNUB_MAX&&/\?/.test(text)){e.snub++;imgDelta(state,npc,'closeness',-2,day);imgDelta(state,npc,'trust',-1,day);note(w,'snub',{day,npc,days})}
    if(!e.followed){
      const at=followAt(state,w,npc,msgs,day,CLOCK.finaleAt().day);
      if(at!=null){
        const sent=(w.follows[npc]??=[]),v=FOLLOW[npc]||FOLLOW.adam,txt=v[Math.min(sent.length,v.length-1)];
        const ev=CLOCK.schedule(state,{id:'ig'+day+'_'+npc,day,minute:at,kind:'chat',from:npc,to:'it',pl:txt[0],en:txt[1],motive:npc+' wrote and It did not answer'});
        if(ev){e.followed=true;sent.push(day)}
      }
    }
  }
}
/* The rules of a follow-up for being ignored (docs/game-model.md 14b item 9): never while the person owes the player a reply; only when the person's last
   line was seen and asked something or announced something that expects an answer; at least FOLLOW_AWAKE awake game minutes (the player's window 15:00-01:00)
   after it was seen; at most one a day and FOLLOW_WEEK a week per person; never on the day of the meeting after 16:00. followAt returns the minute of the
   day it may arrive, or null. */
const FOLLOW_AWAKE=90,FOLLOW_WEEK=2,FOLLOW_FROM=15*60,FOLLOW_TO=25*60;
const awakeBetween=(a,b)=>{let n=0;for(let d=Math.floor(a/1440)-1;d<=Math.floor(b/1440);d++)n+=Math.max(0,Math.min(b,d*1440+FOLLOW_TO)-Math.max(a,d*1440+FOLLOW_FROM));return n};
const foldText=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l');
const ANNOUNCES=/\b(daj znac|dasz znac|dac znac|odezwij|odpisz|napisz|odpowiedz|zadzwon|wpadnij|zerknij|pogadamy|moge (?:ci )?cos|let me know|write back|get back|reply|call me|drop by|can i tell)/;
// A line expects an answer when it asks (a question mark) or announces something that asks for one (daj znac, odpisz, wpadnij, pogadamy ...).
function expectsAnswer(text){const x=foldText(text);return /\?/.test(x)||ANNOUNCES.test(x)}
// The follow-up's own conditions on the chat as it is (also asked when the line is due: a line that came meanwhile, a trace of the day, ends the reason).
function followFits(state,npc,msgs){
  if(state.presence&&state.presence.queue&&state.presence.queue[npc])return null;   // the person owes the player a reply
  const last=msgs[msgs.length-1];
  if(!last||last.who==='it'||last.seenAt===null)return null;   // the last line was not seen (an old save has no seenAt: it counts as seen)
  if(!expectsAnswer(textOf(state,last)||''))return null;
  return last;
}
// Is the follow-up of `npc` still fitting now (the last line in the chat is seen, expects an answer, 90 awake minutes have passed)?
function followupFits(state,npc){
  const last=followFits(state,npc,state.chats?.[npc]||[]);
  if(!last)return false;
  const seen=last.seenAt&&Number.isFinite(last.seenAt.day)?last.seenAt.day*1440+last.seenAt.minute:msgAbs(state,last);
  return seen==null||awakeBetween(seen,state.day*1440+state.minute)>=FOLLOW_AWAKE;
}
function followAt(state,w,npc,msgs,day,fin){
  const last=followFits(state,npc,msgs);
  if(!last)return null;
  const sent=(w.follows??={})[npc]||[];
  if(sent.length>=FOLLOW_WEEK||sent.includes(day))return null;
  const seen=last.seenAt&&Number.isFinite(last.seenAt.day)?last.seenAt.day*1440+last.seenAt.minute:msgAbs(state,last);
  if(seen==null)return null;
  const base=day*1440+16*60+Math.floor(roll(state,day,npc,'follow')*60);
  let t=base;while(t<day*1440+FOLLOW_TO-1&&awakeBetween(seen,t)<FOLLOW_AWAKE)t++;
  if(awakeBetween(seen,t)<FOLLOW_AWAKE)return null;
  // The person writes it from the computer: the first minute of that evening the routine has them online.
  const on=PRESENCE.onlineFrom(state,npc,t);
  if(on==null||on>=day*1440+FOLLOW_TO)return null;
  t=on;
  const m=t-day*1440;
  if(day>=fin&&m>16*60)return null;
  return m;
}
// A person's follow-ups for being ignored, in their own words (no two people send the same words in a day, docs/game-model.md 14b item 17; one person never sends one text twice);
// the casual five type without diacritics, Marta, Kasia and Ewa write correct Polish.
const FOLLOW={adam:[['halo? zyjesz?','hey, still there?'],['nie naciskam, ale daj znac, jak bedziesz mial chwile','not pushing, but let me know when you have a minute']],
  robert:[['no i cisza. wszystko ok?','and silence. everything ok?'],['robert tu. daj znac, jak zajrzysz','robert here. let me know when you look in']],
  piotr:[['halo, ktos w domu?','hello, anybody home?'],['dalej cisza? odezwij sie kiedys','still quiet? say something sometime']],
  tomek:[['jestes tam w ogole?','are you even there?'],['zniknales czy tylko zajety? daj znac','vanished or just busy? let me know']],
  jacek:[['odpiszesz kiedys?','will you ever write back?'],['sprawdzam jeszcze raz, czy dostales moja wiadomosc','checking once more that you got my message']],
  marta:[['Halo? Odezwij się, gdy znajdziesz chwilę.','Hello? Get back to me when you have a moment.'],['Wracam jeszcze do mojej wiadomości. Odpisz, gdy będziesz mógł.','Coming back to my message. Write when you can.']],
  ania:[['czy cos sie stalo? odpisz, jak bedziesz mogl','did something happen? write back when you can'],['ania znowu, krotko: odezwij sie, prosze','ania again, briefly: please say something']],
  kasia:[['Czy mogę liczyć na odpowiedź?','May I count on a reply?'],['Piszę jeszcze raz, bo wiadomość mogła ci umknąć. Daj znać, proszę.','Writing once more, as the message may have slipped past you. Let me know, please.']],
  ewa:[['Proszę o odpowiedź, gdy będzie to możliwe.','Please reply when you are able to.'],['Ponawiam swoją wiadomość. Odpowiedz, gdy znajdziesz chwilę.','Repeating my message. Answer when you find a moment.']]};
// The player wrote to `id`: that person's follow-up for being ignored is dropped and the unanswered record is closed (settled).
function playerWrote(state,id){
  const w=ensure(state);
  if(Array.isArray(state.queue))state.queue=state.queue.filter(e=>!(/^ig/.test(e.id||'')&&e.from===id));
  const e=w.unanswered?.[id];
  if(e&&!e.settled){e.settled=true;e.settledN=(state.chats?.[id]||[]).length;e.days=Math.max(0,state.day-e.since.day)}
}
// True when a follow-up for being ignored is moot: the record is closed, or the player wrote to `id` after the unanswered line.
function wroteSince(state,id){
  const e=ensure(state).unanswered?.[id];if(!e||e.settled)return true;
  return (state.chats?.[id]||[]).slice(e.since.i+1).some(m=>m.who==='it');
}
// What frameOf shows: the open fact (days, what), or the settled flag once It answered (read once, until the person speaks again).
function ignoredView(state,id,msgs){
  const w=ensure(state),e=w.unanswered?.[id];if(!e)return null;
  if(e.settled){
    if(msgs.slice(e.settledN).some(m=>m.who!=='it')){delete w.unanswered[id];return null}
    return {what:e.what,days:e.days||0,settled:true};
  }
  const later=msgs.slice(e.since.i+1).some(m=>m.who==='it');
  if(later){e.settled=true;e.settledN=msgs.length;e.days=Math.max(0,state.day-e.since.day);return {what:e.what,days:e.days,settled:true}}
  return {what:e.what,days:Math.max(0,state.day-e.since.day)};
}
/* An answer after the fact (docs/game-model.md 7.9, docs/time-model.md 7a). lateOf(state, npc, msgs?) reads the chat at the moment It has just written:
   L = the person's last line before It's trailing lines. 'deadline': L.until (an absolute game minute) passed before It's first trailing line;
   'old': no until, and It's first trailing line came LATE_MIN or more minutes after L and on a later game day, where L asked something or opened
   the talk (never the person's own reply). The person says it once per line: w.lateSaid[npc] keeps the key of the line it was said for. */
const LATE_MIN=600;
const lineKey=(m,i)=>m.id??('i'+i);
function lateOf(state,npc,msgs){
  msgs=msgs||state.chats?.[npc]||[];
  let s=msgs.length;while(s>0&&msgs[s-1].who==='it')s--;
  if(s>=msgs.length)return {stale:false};
  let j=s-1;while(j>=0&&!(msgs[j].who==='npc'&&msgs[j].source!=='past'))j--;
  if(j<0)return {stale:false};
  const L=msgs[j],w=ensure(state);
  if(w.lateSaid&&w.lateSaid[npc]===lineKey(L,j))return {stale:false};
  const first=msgs[s],tIt=msgAbs(state,first),tL=msgAbs(state,L);
  if(tIt==null)return {stale:false};
  if(Number.isFinite(L.until)){
    return L.until<tIt?{stale:true,kind:'deadline',hours:Math.round((tIt-L.until)/60),line:L,key:lineKey(L,j)}:{stale:false};
  }
  if(tL==null||tIt-tL<LATE_MIN||(first.day??state.day)<=(L.day??state.day))return {stale:false};
  if(/^reply\./.test(L.source||'')&&!expectsAnswer(textOf(state,L)||''))return {stale:false};
  return {stale:true,kind:'old',hours:Math.round((tIt-tL)/60),line:L,key:lineKey(L,j)};
}
// The person said the remark for this reading: mark it said, and for a deadline the boasts It made in the late lines earn nothing (their gains of
// standing and trust are taken back; what a boast costs stays). With ops (a reply's) it returns them with every positive IMG delta halved toward
// zero, one that halves to nothing dropped; without a stale reading the ops come back as they were.
function lateSettle(state,npc,r,ops){
  if(!r||!r.stale)return ops;
  const w=ensure(state);(w.lateSaid??={})[npc]=r.key;
  if(r.kind==='deadline')voidBoasts(state,npc,r,w);
  return ops&&ops.flatMap(o=>{
    if(o.kind!=='IMG'||!(o.data.delta>0))return [o];
    const d=Math.trunc(o.data.delta/2);
    return d?[{...o,data:{...o.data,delta:d}}]:[];
  });
}
function voidBoasts(state,npc,r,w){
  const msgs=state.chats?.[npc]||[],i=msgs.indexOf(r.line),firstIt=msgs.slice(i+1).find(m=>m.who==='it'),from=firstIt?msgAbs(state,firstIt):null;
  if(from==null)return;
  const {LEG,impressionable,clamp}=WORLD_KIT,img=w.img[npc];if(!LEG||!img)return;
  for(const e of w.legend||[]){
    if(e.to!==npc||e.from!=='it'||e.take!=='impressed'||e.lateVoid||e.day*1440+(e.minute??0)<from)continue;
    const n=[...w.log].reverse().find(x=>x.type==='boast'&&x.npc===npc&&x.day===e.day&&x.slot===e.slot&&x.value===e.value),fit=!!(n&&n.fit);
    img.usefulness=clamp(img.usefulness-(LEG.respect+(fit?LEG.respectFit:0)),0,100);
    if(fit&&impressionable(state,npc))img.trust=clamp(img.trust-LEG.trustImpressed,0,100);
    e.lateVoid=true;
  }
}
// A deadline that lapsed unanswered (docs/game-model.md 7.9 item 3): once per line, a little closeness and a log entry.
function lapseStep(state,w,day){
  const done=(w.lapsed??={}),now=Math.max(day*1440,(state.day??day)*1440+(state.minute??0));
  for(const npc of NPCS){
    if(w.departed[npc])continue;
    const msgs=state.chats?.[npc]||[];
    msgs.forEach((m,i)=>{
      if(m.who!=='npc'||m.source==='past'||!Number.isFinite(m.until)||m.until>=now)return;
      const k=npc+':'+lineKey(m,i);if(done[k]!=null)return;
      const answered=msgs.slice(i+1).some(x=>{if(x.who!=='it')return false;const t=msgAbs(state,x);return t!=null&&t<=m.until});
      done[k]=day;
      if(answered)return;
      imgDelta(state,npc,'closeness',-2,day);note(w,'lapsed',{day,npc});
    });
  }
}
Object.assign(WORLD_KIT,{ignoredStep,expectsAnswer,followupFits,playerWrote,wroteSince,ignoredView,lateOf,lateSettle,lapseStep,LATE_MIN});
})();
