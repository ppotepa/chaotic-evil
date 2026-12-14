'use strict';
const mailFrom=m=>m.fromId?name(m.fromId):m.fromB?tr(m.fromB):m.from;
function mailHtml(){let rows=state.mail.filter(m=>m.folder===mailFolder),m=rows.find(m=>m.id===selectedMail)||rows[0],fromOrg=!!m&&!!(m.fromB||(m.fromId&&!state.contacts[m.fromId]));return `<div class="mail-grid"><aside class="folderpane"><h4>${L('Foldery','Folders')}</h4>${[['inbox',L('Odebrane','Inbox')],['sent',L('Wysłane','Sent')]].map(([k,t])=>`<button class="folderbtn ${mailFolder===k?'selected':''}" data-folder="${k}">▣ ${t} (${state.mail.filter(m=>m.folder===k).length})</button>`).join('')}<p class="muted">${L('Konto: it@home.invalid','Account: it@home.invalid')}</p></aside><div class="mail-main"><div class="toolbar"><button class="classic" data-act="newmail">✉ ${L('Nowa','New')}</button><button class="classic" data-act="replymail" ${!m||m.folder==='sent'||(DEMO_HIDE&&fromOrg)?'disabled':''}>↩ ${L('Odpowiedz','Reply')}</button><button class="classic primary mail-send" type="submit" form="mailCompose" data-act="sendmail" disabled title="${L('Najpierw napisz wiadomość: Nowa albo Odpowiedz','Write a message first: New or Reply')}">➤ ${L('Wyślij','Send')}</button></div><div class="mail-list">${rows.length?rows.map(r=>`<button class="mailrow ${m?.id===r.id?'selected':''} ${!r.read?'unread':''}" data-mail="${esc(r.id)}"><span>${esc(mailFrom(r))}</span><span>${esc(pl()?r.subjectPL:r.subjectUS)}</span><span>${esc(shortDate(r.day??0))}</span></button>`).join(''):`<div class="empty">${L('Folder pusty','Empty folder')}</div>`}</div><div class="mailread">${m?`<h3>${esc(pl()?m.subjectPL:m.subjectUS)}</h3><div class="meta">${L('Od','From')}: ${esc(mailFrom(m))} · ${esc(shortDate(m.day??0))} ${esc(m.date)}</div><div>${esc(msgtext(m)).replace(/\n/g,'<br>')}</div>${m.attachment?`<span class="attachment">▣ ${esc(m.attachment.filename)}</span>`:''}`:`<div class="empty">${L('Wybierz wiadomość.','Select a message.')}</div>`}</div></div></div>`}
function composeMail(reply){let m=state.mail.find(m=>m.id===selectedMail)||state.mail.find(m=>m.folder==='inbox');let w=$('#win-mail');w.querySelector('.mailread').innerHTML=`<form id="mailCompose" data-reply-to="${reply&&m?.folder==='inbox'?esc(String(m.id)):''}"><label>${L('Do','To')}<br><select name="to" style="width:100%;padding:5px;margin:4px 0">${[...Object.keys(state.contacts),...(DEMO_HIDE?[]:Object.keys(ORGS))].map(id=>`<option value="${id}" ${reply&&(m?.fromId===id||m?.from===name(id))?'selected':''}>${esc(name(id))}</option>`).join('')}</select></label><label>${L('Temat','Subject')}<br><input name="subject" required maxlength="100" style="width:100%;padding:5px;margin:4px 0" value="${reply&&m?'Re: '+esc(pl()?m.subjectPL:m.subjectUS):''}"></label><textarea name="body" required maxlength="2000" placeholder="${L('Treść wiadomości','Message body')}" style="width:100%;height:95px;padding:6px"></textarea><label class="attachment">${L('Załącznik (opcjonalnie)','Attachment (optional)')}<select name="attachment" style="width:100%"><option value="">—</option>${state.archives.map(a=>`<option value="${esc(a.id)}">${esc(capName(a))}</option>`).join('')}</select></label></form>`;const sb=w.querySelector('[data-act="sendmail"]');if(sb){sb.disabled=false;sb.title=''}}
// The context of a capture (docs/game-model.md 14a.8): Kiedy · Gdzie · Kto · Dlaczego · Co znaczy. No numbers beyond the date and the time.
function archiveContext(a){
  const when=shortDate(a.day)+(Number.isFinite(a.minute)?' '+hhmm(a.minute):'');
  const cap=(state.world&&state.world.caps&&state.world.caps[a.id])||a;
  const why=cap.whyText?'EGO: '+cap.whyText:(cap.why&&cap.why!=='player'?L('podpowiedź EGO','an EGO hint'):L('z własnej woli','my own move'));
  const TOPIC={files:['pliki z firmy','the company files'],deposit:['kaucja','the deposit'],drive:['dysk','the drive'],photo:['zdjęcia','the photos'],handover:['przekazanie','the handover'],rumour:['plotka','a rumour'],meeting:['zebranie klubu','the club meeting'],hall:['sala','the hall']};
  const mk=cap.means||a.means;
  const means=mk?(TOPIC[mk]?L(TOPIC[mk][0],TOPIC[mk][1]):String(mk).replace(/[_:.-]+/g,' ')):L('jeszcze nic pewnego','nothing certain yet');
  const row=(k,v)=>`<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`;
  return `<table class="archive-context">${row(L('Kiedy','When'),when)}${row(L('Gdzie','Where'),a.app||a.displayName||L('Pulpit','Desktop'))}${row(L('Kto','Who'),a.npc?name(a.npc):L('nikt','nobody'))}${row(L('Dlaczego','Why'),why)}${row(L('Co znaczy','What it means'),means)}</table>`;
}
function capName(a){const base=captureFileName(a),all=state.archives||[],i=all.indexOf(a);let older=0;if(i>=0)for(let j=i+1;j<all.length;j++)if(captureFileName(all[j])===base)older++;return older?base+' ('+(older+1)+')':base}
function archiveHtml(){let a=state.archives.find(x=>x.id===selectedArchive)||state.archives[0];return `<div class="archive-grid"><aside class="archive-list"><h4>▰ ${L('Zrzuty','Captures')}</h4>${state.archives.map(x=>`<button class="archive-entry ${a?.id===x.id?'selected':''}" data-archive="${esc(x.id)}">▣ ${esc(capName(x))}<br><small>${esc(x.created)}</small></button>`).join('')}</aside><div class="archive-preview">${a?`<div class="filetoolbar"><b>${esc(capName(a))}</b><button class="classic" data-act="exportcapture" data-id="${esc(a.id)}">${L('Zapisz jako…','Save as…')}</button><button class="classic" data-act="deletecapture" data-id="${esc(a.id)}">${L('Usuń','Delete')}</button></div>${archiveContext(a)}<img class="capture-image" alt="${L('Zrzut','Capture')}" src="${snapshotImage(a)}"><p class="muted">${esc(a.created)}</p>${''}`:`<h3>${L('Moje dokumenty','My Documents')}</h3><p>${L('Folder jest pusty. Zrzut zrobisz klawiszem Print Screen.','The folder is empty. Press Print Screen to make a capture.')}</p>`}</div></div>`}
function snapshotImage(a){if(a.kind==='snip')return snipImage(a);let canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');canvas.width=700;ctx.font='14px Tahoma,Arial';let rows=[];for(let m of a.messages){let text=m.text||'',parts=[];for(let para of text.split('\n')){let line='';for(let word of para.split(/\s+/)){if(ctx.measureText(line+' '+word).width>642&&line){parts.push(line);line=word}else line+=(line?' ':'')+word}parts.push(line)}rows.push({m,parts})}canvas.height=Math.min(12000,66+rows.reduce((n,r)=>n+39+18*r.parts.length,0));ctx.fillStyle='#fff';ctx.fillRect(0,0,700,canvas.height);ctx.fillStyle=a.year<2009?'#2459c4':'#39516d';ctx.fillRect(0,0,700,33);ctx.font='bold 15px Tahoma,Arial';ctx.fillStyle='#fff';ctx.fillText(a.app+' — '+a.displayName,15,22);ctx.fillStyle='#eef1f4';ctx.fillRect(0,33,700,25);ctx.fillStyle='#66717d';ctx.font='12px Tahoma,Arial';ctx.fillText(a.created,15,50);let y=79;for(let r of rows){ctx.font='bold 13px Tahoma,Arial';ctx.fillStyle=r.m.who==='it'?'#345e9a':'#396a27';ctx.fillText((r.m.who==='it'?itName():a.displayName)+'  '+r.m.at,15,y);ctx.font='14px Tahoma,Arial';ctx.fillStyle='#20252d';y+=21;for(let t of r.parts){ctx.fillText(t,15,y,670);y+=18}y+=18}return canvas.toDataURL('image/png')}

// A toast for a letter that arrived while It is at the computer: who wrote and the subject (the sound is played by clockNews).
let mailAttn=false;
function mailNotice(rec){
  const m=rec&&state.mail.find(x=>x.week===rec.id);
  const who=m?m.from:'',subj=m?L(m.subjectPL,m.subjectUS):'';
  if(activeWin!=='mail')mailAttn=true;
  globalThis.OS?.notify({text:L('Nowa poczta','New mail')+(who?': '+who:'')+(subj?' · '+subj:''),kind:'mail',rank:3});
}
// The compose form is sent (the control 'mail.send'; f = {to,subject,body,attachment}).
// PIPE.sendMail files the letter, shows an attachment to the listener and classifies the words (docs/world-model.md); it returns at once unless a model hook is set.
function submitMail(f){
  const id=String(f.to),subject=String(f.subject);
  if(OS.input.actor()==='ego'){
    const a=EGO.runner.attempt();
    if(!a||a.type!=='send_capture'||a.state!==state||a.day!==state.day||a.npc!==id||
      a.text!==String(f.body)||a.subject!==subject||a.attachment!==f.attachment||
      !state.archives.some(x=>x.id===f.attachment)||OS.top()!=='mail'||OS.isMinimized('mail')||!a.valid())return false;
    a.commit();
  }
  const st=state,token=sessionToken,sentDay=st.day;
  const current=()=>st===state&&token===sessionToken&&sentDay===st.day&&!st.over;
  let answerPromise=null;
  const sent=PIPE.sendMail(state,{toId:id,subject,body:String(f.body),attachmentId:f.attachment||null,
    current,source:OS.input.actor(),replyTo:f.replyTo,
    // Reserve the incoming answer at send time, before classification can wait on a model.
    reserve:r=>{answerPromise=CLOCK.answerMail(st,{to:id,subject,body:r.mail.text,topic:r.topic,source:r.mail.id,current:()=>current()&&st.mail.includes(r.mail)})}
  });
  const m=state.mail[0];
  soundscape.cue('post');
  selectedMail=m.id;mailFolder='sent';save();OS.refresh('mail');
  OS.notify({text:L('Wiadomość wysłana w sieci gry.','Message sent in the game network.'),kind:'info',rank:4});
  Promise.resolve(sent).then(()=>{if(current()){PIPE.showEgo();save();OS.refresh('icons');OS.refresh('chat')}});
  mailPending++;
  // The answer is already reserved at the instant PIPE.sendMail starts classification.
  Promise.resolve(sent).then(r=>{
    if(!current()||(r&&r.busted))return null;
    return answerPromise;
  }).catch(()=>null).finally(()=>{if(token===sessionToken){mailPending--;save()}});
  return sent;
}
