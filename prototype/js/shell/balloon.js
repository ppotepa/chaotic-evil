'use strict';
globalThis.OS=globalThis.OS||{};
/* EGO's balloon and the one highlight, as services of the shell (docs/architecture-review.md 2.3). The game (game/ego/) sends commands and
 * listens to events; it never touches the page.
 *
 *   OS.balloon.show(offer)      draws the balloon for an offer {id,kind,side,pl,en,lesson,act,button,guide}; BUS balloon.shown {id}
 *   OS.balloon.hide()           takes it away (BUS balloon.hidden {id})      OS.balloon.fade()  starts its fade
 *   OS.balloon.shown()          is it on screen    OS.balloon.working(on)  "Zrób to" is under way: the button waits
 *   OS.balloon.height()         what it takes of the screen (OS.notify places its column above it)
 *   OS.balloon.history(groups)  the history popup, through OS.dialog (kind popup, id egoLog); .history.close()
 *   Its buttons are named controls (control.activated): ego.do, ego.skip, ego.close, ego.button (the offer's own button), ego.history (the
 *   tray icon), ego.logclose.
 *   OS.highlight(name,{arg,ms,flash})  lights the control behind a name (OS.input.field; 'chat.new' = the lines of the open talk not seen yet): ms>0 for that long (a promise, BUS highlight.done),
 *                                      without ms it stays until OS.highlight.clear(). flash:true is the white flash of a capture.
 *   OS.highlight.follow(fn)            the lasting highlight is whatever fn() answers ({name,arg} | null) each time the page changes
 *   OS.highlight.sync()                draws it again now (the page calls it when it changed)
 *   OS.input.touched                   raised by every real key or pointer press of the player (a script that yields to the player reads it) */
