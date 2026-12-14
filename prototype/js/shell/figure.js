'use strict';
globalThis.OS=globalThis.OS||{};
/* The two faces of the player: while a message is typed, a devil sits on the top right corner of the field being typed in when the draft works on
 * a person, an angel when it is a plain kind act, nothing for neutral talk. No text, no numbers. The shell holds no game rules: it
 * only asks TACTICS (game/tactics.js).
 *   OS.figure.show(side, win, at)   draws the figure ('devil' | 'angel') on the corner of `at` (the field; the window when none is given)    OS.figure.hide()   takes it away
 *   OS.figure.shown()           which side is on screen, or null     OS.figure.check(target)   reads the draft of a field now */
(()=>{
const FIELDS=['chat.box','mail.body'];
const svg=(s,px)=>SVG[s]?SVG[s].replace(/width="40" height="40"/,`width="${px||20}" height="${px||20}"`):'';
const el=()=>document.querySelector('#egoFigure');
const SVG={
  devil:'<svg viewBox="0 0 24 24" width="40" height="40" shape-rendering="crispEdges" aria-hidden="true"><path fill="#a02020" d="M3 2h3v3H3zM18 2h3v3h-3zM5 5h2v2H5zM17 5h2v2h-2z"/><path fill="#d83a30" d="M5 7h14v12H5zM7 19h10v2H7z"/><path fill="#1a1010" d="M8 11h3v2H8zM13 11h3v2h-3zM9 16h6v1H9z"/></svg>',
  angel:'<svg viewBox="0 0 24 24" width="40" height="40" shape-rendering="crispEdges" aria-hidden="true"><path fill="#e8c43a" d="M7 2h10v2H7zM6 3h1v2H6zM17 3h1v2h-1z"/><path fill="#f4ecdc" d="M5 7h14v12H5zM7 19h10v2H7z"/><path fill="#3a3a4a" d="M8 11h3v2H8zM13 11h3v2h-3zM10 16h4v1h-4z"/></svg>'
};
let side=null,raf=0,owner=null;

function show(s,win,at){
  if(!SVG[s]||!win)return hide();
  const host=document.querySelector('.frame')||document.body;
  let f=el();
  if(!f){f=document.createElement('div');f.id='egoFigure';f.className='ego-figure hidden';f.setAttribute('aria-hidden','true');host.appendChild(f)}
  if(side!==s||f.classList.contains('hidden')){f.dataset.side=s;f.innerHTML=svg(s,40)}
  const frame=document.querySelector('.frame'),sc=scaleFactor||1;
  if(frame&&win.getBoundingClientRect){
    const fr=frame.getBoundingClientRect(),r=(at&&at.getBoundingClientRect?at:win).getBoundingClientRect();
    f.style.left=((r.right-fr.left)/sc-46)+'px';f.style.top=((r.top-fr.top)/sc-34)+'px';   // it sits on the top edge, a little in from the corner
  }
  f.classList.remove('hidden');
  side=s;owner=win;
}
function hide(){
  const f=el();
  if(f)f.classList.add('hidden');
  side=null;owner=null;
}
const fieldIs=t=>FIELDS.some(n=>{const f=OS.input&&OS.input.field?OS.input.field(n):null;return f&&f===t});
const covered=()=>OS.dialog&&OS.dialog.onOverlay&&OS.dialog.onOverlay();
function check(t){
  if(!t||!fieldIs(t))return;
  const win=t.closest?t.closest('.win'):null;
  if(!win||covered()||!String(t.value||'').trim())return hide();
  const r=TACTICS.read(t.value);
  if(r.side)show(r.side,win,t);else hide();
}
OS.figure={show,hide,shown:()=>side,check,svg:s=>svg(s,20)};

let pending=null;
document.addEventListener('input',e=>{
  pending=e.target;
  if(raf||!globalThis.requestAnimationFrame)return check(pending);
  raf=requestAnimationFrame(()=>{raf=0;check(pending)});
},true);
// EGO types through the shell: the field follows when the typing is done, when a hint goes away or is taken, and once a beat while a figure stands.
const again=()=>{const f=FIELDS.map(n=>OS.input&&OS.input.field?OS.input.field(n):null).find(x=>x&&x.closest&&x.closest('.win')&&!x.closest('.win').classList.contains('hidden')&&String(x.value||'').trim());if(f)check(f);else if(side)hide()};
BUS.on('input.done',d=>{const f=d&&OS.input.field?OS.input.field(d.control):null;if(f)check(f)});
BUS.on('balloon.hidden',again);BUS.on('hint.taken',again);
if(globalThis.SESSION&&SESSION.onBeat)SESSION.onBeat(()=>{if(side)again()});
BUS.on('window.closed',()=>{if(!owner||!owner.isConnected||owner.classList.contains('hidden'))hide()});
BUS.on('dialog.opened',()=>{if(covered())hide()});
// After a send the field is emptied by script (no input event): the page asks again when it changed.
BUS.on('control.activated',()=>{if(side&&owner){const f=FIELDS.map(n=>OS.input.field(n)).find(x=>x&&owner.contains&&owner.contains(x));if(!f||!String(f.value||'').trim())hide()}});
})();
