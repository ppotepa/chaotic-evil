'use strict';
/* The offline driver (docs/world-model.md "Driver and hooks", step T5 of docs/llm-roadmap.md).
 * It produces exactly the operations a model would produce (WCL ops, docs/wcl.md) from the game's own rules and authored content, so the season
 * always completes without a model. A model plugs in through LLMHOOK; when a hook is unset or returns null the offline driver answers.
 * Every op, from either source, goes validate -> WORLD.applyOps (pipeline.js). Headless: no DOM at load time.
 * Globals used at call time: state, WORLD, WCL, DRIVER, PIPE, STORY, PEOPLE, NAME_FORMS, LADDER_*, TOWN, B, plainWords, specificReply, topicOf, REPLIES, REPLY_ACTS, REPLY_BANK. */

// Hooks for a model client. Each, when set, is  async (...args) => null | { ops: [acceptedOp, ...] }  where the ops come out of WCL.validate against
// WORLD.buildCtx(state, task, addressed). null means "use the offline driver". Arguments:
//   reply(state, npcId, playerText, opts)    classify(state, npcId, playerText, opts)    director(state, day, opts)
// opts: {channel:'chat'|'mail', ev, to, topic, since, ...}. A hook must never throw; PIPE treats a throw or a bad return as null.
const LLMHOOK={reply:null,classify:null,director:null,done:null};   // done(callId, {applied, dropped, via}): what the engine did with a model answer

// Ops made by the driver from authored content are trusted (see WORLD.applyOps option `trusted`): the language and unknown-name heuristics of
// WCL.validate are skipped for them, nothing else. The mark lives in a WeakSet, so a hook cannot forge it.
const TRUSTED=new WeakSet();
const trusted=op=>{TRUSTED.add(op);return op};

// The line that a reply brings from the queue keeps the id of its week row, so that everything that waits for that row (EGO's premise) finds it.
BUS.on('line.added',(e,st)=>{
  const c=st.carry,d=e.data||{};
  if(!c||d.chat!==c.npc||d.who!=='npc')return;
  const m=(st.chats[c.npc]||[]).find(x=>x.id===d.id);
  if(m){m.week=c.week;delete st.carry}
});

