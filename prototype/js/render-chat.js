'use strict';
const CHAT_MAX=1000;
// Remaining characters, shown only when fewer than 40 are left.
function chatCounter(){const box=document.querySelector('#chatInput'),c=document.querySelector('#charLeft');if(!box||!c)return;const left=CHAT_MAX-box.value.length;c.textContent=left<40?left+' '+L('znaków','left'):'';c.classList.toggle('low',left<15)}
// One move each: after It writes, the person answers before It may write again. The answer, END or the next day releases it.
const chatDrafts={};
// One name per person in both languages (director-review 8.1): the Polish first name, also in the English game.
const pname=id=>(state.contacts&&state.contacts[id]&&state.contacts[id].name)||name(id);
// Someone closed the talk for today (set when the player insults them): the input stays shut until tomorrow.
const chatClosed=id=>!!(state.world&&state.world.closed&&state.world.closed[id]===state.day);
function chatLocked(id){
  if(chatClosed(id))return true;
  const last=state.chats[id]&&state.chats[id].at(-1);
  if(!last||last.who!=='it'||!last.awaitingReply||last.day!==state.day)return false;
  return !(typeof WORLD!=='undefined'&&WORLD.endedToday&&WORLD.endedToday(state,id));
}
const nameGen=id=>(typeof NAME_FORMS!=='undefined'&&NAME_FORMS[id]&&NAME_FORMS[id].gen)||pname(id);
const waitLine=id=>chatClosed(id)?(pl()?pname(id)+' nie chce dziś z tobą rozmawiać.':pname(id)+" won't talk to you today."):chatLocked(id)?(pl()?'Czekam na odpowiedź '+nameGen(id)+'…':'Waiting for '+pname(id)+"'s answer…"):'';
// Light update of the compose box: read-only while waiting, "Wyślij" primary only when there is text to send.
function composePaint(){
  const box=document.querySelector('#chatInput');if(!box)return;
  const id=state.activeNpc,lock=chatLocked(id),btn=document.querySelector('#win-chat [data-act="send"]'),line=document.querySelector('#chatWait');
  box.readOnly=lock;box.classList.toggle('locked',lock);
  if(btn){btn.disabled=lock;btn.classList.toggle('ready',!lock&&box.value.trim().length>0)}
  if(line){const t=waitLine(id);if(line.textContent!==t)line.textContent=t}
}
if(typeof document!=='undefined'&&document.addEventListener)document.addEventListener('input',e=>{if(e.target.id==='chatInput'){chatCounter();chatDrafts[e.target.dataset.id||state.activeNpc]=e.target.value;composePaint()}});
// The weeks before 1 Sep (data-past.js): shown under a divider before today's lines; not part of state.chats, so they never lock, never count as unanswered and never reach the model.
const pastLines=id=>(state.past&&state.past[id])||[];
function pastHtml(id){const p=pastLines(id);if(!p.length)return '';return `<div class="dayline pastline">${L('wcześniej','earlier')}</div>`+p.map(m=>`<div class="msg past ${m.who==='it'?'mine':''}"><strong>${esc(m.who==='it'?itName():pname(id))}</strong><time>${esc(dateAt(m.day)+' '+m.at)}</time><p>${esc(msgtext(m))}</p></div>`).join('')}
function chatHtml(){let id=state.activeNpc;if(typeof document!=='undefined'){const live=document.querySelector('#chatInput');if(live&&live.dataset.id)chatDrafts[live.dataset.id]=live.value}let lock=chatLocked(id),draft=chatDrafts[id]||'',n=state.contacts[id],msgs=state.chats[id];return `<div class="chat-layout"><aside class="contacts"><div class="chat-head">${icon('chat')}<div><strong>${esc(profile('chat'))}</strong><span class="muted">${esc(itName())} · ${L('dostępny','online')}</span></div></div><div class="contact-group">${L('KONTAKTY','BUDDIES')} (${Object.keys(state.contacts).length})</div>${contactOrder().map(k=>`<button data-contact="${k}" class="contact ${k===id?'selected':''}"><i class="dot ${state.contacts[k].status}"></i><span class="ct"><span>${esc(pname(k))}${(state.watch||[]).includes(k)?' ★':''}</span><small>${esc(contactStatus(k))}</small>${state.contacts[k].desc?`<small>${esc(tr(state.contacts[k].desc))}</small>`:''}</span>${state.unread[k]?`<b class="unread">${state.unread[k]}</b>`:''}</button>`).join('')}<div class="contact-footer">${L('Moje kontakty','My buddies')}</div></aside><div class="conversation"><div class="convhead" data-profile="${id}" title="${L('Pokaż profil','Show profile')}"><div class="avatar">${n.initial}</div><div class="convmeta"><b>${esc(pname(id))}</b><span class="muted">${esc(pl()?n.nick:n.usNick)} · ${esc(contactStatus(id))}</span></div></div><div class="messages">${pastHtml(id)}${msgs.length?msgs.map((m,i)=>`${i===0||msgs[i-1].day!==m.day?`<div class="dayline">${dateAt(m.day??0)}</div>`:''}<div class="msg ${m.who==='it'?'mine':''}" data-msg="${i}"><strong>${esc(m.who==='it'?(typeof itName==='function'?itName():'It'):pname(id))}</strong><time>${esc(m.at)}</time>${m.offline?`<em class="offl">${L('offline','offline')}</em>`:''}<p>${esc(msgtext(m))}</p></div>`).join(''):(pastLines(id).length?'':`<div class="empty">${L('Tu jeszcze cicho. Napisz pierwszy.','Quiet here so far. Write first.')}</div>`)}</div><div class="typing${pending.has(id)?' on':''}">${typingHtml(id)}</div><div class="compose"><textarea id="chatInput" data-id="${id}"${lock?' readonly':''} class="${lock?'locked':''}" aria-label="${L('Wiadomość','Message')}" placeholder="${L('Napisz wiadomość...','Type a message...')}" maxlength="${CHAT_MAX}">${esc(draft)}</textarea><div class="waitline" id="chatWait">${esc(waitLine(id))}</div><div class="compose-actions"><span class="muted">Enter · ${L('wyślij','send')}</span><span class="charleft" id="charLeft"></span><button class="classic primary${!lock&&draft.trim()?' ready':''}" data-act="send"${lock?' disabled':''}>${L('Wyślij','Send')} »</button></div></div></div></div>`}
// A message still waiting for an answer after a reload goes back to the presence queue (saves from before presence.js had none).
for(const [id,messages] of Object.entries(state.chats)){
  const last=messages.at(-1);
  if(last?.who==='it' && last.awaitingReply && state.contacts[id] && !PRESENCE.ensure(state).queue[id])
    PRESENCE.enqueue(state,id,{text:last.text,topic:topicOf(id,last.text),source:last.id});
}
// sendChat({source}): the player's typed line; EGO's "Zrób to" passes source 'ego' for the line it sends on the player's behalf.
async function sendChat(o={}){
  const box=$('#chatInput');
  if(!box)return 'nobox';
  const t=box.value.trim(),id=state.activeNpc;
  if(!t){box.focus();box.classList.add('need');setTimeout(()=>box.classList.remove('need'),700);return 'empty'}
  if(chatLocked(id)){composePaint();return 'waiting'}
  box.value='';chatDrafts[id]='';
  const topic=topicOf(id,t);
  const source='chat:'+id+':'+state.chats[id].length;
  BUS.emit(state,'player.sent',{chat:id,id:source,by:o.source||'player'},o.source||'player');
  const outgoing=TALK.add(state,{chat:id,who:'it',at:clock(),day:state.day,text:t,id:source,awaitingReply:true,source:o.source||'player'});
  if(typeof WORLD!=='undefined'&&WORLD.playerWrote)WORLD.playerWrote(state,id);   // her follow-up for being ignored is moot now
  rememberTopic(topic,'it',id,'chat',source);
  soundscape.cue('send');
  save();renderApp('chat');tutorialDid(2);
  if(typeof OVERMIND_BRIDGE!=='undefined')OVERMIND_BRIDGE.observe(state,id,t);
  // The words are classified into claims first (PIPE.turn: model hook or the offline keyword gate). The answer is not immediate:
  // the message joins the presence queue and the person answers when they notice it (PRESENCE.pump, docs/messenger-presence.md).
  const token=sessionToken;
  const cls=await PIPE.turn(state,'classify',id,t,{channel:'chat',source});
  if(token!==sessionToken)return;
  PRESENCE.enqueue(state,id,{text:t,topic,source,claims:cls.applied.filter(a=>a.op==='CLAIM')});
  if(outgoing.awaitingReply)save();
  return 'sent';
}
// The answer of a queued message, once the person has typed it (PRESENCE.pump -> hooks.reply).
async function presenceReply(id,e,result,opts){
  const token=sessionToken;
  await PIPE.turn(state,'reply',id,e.text,{...opts,answer:result});
  if(token!==sessionToken)return;
  for(const m of state.chats[id])delete m.awaitingReply;
  soundscape.cue('receive');
  if(state.activeNpc===id&&activeWin==='chat')TALK.seen(state,id);
  save();renderApp('chat');refreshIcons();PIPE.showEgo();
  if(state.activeNpc!==id||activeWin!=='chat')presenceToast(pname(id)+': '+msgtext(state.chats[id].at(-1)),null,{rank:1,who:id});
}
// Buddy list order: online, then away, then offline; the original order within a group.
const contactOrder=()=>{const rank={online:0,away:1,offline:2},ks=Object.keys(state.contacts);return ks.map((k,i)=>[k,i]).sort((a,b)=>(rank[state.contacts[a[0]].status]??2)-(rank[state.contacts[b[0]].status]??2)||a[1]-b[1]).map(x=>x[0])};
// "Obserwuj": a watched contact is announced even when the messenger window is closed.
function toggleWatch(id){
  if(!state.contacts[id])return false;
  const w=state.watch=Array.isArray(state.watch)?state.watch:[],i=w.indexOf(id);
  if(i>=0)w.splice(i,1);else w.push(id);
  if(typeof save==='function')save();
  if(typeof renderApp==='function'&&typeof $==='function'&&$('#win-chat'))renderApp('chat');
  return i<0;
}
// Presence notices (2006 style): a short sound and a small toast bottom right when a shown status changes.
// At most one per contact per 10 game minutes; unwatched contacts only while the messenger window is open.
const shownStatus={},lastNotice={};
const noticeText=(id,st)=>pname(id)+' '+(st==='online'?L('jest teraz dostępny','is now online'):st==='away'?L('zaraz wraca','is now away'):L('jest niedostępny','went offline'));
function presenceNotice(){
  if(typeof document==='undefined'||!state||!state.contacts)return;
  const open=!!$('#win-chat'),now=(state.day||0)*1440+(state.minute||0),watch=state.watch||[];
  for(const k of Object.keys(state.contacts)){
    const st=state.contacts[k].status,prev=shownStatus[k];
    shownStatus[k]=st;
    if(prev===undefined||prev===st)continue;
    if(!open&&!watch.includes(k))continue;
    if(!watch.includes(k)&&(state.minute||0)>=CLOCK.OPEN&&(state.minute||0)<CLOCK.OPEN+10)continue;   // the first minutes of a day: the dots change silently
    if(lastNotice[k]!==undefined&&now-lastNotice[k]<10&&now>=lastNotice[k])continue;
    lastNotice[k]=now;
    if(typeof soundscape!=='undefined')soundscape.cue('receive');
    presenceToast(noticeText(k,st),st,{rank:5,who:k,state:st,name:pname(k)});
  }
}
// The typing line: a pencil, the name, three dots that cycle in CSS.
const typingHtml=id=>pending.has(id)?'<span class="pen">✎</span> '+esc(pname(id)+' '+L('pisze','is typing'))+'<span class="dots"><i>.</i><i>.</i><i>.</i></span>':'';
// Notices sit in the bottom right corner of the desktop; when the EGO balloon is showing, they stack just above it.
function placeToasts(){
  const box=$('#presenceToasts');if(!box)return;
  const tb=document.querySelector('.taskbar'),task=tb?tb.offsetHeight:34,h=$('#egoHint');
  const ego=h&&!h.classList.contains('hidden')&&h.offsetHeight>0?h.offsetHeight+10:0;
  box.style.bottom=(task+8+ego)+'px';
}
/* The rank of a notice (docs/game-model.md 14b.10): 1 a person's reply to the player, 2 a new message from another person, 3 new mail,
   4 the result of the player's own act, 5 presence and status changes. A caller names it in `meta` ({rank, who, state, name}); a notice sent
   without it is classed by its look: a status colour is 5, a mail colour 3, "Name: line" of a known contact 2, anything else 4. */
