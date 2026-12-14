'use strict';
/* Starting a game and coming to the desktop (the state of a new game is SESSION.fresh, kernel/session.js).
 *   newGame(seed)     asks first when a game runs, carries the player's choices over, closes every window, seeds the week, runs the setup
 *   enterDesktop()    from the menu, the intro or the setup to the desktop; the goal of the week, then EGO leads the first evening
 *   resetRuntime()    drops queued presence replies and in-flight model turns of the previous game (new game and continue)
 *   randomSeed()      a fresh timeline per game (F12): random base36; a fixed value can be passed (tests, headless runs) */
function enterDesktop(){OS.dialog.closeOverlay();soundscape.enter('desktop');state.started=true;OS.refresh('all');save();if(!goalCard())queueTutorial()}
// The goal of the week, once per game; then EGO introduces itself and leads the first evening.
function goalCard(){if(state.goalShown||state.over)return false;state.goalShown=true;save();state.ui=Object.assign(state.ui||{},{booting:true,hold:1e9});const c=OS.dialog.open('card',{id:'goalCard',className:'goal-card',content:`<div><p>${esc(L('Masz tydzień. Do piątkowego zebrania klubu Marek ma upaść, a miasto ma uwierzyć, że to przewidziałeś.','You have a week. By the club meeting on Friday, Marek must fall, and the town must believe you saw it coming.'))}</p><button class="classic" data-goal="ok">${L('Zaczynamy','Let\'s go')}</button></div>`});OS.taskbar.sync();const b=c.querySelector('button');b.addEventListener('click',e=>{e.stopPropagation();OS.dialog.close('goalCard');if(state.tutorial===0)HINTS.guideStart(state);endBooting();queueTutorial()});b.focus();return true}
function resetRuntime(){PRESENCE.reset();LLM.reset()}
function randomSeed(){try{const a=new Uint32Array(2);crypto.getRandomValues(a);return a[0].toString(36)+a[1].toString(36)}catch{return Math.random().toString(36).slice(2,12)}}
function newGame(seed){
  if(state.started&&!confirm(L('Rozpocząć nową grę? Bieżący zapis zostanie zastąpiony.','Start a new game? The current save will be replaced.')))return;
  const prefs=SETTINGS.keep(SETTINGS.CARRIED);
  sessionToken++;resetRuntime();
  SESSION.fresh(prefs,typeof seed==='string'&&seed?seed:randomSeed());
  pending.clear();mailPending=0;OS.closeAll();activeWin=null;selectedArchive=null;selectedMail=null;mailFolder='inbox';phoneNumber='';phoneText='';webPage='home';
  CLOCK.start(state);BUS.emit(state,'session.reset',{cause:'newgame'},'shell');save();OS.refresh('all');
  const next=()=>{if(SETTINGS.get('intro'))boot();else enterDesktop()};
  SetupScreen.run(next);
}
