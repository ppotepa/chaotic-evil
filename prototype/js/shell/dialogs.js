'use strict';
globalThis.OS=globalThis.OS||{};
/* OS.dialog: every modal screen of the page opens and closes here (docs/architecture-review.md 2.3).
 *
 *   OS.dialog.open(kind,{id,draw|content,className,tag,label,parent,onClose,hold,idle})  -> the element (the overlay for a screen on it)
 *   OS.dialog.close(id)    OS.dialog.closeKind(kind)    OS.dialog.closeOverlay()    OS.dialog.top()    OS.dialog.isOpen(id|kind?)    OS.dialog.sync()
 *
 * Kinds (a fixed set):
 *   card    the goal card, over the frame            diary   the diary of the day, over the windows
 *   screen  a full screen: on the #overlay (main menu, intro, login, settings, model setup, name), or with `parent` an element of its
 *           own over the windows (reckoning, mornings)
 *   popup   a small panel (EGO's history, a context menu); it holds nothing unless asked
 * A screen on #overlay is drawn by `draw(host)` or `content` (HTML); any other dialog is an element: `draw()` returns it, or `content`
 * builds `<tag class=className id=id role=dialog aria-label=label>`. Opening a screen on #overlay while another one is open replaces it.
 *
 * Opening sets one hold on SESSION under the dialog's id and closing releases it (popups only with hold:true). A screen is `idle`: the
 * clock is not running anyway, so the time buttons do not read its hold as a lock (OS.dialog.idle(reason), which also says it of the derived
 * reasons not-started and reckoning). The page's `inert` handling
 * lives here: the frame is inert while a screen on #overlay is open. A dialog whose element was removed by someone else (a restore, a
 * test) is dropped by sync(), which the driver calls before every beat; the holds follow the current state when a game replaces it.
 * Events (BUS, not logged): dialog.opened, dialog.closed {id,kind}. */
BUS.declare(['dialog.opened','dialog.closed'],{log:false});
OS.dialog=(()=>{
const KINDS=['card','diary','screen','popup'];
const PARENT={card:'.frame',popup:'.frame',diary:'#windows',screen:'#windows'};
const stack=[];                         // {id,kind,el,onOverlay,onClose,hold,idle,held}
const overlay=()=>document.querySelector('#overlay');
const frame=()=>document.querySelector('.frame');
const find=id=>stack.find(e=>e.id===id);
const emit=(kind,e)=>BUS.emit(state,kind,{id:e.id,kind:e.kind},'shell');

function setInert(){const f=frame();if(f)f.inert=stack.some(e=>e.onOverlay)}
function hideOverlay(){const o=overlay();if(o){o.classList.add('hidden');o.innerHTML=''}}
function drop(e,hide){
  const i=stack.indexOf(e);if(i<0)return;
  stack.splice(i,1);
  if(e.hold){SESSION.release(e.held,e.id);SESSION.release(state,e.id)}
  if(e.onOverlay){if(hide&&!stack.some(x=>x.onOverlay))hideOverlay();setInert()}
  else if(hide&&e.el&&e.el.isConnected)e.el.remove();
}

function open(kind,o={}){
  if(!KINDS.includes(kind))throw new Error('OS.dialog.open: unknown kind '+kind);
  const id=o.id;if(!id)throw new Error('OS.dialog.open: id is required');
  const onOverlay=kind==='screen'&&!o.parent;
  const old=find(id);
  if(old&&onOverlay&&old.onOverlay){   // the same screen drawn again (a language change): no new hold, no event
    old.onClose=o.onClose||old.onClose;
    if(o.draw)o.draw(old.el);else if(o.content!==undefined)old.el.innerHTML=o.content;
    return old.el;
  }
  if(old){drop(old,!onOverlay);emit('dialog.closed',old)}
  if(onOverlay)for(const e of stack.filter(x=>x.onOverlay)){drop(e,false);emit('dialog.closed',e)}   // one screen at a time on the overlay
  const e={id,kind,el:null,onOverlay,onClose:o.onClose||null,hold:o.hold!==undefined?!!o.hold:kind!=='popup',idle:o.idle!==undefined?!!o.idle:kind==='screen',held:state};
  if(onOverlay){
    const host=overlay();host.classList.remove('hidden');
    e.el=host;stack.push(e);setInert();
    if(o.draw)o.draw(host);else if(o.content!==undefined)host.innerHTML=o.content;
  }else{
    let el=o.draw?o.draw():null;
    if(!el){el=document.createElement(o.tag||'div');if(o.className)el.className=o.className;el.innerHTML=o.content||''}
    el.id=id;el.setAttribute('role','dialog');if(o.label)el.setAttribute('aria-label',o.label);
    (document.querySelector(o.parent||PARENT[kind])||document.body).append(el);
    e.el=el;stack.push(e);
  }
  if(e.hold)SESSION.hold(state,id);
  emit('dialog.opened',e);
  return e.el;
}

function close(id){
  const e=find(id);if(!e)return false;
  drop(e,true);emit('dialog.closed',e);
  if(e.onClose)e.onClose(e);
  return true;
}
function closeKind(kind){for(const e of stack.filter(x=>x.kind===kind).reverse())close(e.id)}
// The desktop again: closes the screens on #overlay and clears it, also what a power screen drew there (that is not a dialog).
function closeOverlay(){
  for(const e of stack.filter(x=>x.onOverlay).reverse())close(e.id);
  hideOverlay();setInert();
}

// Drops what the page lost without a call here, and keeps the holds on the game that is running now.
function sync(){
  if(!globalThis.document)return;
  const o=overlay();
  for(const e of stack.slice()){
    const gone=e.onOverlay?!o||o.classList.contains('hidden'):!e.el||!e.el.isConnected;
    if(gone){drop(e,false);emit('dialog.closed',e)}
    else if(e.hold){SESSION.hold(state,e.id);e.held=state}
  }
}
// A dialog lost without a call here (a test, a restore) is noticed when the page changes, not only at the next beat.
{const f=globalThis.MutationObserver&&globalThis.document&&document.querySelector('.frame');
 if(f)new MutationObserver(()=>{if(stack.length)sync()}).observe(f,{childList:true,subtree:true,attributes:true,attributeFilter:['class']})}
const isOpen=x=>{sync();return x===undefined?stack.length>0:stack.some(e=>e.id===x||e.kind===x)};
const onOverlay=()=>{sync();return stack.some(e=>e.onOverlay)};   // a screen covers the desktop (not a reckoning or the mornings, which sit over the windows)
const top=()=>{sync();const e=stack.at(-1);return e?{id:e.id,kind:e.kind}:null};
const IDLE=['not-started','reckoning'];   // the derived reasons that only say the clock is not running anyway
const idle=reason=>IDLE.includes(reason)||stack.some(e=>e.id===reason&&e.idle);
const list=()=>{sync();return stack.map(e=>({id:e.id,kind:e.kind,hold:e.hold}))};
return {open,close,closeKind,closeOverlay,top,isOpen,onOverlay,sync,idle,list,KINDS};
})();