function noticeMeta(text,st,meta,contacts){
  const m=Object.assign({},meta||{});
  if(!m.rank){
    let who=null;
    for(const id of Object.keys(contacts||{})){const c=contacts[id],ns=[c&&c.name,c&&c.en,id];if(ns.some(n=>n&&String(text).startsWith(n+': '))){who=id;break}}
    m.rank=['online','away','offline'].includes(st)?5:st==='mail'?3:who?2:4;
    if(who&&!m.who)m.who=who;
  }
  if(m.rank===5&&!m.state&&['online','away','offline'].includes(st))m.state=st;
  return m;
}
// The ordering of waiting notices, pure (so a headless test covers it). `list` = [{text,st,rank,who,state,name,t,seq}], t = game minutes, seq = arrival order.
// One notice per person (a newer one replaces the older; a status never replaces a message, the better rank stays). Rank 5 notices older than
// 30 game minutes are dropped, and all of them when two or more higher ranks wait; those left merge into one line. Ordered by rank, then time;
// `free` of them are to be shown now. Returns {show, wait}.
const NOTICE_STALE=30;
function noticeStatusLine(group,lang){
  const en=lang==='en',fem=n=>n.fem!==undefined?n.fem:/a$/.test(n.name||''),names=a=>{const x=a.map(n=>n.name);return x.length<2?x.join(''):x.slice(0,-1).join(', ')+(en?' and ':' i ')+x.at(-1)};
  const states=[...new Set(group.map(n=>n.state))];
  if(states.length===1){
    const s=states[0],all=group.every(fem);
    return names(group)+' '+(en?(s==='online'?'are online':s==='away'?'are away':'went offline'):(s==='online'?(all?'są dostępne':'są dostępni'):s==='away'?'zaraz wracają':(all?'są niedostępne':'są niedostępni')));
  }
  const one=n=>n.name+(en?' '+(n.state==='online'?'online':n.state==='away'?'away':'offline'):': '+(n.state==='online'?(fem(n)?'dostępna':'dostępny'):n.state==='away'?'zaraz wraca':(fem(n)?'niedostępna':'niedostępny')));
  return group.map(one).join(', ');
}
function noticePlan(list,now,o){
  o=o||{};const free=Math.max(0,o.free===undefined?2:o.free);
  const kept=[];
  for(const n of list.filter(n=>!(n.rank===5&&now-n.t>NOTICE_STALE)).slice().sort((a,b)=>a.seq-b.seq)){
    const i=n.who?kept.findIndex(x=>x.who===n.who):-1;
    if(i<0){kept.push(n);continue}
    if(n.rank===5&&kept[i].rank<5)continue;
    kept[i]=Object.assign({},n,{rank:Math.min(n.rank,kept[i].rank)});
  }
  const high=kept.filter(n=>n.rank<5);
  let low=kept.filter(n=>n.rank===5);
  if(high.length>=2)low=[];
  if(low.length>=2&&low.every(n=>n.state)){
    const states=[...new Set(low.map(n=>n.state))];
    low=[{text:noticeStatusLine(low,o.lang),st:states.length===1?states[0]:'info',rank:5,who:null,t:Math.max(...low.map(n=>n.t)),seq:Math.max(...low.map(n=>n.seq)),merged:true}];
  }
  const all=high.concat(low).sort((a,b)=>a.rank-b.rank||a.seq-b.seq);
  return {show:all.slice(0,free),wait:all.slice(free)};
}
function presenceToast(text,st,ms){
  if(state&&state.over)return;   // the week is over: the reckoning stays clean
  let box=$('#presenceToasts');
  if(!box){box=document.createElement('div');box.id='presenceToasts';(document.querySelector('.frame')||document.body).appendChild(box)}   // inside the desktop frame
  const t=document.createElement('div');t.className='ptoast '+(st||'');t.innerHTML='<i class="dot '+(st||'')+'"></i><span></span>';t.querySelector('span').textContent=text;
  box.appendChild(t);while(box.children.length>3)box.firstChild.remove();placeToasts();
  setTimeout(()=>t.remove(),typeof ms==='number'?ms:4500);
}
// Light update of the open chat window (status dots, "pisze...") without re-rendering it, so the player's draft keeps focus.
function presencePaint(){
  presenceNotice();paintAttention();placeToasts();
  const w=$('#win-chat');if(!w)return;
  for(const b of w.querySelectorAll('[data-contact]')){
    const k=b.dataset.contact,dot=b.querySelector('.dot'),small=b.querySelector('.ct small');
    if(dot)dot.className='dot '+state.contacts[k].status;
    if(small)small.textContent=pending.has(k)?L('pisze…','is typing…'):contactStatus(k);
  }
  // Online first: reorder the buddy buttons in place (the list is not re-rendered, so the draft keeps focus).
  const list=[...w.querySelectorAll('[data-contact]')],order=contactOrder(),foot=w.querySelector('.contact-footer');
  if(foot&&list.map(b=>b.dataset.contact).join()!==order.join())for(const k of order){const b=list.find(x=>x.dataset.contact===k);if(b)foot.parentNode.insertBefore(b,foot)}
  const id=state.activeNpc,n=state.contacts[id],meta=w.querySelector('.convmeta .muted'),typing=w.querySelector('.typing');
  if(meta)meta.textContent=(pl()?n.nick:n.usNick)+' · '+contactStatus(id);
  composePaint();
  if(typing){const on=pending.has(id);typing.classList.toggle('on',on);if(typing.dataset.on!==String(on)+id){typing.dataset.on=String(on)+id;typing.innerHTML=typingHtml(id)}}
}
// Typing in the contact list and the window titles, flashing taskbar buttons: light class/text updates, no re-render.
function paintAttention(){
  if(typeof document==='undefined'||!state||!state.contacts)return;
  if(typeof LLMSettings!=='undefined')LLMSettings.tray();
  const w=$('#win-chat');
  if(w)for(const b of w.querySelectorAll('[data-contact]')){
    const k=b.dataset.contact,small=b.querySelector('.ct small'),on=pending.has(k);
    b.classList.toggle('typingnow',on);
    if(small)small.textContent=on?L('pisze…','is typing…'):contactStatus(k);
  }
  for(const win of document.querySelectorAll('.win')){
    const k=win.dataset.key,t=win.querySelector('.titletext');
    if(t&&typeof winTitle==='function'){const s=winTitle(k);if(t.textContent!==s)t.textContent=s}
  }
  for(const b of document.querySelectorAll('.taskbtn'))b.classList.toggle('flash',typeof needsAttention==='function'&&needsAttention(b.dataset.task));
}
// Once a second (main.js): statuses from the routines, then the queued messages in real time.
function presenceLoop(){
  if(!state.started||!$('#overlay').classList.contains('hidden')||clockHeld())return;
  PRESENCE.tick(state);
  PRESENCE.pump(state,Date.now(),{typing:(id,on)=>{on?pending.add(id):pending.delete(id)},reply:presenceReply});
  presencePaint();
}