const OFFLINE=(()=>{
const isNpc=id=>CATALOG_DATA.NPC_IDS.includes(id);
const lang=st=>SETTINGS.get('region',st)==='PL'?0:1;
const fold=t=>plainWords(String(t||'')).replace(/[^\p{L}\p{N}\s.'_-]/gu,' ').replace(/\s+/g,' ').trim();
// pair -> the text of the game's language
const textOf=(st,pair)=>pair[lang(st)];
const sayOp=(st,npc,pair,tag)=>trusted({kind:'SAY',data:{npc,text:textOf(st,pair),pair:[pair[0],pair[1]],...(tag?{tag}:{}),mood:null}});

/* ------------------------------------------------------------------ classify */
// Names of the nine, every case form, folded: word -> id.
let NAME_INDEX=null;
function nameIndex(st){
  if(NAME_INDEX)return NAME_INDEX;
  NAME_INDEX={};
  for(const id of CATALOG_DATA.NPC_IDS){
    const forms=Object.values(NAME_FORMS[id]||{});
    forms.push(PEOPLE[id].name,PEOPLE[id].en,PEOPLE[id].nick,PEOPLE[id].usNick);
    for(const f of forms){const k=fold(f);if(k&&!(k in NAME_INDEX))NAME_INDEX[k]=id}
  }
  return NAME_INDEX;
}
// The first person a line names; only when no form of a name is there, the first other name a player may type ("mark": NAME_ALIASES).
function subjectIn(st,text){
  const idx=nameIndex(st),words=fold(text).split(' ').map(w=>w.replace(/[.']+$/,''));
  for(const word of words){const id=idx[word];if(id)return id}
  for(const word of words){if(Object.prototype.hasOwnProperty.call(NAME_ALIASES,word))return NAME_ALIASES[word]}
  return null;
}
// Every person of the nine a line names (by any form of the name), in the order of the words, without repeats.
function namesIn(st,text){
  const idx=nameIndex(st),out=[];
  for(const word of fold(text).split(' ')){const id=idx[word.replace(/[.']+$/,'')];if(id&&!out.includes(id))out.push(id)}
  return out;
}
// Fallback predicate for a capture mailed without an accusation in the words: the claim of the story episode about that person.
function claimFor(st,subject){
  const keys=Object.keys(DRIVER.claims).filter(k=>DRIVER.claims[k]&&DRIVER.claims[k].subject===subject);
  const open=keys.filter(k=>(STORY.find(e=>e.key===k)||{day:999}).day<=st.day);
  const doubted=open.filter(k=>st.choices[k]&&st.choices[k].kind==='doubt');
  const k=(doubted.length?doubted:open).at(-1)||keys[0];
  return k?{key:k,pred:DRIVER.claims[k].pred}:null;
}
// classify(state, npcId, text, opts) -> accepted ops: [CLAIM it>to subject predicate [ev]] and/or [BOAST slot "value" size] (It's self-claims), or [].
// opts: {to} who hears it (default the addressed NPC), {ev} an attached capture id, {channel}. A keyword gate, Polish and English; only catalog
// predicates; text that touches an excluded category (rumour-catalog.md#excluded) never produces a claim nor a boast.
function classify(st,npcId,text,opts={}){
  const to=opts.to||npcId;
  if(rude(st,npcId,text))return [];   // an insult or plain nonsense is never read as a claim, a rumour or a boast
  if(!to||!(isNpc(to)||CATALOG_DATA.SIDE_IDS.includes(to)))return [];
  const w=WORLD.ensure(st);
  if(w.departed[to])return [];
  const raw=String(text||'');
  if(WCL.excludedContent(raw,null))return [];
  const c=claimOp(st,w,npcId,to,raw,opts);
  return PIPE.admit(st,'classify',npcId,[c,...(to===npcId?boastRaw(st,npcId,raw):[])].filter(Boolean));
}
// The legend (game-model 8.3a): the reader's self-claims of It as BOAST ops for the addressed person (one of the nine).
function boastRaw(st,npcId,text){
  if(!isNpc(npcId))return [];
  return WORLD.readBoast(text,SETTINGS.get('region',st)==='PL'?'pl':'en').map(b=>({kind:'BOAST',data:{to:npcId,slot:b.slot,value:b.value,size:b.size,claim:b.claim}}));
}
function boastOps(st,npcId,text){const ops=boastRaw(st,npcId,text);return ops.length?PIPE.admit(st,'classify',npcId,ops):[]}
function claimOp(st,w,npcId,to,raw,opts){
  const f=fold(raw);
  let pred=null;
  for(const [p,re] of DRIVER.words)if(re.test(f)){pred=p;break}
  const cap=opts.ev&&w.caps[opts.ev]?w.caps[opts.ev]:null;
  let subject=subjectIn(st,raw);
  if(!subject&&DRIVER.secondPerson.test(f)&&isNpc(npcId))subject=npcId;
  if(!subject&&cap&&cap.npc)subject=cap.npc;
  if(!subject||subject==='it')return null;
  if(!pred){
    if(!cap||cap.npc!==subject)return null;
    const c=claimFor(st,subject);
    pred=c?c.pred:'evasive';
  }
  const ev=cap&&cap.npc===subject?cap.id:null;
  return {kind:'CLAIM',data:{from:'it',to,subject,predicate:pred,ev,frame:null}};
}

/* ------------------------------------------------------------------ rudeness */
// An insult or plain nonsense (docs/director-review.md section 7, rule 4). rude(state, npcId, text) -> 'insult' | 'nonsense' | null.
// An insult word counts when it is aimed at the person (second person, a vulgar word, or no other name in the line); a line like
// "Marek to idiota" said about someone else is still a rumour. Nonsense: only symbols, key mashing, runs of one letter, words without a vowel.
const INSULT=/\b(?:idiot\w*|glup\w*|kretyn\w*|debil\w*|duren|cham\w*|palant\w*|dupek|dupku|dupa|frajer\w*|smiec\w*|szmat\w*|swin\w*|zasrany|zamknij sie|odwal sie|spadaj|spieprzaj|wypad|nienawidze cie|stupid|dumb|moron\w*|loser|jerk|asshole|bastard|shut up|screw you|piss off|get lost|go away|hate you|creep)\b/;
const VULGAR=/(?:chuj|pierdol|jeb[aeiu]|kurw|spierdal|fuck|shit|bitch)/;
const GIB_OK=new Set(['lol','xd','xdd','brb','wtf','mhm','hmm','hm','pls','sms','www','tfu','pft','pst','psst','brr','tss','cyt','mgr','dr','pkp','pkt','gg','pc','cd','tv','dvd','usb','ram','irc','gg']);
const gibberish=t=>{
  if(GIB_OK.has(t)||/^\d+$/.test(t))return false;
  if(/(.)\1{2,}/.test(t))return true;                                   // aaaa, hhhhh
  if(/(?:asdf|sdfg|dfgh|fghj|ghjk|hjkl|qwer|wert|erty|rtyu|tyui|yuio|uiop|zxcv|xcvb|cvbn|vbnm|qaz|wsx)/.test(t))return true;
  return t.length>=4&&!/[aeiouy]/.test(t);                              // no vowel at all
};
function nonsense(raw){
  const f=fold(raw);
  if(!f)return /\S{3,}|\?{2,}|!{2,}/.test(String(raw).trim());          // only symbols: "???", "...", "!!!"
  const tokens=f.split(' ').filter(Boolean);
  return tokens.length>0&&tokens.every(gibberish);
}
function rude(st,npcId,text){
  const raw=String(text||'');
  if(!raw.trim())return null;
  const f=fold(raw);
  if(VULGAR.test(f)&&(DRIVER.secondPerson.test(f)||!subjectIn(st,raw)))return 'insult';
  if(INSULT.test(f)){
    const subj=subjectIn(st,raw);
    if(DRIVER.secondPerson.test(f)||!subj||subj===npcId)return 'insult';
  }
  return nonsense(raw)?'nonsense':null;
}
// The short closing line of a person in their own style. [pl, en]; the casual five type without diacritics (LADDER_CASUAL).
const RUDE_LINES={
  adam:[['dobra, koniec. nie bede tego sluchal','ok, that is it. i am not listening to this']],
  marta:[['Tak się ze mną nie rozmawia. Wrócimy do tego, gdy ochłoniesz.','That is not how you talk to me. We will come back to it when you have cooled off.']],
  robert:[['no to sie nagadalismy. nara','well, that is that. bye']],
  ania:[['Nie chcę tak rozmawiać. Pa.','I do not want to talk like this. Bye.']],
  piotr:[['nie ma po co. na razie','no point. later']],
  kasia:[['Dziękuję, na dziś wystarczy.','Thank you, that is enough for today.']],
  tomek:[['ok, spadam. odezwij sie, jak ci przejdzie','ok, i am out. write when you have calmed down']],
  ewa:[['Proszę nie pisać do mnie w ten sposób. Dobranoc.','Please do not write to me like that. Good night.']]
};
const RUDE_NONSENSE={casual:[['nie kumam, co piszesz. odezwij sie jak cos wymyslisz','i do not get what you are writing. write when you have something']],
  formal:[['Nie rozumiem, co piszesz. Wróć, gdy będziesz miał coś do powiedzenia.','I do not understand what you are writing. Come back when you have something to say.']]};
RUDE_LINES.jacek=[['nie bede tego czytac. do jutra','i will not read this. until tomorrow']];
function rudeReply(st,npcId,kind){
  const casual=LADDER_CASUAL.has(npcId);
  const pair=kind==='nonsense'?RUDE_NONSENSE[casual?'casual':'formal'][0]:(RUDE_LINES[npcId]||RUDE_LINES.marta)[0];
  return [sayOp(st,npcId,pair,'rude')];
}

/* ------------------------------------------------------------------ reply */
// One last-resort deflection (the closing lines are REPLY_BANK.BYE). The rest of the offline voice is REPLY_BANK (game/replies/bank.js).
const BANK={
  deflect:[['moze pogadamy o czyms innym','maybe let’s talk about something else'],['nie wiem do czego zmierzasz','not sure where you’re going with this'],['hmm, nie teraz','hmm, not now']],
};
const doneToday=(st,npc,type)=>WORLD.ensure(st).log.some(e=>e.type===type&&e.npc===npc&&e.day===st.day);
// planned(state, npc, text, opts) -> the reply ops the engine's plan asks for. The plan decides the outcome (bye, agree, give a part, deflect,
// shut, or an open answer); what the player's line does (REPLY_ACTS) decides the words: an agreement answers only a proposal or a request, a
// boast is never agreed with, a question gets the person's own data. Every line is chosen by REPLIES and is not repeated within a day.
const NO_GIVE=new Set(['greeting','thanks','accusation','answer']);
// An answer to a question that is not about a third person's story is never doubted or shut out: the stance tables are for a check of a story.
const STANCE_ASK=new Set(['check']);
function planned(st,npcId,text,opts){
  const plan=WORLD.planOf(st,npcId),li=lang(st);
  if(plan.exit==='now'||(plan.stance==='shut'&&plan.exit==='soon')){
    const reason=plan.stance==='shut'?'offended':plan.steps<=0?'bored':'busy';
    return [sayOp(st,npcId,REPLY_BANK.BYE[REPLY_BANK.reg(npcId)][reason]),{kind:'END',data:{npc:npcId,reason}}];
  }
  const cls=REPLIES.act(st,npcId,text,opts),W=REPLY_BANK.WANT[npcId]||{acc:plan.want,en:plan.want};
  const want=[W.acc,W.en];
  const say=o=>sayOp(st,npcId,REPLIES.line(st,npcId,cls,o)||BANK.deflect[0]);
  if(plan.concede==='yes'&&(cls.act==='proposal'||cls.act==='favour'||cls.act==='offer')&&!doneToday(st,npcId,'agree'))
    return [say('yes'),{kind:'AGREE',data:{npc:npcId,what:['rozwazy propozycje: '+want[0],'will consider the offer: '+want[1]][li]}}];
  if(plan.concede!=='none'&&!NO_GIVE.has(cls.act)&&!doneToday(st,npcId,'give'))
    return [say('part'),{kind:'GIVE',data:{npc:npcId,item:'fact',what:['teraz liczy sie: '+want[0],'what matters now: '+want[1]][li]}}];
  if((plan.stance==='shut'||plan.stance==='deflect')&&(cls.act!=='answer'||STANCE_ASK.has(cls.ask)))return [say(plan.stance)];
  // an open answer: the scripted keyword answers that are specific come first (peer topics, the name, games, files, dues, the drive, the forum, photos)
  if(!['greeting','thanks','comfort','accusation','answer'].includes(cls.act)){
    const sp=specificReply(npcId,text,opts.topic,cls);
    if(sp&&!REPLIES.saidToday(st,npcId,sp))return [sayOp(st,npcId,sp)];
  }
  // what the person says after "I am here, go on" may be a line of theirs that waited in the queue: it is said now and leaves the queue
  const pair=REPLIES.line(st,npcId,cls,'open')||BANK.deflect[0];
  if(pair.takes){st.queue=(st.queue||[]).filter(e=>e.id!==pair.takes);st.carry={npc:npcId,week:pair.takes}}
  return [sayOp(st,npcId,pair)];
}
// reply(state, npcId, text, opts) -> accepted ops: [SAY (+ MEM / IMG / SUSPECT)].
// The words are the existing scripted ones (freeReply and the Overmind relays); a cropped capture the NPC owns gets the authored "busted" line.
// opts: {topic} (Overmind topic of the message), {claims} (the CLAIM ops that were applied for this message), {busted:{subject}} .
function reply(st,npcId,text,opts={}){
  const ops=[];
  if(!isNpc(npcId))return [];
  if(opts.busted){
    const subject=opts.busted.subject||npcId,key=PIPE.topicKey(st,subject);
    const line=PIPE.fillLine('busted',{subject,stage:0,key},npcId,npcId);
    if(line){
      ops.push(sayOp(st,npcId,line,'busted'));
      ops.push({kind:'SUSPECT',data:{npc:npcId,delta:1}});
      ops.push({kind:'IMG',data:{npc:npcId,dim:'usefulness',delta:-2}});
    }
  }else ops.push(...planned(st,npcId,String(text||''),opts));
  for(const c of opts.claims||[]){
    const d=c.data;
    if(d.to===npcId)ops.push({kind:'MEM',data:{npc:npcId,text:('It said '+d.subject+' is '+d.predicate+(d.ev?' (shown a capture)':'')+'.').slice(0,240)}});
  }
  // A kind word to someone who has been hurt earns a little trust (docs/it-image.md, WHITE KNIGHT!).
  const w=WORLD.ensure(st);
  if(w.marks[npcId]&&WORLD.CONSOLE_RE.test(String(text||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ł/g,'l').replace(/’/g,"'")))
    ops.push({kind:'IMG',data:{npc:npcId,dim:'trust',delta:4}});
  return PIPE.admit(st,'reply',npcId,lateOps(st,npcId,ops));
}
// An answer after the fact (docs/game-model.md 7.9, WORLD.lateOf): the person's remark goes in front of the reply, once; the image gains of the reply
// are halved (toward zero); for a passed deadline WORLD.lateSettle also takes back what the late boasts earned.
const joinLate=(a,b)=>!b?a:(/[.!?]$/.test(a)?a+' ':a+'. ')+b;
function lateOps(st,npcId,ops){
  const r=WORLD.lateOf(st,npcId);
  if(!r.stale)return ops;
  const say=ops.find(o=>o.kind==='SAY'&&Array.isArray(o.data.pair));
  if(say){
    const rm=REPLIES.late(st,npcId,r.kind),p=say.data.pair;
    say.data.pair=[joinLate(rm[0],p[0]),joinLate(rm[1],p[1])];say.data.text=textOf(st,say.data.pair);
  }
  WORLD.lateSettle(st,npcId,r);
  return ops.flatMap(o=>{
    if(o.kind!=='IMG'||!(o.data.delta>0))return [o];
    const d=Math.trunc(o.data.delta/2);
    return d?[{...o,data:{...o.data,delta:d}}]:[];
  });
}

/* ------------------------------------------------------------------ director */
const NPCS=CATALOG_DATA.NPC_IDS;
// The hop of the day for every open thread: the holder with the most confidence tells a neighbour, preferring the people who can touch the
// domains the label feeds (the circles of data-catalog.js), then a seeded roll. Only hops that WORLD.hopCheck allows.
function spreadOps(st,day){
  const w=WORLD.ensure(st),ops=[];
  for(const t of WORLD.threads(st)){
    const cat=CATALOG_DATA.CATALOG[t.predicate],circle=new Set(cat.domains.flatMap(d=>CATALOG_DATA.DOMAIN_CIRCLE[d].circle));
    const holders=w.beliefs.filter(b=>b.subject===t.subject&&b.pred===t.predicate&&b.c>=WORLD.TH.minHopConf&&!w.departed[b.holder])
      .sort((x,y)=>y.c-x.c||(x.holder<y.holder?-1:1));
    let pick=null;
    for(const h of holders){
      const cands=WORLD.neighbours(h.holder).filter(n=>!w.departed[n]&&!w.beliefs.some(b=>b.holder===n&&b.subject===t.subject&&b.pred===t.predicate)&&WORLD.hopCheck(st,t.subject,t.predicate,h.holder,n,day).ok)
        .map(n=>({n,score:(circle.has(n)?3:0)-(n===t.subject?1:0),r:WORLD.roll(st,day,t.subject,t.predicate,h.holder,n,'director')}))
        .sort((x,y)=>y.score-x.score||x.r-y.r);
      if(cands.length){pick={from:h.holder,to:cands[0].n};break}
    }
    if(pick)ops.push({kind:'SPREAD',data:{subject:t.subject,predicate:t.predicate,from:pick.from,to:pick.to}});
  }
  return PIPE.admit(st,'director',null,ops);
}

// Traces of what the engine did: the log entries from index `since` (life, reversal, departure) dressed in the authored lines of the old ladder.
function traceOps(st,since){
  const w=WORLD.ensure(st),ops=[],left={...DRIVER.budget},seenCut=new Set();
  const earlier=w.log.slice(0,since);
  for(const e of earlier)if(e.type==='life'&&DRIVER.trace.some(r=>r.cut&&r.domain===e.domain&&r.stage===e.stage))seenCut.add(e.npc);
  for(const e of w.log.slice(since)){
    if(e.type==='life'){
      const rule=DRIVER.trace.find(r=>r.domain===e.domain&&r.stage===e.stage);
      if(!rule)continue;
      if(rule.cut){if(seenCut.has(e.npc))continue;seenCut.add(e.npc)}
      const th={subject:e.npc,stage:e.stage,key:PIPE.topicKey(st,e.npc)};
      if(rule.via==='say'&&left.say>0){
        const from=PIPE.speaker(st,rule.who,e.npc,e.why);
        const line=from&&PIPE.fillLine(rule.kind,th,from,from);
        if(line){left.say--;ops.push(sayOp(st,from,line,rule.kind))}
      }else if(rule.via==='mail'&&left.mail>0){
        const m=PIPE.mailLine(st,rule.kind,th,e.why);
        if(m){left.mail--;ops.push(m)}
      }else if(rule.via==='post'&&left.post>=2){
        const forum=PIPE.postLine(st,'forum',LADDER_STREET.forum,th,e.why),paper=PIPE.postLine(st,'paper',LADDER_STREET.paper,th,e.why);
        if(forum&&paper){left.post-=2;ops.push(forum,paper)}
      }
    }else if(e.type==='reversal'&&e.domains&&e.domains.length){
      const th={subject:e.npc,stage:3,key:PIPE.topicKey(st,e.npc)},line=left.say>0&&PIPE.fillLine('reversal',th,e.npc,e.npc);
      if(line){left.say--;ops.push(sayOp(st,e.npc,line,'reversal'))}
    }else if(e.type==='departure'){
      const why=[...w.log].reverse().find(x=>x.type==='life'&&x.npc===e.npc);
      const th={subject:e.npc,stage:4,key:PIPE.topicKey(st,e.npc)},line=PIPE.fillLine('ruined',th,e.npc,e.npc);
      if(line){left.say--;ops.push(sayOp(st,e.npc,line,'ruined'))}
      if(left.post>0&&why){const p=PIPE.postLine(st,'forum',LADDER_STREET.ruinedForum,th,why.why);if(p){left.post--;ops.push(p)}}
    }
  }
  return PIPE.admit(st,'director',null,ops);
}

// director(state, day, opts) -> accepted ops for the day: SPREAD hops, then the traces of what the day's tick changed (opts.since = log index
// from which to dress). LIFE is not proposed: WORLD.dayTick advances the domains itself (the engine side of the same rules).
function director(st,day,opts={}){
  const since=opts.since??WORLD.ensure(st).log.length;
  return [...spreadOps(st,day),...traceOps(st,since)];
}

// The epilogue of the finale: one line per departed NPC, from a friend who is still around, or a letter from the club.
function epilogue(st){
  const w=WORLD.ensure(st),gone=Object.keys(w.departed).sort((a,b)=>w.departed[a].day-w.departed[b].day||(a<b?-1:1)),ops=[];
  gone.forEach((id,i)=>{
    const line=ladderFill(LADDER_EPILOGUE[i%LADDER_EPILOGUE.length],{n:id,key:''}),from=['marta','jacek','ewa'].find(x=>!gone.includes(x));
    if(from)ops.push(sayOp(st,from,line,'epilogue'));
    else ops.push(trusted({kind:'MAIL',data:{sender:'org',subject:textOf(st,B('Piksel','Pixel')),body:textOf(st,line),pair:{s:B('Piksel','Pixel'),b:line}}}));
  });
  return ops;
}
return {rude,rudeReply,classify,boastOps,reply,director,epilogue,spreadOps,traceOps,sayOp,subjectIn,namesIn,claimFor,BANK,planned};
})();
