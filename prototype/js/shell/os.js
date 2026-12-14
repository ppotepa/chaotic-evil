globalThis.OS=globalThis.OS||{};
/* OS (shell): windows, programs and named controls, kept apart from the page (docs/architecture-review.md 2.3).
 * The game sends commands (open, focus, minimize, restore, close, refresh, setBadge, activate) and listens to BUS events.
 * What the page looks like is the job of a view given to OS.attach({view,state}): shell/page.js draws the real page, a test supplies a
 * recording view. This file touches no page object, no timer and no global of the game.
 * Events (BUS, not logged): window.opened|focused|minimized|restored|closed {app}, window.visible {app,what}, control.activated {name,app,data}. */
(()=>{
const KINDS=['window.opened','window.focused','window.minimized','window.restored','window.closed','window.visible','control.activated'];
BUS.declare(KINDS,{log:false});
const programs=new Map(),controls=new Map(),badges={};
let view=null,host=null,top=null,lastTasks='';
const emit=(kind,data)=>BUS.emit(host.state(),kind,data,'shell');
const prog=app=>programs.get(app);
const minimized=app=>view.has(app)&&view.flag(app,'minimized');
const front=app=>top===app&&view.has(app)&&!minimized(app);

// ---- programs
// A program is one application: {id,title(),label(),icon,pos,hidden,draw(),status(),badge(),what(),controls,onOpen,afterOpen,onReveal,onFocus,onClose,scrollEnd}
OS.program=def=>{
  if(!def||!def.id||!def.draw)throw new Error('OS.program: id and draw are needed');
  programs.set(def.id,def);
  for(const [name,fn] of Object.entries(def.controls||{}))OS.control(name,fn);
  return def;
};
OS.programs=()=>[...programs.values()];
OS.attach=h=>{host=h;view=h.view;top=null;lastTasks='';return OS};

// ---- the title of a window and what the taskbar says about it
const pull=app=>{const p=prog(app);if(p&&p.badge)badges[app]=p.badge()||{}};
const unread=app=>front(app)?0:(badges[app]&&badges[app].unread)||0;
const titleOf=app=>{
  const p=prog(app),b=badges[app]||{},t=p.title();
  if(b.typing)return b.typing;
  if(b.title)return b.title;
  const n=unread(app);
  return n>0?'('+n+') '+t:t;
};
const attention=app=>!front(app)&&unread(app)>0;
// The buttons are rewritten only when something in them changed, so a click that is under way is never taken out from under the pointer.
function paintTasks(){
  const items=view.list().map(app=>({app,label:prog(app).label(),icon:prog(app).icon,active:front(app),flash:attention(app)})),sig=JSON.stringify(items);
  if(sig===lastTasks)return;
  lastTasks=sig;view.tasks(items);
}
function paintTitle(app){view.title(app,titleOf(app),prog(app).title())}
// "window.visible": the content of the window is on screen (it is in front and not minimized). `what` is the open contact or letter.
function visible(app){
  if(!front(app))return;
  const p=prog(app);
  emit('window.visible',{app,what:p.what?p.what():null});
}

// ---- windows
function draw(app){
  const p=prog(app);
  pull(app);
  view.paint(app,{title:titleOf(app),aria:p.title(),html:p.draw(),status:p.status?p.status():'',scrollEnd:p.scrollEnd||null,keepDraft:!!p.keepDraft});
  if(view.changed)view.changed();
}
OS.open=(app,args={})=>{
  const p=prog(app);
  if(!p)return false;
  if(p.onOpen)p.onOpen(args);
  OS.start.hide();
  const made=!view.has(app),was=made?false:minimized(app);
  if(made)view.create(app,p);else view.setFlag(app,'minimized',false);
  draw(app);
  if(made)emit('window.opened',{app});else if(was)emit('window.restored',{app});
  OS.focus(app);
  if(p.afterOpen)p.afterOpen(args);
  if(view.changed)view.changed();
  return true;
};
OS.focus=(app,opt={})=>{
  if(!view.has(app)||minimized(app))return false;
  for(const a of view.list())view.setFlag(a,'active',a===app);
  view.raise(app);
  top=app;view.setTop(app);
  const p=prog(app);
  if(p.onFocus)p.onFocus();
  pull(app);paintTitle(app);paintTasks();
  emit('window.focused',{app});
  if(opt.reveal&&p.onReveal)p.onReveal();
  visible(app);
  return true;
};
// The window that comes forward when the one in front goes: the highest of those not minimized.
function next(){
  top=null;view.setTop(null);
  const ws=view.list().filter(a=>!minimized(a)).sort((a,b)=>view.z(b)-view.z(a));
  if(ws[0])OS.focus(ws[0]);else paintTasks();
}
OS.minimize=app=>{
  if(!view.has(app))return false;
  view.setFlag(app,'minimized',true);
  emit('window.minimized',{app});
  next();
  return true;
};
OS.restore=app=>{
  if(!view.has(app)||!minimized(app))return false;
  view.setFlag(app,'minimized',false);
  emit('window.restored',{app});
  OS.focus(app,{reveal:true});
  return true;
};
OS.close=app=>{
  if(!view.has(app))return false;
  const p=prog(app);
  view.remove(app);
  delete badges[app];
  if(p.onClose)p.onClose();
  emit('window.closed',{app});
  next();
  return true;
};
OS.closeTop=()=>{
  const ws=view.list().filter(a=>!minimized(a)).sort((a,b)=>view.z(b)-view.z(a));
  return ws[0]?OS.close(ws[0]):false;
};
// Every window at once (a new game, a reset): each one is closed with its event.
OS.closeAll=()=>{for(const a of view.list().slice())OS.close(a);top=null;view.setTop(null)};
OS.toggleMax=app=>{if(!view.has(app))return false;view.setFlag(app,'max',!view.flag(app,'max'));return true};
// The taskbar button of a window: bring it back, send it away, or bring it to the front.
OS.toggleTask=app=>{
  if(!view.has(app))return;
  if(minimized(app))OS.restore(app);
  else if(top===app)OS.minimize(app);
  else OS.focus(app,{reveal:true});
};
OS.isOpen=app=>view.has(app);
OS.isMinimized=minimized;
OS.top=()=>top;
OS.refresh=app=>{
  if(app==='all'){
    view.paintTop();view.icons();
    for(const a of view.list())draw(a);
    paintTasks();view.paintStart();
    for(const a of view.list())visible(a);
    return;
  }
  if(app==='top'){view.paintTop();return}
  if(app==='tasks'){paintTasks();return}
  if(app==='icons'){view.icons();return}
  if(!view.has(app))return;
  draw(app);visible(app);
};
OS.setBadge=(app,b)=>{
  if(!view.has(app))return;
  badges[app]=Object.assign({},b);
  paintTitle(app);paintTasks();
};
// Once a second: take the badges the programs report, set the titles and the flashing buttons.
OS.paintBadges=()=>{for(const a of view.list()){pull(a);paintTitle(a)}paintTasks()};

// ---- named controls: the page says "this was pressed", the registry runs what is registered under the name
OS.control=(name,fn)=>{controls.set(name,fn);return fn};
OS.controls=()=>[...controls.keys()];
OS.activate=(name,data={},el=null)=>{
  const fn=controls.get(name);
  if(!fn)return false;
  const plain={};for(const k of Object.keys(data))plain[k]=data[k];
  emit('control.activated',{name,app:plain.app||null,data:plain});
  fn(data,el);
  return true;
};

// ---- the start menu, the time buttons and the tray of the taskbar, the context menu
const bar={},tray={};
const put=(store,paint,item,o)=>{store[item]=Object.assign(store[item]||{},o);paint(item,store[item]);return store[item]};
OS.start={toggle:()=>view.start('toggle'),hide:()=>view.start('hide'),shown:()=>view.start('shown')};
// taskbar.set('wait'|'sleep',{enabled,reason,label}): a button that is off says why.
OS.taskbar={set:(item,o)=>put(bar,(i,v)=>view.taskbar(i,v),item,o),get:item=>bar[item]?Object.assign({},bar[item]):null};
// tray.set('clock'|'region'|'snap'|'sound'|'ego'|'model',{text,badge,title,state})
OS.tray={set:(item,o)=>put(tray,(i,v)=>view.tray(i,v),item,o),get:item=>tray[item]?Object.assign({},tray[item]):null};
// menu.context([{key,label,data}],{x,y}): a small menu at a point of the screen; a pick is a click on a [data-cmenu] button.
OS.menu={context:(items,at)=>view.menu(items,at),close:()=>view.menuClose()};
})();
