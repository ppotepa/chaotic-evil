'use strict';
const CHAT_MAX=1000;
// Remaining characters, shown only when fewer than 40 are left.
function chatCounter(){const box=document.querySelector('#chatInput'),c=document.querySelector('#charLeft');if(!box||!c)return;const left=CHAT_MAX-box.value.length;c.textContent=left<40?left+' '+L('znaków','left'):'';c.classList.toggle('low',left<15)}
// One move each: after It writes, the person answers before It may write again. The answer, END or the next day releases it.
const chatDrafts={};
// A reply cites one question. The empty option always lets the player write independently.
function replyPicker(id){
  const {items,id:chosen}=HINTS.replyChoices(state,id);
  if(!items.length)return '';
  const option=m=>{
    const title=(m.kind==='promise'?L('Obietnica','Promise')+' · ':'')+(pl()?m.pl:m.en);
    return `<option value="${esc(m.id)}"${m.id===chosen?' selected':''}>${esc(title)}</option>`;
  };
  return `<label class="chat-reply">${L('Odpowiedź na','Reply to')}<select id="chatReply" data-id="${esc(id)}"><option value="">${L('Nowa wiadomość','New message')}</option>${items.map(option).join('')}</select></label>`;
}
// One name per person in both languages (director-review 8.1): the Polish first name, also in the English game.
const pname=id=>(state.contacts&&state.contacts[id]&&state.contacts[id].name)||name(id);
// Someone closed the talk for today (set when the player insults them): the input stays shut until tomorrow.
const chatClosed=id=>!!(state.world&&state.world.closed&&state.world.closed[id]===state.day);
function chatLocked(id){
  if(chatClosed(id))return true;
  const last=state.chats[id]&&state.chats[id].at(-1);
  if(!last||last.who!=='it'||!last.awaitingReply||last.day!==state.day)return false;
  return !WORLD.endedToday(state,id);
}
const nameGen=id=>(NAME_FORMS[id]&&NAME_FORMS[id].gen)||pname(id);
const waitLine=id=>chatClosed(id)?(pl()?pname(id)+' nie chce dziś z tobą rozmawiać.':pname(id)+" won't talk to you today."):chatLocked(id)?(pl()?'Czekam na odpowiedź '+nameGen(id)+'…':'Waiting for '+pname(id)+"'s answer…"):'';
// Light update of the compose box: read-only while waiting, "Wyślij" primary only when there is text to send.
function composePaint(){
  const box=OS.input.field('chat.box');if(!box)return;
  const id=state.activeNpc,lock=chatLocked(id),btn=OS.input.field('send'),line=OS.input.field('chat.wait');
  box.readOnly=lock;box.classList.toggle('locked',lock);
  if(btn){btn.disabled=lock;btn.classList.toggle('ready',!lock&&box.value.trim().length>0)}
  if(line){const t=waitLine(id);if(line.textContent!==t)line.textContent=t}
}
if(typeof document!=='undefined')document.addEventListener('input',e=>{if(e.target.id==='chatInput'){chatCounter();chatDrafts[e.target.dataset.id||state.activeNpc]=e.target.value;composePaint()}});   // browser API: no page in a headless game
// The weeks before 1 Sep (data-past.js): shown under a divider before today's lines; not part of state.chats, so they never lock, never count as unanswered and never reach the model.
const pastLines=id=>(state.past&&state.past[id])||[];
function pastHtml(id){const p=pastLines(id);if(!p.length)return '';return `<div class="dayline pastline">${L('wcześniej','earlier')}</div>`+p.map(m=>`<div class="msg past ${m.who==='it'?'mine':''}"><strong>${esc(m.who==='it'?itName():pname(id))}</strong><time>${esc(dateAt(m.day)+' '+m.at)}</time><p>${esc(msgtext(m))}</p></div>`).join('')}
function chatHtml(){let id=state.activeNpc;if(typeof document!=='undefined'){const live=document.querySelector('#chatInput');if(live&&live.dataset.id)chatDrafts[live.dataset.id]=live.value}let lock=chatLocked(id),draft=chatDrafts[id]||'',n=state.contacts[id],msgs=state.chats[id];return `<div class="chat-layout"><aside class="contacts"><div class="chat-head">${icon('chat')}<div><strong>${esc(profile('chat'))}</strong><span class="muted">${esc(itName())} · ${L('dostępny','online')}</span></div></div><div class="contact-group">${L('KONTAKTY','BUDDIES')} (${Object.keys(state.contacts).length})</div>${contactOrder().map(k=>`<button data-contact="${k}" class="contact ${k===id?'selected':''}"><i class="dot ${state.contacts[k].status}"></i><span class="ct"><span>${esc(pname(k))}${(state.watch||[]).includes(k)?' ★':''}</span><small>${esc(contactStatus(k))}</small>${state.contacts[k].desc?`<small>${esc(tr(state.contacts[k].desc))}</small>`:''}</span>${state.unread[k]?`<b class="unread">${state.unread[k]}</b>`:''}</button>`).join('')}<div class="contact-footer">${L('Moje kontakty','My buddies')}</div></aside><div class="conversation"><div class="convhead" data-profile="${id}" title="${L('Pokaż profil','Show profile')}"><div class="avatar">${n.initial}</div><div class="convmeta"><b>${esc(pname(id))}</b><span class="muted">${esc(pl()?n.nick:n.usNick)} · ${esc(contactStatus(id))}</span></div></div><div class="messages">${pastHtml(id)}${msgs.length?msgs.map((m,i)=>`${i===0||msgs[i-1].day!==m.day?`<div class="dayline">${dateAt(m.day??0)}</div>`:''}<div class="msg ${m.who==='it'?'mine':''}" data-msg="${i}"><strong>${esc(m.who==='it'?(typeof itName==='function'?itName():'It'):pname(id))}</strong><time>${esc(m.at)}</time>${m.offline?`<em class="offl">${L('offline','offline')}</em>`:''}<p>${esc(msgtext(m))}</p></div>`).join(''):(pastLines(id).length?'':`<div class="empty">${L('Tu jeszcze cicho. Napisz pierwszy.','Quiet here so far. Write first.')}</div>`)}</div><div class="typing${pending.has(id)?' on':''}">${typingHtml(id)}</div><div class="compose">${replyPicker(id)}<textarea id="chatInput" data-id="${id}"${lock?' readonly':''} class="${lock?'locked':''}" aria-label="${L('Wiadomość','Message')}" placeholder="${L('Napisz wiadomość...','Type a message...')}" maxlength="${CHAT_MAX}">${esc(draft)}</textarea><div class="waitline" id="chatWait">${esc(waitLine(id))}</div><div class="compose-actions"><span class="muted">Enter · ${L('wyślij','send')}</span><span class="charleft" id="charLeft"></span><button class="classic primary${!lock&&draft.trim()?' ready':''}" data-act="send"${lock?' disabled':''}>${L('Wyślij','Send')} »</button></div></div></div></div>`}   // browser API: no page in a headless game
// A message still waiting for an answer after a reload goes back to the presence queue (saves from before presence.js had none).
for(const [id,messages] of Object.entries(state.chats)){
  const last=messages.at(-1);
  if(last?.who==='it' && last.awaitingReply && state.contacts[id] && !PRESENCE.ensure(state).queue[id])
    PRESENCE.enqueue(state,id,{text:last.text,topic:topicOf(id,last.text),source:last.id});
}
// sendChat({source}): the player's typed line; EGO's "Zrób to" passes source 'ego' for the line it sends on the player's behalf.
async function sendChat(o={}){
  const box=OS.input.field('chat.box');
  if(!box)return 'nobox';
  const t=box.value.trim(),id=state.activeNpc;
  const attempt=o.source==='ego'?EGO.runner.attempt():null;
  // The runner crosses asynchronous highlights. Check the actual control again before clearing the field.
  if(o.source==='ego'&&(!attempt||attempt.type!=='say'||attempt.state!==state||attempt.day!==state.day||
    id!==attempt.npc||box.dataset?.id&&box.dataset.id!==id||attempt.text.trim()!==t||
    OS.top()!=='chat'||OS.isMinimized('chat')||!attempt.valid()))return 'changed';
  if(!t){box.focus();box.classList.add('need');setTimeout(()=>box.classList.remove('need'),700);return 'empty'}
  if(chatLocked(id)){composePaint();return 'waiting'}
  attempt?.commit();
  const matterId=attempt?attempt.matterId:HINTS.replyChoices(state,id).id;
  box.value='';chatDrafts[id]='';HINTS.selectReply(state,id,undefined);
  const topic=topicOf(id,t);
  const source='chat:'+id+':'+state.chats[id].length;
  BUS.emit(state,'player.sent',{chat:id,id:source,by:o.source||'player'},o.source||'player');
  const outgoing=TALK.add(state,{chat:id,who:'it',at:clock(),min:state.minute,day:state.day,text:t,id:source,matterId,awaitingReply:true,source:o.source||'player'});
  WORLD.playerWrote(state,id);   // her follow-up for being ignored is moot now
  rememberTopic(topic,'it',id,'chat',source);
  soundscape.cue('send');
  const st=state,token=sessionToken;
  const entry=PRESENCE.enqueue(st,id,{text:t,topic,source,classifying:true});
  const current=()=>st===state&&token===sessionToken;
  PRESENCE.classify(st,id,entry,current,()=>{if(current()&&outgoing.awaitingReply)save()});
  save();OS.refresh('chat');tutorialDid(2);
  if(typeof OVERMIND_BRIDGE!=='undefined')OVERMIND_BRIDGE.observe(state,id,t);   // optional: the observer exists only with ?dev
  // Sending is complete. The model may still be reading it when the player presses Wait.
  return 'sent';
}
// One background alert per thread. Keep the deadline visible, leave the full exchange in chat.
function chatNotice(id,rank){
  const rows=TALK.unseen(state,id).filter(m=>m.who==='npc');
  if(!rows.length)return;
  const due=rows.map(m=>m.until).filter(Number.isFinite).sort((a,b)=>a-b)[0];
  const count=rows.length>1?' ('+rows.length+')':'';
  const deadline=due!=null?' · '+L('do ','by ')+CLOCK.hhmm(due%1440):'';
  OS.notify({text:pname(id)+' · '+L('Wiadomość','Message')+count+deadline,
    tag:'chat:'+id,kind:'info',rank,who:id});
}
// The answer of a queued message is in the chat (SESSION.reply wrote it): what the player sees and hears.
function replyShown(id){
  pending.delete(id);
  presencePaint();
  soundscape.cue('receive');
  save();OS.refresh('chat');OS.refresh('icons');PIPE.showEgo();
  if(state.activeNpc!==id||activeWin!=='chat')chatNotice(id,1);
}
// Some answers are delivered by a fast Wait, outside the ordinary beat's `answered` callback.
function releaseTyping(e,st){
  if(st!==state)return;
  pending.delete(e.data.chat);
  if(!state.ui?.booting)presencePaint();
}
BUS.on('reply.delivered',releaseTyping);
BUS.on('reply.closed',releaseTyping);
BUS.on('line.seen',(e,st)=>{if(st===state)paintAttention()});
// A reply callback from an older game or a previous morning must not leave the messenger stuck on “typing…”.
BUS.on('session.reset',()=>{
  // Drafts belong to the previous timeline. Do not copy future text back on the next redraw.
  for(const id of Object.keys(chatDrafts))delete chatDrafts[id];
  const box=OS.input.field('chat.box');
  if(box)box.value='';
  pending.clear();presencePaint();
});
// Buddy list order: online, then away, then offline; the original order within a group.
const contactOrder=()=>{const rank={online:0,away:1,offline:2},ks=Object.keys(state.contacts);return ks.map((k,i)=>[k,i]).sort((a,b)=>(rank[state.contacts[a[0]].status]??2)-(rank[state.contacts[b[0]].status]??2)||a[1]-b[1]).map(x=>x[0])};
// "Obserwuj": a watched contact is announced even when the messenger window is closed.
function toggleWatch(id){
  if(!state.contacts[id])return false;
  const w=state.watch=Array.isArray(state.watch)?state.watch:[],i=w.indexOf(id);
  if(i>=0)w.splice(i,1);else w.push(id);
  save();
  OS.refresh('chat');
  return i<0;
}
// Presence notices (2006 style): a short sound and a small toast bottom right when a shown status changes.
// At most one per contact per 10 game minutes; unwatched contacts only while the messenger window is open.
const shownStatus={},lastNotice={};
const noticeText=(id,st)=>pname(id)+' '+(st==='online'?L('jest teraz dostępny','is now online'):st==='away'?L('zaraz wraca','is now away'):L('jest niedostępny','went offline'));
function presenceNotice(){
  if(typeof document==='undefined'||!state||!state.contacts)return;   // browser API: no page in a headless game
  const open=!!$('#win-chat'),now=(state.day||0)*1440+(state.minute||0),watch=state.watch||[];
  for(const k of Object.keys(state.contacts)){
    const st=state.contacts[k].status,prev=shownStatus[k];
    shownStatus[k]=st;
    if(prev===undefined||prev===st)continue;
    if(!open&&!watch.includes(k))continue;
    if(!watch.includes(k)&&(state.minute||0)>=CLOCK.OPEN&&(state.minute||0)<CLOCK.OPEN+10)continue;   // the first minutes of a day: the dots change silently
    if(lastNotice[k]!==undefined&&now-lastNotice[k]<10&&now>=lastNotice[k])continue;
    lastNotice[k]=now;
    soundscape.cue('receive');
    OS.notify({text:noticeText(k,st),kind:st,rank:5,who:k,state:st,name:pname(k)});
  }
}
// The typing line: a pencil, the name, three dots that cycle in CSS.
const typingHtml=id=>pending.has(id)?'<span class="pen">✎</span> '+esc(pname(id)+' '+L('pisze','is typing'))+'<span class="dots"><i>.</i><i>.</i><i>.</i></span>':'';
// Light update of the open chat window (status dots, "pisze...") without re-rendering it, so the player's draft keeps focus.
function presencePaint(){
  if(!globalThis.document)return;
  presenceNotice();paintAttention();globalThis.OS?.notify.place();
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
  if(typeof document==='undefined'||!state||!state.contacts)return;   // browser API: no page in a headless game
  if(typeof LLMSettings!=='undefined')LLMSettings.tray();   // optional: the model settings are page-only
  const w=$('#win-chat');
  if(w)for(const b of w.querySelectorAll('[data-contact]')){
    const k=b.dataset.contact,small=b.querySelector('.ct small'),on=pending.has(k);
    const unread=b.querySelector('.unread');
    if(unread){
      if(state.unread[k])unread.textContent=state.unread[k];
      else unread.remove();
    }
    b.classList.toggle('typingnow',on);
    if(small)small.textContent=on?L('pisze…','is typing…'):contactStatus(k);
  }
  OS.paintBadges();   // window titles with the unread count, flashing taskbar buttons
}
