'use strict';
/* The pipeline (docs/world-model.md "Driver and hooks"): the one path every consequence takes, whoever proposed it.
 *
 *   proposed ops (offline driver or model hook) -> admit (WCL.validate against WORLD.buildCtx) -> apply (WORLD.applyOps, engine re-checks) -> ego queue
 *
 * A model's ops arrive already validated by its caller; apply still hands them to WORLD.applyOps one by one, which re-checks every rule against the
 * live state. The driver's authored ops (OFFLINE, marked in TRUSTED) skip only the WCL text heuristics, never an engine rule.
 * Operates on the game state (global `state` by default). Headless: no DOM at load time, the UI is reached only through ego().
 * The day: PIPE.applyDay(state) (sync, offline) or PIPE.dayAsync(state) (awaits LLMHOOK.director). */
const PIPE=(()=>{
const NPCS=CATALOG_DATA.NPC_IDS;
// A model that was asked and gave no usable reply: the tray's model icon and the dev panel listen (data: {chat, task, code}).
BUS.declare('model.failed');
const isThen=v=>v&&typeof v.then==='function';   // a hook may answer at once or with a promise
const seq=(v,fn)=>isThen(v)?v.then(fn):fn(v);

/* ------------------------------------------------------------------ admit: ops -> accepted ops */
const q=s=>'"'+String(s).replace(/"/g,'\\"').replace(/[\r\n]+/g,' ')+'"';
function wclLine(op){
  const d=op.data||{};
  switch(op.kind){
    case 'CLAIM':return 'CLAIM '+d.from+'>'+d.to+' '+d.subject+' '+d.predicate+(d.ev?' ev:'+d.ev:'')+(d.frame?' frame:'+q(d.frame):'');
    case 'SPREAD':return 'SPREAD '+d.subject+' '+d.predicate+' '+d.from+'>'+d.to;
    case 'LIFE':return 'LIFE '+d.npc+' '+d.domain+':'+d.stage+' why:'+d.why;
    case 'SUSPECT':return 'SUSPECT '+d.npc+' it '+d.delta;
    case 'IMG':return 'IMG '+d.npc+'>it '+d.dim+' '+d.delta;
    case 'EXPOSE':return 'EXPOSE '+d.npc+' '+d.cap+' original:'+d.original;
    case 'MEM':return 'MEM '+d.npc+' '+q(d.text);
    case 'SAY':return 'SAY '+d.npc+' '+q(d.text)+(d.mood?' mood:'+d.mood:'');
    case 'POST':return 'POST '+d.channel+' '+q(d.title)+' '+q(d.body)+' re:'+d.subject+':'+d.predicate;
    case 'MAIL':return 'MAIL '+d.sender+' '+q(d.subject)+' '+q(d.body);
    case 'AGREE':return 'AGREE '+d.npc+' '+q(d.what);
    case 'GIVE':return 'GIVE '+d.npc+' '+d.item+' '+q(d.what);
    case 'PROMISE':return 'PROMISE '+d.npc+' '+q(d.what)+' day:'+d.day;
    case 'END':return 'END '+d.npc+' '+d.reason;
    case 'BOAST':return 'BOAST '+d.slot+' '+q(d.value)+' '+d.size+(d.claim?' claim:'+q(d.claim):'');
    default:return 'NONE';
  }
}
const rejected=[];
// admit(state, task, addressed, ops) -> accepted ops in order. Trusted ops pass; the others are written as WCL and validated for real.
function admit(st,task,addressed,ops){
  const out=new Array(ops.length),lines=[],idx=[];
  ops.forEach((op,i)=>{if(TRUSTED.has(op))out[i]=op;else{lines.push(wclLine(op));idx.push(i)}});
  if(lines.length){
    const res=WCL.validate(lines.join('\n'),WORLD.buildCtx(st,task,addressed));
    for(const r of res.rejected)rejected.push({day:st.day,task,raw:r.raw,reason:r.reason,detail:r.detail});
    for(const a of res.accepted)out[idx[a.line-1]]={kind:a.kind,data:a.data};
  }
  return out.filter(Boolean);
}

/* ------------------------------------------------------------------ apply */
let rec=null;
const TEXT_KEYS={SAY:['text','pair','tag'],MAIL:['subject','body','pair'],POST:['title','body','pair'],MEM:['text'],AGREE:['what'],GIVE:['what'],PROMISE:['what']};
const strip=(kind,d)=>{const o={...d};for(const k of TEXT_KEYS[kind]||[])delete o[k];return o};
const lastSubject=(st,since)=>{const l=[...WORLD.ensure(st).log.slice(since)].reverse().find(e=>['life','reversal','departure'].includes(e.type));return l&&l.npc};
// The institution that writes in a MAIL of the day: the one of the person the day's last event was about (the club when there is none).
const orgFor=(st,since)=>LADDER_ORG[lastSubject(st,since)]||'club';
function pushEgo(w,label){if(!w.ego.includes(label))w.ego.push(label);if(w.ego.length>40)w.ego.splice(0,w.ego.length-40)}
// EGO from what the log says since index `from`: a found manipulation, a thread turned back, a first talk in the club; plus the styles of it-image.md.
function postStep(st,from,to){
  const w=WORLD.ensure(st);
  for(const e of w.log.slice(from,to)){
    if(e.type==='exposed')pushEgo(w,e.strike?'STRIKE!':'BUSTED!');
    else if(e.type==='strike'&&!w.ego.includes('STRIKE!'))pushEgo(w,'STRIKE!');   // the first move that would expose It: a visible strike, not the end
    else if(e.type==='reversal'&&e.domains&&e.domains.length)pushEgo(w,'BACKFIRE!');
    else if(e.type==='life'){
      const rule=DRIVER.trace.find(r=>r.domain===e.domain&&r.stage===e.stage&&r.ego);
      if(rule&&!w.egoDone.includes(rule.ego)){w.egoDone.push(rule.ego);pushEgo(w,rule.ego)}
    }
  }
  WORLD.earnEgo(st);
}
// apply(state, ops, {task, addressed, org, since, day}) -> {applied, dropped}. One op at a time through WORLD.applyOps.
function apply(st,ops,o={}){
  const w=WORLD.ensure(st),day=o.day??st.day,n0=w.log.length,res={applied:[],dropped:[]};
  const org=o.org||orgFor(st,o.since??n0);
  for(const op of ops||[]){
    if(!op||typeof op.kind!=='string')continue;
    const r=WORLD.applyOps(st,[{kind:op.kind,data:op.data}],{day,addressed:o.addressed,org,trusted:TRUSTED.has(op),sayAs:o.sayAs});
    res.applied.push(...r.applied);res.dropped.push(...r.dropped);
    if(rec)rec.push({day,task:o.task||null,op:op.kind,data:strip(op.kind,op.data||{}),ok:r.applied.length>0,...(r.dropped[0]?{reason:r.dropped[0].reason}:{})});
  }
  postStep(st,n0);
  return res;
}

/* ------------------------------------------------------------------ authored lines (the old ladder's content, re-keyed to domains) */
function topicKey(st,subject){
  const keys=Object.keys(DRIVER.claims).filter(k=>DRIVER.claims[k]&&DRIVER.claims[k].subject===subject&&st.choices[k]&&st.choices[k].kind==='doubt');
  const k=keys.at(-1);
  return k&&LADDER_TOPIC[k]?k:'matter';
}
// Holders of a belief about `subject` who are among the nine and still in town, strongest first (the people who "know").
function knowers(st,subject,why){
  const w=WORLD.ensure(st);
  return [...new Set(w.beliefs.filter(b=>b.subject===subject&&b.holder!==subject&&NPCS.includes(b.holder)&&!w.departed[b.holder]&&b.c>=WORLD.TH.minHopConf)
    .sort((x,y)=>(y.pred===why)-(x.pred===why)||y.c-x.c||(x.holder<y.holder?-1:1)).map(b=>b.holder))];
}
function speaker(st,who,subject,why){
  if(who==='subject')return subject;
  const k=knowers(st,subject,why);
  const fallback=()=>WORLD.neighbours(subject).filter(n=>NPCS.includes(n)&&!WORLD.ensure(st).departed[n]).sort()[0]||null;
  if(who==='knower2')return k[1]||k[0]||fallback();
  if(who==='place')return k.find(x=>LADDER_PLACE.has(x))||k[0]||fallback();
  return k[0]||fallback();
}
// An authored chat line of the ladder for `th` ({subject, stage, key}) spoken by `from`; casual speakers type without diacritics.
function fillLine(kind,th,from){
  const list=LADDER_LINES[kind];
  if(!list||!list.length||!state.contacts[from])return null;
  const spread=WORLD.ensure(state).log.some(e=>e.type==='spread'&&e.subject===th.subject);   // a story going round is told only when the world recorded that it spread
  let line=ladderFill(ladderPick(list,th,from,{spread}),{n:th.subject,k:from,key:th.key});
  if(LADDER_CASUAL.has(from))line=B(REPLIES.casual(line[0]),line[1]);
  return line;
}
function mailLine(st,kind,th,why){
  const list=LADDER_MAIL[kind];
  if(!list||!list.length)return null;
  const e=ladderPick(list,th,th.subject),k=knowers(st,th.subject,why).at(-1)||th.subject,ctx={n:th.subject,k,key:th.key};
  const s=ladderFill(e.s,ctx),b=ladderFill(e.b,ctx),lang=SETTINGS.get('region',st)==='PL'?0:1;
  return trusted({kind:'MAIL',data:{sender:e.from==='street'?'street':'org',subject:s[lang],body:b[lang],pair:{s,b}}});
}
function postLine(st,channel,list,th,why){
  if(!list||!list.length)return null;
  const threads=WORLD.threads(st),t=threads.find(x=>x.subject===th.subject&&x.predicate===why)||threads.find(x=>x.subject===th.subject);
  if(!t)return null;
  const e=ladderPick(list,th,th.subject),ctx={n:th.subject,key:th.key},tt=ladderFill(e.t,ctx),pp=ladderFill(e.p,ctx),lang=SETTINGS.get('region',st)==='PL'?0:1;
  return trusted({kind:'POST',data:{channel,title:tt[lang],body:pp[lang],subject:th.subject,predicate:t.predicate,pair:{t:tt,p:pp}}});
}

/* ------------------------------------------------------------------ the day */
// Presentation that follows from the world, never from text: status and the buddy's description line.
function syncTraces(st){
  const w=WORLD.ensure(st);
  for(const id of NPCS){
    const c=st.contacts[id];if(!c)continue;
    const dom=w.domains[id],pick=list=>list[(NPCS.indexOf(id)+(w.departed[id]?w.departed[id].day:0))%list.length];
    if(w.departed[id]){
      WORLD.setContactStatus(st,id,'offline','trace');
      if(c.descKind!=='ruined'){c.desc=[...pick(LADDER_DESC.ruined)];c.descKind='ruined'}
    }else if(dom.work>=3||dom.friends>=3){
      WORLD.setContactStatus(st,id,'away','trace');
      if(!c.desc){c.desc=[...pick(LADDER_DESC.cutoff)];c.descKind='cutoff'}
    }
  }
}
// The engine's half of the day: decay, domain moves, reversals, departures (WORLD.dayTick, via catchUp so a skipped day is never lost).
function tickDay(st){
  const w=WORLD.ensure(st),n0=w.log.length;
  WORLD.catchUp(st,st.day);
  postStep(st,n0);
  return n0;
}
function finishDay(st){syncTraces(st)}
// applyDay(state) -> {applied, dropped}: the tick, the offline director's hops and traces, then the presentation. Synchronous, offline only.
function applyDay(st=state){
  const n0=tickDay(st);
  const r=apply(st,OFFLINE.director(st,st.day,{since:n0}),{task:'director',since:n0});
  finishDay(st);
  return r;
}
// The same day, but LLMHOOK.director gets the call first (null, a throw or a malformed answer fall back to the offline driver).
async function dayAsync(st=state){
  const n0=tickDay(st);
  let ops=null,callId=null;
  if(LLMHOOK.director){try{const r=await LLMHOOK.director(st,st.day,{since:n0});if(r&&Array.isArray(r.ops)){ops=r.ops;callId=r.callId}}catch{}}
  let r=ops?apply(st,ops,{task:'director',since:n0}):null;
  if(ops)report(callId,{...r,via:'model'});
  // A model answer with no op, or none the engine kept, leaves the town still: the rules director acts that night instead.
  if(!r||!r.applied.length){
    const off=apply(st,OFFLINE.director(st,st.day,{since:n0}),{task:'director',since:n0});
    r=r?{applied:[...r.applied,...off.applied],dropped:[...r.dropped,...off.dropped]}:off;
  }
  finishDay(st);
  return r;
}
// Dresses what the engine just did outside a day (a defence from a choice): the offline traces of log entries from index `since`.
function dress(st,since){return apply(st,OFFLINE.traceOps(st,since),{task:'director',since})}

// Tells the model client what the engine did with a model answer (the dataset label). Optional hook; never throws.
// optional: the model client sets LLMHOOK.done, a headless game has none
function report(callId,res){if(callId&&typeof LLMHOOK.done==='function'){try{LLMHOOK.done(callId,res)}catch{}}}

/* ------------------------------------------------------------------ player input */
// Friday's first disclosure belongs to the scheduled Marek line. Check at delivery,
// including a prepared reply that crossed the story event while in flight.
function conflictsWithOpener(st,ops){
  const c=st.chats.adam||[];
  if(!c.some(m=>m.week==='d0_adam_hi'))return false;
  const told=c.some(m=>m.who==='npc'&&/^w0_\d+_adam$/.test(m.week||''));
  return ops.some(o=>{
    if(o.kind!=='SAY'||o.data?.npc!=='adam')return false;
    const line=String(o.data.text||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l');
    const job=/\b(?:wywalili|zwolnili|wyrzucili|stracilem (?:robote|prace)|wylecialem|fired|sacked|laid off|let (?:me )?go|lost my job)\b/.test(line);
    if(told)return job&&/\b(?:dzis|dzisiaj|w piatek|today|this morning|friday)\b/.test(line);
    return job||/\b(?:plik\w* (?:firm\w*|z firmy)|firmow\w* plik\w*|company files|files from work)\b/.test(line);
  });
}

// turn(state, 'classify'|'reply', npcId, text, opts) -> {ops, applied, dropped, via} or a Promise of it when a hook is set for the task.
// opts.offline = true ignores the hooks. A hook answer null / throwing / malformed means the offline driver answers.
function turn(st,task,npcId,text,opts={}){
  // opts.answer: the hook's answer fetched earlier (PRESENCE asks the model when the person notices the message); null means offline.
  // A person who ended the talk (END) does not answer again today.
  // Rudeness first (an insult or nonsense): never a claim, never answered by the model; the person closes the talk with one line and trust drops.
  // Every line of the player (by hand or by EGO) is classified here: what it promises is noted (game/world/pledges.js).
  if(task==='classify'&&!opts.pledgeNoted&&NPCS.includes(npcId)){
    const sent=opts.channel==='chat'&&opts.source&&(st.chats[npcId]||[]).findLast(m=>m.id===opts.source&&m.who==='it');
    WORLD.notePledge(st,npcId,{text,matterId:sent?.matterId??null});
  }
  if((task==='classify'||task==='reply')&&NPCS.includes(npcId)){
    const kind=OFFLINE.rude(st,npcId,text);
    if(kind){
      const w=WORLD.ensure(st),first=w.closed[npcId]!==st.day;
      if(first)WORLD.rudeAct(st,npcId,kind);
      if(task==='classify')return {ops:[],applied:[],dropped:[],via:'rude'};
      if(WORLD.endedToday(st,npcId))return {ops:[],applied:[],dropped:[],via:'ended'};
      const r=apply(st,OFFLINE.rudeReply(st,npcId,kind),{task,addressed:npcId});
      w.ended[npcId]=st.day;
      return {ops:[],applied:r.applied,dropped:r.dropped,via:'rude'};
    }
  }
  if(task==='reply'&&WORLD.endedToday(st,npcId))return {ops:[],applied:[],dropped:[],via:'ended'};
  const hook=!opts.offline&&('answer' in opts?()=>opts.answer:LLMHOOK[task]),lang=SETTINGS.get('region',st)==='PL'?0:1;
  const offline=()=>task==='classify'?OFFLINE.classify(st,npcId,text,opts):OFFLINE.reply(st,npcId,text,opts);
  const OUT=['AGREE','GIVE','PROMISE','END'];
  // Who wrote the reply: the model (reply.model) or the canned bank (reply.bank). A model that failed never lets the bank speak: the person sends
  // a short neutral line that agrees to nothing (reply.fallback), the failure is counted and announced (model.failed).
  const modelOn=!opts.offline&&!!LLMHOOK.reply;
  const failReply=code=>{
    st.modelFails=(st.modelFails||0)+1;
    BUS.emit(st,'model.failed',{chat:npcId,task,code,n:st.modelFails},'pipeline');
    const ops=[OFFLINE.sayOp(st,npcId,REPLIES.neutral(st,npcId))];
    const res=apply(st,ops,{task,addressed:npcId,sayAs:'reply.fallback'});
    return {ops,applied:res.applied,dropped:res.dropped,via:'fallback',failed:code};
  };
  const done=(ops,via)=>{
    if(task==='reply'&&via==='model'&&npcId==='adam'&&st.day===0&&opts.channel!=='mail'&&conflictsWithOpener(st,ops)){
      // Discard dependent memory and rewards with the contradictory text. An allowed END still stands.
      const keep=ops.filter(o=>o.kind==='END'),dropped=ops.filter(o=>o.kind!=='END').map(o=>({op:o.kind,reason:'story_order'}));
      const safe=[OFFLINE.sayOp(st,npcId,REPLIES.neutral(st,npcId)),...keep];
      const res=apply(st,safe,{task,addressed:npcId,sayAs:'reply.fallback'});
      return {ops:[...ops.filter(o=>o.kind!=='END'),...safe],applied:res.applied,dropped:[...dropped,...res.dropped],via:'fallback'};
    }
    // A model reply to a late answer pays like the bank's (lateOf is read before the line exists, so the mark "said" has not changed it): gains halved, deadline boasts void.
    if(task==='reply'&&via==='model'&&NPCS.includes(npcId))ops=WORLD.lateSettle(st,npcId,WORLD.lateOf(st,npcId),ops);
    ops=[...ops.filter(o=>!OUT.includes(o.kind)),...ops.filter(o=>OUT.includes(o.kind))];   // the line first, then what it settles
    let res=apply(st,ops,{task,addressed:npcId,sayAs:via==='model'?'reply.model':'reply.bank'});
    // It always inflates its past (game-model 8.3a): when the model read no boast, the offline reader's BOAST ops still count.
    if(task==='classify'&&via==='model'&&!res.applied.some(a=>a.op==='BOAST')){const extra=OFFLINE.boastOps(st,npcId,text);if(extra.length){const r2=apply(st,extra,{task,addressed:npcId});res={applied:[...res.applied,...r2.applied],dropped:[...res.dropped,...r2.dropped]};ops=[...ops,...extra]}}
    // A model answer with no line that was applied is a failed answer: no canned line follows a model line, the neutral one stands in.
    if(task==='reply'&&via==='model'&&!res.applied.some(a=>a.op==='SAY')){const f=failReply('no_line');return {...f,ops:[...ops,...f.ops],applied:[...res.applied,...f.applied],dropped:[...res.dropped,...f.dropped]}}
    return {ops,applied:res.applied,dropped:res.dropped,via};
  };
  if(typeof hook==='function'){   // optional: no hook means the offline driver answers
    const accept=r=>{
      // Check inside the continuation, before applying either model ops or a fallback to an obsolete turn.
      if(opts.current&&!opts.current()){
        const out={ops:[],applied:[],dropped:[],via:'dropped'};
        report(r?.callId,out);
        return out;
      }
      // null: the model was not asked (off, gated): the bank answers. A failure of the model, a bad return or a throw: the neutral line.
      if(r==null)return done(offline(),'offline');
      const ok=Array.isArray(r.ops);
      if(!ok){
        const out=task==='reply'&&modelOn?failReply(typeof r.failed==='string'?r.failed:'bad_return'):done(offline(),'offline');
        report(r.callId,out);
        return out;
      }
      const out=done(r.ops.filter(o=>o&&typeof o.kind==='string'),'model');
      report(r.callId,out);
      return out;
    };
    // A prepared answer must be written in this tick, before reply.delivered and the next line.
    if('answer' in opts&&!opts.answer?.then)return accept(opts.answer);
    let p;
    try{p=Promise.resolve(hook(st,npcId,text,opts))}catch{p=Promise.resolve({failed:'error'})}
    return p.catch(()=>({failed:'error'})).then(r=>{
      const out=accept(r);
      if(out.via!=='dropped')opts.settled?.(out);
      return out;
    });
  }
  return done(offline(),'offline');
}

// A doubt or context choice of the story (resolveChoice). doubt: It tells the person in DRIVER.claims about the subject, with the newest cropped
// capture of the subject as evidence if there is one. context: a conversation defence for the subject, when anything is believed about them.
function newestCrop(st,subject){
  const w=WORLD.ensure(st);
  const a=st.archives.find(x=>x.kind==='snip'&&x.npc===subject&&w.caps[x.id]&&((x.omitted||0)>0||(x.partial||0)>0));
  return a?a.id:null;
}
function choice(st,e,kind){
  const def=DRIVER.claims[e.key],w=WORLD.ensure(st);
  if(!def)return null;
  const n0=w.log.length;
  let res=null;
  if(kind==='doubt'){
    const ops=admit(st,'classify',e.focus,[{kind:'CLAIM',data:{from:'it',to:def.to,subject:def.subject,predicate:def.pred,ev:newestCrop(st,def.subject),frame:null}}]);
    res=apply(st,ops,{task:'classify',addressed:e.focus});
  }else if(kind==='context'&&w.beliefs.some(b=>b.subject===def.subject)){
    WORLD.defend(st,def.subject,'conversation',{day:st.day});
  }
  dress(st,n0);
  return res;
}

// Who hears a mail: the contact, or the side character that stands for an institution (DRIVER.orgListener).
const mailListener=(st,toId)=>st.contacts[toId]?toId:(DRIVER.orgListener[toId]||null);
// sendMail(state, {toId, subject, body, attachmentId}) -> {mail, topic, claims, busted, reply} (or a Promise of it when a model hook is set).
// What the submit handler of the mail window did, headless: files the sent letter, notes the Overmind topic, then
//  1. a capture attached to the letter is shown to the listener (WORLD.showCapture: the owner of a cropped original, or someone who compared two
//     captures, sees through it: the listener answers in the chat, the engine records the exposure and BUSTED! is queued; no claim is made);
//  2. otherwise the words are classified and the claim carries the capture as evidence.
function sendMail(st,o){
  const to=String(o.toId),subject=String(o.subject),body=String(o.body),w=WORLD.ensure(st);
  const att=o.attachmentId?st.archives.find(a=>a.id===o.attachmentId):null;
  const mail={id:'sent'+st.mail.length+'_'+st.day,toId:to,from:'It → '+name(to),subjectPL:subject,subjectUS:subject,text:body,date:clock(),day:st.day,read:true,folder:'sent',attachment:att?{id:att.id,filename:att.filename}:null};
  // Only the Reply form supplies a source. Changing its addressee detaches the reply.
  const original=o.replyTo!=null&&st.mail.find(m=>m.folder==='inbox'&&String(m.id)===String(o.replyTo)&&m.fromId===to);
  mail.matterId=original?'m:mail:'+original.id:null;
  mail.source=o.source==='ego'?'ego':'player';
  mail.min=st.minute;
  st.mail.unshift(mail);
  BUS.emit(st,'mail.sent',{id:mail.id,to,attachment:att?att.id:null},mail.source);
  const topic=st.contacts[to]&&(topicOf(to,mail.text)||topicOf(to,subject));
  if(topic)rememberTopic(topic,'it',to,'mail',mail.id);
  const listener=mailListener(st,to),text=subject+'. '+body,result={mail,topic,claims:[],busted:false};
  if(!listener){o.reserve?.(result);return result}
  let exposed=null;
  if(att&&w.caps[att.id]&&NPCS.includes(listener)){
    const k=w.log.length;
    WORLD.showCapture(st,att.id,listener);
    postStep(st,k);
    exposed=w.log.slice(k).find(e=>e.type==='exposed'&&e.npc===listener)||null;
  }
  if(exposed){
    result.busted=true;
    return seq(turn(st,'reply',listener,text,{channel:'mail',current:o.current,busted:{subject:att.npc||listener},claims:[]}),r=>{
      if(!o.current||o.current())result.reply=r;
      return result;
    });
  }
  mail.classifying={listener,ev:att?att.id:null};
  o.reserve?.(result);
  const current=()=>!!mail.classifying&&(!o.current||o.current());
  const settled=c=>{
    result.claims=c.applied.filter(a=>a.op==='CLAIM');
    delete mail.classifying;
  };
  const c=turn(st,'classify',listener,text,{channel:'mail',current,settled,to:listener,ev:mail.classifying.ev});
  if(!isThen(c))settled(c);
  return seq(c,()=>result);
}
// A pending letter survives reload. At delivery or shutdown its claims must precede the reply and the night.
function settleMail(st,id){
  for(const mail of st.mail){
    if(mail.folder!=='sent'||!mail.classifying||(id&&mail.id!==id))continue;
    const {listener,ev}=mail.classifying;
    delete mail.classifying;
    turn(st,'classify',listener,mail.subjectPL+'. '+mail.text,{channel:'mail',to:listener,ev,offline:true,pledgeNoted:true});
  }
}

/* ------------------------------------------------------------------ the finale and the UI side */
const anyDeparted=(st=state)=>Object.keys(WORLD.ensure(st).departed).length>0;
function epilogue(st=state){return apply(st,OFFLINE.epilogue(st),{task:'director',org:'club'})}
// The queue of EGO labels earned since the last call (clears it).
function drainEgo(st=state){return WORLD.ensure(st).ego.splice(0)}
// The labels earned so far, announced as one notice for the page to stamp one after another (story-flow.js listens). Returns the labels.
function showEgo(first,st=state){
  const labels=[...new Set([first,...drainEgo(st)].filter(Boolean))];
  if(labels.length)BUS.emit(st,'notice.raised',{kind:'ego',labels},'pipeline');
  return labels;
}

return {admit,apply,applyDay,dayAsync,tickDay,dress,turn,choice,sendMail,settleMail,epilogue,drainEgo,showEgo,anyDeparted,syncTraces,wclLine,
  topicKey,knowers,speaker,fillLine,mailLine,postLine,orgFor,mailListener,newestCrop,rejected,
  get record(){return rec},set record(v){rec=v}};
})();
