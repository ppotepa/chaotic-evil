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
// Notices: one queue with a rank (docs/game-model.md 14b.10). Two show at a time; the rest wait in the order of noticePlan (render-chat.js).
// Notices wait while the goal card, the diary or the reckoning is open; one about a chat that is open and in view is not shown at all.
if(typeof presenceToast==='function'){
  const base=presenceToast;let wait=[],timer=0,seq=0;
  const up=()=>document.querySelectorAll('#presenceToasts .ptoast').length;
  const dialogOpen=()=>!!document.querySelector('#goalCard,#daySummary,#ending');
  const nowMin=()=>(state.day||0)*1440+(state.minute||0);
  const inView=id=>{const w=id&&document.querySelector('#win-chat');return !!w&&!w.classList.contains('minimized')&&state.activeNpc===id&&activeWin==='chat'};
  const flush=()=>{
    timer=0;
    const r=noticePlan(wait,nowMin(),{free:dialogOpen()?0:2-up(),lang:pl()?'pl':'en'});
    wait=r.wait;
    for(const n of r.show)base(n.text,n.st,n.ms);
    if(wait.length)timer=setTimeout(flush,400);
  };
  presenceToast=function(text,st,meta){
    if(state&&state.over)return;
    const m=noticeMeta(text,st,meta,state.contacts);
    if(m.who&&inView(m.who))return;
    BUS.emit(state,'notice.raised',{text,rank:m.rank,who:m.who||null},'shell');
    wait.push({text,st,rank:m.rank,who:m.who||null,state:m.state,name:m.name,t:nowMin(),seq:seq++,ms:m.ms});
    if(!timer)timer=setTimeout(flush,60);   // notices of one moment are ordered together before any shows
  };
  presenceToast.pending=()=>wait.slice();
}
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

