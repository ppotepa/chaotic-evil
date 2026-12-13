'use strict';
function chatHtml(){let id=state.activeNpc,n=state.contacts[id],msgs=state.chats[id],e=episode(),choices=e?.focus===id&&!state.choices[e.key]?e.choices:[];return `<div class="chat-layout"><aside class="contacts"><div class="chat-head">${icon('chat')}<div><strong>${esc(profile('chat'))}</strong><span class="muted">It · ${L('dostępny','online')}</span></div></div><div class="contact-group">${L('KONTAKTY','BUDDIES')} (${Object.keys(state.contacts).length})</div>${Object.keys(state.contacts).map(k=>`<button data-contact="${k}" class="contact ${k===id?'selected':''}"><i class="dot ${state.contacts[k].status}"></i><span class="ct"><span>${esc(name(k))}</span><small>${esc(contactStatus(k))}</small>${state.contacts[k].desc?`<small>${esc(tr(state.contacts[k].desc))}</small>`:''}</span>${state.unread[k]?`<b class="unread">${state.unread[k]}</b>`:''}</button>`).join('')}<div class="contact-footer">${L('Moje kontakty','My buddies')}</div></aside><div class="conversation"><div class="convhead"><div class="avatar">${n.initial}</div><div class="convmeta"><b>${esc(name(id))}</b><span class="muted">${esc(pl()?n.nick:n.usNick)} · ${esc(contactStatus(id))}</span></div></div><div class="messages">${msgs.length?msgs.map((m,i)=>`${i===0||msgs[i-1].day!==m.day?`<div class="dayline">${dateAt(m.day??0)}</div>`:''}<div class="msg ${m.who==='it'?'mine':''}" data-msg="${i}"><strong>${esc(m.who==='it'?'It':name(id))}</strong><time>${esc(m.at)}</time><p>${esc(msgtext(m))}</p></div>`).join(''):`<div class="empty">${L('Brak wiadomości.','No messages yet.')}</div>`}</div><div class="typing">${pending.has(id)?esc(name(id)+' '+L('pisze...','is typing...')):''}</div>${choices.length?`<details class="replybox" open><summary>${L('Szybkie odpowiedzi','Quick replies')}</summary>${choices.map((o,i)=>`<button class="reply" data-choice="${i}">${esc(tr(o[0]))}</button>`).join('')}</details>`:''}<div class="compose"><textarea id="chatInput" aria-label="${L('Wiadomość','Message')}" placeholder="${L('Napisz wiadomość...','Type a message...')}" maxlength="1000"></textarea><div class="compose-actions"><span class="muted">Enter · ${L('wyślij','send')}</span><button class="classic primary" data-act="send">${L('Wyślij','Send')} »</button></div></div></div></div>`}
// A message still waiting for an answer after a reload goes back to the presence queue (saves from before presence.js had none).
for(const [id,messages] of Object.entries(state.chats)){
  const last=messages.at(-1);
  if(last?.who==='it' && last.awaitingReply && state.contacts[id] && !PRESENCE.ensure(state).queue[id])
    PRESENCE.enqueue(state,id,{text:last.text,topic:topicOf(id,last.text),source:last.id});
}
async function sendChat(){
  const box=$('#chatInput');
  if(!box)return;
  const t=box.value.trim(),id=state.activeNpc;
  if(!t)return;
  const e=episode();
  const match=e?.focus===id&&!state.choices[e.key]?e.choices.findIndex(o=>tr(o[0]).toLowerCase()===t.toLowerCase()):-1;
  box.value='';
  if(match>=0){resolveChoice(match);return}
  const topic=topicOf(id,t);
  const source='chat:'+id+':'+state.chats[id].length;
  const outgoing={who:'it',at:clock(),day:state.day,text:t,id:source,awaitingReply:true};
  state.chats[id].push(outgoing);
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
}
// The answer of a queued message, once the person has typed it (PRESENCE.pump -> hooks.reply).
async function presenceReply(id,e,result,opts){
  const token=sessionToken;
  await PIPE.turn(state,'reply',id,e.text,{...opts,answer:result});
  if(token!==sessionToken)return;
  for(const m of state.chats[id])delete m.awaitingReply;
  soundscape.cue('receive');
  if(state.activeNpc===id&&activeWin==='chat')state.unread[id]=0;
  save();renderApp('chat');refreshIcons();PIPE.showEgo();
  if(state.activeNpc!==id||activeWin!=='chat')showToast(name(id)+': '+msgtext(state.chats[id].at(-1)));
}
// Light update of the open chat window (status dots, "pisze...") without re-rendering it, so the player's draft keeps focus.
function presencePaint(){
  const w=$('#win-chat');if(!w)return;
  for(const b of w.querySelectorAll('[data-contact]')){
    const k=b.dataset.contact,dot=b.querySelector('.dot'),small=b.querySelector('.ct small');
    if(dot)dot.className='dot '+state.contacts[k].status;
    if(small)small.textContent=contactStatus(k);
  }
  const id=state.activeNpc,n=state.contacts[id],meta=w.querySelector('.convmeta .muted'),typing=w.querySelector('.typing');
  if(meta)meta.textContent=(pl()?n.nick:n.usNick)+' · '+contactStatus(id);
  if(typing)typing.textContent=pending.has(id)?name(id)+' '+L('pisze...','is typing...'):'';
}
// Once a second (main.js): statuses from the routines, then the queued messages in real time.
function presenceLoop(){
  if(!state.started||!$('#overlay').classList.contains('hidden'))return;
  PRESENCE.tick(state);
  PRESENCE.pump(state,Date.now(),{typing:(id,on)=>{on?pending.add(id):pending.delete(id)},reply:presenceReply});
  presencePaint();
}
