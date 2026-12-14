globalThis.OS=globalThis.OS||{};
/* The controls of the shell itself, by name: icons and taskbar buttons, window buttons, the main menu, settings, the time buttons, the keys.
 * A control is named by its data-act value, or by the data attribute that marks it (data-open="chat" is the control "open").
 * Each program registers its own controls in shell/programs.js. ui.js turns a click or a key into OS.activate(name, data). */
(()=>{
const c=OS.control;
c('open',d=>OS.open(d.open));
c('task',d=>OS.toggleTask(d.task));
c('titlebar',d=>OS.focus(d.titlebar));   // a window's title bar (a click on it brings the window forward)
c('win',d=>OS.focus(d.win));
c('window',d=>{
  if(!d.app)return;
  if(d.window==='close')OS.close(d.app);else if(d.window==='min')OS.minimize(d.app);else OS.toggleMax(d.app);
});
c('capture',()=>capture());
OS.capture.sink(keepSnip);   // what a measured layout becomes (capture.js)
c('boot',()=>boot());
c('skipboot',()=>enterDesktop());
c('login',()=>enterDesktop());
c('logout',()=>launcher());
c('launcher',()=>launcher());
c('continue',()=>{resetRuntime();enterDesktop()});
c('new-game',()=>newGame());
c('language',d=>changeLanguage(d.lang));
c('language-toggle',()=>changeLanguage(pl()?'US':'PL'));
c('settings',()=>settingsScreen());
c('settings-back',()=>settingsBack());
c('tutorial-restart',()=>restartTutorial());
c('tutorial-skip',()=>finishTutorial());
c('time-wait',()=>playWait());
c('nextday',()=>playSleep());
c('calendar',()=>OS.open('calendar'));
c('reset',()=>{
  if(!confirm(L('Rozpocząć nową rozgrywkę?','Start a new session?')))return;
  const prefs=SETTINGS.keep(['region','fx','sound','volumes']);
  sessionToken++;state=initial();SETTINGS.restore(['region','fx','sound','volumes'],prefs);
  CLOCK.start(state);pending.clear();OS.closeAll();activeWin=null;
  selectedArchive=null;selectedMail=null;mailFolder='inbox';phoneNumber='';phoneText='';webPage='home';
  OS.refresh('all');save();launcher();
});
// The keys. Enter in the chat box sends, Enter in the address bar goes; Esc shuts what is open, last in front, and at the end the top window.
c('enter',(d,el)=>{
  if(el.id==='chatInput')OS.activate('send');
  else if(el.id==='address'){soundscape.cue('click');OS.activate('navigate')}
});
c('escape',(d,el)=>{
  const menu=OS.start.shown()||!$('#timeMenu').classList.contains('hidden'),typed=/^(TEXTAREA|INPUT)$/.test(el.tagName)&&el.value;
  OS.start.hide();$('#timeMenu').classList.add('hidden');
  if(!$('#overlay').classList.contains('hidden')){if($('#overlay').querySelector('.ce-settings'))settingsBack();return}
  if(menu||document.querySelector('#ctxMenu,#goalCard,#daySummary,#ending,.snip-layer'))return;
  if(typed){el.blur();return}
  OS.closeTop();
});
})();
