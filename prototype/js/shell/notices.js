'use strict';
globalThis.OS=globalThis.OS||{};
/* OS.notify: the one way to raise a notice; OS.stamp: the large word in the middle of the window (docs/architecture-review.md 2.3).
 *
 *   OS.notify({text,rank,who,kind,state,name,ms,tag})
 *     rank   1 a person's reply to the player, 2 a new message from another person, 3 new mail, 4 the result of the player's own act,
 *            5 presence and status changes (docs/game-model.md 14b.10). The caller names it; the shell does not guess it.
 *     who    the person the notice is about: one notice per person, and none while that chat is open and in view
 *     kind   the look: 'info' | 'mail' | 'online' | 'away' | 'offline' | null     state  the status of a rank 5 notice     name  its name
 *     ms     how long it stays (default 4500)    tag  a newer notice with the same tag replaces the older one (shown or waiting)
 *   OS.notify.pending()  the waiting list (tests)    OS.notify.place()  puts the stack above EGO's balloon    OS.notify.clear()  empties all
 *
 * The queue keeps what waits; game/notice-plan.js (pure) decides the order, the merging and the dropping. Two notices show at a time;
 * all wait while a dialog is open (OS.dialog.isOpen()). Events (BUS, not logged): notice.raised (logged, as before), notice.shown,
 * notice.dismissed {text,rank,who}.
 *
 *   OS.stamp(label)   one stamp at a time, never while a dialog is open, and it waits while two notices are up; at most 4 queued.
 *   OS.stamp.pending(), OS.stamp.clear() */
