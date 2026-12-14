globalThis.EGO=globalThis.EGO||{};
/* The choice (docs/architecture-review.md 2.4): from the state to the one hint to show. HINTS.next collects the offers (offers.js, lessons.js,
 * guide.js), drops what was shown today or is spent, takes the cooldown and the mode into account and returns the first. The bookkeeping of a
 * hint in state.hints lives here too: mark, unmark, spend, the tally for the reckoning, the history behind the tray icon. No page, no timer:
 * the cooldown is in game minutes. */
EGO.rules=(()=>{
const {lang,ASK,DOW,N,g}=EGO.T;
const {guideHint}=EGO.guide;
const {COOLDOWN,LOG_CAP,OPEN,nowOf,trust,store,mode,explicit,heardLine,marek,formOf,W,chat,isSeen,unseenFrom,unseenPeople}=EGO.F;
const {H,defaultAct,subjectOf}=EGO.S,{warnings,recovery}=EGO.W,{reading,openings,answers,clock,praise,adviceLine,judge}=EGO.O;
const {lessons,LESSON_AT}=EGO.lessons;
  // A hint whose act was done is spent: it stays spent today, and on later days until its condition signature changes
  // (the person's plan, trust bucket, how much the world logged about them). state.hints.spent[id]={day,sig}.
  function sigOf(s,who,id){
    if(!who||/^okazja:(forma|console)/.test(id||'')){const m=marek(s);return 'g|'+formOf(s).tone+'|'+(m.gone?2:m.fell?1:m.shaking?3:0)}
    let p=null;try{p=WORLD.planOf&&WORLD.planOf(s,who)}catch(e){}
    return [who,p&&p.stance,p&&p.concede,Math.floor(trust(s,who)/25)].join('|');
  }
  // The pace of EGO's own steps: a step of one family (boast, endorse, plant, remind) to another person waits PACE_GAP game minutes after the last one,
  // and at most PACE_HOUR of a family fall in one game hour. state.hints.pace = [{fam, who, at}] is written when a step is taken (spend).
  const PACE_GAP=20,PACE_HOUR=3;
  const paceFamily=id=>{const m=/^okazja:(boast|endorse|plant|remind)(:|$)/.exec(id||'');return m?m[1]:null};
  function paced(s,c){
    const fam=paceFamily(c.id),h=store(s);
    if(!fam||!h||!h.pace)return false;
    const who=c.who||targetOf(c.act),now=nowOf(s),mine=h.pace.filter(p=>p.fam===fam&&p.at<=now);
    return mine.filter(p=>now-p.at<60).length>=PACE_HOUR||mine.some(p=>p.who!==who&&now-p.at<PACE_GAP);
  }
  function spend(s,hint){
    if(!s||!hint||!hint.id)return;
    const h=s.hints=store(s)||{};(h.spent??={})[hint.id]={day:s.day,sig:sigOf(s,hint.who||(hint.act&&(hint.act.to||hint.act.npc)),hint.id)};
    const fam=paceFamily(hint.id);if(fam){const pl=h.pace??=[];pl.push({fam,who:hint.who||(hint.act&&(hint.act.to||hint.act.npc))||null,at:nowOf(s)});if(pl.length>24)pl.splice(0,pl.length-24)}
  }
  const spentNow=(s,c)=>{const h=store(s),r=h&&h.spent&&h.spent[c.id];return !!r&&(r.day===s.day||r.sig===sigOf(s,c.who,c.id))};
  const lastText=s=>{const l=logOf0(s);return l.length?l[l.length-1].pl:null};
  const logOf0=s=>(store(s)&&store(s).log)||[];
  // A text is shown at most twice a day, and a line of the clock never two days in a row (the same state does not repeat itself).
  const textTired=(s,c)=>{const l=logOf0(s);let n=0,ytd=false;for(const e of l){if(e.pl!==c.pl)continue;if(e.day===s.day)n++;else if(e.day===s.day-1)ytd=true}return n>=2||(ytd&&c.kind==='zegar')};
  const shownToday=(s,id)=>{const h=store(s);return !!(h&&h.shown&&h.shown[id]===s.day)};
  // ---- what EGO has to say about a chat the player has not read, and about the answer to a line it sent
  const reads=s=>unseenPeople(s).sort((a,b)=>(b===s.activeNpc)-(a===s.activeNpc)).flatMap(id=>{
    const [n,ne]=N(id),u=unseenFrom(s,id).find(m=>{
      const key='m:'+id+':'+(m.id||chat(s,id).indexOf(m));
      return !s.hints?.filed?.[key]&&s.hints?.deferred?.[key]==null;
    });
    if(!u)return [];
    return H('czytaj:'+id+':'+u.id,'czytanie',`${n} · Nowa wiadomość.`,`${ne} · New message.`,{who:id,step:{type:'read',npc:id,to:id}});
  });
  // state.hints.wait[id] = {day, n (the chat's length after the line sent), log (the world log's length), trust}: set by the runner after a line it sent.
  const waitOf=(s,id)=>{const h=store(s),w=h&&h.wait&&h.wait[id];return w&&w.day===s.day?w:null};
  const replyTo=(s,id,w)=>chat(s,id).slice(w.n).find(m=>m.who==='npc'&&/^(reply|trace)/.test(m.source||'')&&isSeen(m))||null;
  const awaiting=(s,id)=>{const w=waitOf(s,id);return !!w&&!w.judged};
  // A line EGO sent has not been answered yet and the person is expected to (the autopilot does not press Czekaj over it: a reply is typed in real time, a wait would skip it):
  // no line of the person after it, the answer queued and the person online, and not longer than PENDING game minutes ago (a person who stays silent does not hold the autopilot).
  const PENDING=25,queued=(s,id)=>!!(s.presence&&s.presence.queue&&s.presence.queue[id]);
  const pendingReply=s=>{const h=store(s);for(const id of Object.keys(h&&h.wait||{})){const w=waitOf(s,id);if(w&&!w.judged&&Number.isFinite(w.at)&&nowOf(s)-w.at<PENDING&&!chat(s,id).slice(w.n).some(m=>m.who==='npc')&&queued(s,id)&&EGO.F.online(s,id))return true}return false};
  // What a line was about, as a noun phrase [pl, en] for the sentence on how it landed: the topic of a boast, else by the subject of the step.
  const WHAT={files:['historia o plikach','the story of the files'],comfort:['ciepłe słowo','the warm word'],heard:['udawane zdziwienie','the feigned surprise'],help:['trop do Roberta','the lead to Robert'],
    endorse:['dobre słowo o tobie','the good word about you'],exit:['grzeczne wycofanie się','the polite retreat'],check:['wersja z miasta','the version from town'],ask:['zainteresowanie sprawami rozmówcy','the interest in their business'],boast:['historia o tobie','the story about you']};
  function whatOf(a){
    if(!a)return null;
    if(Array.isArray(a.topic)&&a.topic[0])return [a.topic[0],a.topic[1]||a.topic[0]];
    const sub=String(a.subject||'').replace(/:.*$/,'');
    if(sub==='answer'&&a.kind==='news')return ['ciepłe słowo o nowinie','the warm word about the news'];
    if(sub==='answer'&&a.kind&&EGO.T.ANSWERS[a.kind])return [{smalltalk:'odpowiedź na pytanie o ciebie',invite:'przyjęte zaproszenie',opinion:'twoja opinia',marek:'odpowiedź o Marku',talk:'znak życia',other:'odpowiedź'}[a.kind],{smalltalk:'the answer about you',invite:'the accepted invitation',opinion:'your opinion',marek:'the answer about Marek',talk:'the sign of life',other:'the answer'}[a.kind]];
    return WHAT[sub]||null;
  }
  function awaitReply(s,id,n,what){(s.hints=store(s)||{}).wait??={};s.hints.wait[id]={day:s.day,at:nowOf(s),n:n??chat(s,id).length,log:(W(s).log||[]).length,trust:trust(s,id),what:what||null}}
  const judges=s=>{
    const h=store(s),out=[];
    for(const id of Object.keys(h&&h.wait||{})){const w=waitOf(s,id);if(w&&!w.judged&&replyTo(s,id,w))out.push(judge(s,id,w))}
    return out;
  };
  // what was said to a person (their chat's lines of It's), as comparable text; one subject goes to one person once a day
  const norm=x=>String(x||'').toLowerCase().replace(/[\s.,!?]+/g,' ').trim();
  const sentTo=(s,id)=>{const o=new Set();for(const m of chat(s,id))if(m.who==='it')for(const x of [m.text,m.pl,m.us])if(x)o.add(norm(x));return o};
  const saidOn=(s,id,subject)=>{const h=store(s);return h&&h.said&&h.said[id]&&h.said[id][subject]};
  function noteSaid(s,id,subject){if(!id||!subject)return;const h=s.hints=store(s)||{};((h.said??={})[id]??={})[subject]=s.day}
  // The act with a text the person has not been sent (the first of its variants that is new), or null when every variant was sent or the subject was spoken today.
  function fresh(s,act){
    const to=act.npc||act.to;
    if(!to||!act.pl)return act;
    if(act.subject&&saidOn(s,to,act.subject)===s.day)return null;
    const used=sentTo(s,to),vs=act.alts&&act.alts.length?act.alts:[[act.pl,act.en]];
    const v=vs.find(x=>!used.has(norm(x[0]))&&!used.has(norm(x[1])));
    if(!v)return null;
    const out={...act,pl:v[0],en:v[1]};delete out.alts;
    return out;
  }
  const targetOf=a=>a&&(a.npc||a.to);
  function candidates(s,ctx){
    const f=formOf(s),rec=recovery(s,f),ans=answers(s),opens=openings(s),open=new Set(ans.map(h=>h.who));
    // a person whose question hangs gets the answer first: no new boast, plant or probing line to them before it
    // the answers come before the boasts and the endorsements (a new line of talk to somebody), after the rest of the openings (the capture, the files, the week's own news)
    const lateOpen=h=>/^okazja:(boast|endorse)/.test(h.id);
    const held=h=>h.who&&open.has(h.who)&&/^(czytanie:(want|open)|okazja:boast)/.test(h.id);
    const out=[...warnings(s),...rec.filter(h=>h.kind==='ostrzezenie'),...judges(s),...reading(s,ctx&&ctx.chatId).filter(h=>!held(h)),...reads(s),...lessons(s),...praise(s,f),...opens.filter(h=>!lateOpen(h)),...ans,...opens.filter(h=>lateOpen(h)&&!held(h)),...rec.filter(h=>h.kind!=='ostrzezenie'),...clock(s)];
    return out.map((h,i)=>({h,i})).sort((a,b)=>rank(s,a.h)-rank(s,b.h)||a.i-b.i).map(x=>x.h);
  }
  // (Among the equals a read of new lines comes before the lesson, "read it before you do anything"; a lesson of the afternoon still goes before the openings and, within its rank, before the person EGO is focused on, so a stream of lines cannot hide it for long.)
  // A lesson waits behind the day's openings until the afternoon (16:00), then it goes first, so every day teaches its one thing without starving the game; the meeting lesson goes before everything.
  function rank(s,h){const k=h.kind;return h.id==='lekcja:meeting'?-1:h.judge?0.5:k==='ostrzezenie'?0:k==='wyjscie'||k==='czytanie'||(h.lesson&&(s.minute||0)>=LESSON_AT)?1:k==='okazja'?2:3}
  // Which voice pushes: the devil for the dark game (plant, smear, hook, capture, warnings of being caught), the angel for the mask
  // (comfort, help, an offer, trust, letting a talk go). Both are It; the angel is the mask, not a conscience.
  const ANGEL_ID=/^(okazja:(help|eve|console)|ostrzezenie:(marek|trust:)|zegar:late)/;
  // The words of a "say" step in the language of the moment; the tactic they read as (TACTICS.read) outranks the id.
  const textOf=(h,s)=>{const a=h&&h.act;return a&&a.type==='say'?(lang(s)==='pl'?a.pl:a.en)||a.pl||a.en||'':''};
  const readSide=t=>{try{return t?TACTICS.read(t).side:null}catch(e){return null}};
  const WORKS_ON=/^okazja:endorse/;   // a good word about the player to a third person works on a person, it is not kindness
  function sideOf(h,s){
    if(h.side)return h.side;
    if(WORKS_ON.test(h.id||'')||/^endorse/.test(String(h.act&&h.act.subject||'')))return 'devil';
    const r=readSide(textOf(h,s));if(r)return r;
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
  // Stop a time skip before a pending chat expires and at the final meeting reminder.
  function waitCap(s){
    const L=EGO.lessons.LESSONS.find(x=>x.key==='meeting'),h=store(s);
    const due=EGO.matters.urgent(s,true);
    const limit=due?Math.max(0,due.until-nowOf(s)-10):Infinity;
    if(!s||!L||s.day!==L.day||(s.minute||0)>=L.from||(h&&h.lessons&&h.lessons.meeting!==undefined))return limit;
    return Math.min(limit,L.from-(s.minute||0));
  }
  function deadline(s,chatId){
    const m=EGO.matters.urgent(s);
    if(!m)return null;
    const [pl,en]=N(m.who),at=CLOCK.hhmm(m.until%1440),read=m.state==='unread',say=m.act.type==='say';
    const manual=m.act.type==='open'&&chatId===m.who;
    const a=read?'Przeczytaj wiadomość.':say?'Odpisz sam albo wyślij propozycję.':manual?'Wpisz odpowiedź lub wybierz „Później”.':'Otwórz rozmowę i odpisz.';
    const b=read?'Read the message.':say?'Reply yourself or send this.':manual?'Type a reply or choose Later.':'Open the chat and reply.';
    return {id:'deadline:'+m.id+':'+(manual?'manual':m.act.type),kind:read?'czytanie':'okazja',side:'angel',tone:'even',who:m.who,
      deadline:m.id,act:manual?null:m.act,pl:pl+' czeka do '+at+'. '+a,en:en+' · Reply by '+at+'. '+b};
  }
  function next(s,ctx={}){
    if(!s||!s.started||s.over||mode(s)==='off')return null;
    if(!ctx.force&&SESSION.held(s).includes('reply'))return null;
    if(!ctx.force){const d=deadline(s,ctx.chatId);if(d)return d}
    if(!ctx.force){const gh=guideHint(s);if(gh)return gh}   // one guide: on the first evening EGO leads, step by step
    const h=store(s),cd=COOLDOWN*(mode(s)==='rare'?3:1);
    const urgent=!ctx.force&&lessons(s).some(x=>x.id==='lekcja:meeting')&&!spentNow(s,{id:'lekcja:meeting'});
    if(!ctx.force&&!urgent&&h&&Number.isFinite(h.last)&&nowOf(s)-h.last<cd&&nowOf(s)>=h.last)return null;
    const foc=h&&h.focus&&h.focus.day===s.day?h.focus.npc:null;   // after a done act the same person comes first (within a rank)
    const cs=foc?candidates(s,ctx).map((c,n)=>({c,n})).sort((a,b)=>rank(s,a.c)-rank(s,b.c)||(!!b.c.lesson-!!a.c.lesson)||((a.c.who!==foc)-(b.c.who!==foc))||a.n-b.n).map(x=>x.c):candidates(s,ctx);
    for(const c of cs){
      if((shownToday(s,c.id)&&!c.lesson)||spentNow(s,c)||c.pl===lastText(s)||textTired(s,c)||paced(s,c))continue;
      const who=c.who||targetOf(c.act);
      if(who&&!c.judge&&c.kind!=='zegar'&&!/^czytaj:/.test(c.id)&&awaiting(s,who))continue;   // EGO waits for the answer to the line it sent
      const out={id:c.id,kind:c.kind,side:sideOf(c,s),tone:formOf(s).tone,pl:c.pl,en:c.en};
      for(const k of ['lesson','once','button','judge'])if(c[k])out[k]=c[k];
      let act=defaultAct(c,s);
      const to=targetOf(act);
      if(act&&to&&awaiting(s,to)&&c.kind!=='zegar'&&(act.type==='say'||act.type==='send_capture'||act.type==='capture'))continue;
      if(act&&(act.type==='say'||act.type==='send_capture'||act.type==='capture')&&to&&unseenFrom(s,to).length)continue;   // a talk with lines not read: the offer for that person is "read"
      if(act&&(act.type==='say'||act.type==='send_capture')){
        if(lockedTo(s,to)||(act.type==='say'&&to&&WORLD.endedToday(s,to)))continue;
        act=fresh(s,act);
        if(!act)continue;
      }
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
    const lt=lastText(s);if(lt===c.pl||textTired(s,c))return null;   // the same sentence at most twice a day, also when a balloon went unused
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
    if(hint.id)e.hintId=hint.id;
    if(hint.matterId)e.matterId=hint.matterId;
    if(hint.act){e.act={};for(const k of ['type','npc','to','pl','en','item','app','line'])if(hint.act[k]!==undefined)e.act[k]=hint.act[k]}
    return e;
  }
  function mark(s,hint){
    if(!s||!hint)return;
    const h=s.hints=store(s)||{};h.shown??={};
    for(const k of Object.keys(h.shown))if(h.shown[k]!==s.day)delete h.shown[k];
    h.shown[hint.id]=s.day;
    EGO.lessons.offered(s,hint);
    if(hint.judge)delete h.last;else h.last=nowOf(s);   // the sentence on how a line landed starts no cooldown: the next move follows it at once (14b item 14)
    BUS.emit(s,'hint.offered',{id:hint.id,kind:hint.kind||null},'ego');
    if(hint.once)(h.once??={})[hint.once]=s.day;
    if(hint.lesson)(h.lessonAt??={})[hint.lesson]=nowOf(s);
    if(hint.judge&&h.wait&&h.wait[hint.judge])delete h.wait[hint.judge];   // the answer was judged: the person is free for the next offer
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
  const said=(s,t)=>Object.defineProperty(t,'toString',{value:()=>SETTINGS.get('region',s)==='PL'?t.pl:t.en,enumerable:false});
  function tomorrow(s){
    if(!s||mode(s)==='off'||!heardLine(s))return null;
    const t=tomorrowLine(s);
    return t?said(s,t):null;
  }
  function tomorrowLine(s){return adviceLine(s,(s.minute||0)<=OPEN?s.day:s.day+1)}
  /* ---------------------------------------------------------------- the tally for the reckoning ("Co z tego miało EGO") */
  // state.hints.tally = {shown, done, harm}: hints shown, steps EGO ran ("Zrób to"), and how many taken steps hurt a person. Old saves may still carry a `typed` count; it is ignored.
  // `own` (kept by ego.js on player.sent): lines of a devil tactic the player typed by their own hand; saves from before lack it.
  const tally=s=>{const h=s.hints=store(s)||{};return h.tally??={shown:0,done:0,harm:0,own:0}};
  const harms=(hint,act,text)=>!!((hint&&/^okazja:(plant|remind|interview|forma:bridge|boast|endorse)/.test(hint.id||''))||(act&&(act.type==='send_capture'||(act.type==='say'&&act.subject==='files')))||readSide(text)==='devil');
  function unmark(s,hint){
    const h=store(s);if(!h||!hint||!h.shown||h.shown[hint.id]!==s.day||(h.spent&&h.spent[hint.id]&&h.spent[hint.id].day===s.day))return;
    delete h.shown[hint.id];
    // Dismissing an offer cannot undo an inspection the player completed by hand.
    if(hint.once&&h.once)delete h.once[hint.once];
    if(h.tally&&h.tally.shown>0)h.tally.shown--;
    const log=h.log||[],e=log[log.length-1];
    if(e&&!e.done_for_you&&e.hintId===hint.id&&e.pl===hint.pl&&e.en===hint.en&&e.day===s.day){log.pop();h.n=Math.max(0,(h.n||1)-1)}
  }
  // The act of the step is kept for the reply that comes later (the reply is made when it is delivered, after other steps): the last one, and the last one to each person.
  function setLast(s,hint,a,text){const h=s.hints=store(s)||{},rec={id:hint.id||'',text:text||'',type:a.type||'say',npc:a.npc||a.to||null,act:a.says||null,about:a.about||null,topic:a.topic||null,day:s.day,minute:s.minute||0};h.lastAct=rec;if(rec.npc)(h.acts??={})[rec.npc]=rec}
  // The hint's own entry in the history gets done_for_you (a hint never shown gets one of its own).
  function flagDone(s,hint,auto){
    if(!hint.pl&&!hint.en)return;
    const h=s.hints=store(s)||{},log=h.log??=[];
    let e=log.findLast(x=>!x.done_for_you&&x.day===s.day&&x.hintId===hint.id&&
      x.pl===hint.pl&&x.en===hint.en&&x.act?.type===hint.act?.type&&(!x.matterId||x.matterId===hint.matterId));
    if(!e){e=entryOf(s,hint);log.push(e);h.n=(h.n||0)+1;if(log.length>LOG_CAP)log.splice(0,log.length-LOG_CAP)}
    if(hint.matterId)e.matterId=hint.matterId;
    e.done_for_you=true;if(auto)e.auto=true;
  }
  const dayLabel=(d,L)=>`${DOW[L][((d%7)+7)%7]} ${1+d}.09`;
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
  function egoTray(s){let n=0;try{n=s?EGO.matters.openCount(s):0}catch(e){}return {badge:n,title:lang(s)==='pl'?'EGO: historia podpowiedzi':'EGO: hint history'}}
return {paced,deadline,waitCap,awaitReply,whatOf,awaiting,pendingReply,noteSaid,fresh,reads,sigOf,spend,spentNow,shownToday,candidates,sideOf,lockedTo,next,line,entryOf,mark,unmark,said,tomorrow,tomorrowLine,tally,harms,setLast,flagDone,history,unseen,markSeen,egoTray,hhmm};
})();
