'use strict';
$('#startBtn').addEventListener('click',()=>$('#startMenu').classList.toggle('hidden'));
// Input unlocks audio, including keyboard navigation on the title screen.
document.addEventListener('click',soundscape.unlock,true);
document.addEventListener('keydown',soundscape.unlock,true);
document.addEventListener('visibilitychange',soundscape.visibility);
document.addEventListener('change',e=>{
  if(e.target.id==='marekSetting')marekChat?.setEnabled(e.target.checked);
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
document.addEventListener('click',e=>{let b=e.target.closest('[data-open],[data-task],[data-window],[data-contact],[data-act],[data-folder],[data-mail],[data-web],[data-archive],[data-digit],[data-choice],[data-dial]');if(!b)return;let d=b.dataset;
 if(d.choice!==undefined){resolveChoice(Number(d.choice));return}if(d.open){openApp(d.open);return}if(d.task){let w=$('#win-'+d.task);if(!w)return;if(w.classList.contains('minimized')){w.classList.remove('minimized');focusWin(d.task);if(d.task==='chat'){readContact(state.activeNpc);renderApp('chat')}}else if(activeWin===d.task){w.classList.add('minimized');nextFocus()}else{focusWin(d.task);if(d.task==='chat'){readContact(state.activeNpc);renderApp('chat')}}return}if(d.window){let w=b.closest('.win');if(d.window==='close'){w.remove();nextFocus()}else if(d.window==='min'){w.classList.add('minimized');nextFocus()}else w.classList.toggle('max');return}if(d.contact){let box=$('#chatInput');if(box)box.value='';state.activeNpc=d.contact;readContact(d.contact);renderApp('chat');refreshIcons();tutorialDid(1);return}if(d.folder){mailFolder=d.folder;selectedMail=null;renderApp('mail');return}if(d.mail){selectedMail=d.mail;let m=state.mail.find(x=>x.id===d.mail);if(m)m.read=true;renderApp('mail');refreshIcons();save();return}if(d.web){webPage=d.web;renderApp('web');return}if(d.archive){selectedArchive=d.archive;renderApp('archive');return}if(d.dial){phoneNumber=d.dial;phoneText='';renderApp('phone');return}if(d.digit){if(phoneNumber.length<15)phoneNumber+=d.digit;phoneText='';renderApp('phone');return}
 switch(d.act){case'send':sendChat();break;case'capture':capture();break;case'newmail':composeMail(false);break;case'replymail':composeMail(true);break;case'navigate':{let v=$('#address').value.toLowerCase();webPage=/market|allegro|ebay|aukc/.test(v)?'market':/forum/.test(v)?'forum':/institut|polic/.test(v)?'institutions':'home';renderApp('web');break}case'exportcapture':{let a=state.archives.find(x=>x.id===d.id);if(a){let link=document.createElement('a');link.download=a.filename;link.href=snapshotImage(a);link.click()}break}case'deletecapture':snapCache.delete(d.id);state.archives=state.archives.filter(a=>a.id!==d.id);selectedArchive=null;save();renderApp('archive');break;case'call':callPhone();break;case'hang':soundscape.cue('hang');phoneNumber='';phoneText=L('Połączenie zakończone','Call ended');renderApp('phone');break;case'boot':boot();break;case'skipboot':case'login':enterDesktop();break;case'logout':launcher();break;case'launcher':launcher();break;case'continue':enterDesktop();break;case'new-game':newGame();break;case'language':changeLanguage(d.lang);break;case'settings':settingsScreen();break;case'settings-back':settingsBack();break;case'tutorial-restart':restartTutorial();break;case'tutorial-skip':finishTutorial();break;case'time-menu':toggleTimeMenu();break;case'time-wait':state.minute=Math.min(1439,state.minute+Number(d.min));PRESENCE.tick(state);toggleTimeMenu();refreshTop();save();if($('#win-chat'))renderApp('chat');break;case'time-skip':advancePlay(d.days==='event'?(STORY.find(e=>e.day>state.day)?.day??MAX_DAY):state.day+Number(d.days));break;case'nextday':inGameDay();break;case'calendar':openApp('calendar');break;case'reset':if(confirm(L('Rozpocząć nową rozgrywkę?','Start a new session?'))){let region=state.region,fx=state.fx,prefs=soundPrefs();sessionToken++;marekChat?.setEnabled(false);state=initial();state.region=region;state.fx=fx;Object.assign(state,prefs);injectEpisode(STORY[0]);pending.clear();document.querySelectorAll('.win').forEach(w=>w.remove());activeWin=null;selectedArchive=null;selectedMail=null;mailFolder='inbox';phoneNumber='';phoneText='';webPage='home';save();refreshAll();launcher()}break;}
});
document.addEventListener('keyup',e=>{if(e.key==='PrintScreen'&&!snip){e.preventDefault();capture()}});
document.addEventListener('keydown',e=>{if(snip&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();endSnip()}},true);
document.addEventListener('keydown',e=>{if(e.target.id==='chatInput'&&e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendChat()}if(e.target.id==='address'&&e.key==='Enter'){e.preventDefault();document.querySelector('[data-act="navigate"]').click()}if(e.key==='Escape'){$('#startMenu').classList.add('hidden');$('#timeMenu').classList.add('hidden');if(!$('#overlay').classList.contains('hidden')&&$('#overlay').querySelector('.ce-settings'))settingsBack()}});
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
  setTimeout(()=>{
    if(token!==sessionToken)return;
    mailPending--;
    const pair=state.contacts[id]?freeReply(id,m.text,topic):B('Dziękujemy za wiadomość. Samo otrzymanie korespondencji nie potwierdza jej treści.','Thank you for the message. Receiving correspondence does not verify its contents.');
    addMail(id,B('Re: '+subject,'Re: '+subject),pair);
    soundscape.cue('mail');
    save();renderApp('mail');refreshIcons();showToast(L('Nowa wiadomość od ','New mail from ')+name(id));
  },950);
});

