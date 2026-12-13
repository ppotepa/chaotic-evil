'use strict';
function chatHtml(){let id=state.activeNpc,n=state.contacts[id],msgs=state.chats[id],e=episode(),choices=e?.focus===id&&!state.choices[e.key]?e.choices:[];return `<div class="chat-layout"><aside class="contacts"><div class="chat-head">${icon('chat')}<div><strong>${esc(profile('chat'))}</strong><span class="muted">It · ${L('dostępny','online')}</span></div></div><div class="contact-group">${L('KONTAKTY','BUDDIES')} (${Object.keys(state.contacts).length})</div>${Object.keys(state.contacts).map(k=>`<button data-contact="${k}" class="contact ${k===id?'selected':''}"><i class="dot ${state.contacts[k].status}"></i><span class="ct"><span>${esc(name(k))}</span><small>${esc(contactStatus(k))}</small>${state.contacts[k].desc?`<small>${esc(tr(state.contacts[k].desc))}</small>`:''}</span>${state.unread[k]?`<b class="unread">${state.unread[k]}</b>`:''}</button>`).join('')}<div class="contact-footer">${L('Moje kontakty','My buddies')}</div></aside><div class="conversation"><div class="convhead"><div class="avatar">${n.initial}</div><div class="convmeta"><b>${esc(name(id))}</b><span class="muted">${esc(pl()?n.nick:n.usNick)} · ${esc(contactStatus(id))}</span></div></div><div class="messages">${msgs.length?msgs.map((m,i)=>`${i===0||msgs[i-1].day!==m.day?`<div class="dayline">${dateAt(m.day??0)}</div>`:''}<div class="msg ${m.who==='it'?'mine':''}" data-msg="${i}"><strong>${esc(m.who==='it'?'It':name(id))}</strong><time>${esc(m.at)}</time><p>${esc(msgtext(m))}</p></div>`).join(''):`<div class="empty">${L('Brak wiadomości.','No messages yet.')}</div>`}</div><div class="typing">${pending.has(id)?esc(name(id)+' '+L('pisze...','is typing...')):''}</div>${choices.length?`<details class="replybox" open><summary>${L('Szybkie odpowiedzi','Quick replies')}</summary>${choices.map((o,i)=>`<button class="reply" data-choice="${i}">${esc(tr(o[0]))}</button>`).join('')}</details>`:''}<div class="compose"><textarea id="chatInput" aria-label="${L('Wiadomość','Message')}" placeholder="${L('Napisz wiadomość...','Type a message...')}" maxlength="1000"></textarea><div class="compose-actions"><span class="muted">Enter · ${L('wyślij','send')}</span><button class="classic primary" data-act="send" ${pending.has(id)?'disabled':''}>${L('Wyślij','Send')} »</button></div></div></div></div>`}
// The standalone file has no network provider. The optional Worker supplies one.
// Never resubmit the player's message on reload. Finish interrupted turns locally.
for(const [id,messages] of Object.entries(state.chats)){
  const last=messages.at(-1);
  if(last?.who==='it' && last.awaitingReply && state.contacts[id]){
    delete last.awaitingReply;
    PIPE.turn(state,'reply',id,last.text,{topic:topicOf(id,last.text),channel:'chat',offline:true});
  }
}
async function sendChat(){
  const box=$('#chatInput');
  if(!box)return;
  const t=box.value.trim(),id=state.activeNpc;
  if(!t||pending.has(id))return;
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
  save();pending.add(id);renderApp('chat');tutorialDid(2);
  const token=sessionToken,region=state.region;
  const online=id==='adam' && marekChat?.enabled;
  // The words are classified into claims first (PIPE.turn: model hook or the offline keyword gate), then the NPC answers.
  const [line,cls]=await Promise.all([
    online?marekChat.ask(t):null,
    PIPE.turn(state,'classify',id,t,{channel:'chat',source}),
    new Promise(resolve=>setTimeout(resolve,650))
  ]);
  if(token!==sessionToken)return;
  delete outgoing.awaitingReply;
  if(line && marekChat.enabled){
    state.chats[id].push({who:'npc',at:clock(),day:state.day,text:line,region});
    state.unread[id]=(state.unread[id]||0)+1;
  }else{
    await PIPE.turn(state,'reply',id,t,{topic,channel:'chat',source,claims:cls.applied.filter(a=>a.op==='CLAIM')});
    if(token!==sessionToken)return;
  }
  soundscape.cue('receive');
  pending.delete(id);
  if(state.activeNpc===id&&activeWin==='chat')state.unread[id]=0;
  save();renderApp('chat');refreshIcons();PIPE.showEgo();
  if(online && !line && marekChat.enabled)showToast(L('Odpowiedź Marka pochodzi z czatu offline.',"Mark's reply came from offline chat."));
  else if(state.activeNpc!==id||activeWin!=='chat')showToast(name(id)+': '+msgtext(state.chats[id].at(-1)));
}
