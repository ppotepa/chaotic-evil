'use strict';
$('#startBtn').addEventListener('click',()=>$('#startMenu').classList.toggle('hidden'));
// Input unlocks audio, including keyboard navigation on the title screen.
document.addEventListener('click',soundscape.unlock,true);
document.addEventListener('keydown',soundscape.unlock,true);
document.addEventListener('visibilitychange',soundscape.visibility);
document.addEventListener('change',e=>{
  if(e.target.id==='fxSetting')state.fx=e.target.checked;
  if(e.target.id==='introSetting')state.intro=e.target.checked;
  if(e.target.id==='soundSetting')setSound(e.target.checked);
  save();
});
document.addEventListener('input',e=>{
  const channel=e.target.dataset.volume;
  if(!channel)return;
  state.volumes[channel]=e.target.valueAsNumber;
  updateMixer();
  soundscape.mix();
  save();
});
document.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button)return;
  const d=button.dataset;
  if(d.preview){soundscape.preview(d.preview);return}
  if(button.id==='traySound'){setSound(!state.sound);return}
  if(d.digit||d.dial)soundscape.cue('key');
  else if(d.open||d.task)soundscape.cue('open');
  else if(d.window)soundscape.cue('close');
  else if(d.contact||d.mail||d.folder||d.web||d.archive||d.act==='navigate')soundscape.cue('click');
});
document.addEventListener('click',e=>{let b=e.target.closest('[data-open],[data-task],[data-window],[data-contact],[data-act],[data-folder],[data-mail],[data-web],[data-archive],[data-digit],[data-dial]');if(!b)return;let d=b.dataset;
 if(d.open){openApp(d.open);return}if(d.task){let w=$('#win-'+d.task);if(!w)return;if(w.classList.contains('minimized')){w.classList.remove('minimized');focusWin(d.task);if(d.task==='chat'){readContact(state.activeNpc);renderApp('chat')}}else if(activeWin===d.task){w.classList.add('minimized');nextFocus()}else{focusWin(d.task);if(d.task==='chat'){readContact(state.activeNpc);renderApp('chat')}}return}if(d.window){let w=b.closest('.win');if(d.window==='close'){w.remove();nextFocus()}else if(d.window==='min'){w.classList.add('minimized');nextFocus()}else w.classList.toggle('max');return}if(d.contact){let box=$('#chatInput');if(box&&d.contact===state.activeNpc){readContact(d.contact);b.querySelector('.unread')?.remove();return}if(box)chatDrafts[state.activeNpc]=box.value;state.activeNpc=d.contact;readContact(d.contact);renderApp('chat');refreshIcons();tutorialDid(1);return}if(d.folder){mailFolder=d.folder;selectedMail=null;renderApp('mail');return}if(d.mail){selectedMail=d.mail;let m=state.mail.find(x=>x.id===d.mail);if(m)m.read=true;renderApp('mail');refreshIcons();save();return}if(d.web){webPage=d.web;renderApp('web');return}if(d.archive){selectedArchive=d.archive;renderApp('archive');return}if(d.dial){phoneNumber=d.dial;phoneText='';renderApp('phone');return}if(d.digit){if(phoneNumber.length<15)phoneNumber+=d.digit;phoneText='';renderApp('phone');return}
 switch(d.act){case'send':sendChat();break;case'capture':capture();break;case'newmail':composeMail(false);break;case'replymail':composeMail(true);break;case'navigate':{let v=$('#address').value.toLowerCase();webPage=DEMO_HIDE?'forum':/market|allegro|ebay|aukc/.test(v)?'market':/forum/.test(v)?'forum':/institut|polic/.test(v)?'institutions':'home';renderApp('web');break}case'exportcapture':{let a=state.archives.find(x=>x.id===d.id);if(a){let link=document.createElement('a');link.download=capName(a)+'.png';link.href=snapshotImage(a);link.click()}break}case'deletecapture':snapCache.delete(d.id);state.archives=state.archives.filter(a=>a.id!==d.id);selectedArchive=null;save();renderApp('archive');break;case'hang':soundscape.cue('hang');phoneNumber='';phoneText=L('Połączenie zakończone','Call ended');renderApp('phone');break;case'boot':boot();break;case'skipboot':case'login':enterDesktop();break;case'logout':launcher();break;case'launcher':launcher();break;case'continue':resetRuntime();enterDesktop();break;case'new-game':newGame();break;case'language':changeLanguage(d.lang);break;case'language-toggle':changeLanguage(pl()?'US':'PL');break;case'settings':settingsScreen();break;case'settings-back':settingsBack();break;case'tutorial-restart':restartTutorial();break;case'tutorial-skip':finishTutorial();break;case'time-wait':playWait();break;case'nextday':playSleep();break;case'calendar':openApp('calendar');break;case'reset':if(confirm(L('Rozpocząć nową rozgrywkę?','Start a new session?'))){let region=state.region,fx=state.fx,prefs=soundPrefs();sessionToken++;state=initial();state.region=region;state.fx=fx;Object.assign(state,prefs);CLOCK.start(state);pending.clear();document.querySelectorAll('.win').forEach(w=>w.remove());activeWin=null;selectedArchive=null;selectedMail=null;mailFolder='inbox';phoneNumber='';phoneText='';webPage='home';save();refreshAll();launcher()}break;}
});
document.addEventListener('keyup',e=>{if(e.key==='PrintScreen'&&!snip){e.preventDefault();capture()}});
document.addEventListener('keydown',e=>{if(snip&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();endSnip()}},true);
document.addEventListener('keydown',e=>{if(e.target.id==='chatInput'&&e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendChat()}if(e.target.id==='address'&&e.key==='Enter'){e.preventDefault();document.querySelector('[data-act="navigate"]').click()}if(e.key==='Escape'){const menu=!$('#startMenu').classList.contains('hidden')||!$('#timeMenu').classList.contains('hidden'),typed=/^(TEXTAREA|INPUT)$/.test(e.target.tagName)&&e.target.value;$('#startMenu').classList.add('hidden');$('#timeMenu').classList.add('hidden');if(!$('#overlay').classList.contains('hidden')){if($('#overlay').querySelector('.ce-settings'))settingsBack();return}if(menu||document.querySelector('#ctxMenu,#goalCard,#daySummary,#ending,.snip-layer'))return;if(typed){e.target.blur();return}closeTopWindow()}});
// Esc closes the window in front (the clock is not touched).
function closeTopWindow(){const ws=[...document.querySelectorAll('.win:not(.minimized)')].sort((a,b)=>Number(b.style.zIndex)-Number(a.style.zIndex));if(!ws[0])return;ws[0].remove();nextFocus()}
// A disabled "Czekaj" / "Idź spać" ignores the pointer, so the click lands on the bar: find the button under it and say why it is off.
document.addEventListener('click',e=>{const bar=e.target.closest&&e.target.closest('.time-controls');if(!bar||e.target.closest('button:not(:disabled)'))return;const b=[...bar.querySelectorAll('button:disabled')].find(x=>{const q=x.getBoundingClientRect();return e.clientX>=q.left&&e.clientX<=q.right&&e.clientY>=q.top&&e.clientY<=q.bottom});if(b)showToast(timeReason())});
// Notices: two at a time, the rest wait their turn (the corner column of docs/director-review.md 8.2).
if(typeof presenceToast==='function'){const base=presenceToast,wait=[];let timer=0;const up=()=>document.querySelectorAll('#presenceToasts .ptoast').length;const pump=()=>{timer=0;while(wait.length&&up()<2){const[t,s]=wait.shift();base(t,s)}if(wait.length)timer=setTimeout(pump,400)};presenceToast=function(text,st){if(state&&state.over)return;if(!wait.length&&up()<2){base(text,st);return}if(wait.length>=8)wait.shift();wait.push([text,st]);if(!timer)timer=setTimeout(pump,400)}}
document.addEventListener('submit',e=>{
  if(e.target.id!=='mailCompose')return;
  e.preventDefault();
  const f=new FormData(e.target),id=String(f.get('to')),subject=String(f.get('subject'));
  // PIPE.sendMail files the letter, shows an attachment to the listener and classifies the words (docs/world-model.md); it returns at once unless a model hook is set.
  const sent=PIPE.sendMail(state,{toId:id,subject,body:String(f.get('body')),attachmentId:f.get('attachment')||null});
  const m=state.mail[0],topic=state.contacts[id]&&(topicOf(id,m.text)||topicOf(id,subject));
  soundscape.cue('post');
  selectedMail=m.id;mailFolder='sent';save();renderApp('mail');
  showToast(L('Wiadomość wysłana w sieci gry.','Message sent in the game network.'));
  Promise.resolve(sent).then(()=>{PIPE.showEgo();save();refreshIcons();renderApp('chat')});
  const token=sessionToken;
  mailPending++;
  // The answer is asked from the model (channel mail) or scripted, and scheduled in game time; it arrives with the clock.
  Promise.resolve(sent).then(r=>{
    if(token!==sessionToken||(r&&r.busted))return null;
    return CLOCK.answerMail(state,{to:id,subject,body:m.text,topic});
  }).catch(()=>null).finally(()=>{if(token===sessionToken){mailPending--;save()}});
});