BUS.declare(['balloon.shown','balloon.hidden','highlight.done'],{log:false});
(()=>{
const bal=()=>document.querySelector('#egoHint');
const layer=()=>document.querySelector('#tutorialLayer'),focusBox=()=>document.querySelector('#tutorialFocus');
let current=null;

// The balloon's tail points at the EGO icon in the tray (--tail = its distance from the balloon's right edge).
function pointTail(el){
  try{
    const t=document.querySelector('#trayEgo');if(!t)return;
    const tr=t.getBoundingClientRect(),er=el.getBoundingClientRect();if(!tr.width||!er.width)return;
    const sc=scaleFactor||1;
    el.style.setProperty('--tail',Math.max(8,Math.min(er.width/sc-30,(er.right-(tr.left+tr.width/2))/sc-8))+'px');
  }catch(e){}
}
const place=()=>{if(OS.notify&&OS.notify.place)OS.notify.place()};

OS.balloon={
  show(o){
    const host=document.querySelector('.frame')||document.body,L2=pl()?'pl':'en';
    let el=bal();
    if(!el){el=document.createElement('aside');el.id='egoHint';el.className='ego-hint';el.setAttribute('role','status');el.setAttribute('aria-live','polite');host.appendChild(el);if(globalThis.ResizeObserver)new ResizeObserver(place).observe(el)}   // the notices follow every change of its height
    const fig=OS.figure&&OS.figure.svg&&o.act&&o.act.type?OS.figure.svg(o.side||'devil'):'';
    el.dataset.kind=o.kind;el.dataset.side=o.side||'devil';
    el.innerHTML=`<div class="ego-hint-title"><i class="ego-icon${fig?' ego-fig':''}" aria-hidden="true">${fig}</i><span>EGO</span><b>${o.lesson?'<em class="ego-new">'+(L2==='pl'?'Nowe':'New')+'</em>':''}</b><button type="button" class="ego-hint-x" data-act="ego.close" aria-label="${L2==='pl'?'Zamknij':'Close'}">×</button></div>`+
      `<p class="ego-hint-text">${esc(o[L2])}</p>`+(o.act||o.button||o.guide?`<div class="ego-hint-act">${o.guide?`<button type="button" class="ego-skip" data-act="ego.skip">${L2==='pl'?'Pomiń':'Skip'}</button>`:''}${o.button?`<button type="button" class="ego-hint-btn" data-act="ego.button">${esc(L2==='pl'?o.button.pl:o.button.en)}</button>`:''}${o.act&&o.act.type?`<button type="button" class="ego-hint-do" data-act="ego.do">${L2==='pl'?'Zrób to':'Do it'}</button>`:''}</div>`:'');
    el.classList.remove('hidden','fade');void el.offsetWidth;
    pointTail(el);
    current=o;
    place();
    BUS.emit(state,'balloon.shown',{id:o.id},'shell');
  },
  hide(){
    const el=bal(),was=!!el&&!el.classList.contains('hidden');
    if(el)el.classList.add('hidden');
    place();
    if(was){const id=current&&current.id;current=null;BUS.emit(state,'balloon.hidden',{id},'shell')}
  },
  fade(){const el=bal();if(el)el.classList.add('fade')},
  shown(){const el=bal();return !!el&&!el.classList.contains('hidden')},
  working(on){
    const el=bal();if(!el)return;
    el.classList.toggle('working',!!on);
    const b=el.querySelector('.ego-hint-do');if(b)b.disabled=!!on;
    place();
  },
  height(){const el=bal();return el&&!el.classList.contains('hidden')&&el.offsetHeight>0?el.offsetHeight:0}
};

// The history behind the tray icon: a popup of the shell, newest day first (groups come from HINTS.history).
OS.balloon.history=(groups,o={})=>{
  const L2=o.lang||(pl()?'pl':'en');
  const pl2=L2==='pl',matters=Array.isArray(o.matters)?o.matters:[];
  const note=m=>m.state==='done'?(pl2?'zrobione':'done'):m.state==='done_for_you'?(pl2?'zrobione za ciebie':'done for you'):m.state==='lapsed'?(pl2?'przepadło':'lapsed'):
    m.state==='open'&&m.left!=null?(m.left>90?(pl2?`jeszcze ${Math.round(m.left/60)} h`:`${Math.round(m.left/60)} h left`):(pl2?`jeszcze ${Math.round(m.left)} min`:`${Math.round(m.left)} min left`)):'';
  const row=m=>{
    const btn=(m.state==='open'&&m.can)||m.state==='unread'?`<button type="button" class="ego-matter-do" data-act="ego.matter" data-arg="${esc(m.id)}">${m.state==='unread'?(pl2?'Przeczytaj':'Read'):(pl2?'Zrób to':'Do it')}</button>`:'',n=note(m);
    return `<div class="ego-matter" data-state="${esc(m.state)}" data-matter="${esc(m.id)}"><div class="ego-matter-main"><b>${esc(m.name)}</b>${m.more>0?` <span class="ego-matter-more">+${m.more|0}</span>`:''} <time>${esc(m.time)}</time><p>${esc(m.text)}</p></div>`+
      (btn||n?`<div class="ego-matter-side">${btn}${n?`<small${m.state==='open'&&m.left!=null&&m.left<30?' class="urgent"':''}>${esc(n)}</small>`:''}</div>`:'')+`</div>`;
  };
  const head=matters.length?`<div class="ego-log-day ego-matters-head">${pl2?'Sprawy':'Matters'}</div>${matters.map(row).join('')}`+(groups.length?`<div class="ego-log-day">${pl2?'Historia':'History'}</div>`:''):'';
  const html=`<div class="ego-log-title"><i class="ego-icon-s" aria-hidden="true"></i><b>EGO</b><span>${L2==='pl'?'Historia EGO':'EGO history'}</span><button type="button" class="ego-hint-x" data-act="ego.logclose" aria-label="${L2==='pl'?'Zamknij':'Close'}">×</button></div><div class="ego-log-body">`+head+
    (groups.length?groups.map(d=>`<div class="ego-log-day">${esc(d.label)}</div>`+d.items.map(e=>
      `<div class="ego-log-item" data-side="${esc(e.side)}" data-tone="${esc(e.tone||'even')}"><i class="ego-icon-s" aria-hidden="true"></i><div><time>${hhmm(e.minute,false)}</time><p>${esc(e[L2]||e.en)}</p>`+(e.done_for_you?`<small class="ego-done">${L2==='pl'?'zrobione za ciebie':'done for you'}</small>`:'')+
      `</div></div>`).join('')).join('')
      :matters.length?'':`<p class="ego-log-empty">${L2==='pl'?'Cisza. Nie ma jeszcze nic do powiedzenia.':'Silence. Nothing to say yet.'}</p>`)+`</div>`;
  return OS.dialog.open('popup',{id:'egoLog',className:'ego-log',content:html});
};
OS.balloon.history.close=()=>OS.dialog.close('egoLog');
OS.control('ego.logclose',()=>OS.dialog.close('egoLog'));

/* ---- the one highlight: a frame laid over the control. Short (ms) it pulses; lasting it dims the rest of the screen. */
let lasting=null,timed=null,follow=null,seq=0;
const covered=()=>OS.dialog.isOpen('card')||OS.dialog.isOpen('diary')||OS.dialog.onOverlay();
// "chat.new": the lines of the open talk that the player has not seen yet, lit as one box (EGO's "read" step). Null when there are none.
function newLines(){
  const list=state.chats[state.activeNpc]||[];
  const els=[...document.querySelectorAll('.messages .msg[data-msg]')].filter(el=>{const m=list[+el.dataset.msg];return m&&m.seenAt===null});
  if(!els.length)return null;
  const rs=els.map(e=>e.getBoundingClientRect());
  const box={left:Math.min(...rs.map(r=>r.left)),top:Math.min(...rs.map(r=>r.top)),right:Math.max(...rs.map(r=>r.right)),bottom:Math.max(...rs.map(r=>r.bottom))};
  box.width=box.right-box.left;box.height=box.bottom-box.top;
  return {getClientRects:()=>[box],getBoundingClientRect:()=>box,classList:{add(){},remove(){}}};
}
const fieldOf=(name,arg)=>name==='chat.new'?newLines():OS.input.field(name,arg);
function hideBox(){const l=layer();if(l)l.classList.add('hidden')}
function draw(t,ring){
  const l=layer(),b=focusBox();if(!l||!b)return;
  const el=t&&fieldOf(t.name,t.arg);
  if(!el||!el.getClientRects().length){hideBox();return}
  const frame=document.querySelector('.frame').getBoundingClientRect(),s=scaleFactor||1,r=el.getBoundingClientRect();
  const T={l:(r.left-frame.left)/s,t:(r.top-frame.top)/s,r:(r.right-frame.left)/s,b:(r.bottom-frame.top)/s};
  b.classList.toggle('ring',!!ring);
  l.classList.remove('hidden');
  Object.assign(b.style,{left:`${Math.max(1,T.l-4)}px`,top:`${Math.max(1,T.t-4)}px`,width:`${T.r-T.l+8}px`,height:`${T.b-T.t+8}px`});
}
function sync(){
  if(!layer()||!state.started)return hideBox();
  if(timed&&!covered()){draw(timed.t,true);return}
  if(follow){try{lasting=follow()||null}catch(e){lasting=null}}
  if(!lasting||covered()){hideBox();return}
  draw(lasting,false);
}
OS.highlight=(name,o={})=>{
  const t={name,arg:o.arg};
  if(!o.ms){lasting=t;sync();return Promise.resolve(true)}
  if(globalThis.QUICK_BOOT)return Promise.resolve(false);
  const el=fieldOf(name,o.arg);
  if(!el)return Promise.resolve(false);
  const id=++seq;
  if(o.flash)el.classList.add('ego-flash');else{timed={id,t};sync()}
  return new Promise(res=>setTimeout(()=>{
    if(o.flash)el.classList.remove('ego-flash');
    else if(timed&&timed.id===id){timed=null;sync()}
    BUS.emit(state,'highlight.done',{name},'shell');
    res(true);
  },o.ms));
};
OS.highlight.follow=fn=>{follow=fn;sync()};
OS.highlight.sync=sync;
OS.highlight.clear=()=>{lasting=null;timed=null;hideBox()};

/* ---- the player's own hands: a real key or press counts, a click elsewhere closes the history */
for(const ev of ['pointerdown','keydown'])document.addEventListener(ev,e=>{if(e.isTrusted)OS.input.touched++},true);
document.addEventListener('click',e=>{
  if(!OS.dialog.isOpen('egoLog')||!e.target.closest)return;
  if(!e.target.closest('#egoLog')&&!e.target.closest('#trayEgo'))OS.dialog.close('egoLog');
},true);
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  OS.dialog.close('egoLog');
  if(OS.balloon.shown())OS.activate('ego.close',{});
});
// The notices follow the balloon when the machine boots or wakes (the frame hides it by a class) and when it grows.
{const f=document.querySelector('.frame');if(f)new MutationObserver(place).observe(f,{attributes:true,attributeFilter:['class']})}
})();

// A page asks for the highlight to be drawn again after it changed (a window opened, a click): once per frame.
let tutorialRAF=0;
function queueTutorial(){if(tutorialRAF)return;tutorialRAF=requestAnimationFrame(()=>{tutorialRAF=0;OS.highlight.sync()})}
function hideTutorial(){OS.highlight.clear()}
function tutorialDid(){queueTutorial()}
// Ends the guided evening: EGO takes over at once with its ordinary hints.
function finishTutorial(){HINTS.guideEnd(state,true);hideTutorial();HINTS.flush(state)}
// Settings, "Uruchom samouczek": the guide leads again from its first step.
function restartTutorial(){
  if(!state.started)return;
  $('.frame').inert=false;soundscape.enter('desktop');$('#startMenu').classList.add('hidden');$('#overlay').classList.add('hidden');
  HINTS.guideStart(state);
  save();queueTutorial();HINTS.flush(state);
}
