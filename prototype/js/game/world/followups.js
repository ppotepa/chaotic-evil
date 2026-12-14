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
    const e=cur&&!cur.settled?cur:(un[npc]={n:0,since:{day:fday,minute:fmin,i:run.s},what:text.replace(/\s+/g,' ').trim().slice(0,60),snub:0,followed:false});
    e.n=run.n;e.since={day:fday,minute:fmin,i:run.s};
    const days=day-fday;
    if(days<1)continue;
    if(e.snub<SNUB_MAX&&/\?/.test(text)){e.snub++;imgDelta(state,npc,'closeness',-2,day);imgDelta(state,npc,'trust',-1,day);note(w,'snub',{day,npc,days})}
    if(!e.followed){
      const at=typeof CLOCK!=='undefined'&&CLOCK.schedule?followAt(state,w,npc,msgs,day,CLOCK.finaleAt().day):null;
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
Object.assign(WORLD_KIT,{ignoredStep,expectsAnswer,followupFits,playerWrote,wroteSince,ignoredView});
})();
