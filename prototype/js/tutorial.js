'use strict';
/* The guided first evening has no card of its own: EGO's balloon leads it (hints.js, HINTS.guide*), the clock waits for each step (clockHeld in tutorial-settings.js).
   This file only lights the thing the current step points at (HINTS.guideTarget) and keeps the old entry points alive:
   tutorialDid(n) is called from the game when something happened (a message sent, a capture taken): it just asks for a re-check. */
let tutorialRAF=0;
function hideTutorial(){const l=$('#tutorialLayer');if(l)l.classList.add('hidden')}
function queueTutorial(){if(tutorialRAF||typeof requestAnimationFrame!=='function')return;tutorialRAF=requestAnimationFrame(()=>{tutorialRAF=0;renderTutorial()})}
function tutorialDid(){queueTutorial()}
// Ends the guided evening: EGO takes over at once with its ordinary hints.
function finishTutorial(){if(typeof HINTS!=='undefined'&&HINTS.guideEnd)HINTS.guideEnd(state,true);hideTutorial();if(typeof HINTS!=='undefined'&&HINTS.flush)HINTS.flush(state)}
// Settings, "Uruchom samouczek": the guide leads again from its first step.
function restartTutorial(){
  if(!state.started)return;
  $('.frame').inert=false;soundscape.enter('desktop');$('#startMenu').classList.add('hidden');$('#overlay').classList.add('hidden');
  if(typeof HINTS!=='undefined'&&HINTS.guideStart)HINTS.guideStart(state);
  save();queueTutorial();if(typeof HINTS!=='undefined'&&HINTS.flush)HINTS.flush(state);
}
function renderTutorial(){
  const layer=$('#tutorialLayer');if(!layer)return;
  if(typeof HINTS==='undefined'||!HINTS.guideSync||!state.started){hideTutorial();return}
  HINTS.guideSync(state);
  if(!$('#overlay').classList.contains('hidden')||$('#goalCard')||$('#daySummary')){hideTutorial();return}
  const sel=HINTS.guideTarget(state);if(!sel){hideTutorial();return}
  const el=$(sel);if(!el||!el.getClientRects().length){hideTutorial();return}
  const frame=$('.frame').getBoundingClientRect(),s=scaleFactor||1,r=el.getBoundingClientRect();
  const T={l:(r.left-frame.left)/s,t:(r.top-frame.top)/s,r:(r.right-frame.left)/s,b:(r.bottom-frame.top)/s};
  const focus=$('#tutorialFocus');
  layer.classList.remove('hidden');
  Object.assign(focus.style,{left:`${Math.max(1,T.l-4)}px`,top:`${Math.max(1,T.t-4)}px`,width:`${T.r-T.l+8}px`,height:`${T.b-T.t+8}px`});
}
// Virtual typing for any caller (the EGO hints' "Wpisz"): types `text` into the chat input; a real keystroke stops it. The player still sends.
const virtualTyping={text:'',i:0,timer:0};
function virtualType(text){
  const v=virtualTyping;clearTimeout(v.timer);
  const box=$('#chatInput');if(!box)return false;
  Object.assign(v,{text:String(text||''),i:0,timer:0});box.value='';box.focus();
  const step=()=>{v.timer=0;const b=$('#chatInput');
    if(!b||(v.i>0&&b.value!==v.text.slice(0,v.i)))return;
    v.i++;b.value=v.text.slice(0,v.i);b.dispatchEvent(new Event('input',{bubbles:true}));
    if(v.i<v.text.length)v.timer=setTimeout(step,35)};
  v.timer=setTimeout(step,35);return true;
}