BUS.declare(['notice.shown','notice.dismissed'],{log:false});
(()=>{
const AT_ONCE=2,TOAST_MAX=3,DEFAULT_MS=4500,FIRST_MS=60,RETRY_MS=400;
let wait=[],timer=0,seq=0;
const toasts=new Map();                   // element -> notice (what is on the page now)
const box=()=>document.querySelector('#presenceToasts');
const up=()=>document.querySelectorAll('#presenceToasts .ptoast').length;
const nowMin=()=>(state.day||0)*1440+(state.minute||0);
const about=n=>({text:n.text,rank:n.rank,who:n.who||null});
const inView=id=>{const w=id&&document.querySelector('#win-chat');return !!w&&!w.classList.contains('minimized')&&state.activeNpc===id&&activeWin==='chat'};

// Notices sit in the bottom right corner of the desktop; when the EGO balloon is showing, they stack just above it.
let lastH=0;
function place(){
  const b=box();if(!b)return;
  const h=OS.balloon?OS.balloon.height():0;
  b.style.transition=h>lastH?'none':'';lastH=h;   // up: at once, never over the balloon; down: the slide of css/chat.css
  b.style.bottom=h>0?'calc(var(--task,34px) + '+(8+h+10)+'px)':'';   // the same base as the balloon's own bottom (css/hints.css), so the stack stands exactly above it
}
function dismissed(t){
  const n=toasts.get(t);t.remove();if(!n)return;
  toasts.delete(t);
  BUS.emit(state,'notice.dismissed',about(n),'shell');
}
function draw(n){
  if(state&&state.over)return;   // the week is over: the reckoning stays clean
  let b=box();
  if(!b){b=document.createElement('div');b.id='presenceToasts';(document.querySelector('.frame')||document.body).appendChild(b)}   // inside the desktop frame
  const st=n.st||'',t=document.createElement('div');
  t.className='ptoast '+st;t.innerHTML='<i class="dot '+st+'"></i><span></span>';t.querySelector('span').textContent=n.text;
  if(n.tag)t.dataset.tag=n.tag;
  toasts.set(t,n);
  b.appendChild(t);
  while(b.children.length>TOAST_MAX)dismissed(b.firstChild);
  place();
  BUS.emit(state,'notice.shown',about(n),'shell');
  setTimeout(()=>dismissed(t),typeof n.ms==='number'?n.ms:DEFAULT_MS);
}
function flush(){
  timer=0;
  const free=OS.dialog.isOpen()?0:AT_ONCE-up();
  const r=noticePlan(wait,nowMin(),{free,lang:pl()?'pl':'en'});
  wait=r.wait;
  for(const n of r.show)draw(n);
  if(wait.length)timer=setTimeout(flush,RETRY_MS);
}

function notify(o){
  if(state&&state.over)return false;
  const rank=Number.isInteger(o.rank)&&o.rank>=1&&o.rank<=5?o.rank:4;
  const who=o.who||null;
  if(who&&inView(who))return false;
  BUS.emit(state,'notice.raised',{text:o.text,rank,who},'shell');
  if(o.tag){
    wait=wait.filter(n=>n.tag!==o.tag);
    for(const [t,n] of [...toasts])if(n.tag===o.tag)dismissed(t);
  }
  const look=o.kind||null,status=['online','away','offline'].includes(look);
  wait.push({text:o.text,st:look,rank,who,state:o.state||(rank===5&&status?look:undefined),name:o.name,t:nowMin(),seq:seq++,ms:o.ms,tag:o.tag});
  if(!timer)timer=setTimeout(flush,FIRST_MS);   // notices of one moment are ordered together before any shows
  return true;
}
notify.pending=()=>wait.slice();
notify.place=place;
notify.clear=()=>{wait=[];const b=box();if(b)for(const t of [...b.children])dismissed(t)};
OS.notify=notify;
// A fast skip can move the story hours ahead while a real-time toast still has seconds to run.
function forget(matches){
  wait=wait.filter(n=>!matches(n));
  for(const [t,n] of [...toasts])if(matches(n))dismissed(t);
}
BUS.on('line.seen',e=>{if(e.data.chat)forget(n=>n.who===e.data.chat&&n.rank<=2)});
for(const kind of ['reply.delivered','reply.closed'])BUS.on(kind,e=>forget(n=>n.tag==='reply:'+e.data.chat));
BUS.on('hint.offered',()=>forget(n=>n.tag==='ego-step'));
BUS.on('window.visible',e=>{
  if(e.data.app==='archive'){
    forget(n=>n.tag==='saved-capture');
    OS.stamp.clear();
  }
});
BUS.on('day.closing',()=>notify.clear());
BUS.on('session.reset',()=>notify.clear());

/* ---- stamps ---- */
const stamps=[];let busy=false,polling=false,fxTimer=0;
function stamp(label){
  const mode=SETTINGS.get('egoFx');
  if(!SETTINGS.get('fx')||mode==='off'){soundscape.announce(label);return}
  if(stamps.length>=4)stamps.shift();
  stamps.push(label);pump();
}
function pump(){
  if(busy||!stamps.length)return;
  if(OS.dialog.isOpen()||up()>=AT_ONCE){if(!polling){polling=true;setTimeout(()=>{polling=false;pump()},RETRY_MS)}return}
  const label=stamps.shift();busy=true;
  soundscape.announce(label);
  const mode=SETTINGS.get('egoFx'),el=document.querySelector('#ego'),reduced=mode==='reduced',b=el.querySelector('b');
  el.style.setProperty('--ego-color',EGO_COLORS[label]||'#e4ed89');
  b.textContent=label;
  b.style.fontSize=label.length>13?'45px':label.length>9?'54px':'72px';
  el.classList.remove('pop','finale-fx');el.classList.toggle('ego-reduced',reduced);
  if(label==='RUINED!!'&&!reduced)el.classList.add('finale-fx');
  el.style.zoom='';el.style.left='50%';el.style.top='44%';
  el.classList.add('pop');
  stampPlace(el,b,reduced);
  void el.offsetWidth;el.classList.remove('pop');void el.offsetWidth;el.classList.add('pop');
  const ms=reduced?900:label==='RUINED!!'?2200:1750;
  clearTimeout(fxTimer);fxTimer=setTimeout(()=>{el.classList.remove('pop','finale-fx');busy=false;pump()},ms);
}
// The stamp sits in the middle of the active window (the desktop when no window is open), shrunk to fit and moved in so no edge cuts it.
function stampPlace(el,b,reduced){
  const d=document.querySelector('#desktop'),w=activeWin&&document.querySelector('#win-'+activeWin);
  const natW=Math.max(b.scrollWidth+60,200),natH=reduced?110:200,k=reduced?.6:1;
  const DW=d?d.clientWidth:960,DH=d?d.clientHeight:686,win=w&&!w.classList.contains('minimized');
  const box={x:0,y:0,w:DW,h:DH};
  if(win){box.x=w.offsetLeft;box.y=w.offsetTop;box.w=w.offsetWidth;box.h=w.offsetHeight}
  const s=Math.max(.3,Math.min(k,(DW-12)/natW,(DH-12)/natH,win?Math.max(.45,(box.w-16)/natW):k));
  const hw=natW*s/2+6,hh=natH*s/2+6;
  const cx=Math.max(hw,Math.min(DW-hw,box.x+box.w/2)),cy=Math.max(hh,Math.min(DH-hh,box.y+box.h/2));
  el.style.zoom=s;el.style.left=cx/s+'px';el.style.top=cy/s+'px';
}
stamp.pending=()=>stamps.slice();
// The reckoning clears the air: the queue is dropped and a stamp on screen is taken down.
stamp.clear=()=>{stamps.length=0;clearTimeout(fxTimer);busy=false;const el=document.querySelector('#ego');if(el)el.classList.remove('pop','finale-fx')};
OS.stamp=stamp;
})();
