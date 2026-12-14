globalThis.OS=globalThis.OS||{};
/* OS (shell): windows, programs and named controls, kept apart from the page (docs/architecture-review.md 2.3).
 * The game sends commands (open, focus, minimize, restore, close, refresh, setBadge, activate) and listens to BUS events.
 * What the page looks like is the job of a view given to OS.attach({view,state}): shell/page.js draws the real page, a test supplies a
 * recording view. This file touches no page object, no timer and no global of the game.
 * Events (BUS, not logged): window.opened|focused|minimized|restored|closed {app}, window.visible {app,what}, control.activated {name,app,data},
 * input.done {control,ok}, capture.started {mode}, capture.done {mode,ok,id}.
 *
 * Input and capture are services of the same view. A "control" is a NAME registered with OS.control, plus an optional argument (a contact, an
 * app, a capture); the view finds the field behind it (view.field(name,arg)), the page by a selector, a recording in memory.
 *   OS.input.type(name,text,{pace,arg,guard}) types into a field while the caller still owns it (pace ms, 0 at once). A real keystroke in between
 *                                        stops it; resolves true when all of it is in    OS.input.focus(name,arg)    OS.input.field(name,arg)
 *   OS.input.activate(name,arg)          presses the control (a click on the page, the registered function in a recording)
 *   OS.capture({window:app}|{region,at}|{pick:true})   keeps a window, a region, or lets the player select; the page walk is the view's
 *                                        (view.measure), the archive record is the game's (OS.capture.sink(fn)).
 *
 * Members of OS, by file. This file (the core, headless): program(def), programs(), attach({view,state}); open(app,args), focus, minimize, restore,
 * close, closeTop, closeAll, toggleMax, toggleTask, isOpen, isMinimized, top, refresh('all'|'top'|'tasks'|'icons'|app), setBadge, paintBadges;
 * control(name,fn), controls(), activate(name,data,el); input.{field,value,type,focus,activate,actor,touched}; capture and capture.{sink,active,cancel};
 * start.{toggle,hide,shown}, taskbar.{set,get}, tray.{set,get}, menu.{context,close}.
 * Other files add: dialog (shell/dialogs.js: open, close, closeKind, closeOverlay, top, isOpen, onOverlay, sync, idle, list, KINDS), notify (with
 * pending, place, clear) and stamp (shell/notices.js), power.{instant,hold,release,shutdown,boot} (shell/power.js), snap.{active,cancel,pick,measure}
 * (shell/snap.js), balloon and highlight (shell/balloon.js), taskbar.sync/reason and
 * the page view (shell/page.js); the controls of the shell and of each program are registered by shell/controls.js and shell/programs.js. */
(()=>{
const KINDS=['window.opened','window.focused','window.minimized','window.restored','window.closed','window.visible','control.activated','input.done','capture.done','capture.started'];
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
  view.paint(app,{title:titleOf(app),aria:p.title(),html:view.noDraw?'':p.draw(),status:p.status?p.status():'',scrollEnd:p.scrollEnd||null,keepDraft:!!p.keepDraft});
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
    if(view.changed)view.changed();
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

// ---- input: the fields behind the names
function fieldOrNull(name,arg){return view.field?view.field(name,arg):null}
let actor='player';
const dataFor=(name,arg)=>arg&&typeof arg==='object'?arg:arg===undefined?{}:{[name]:arg};
OS.input={
  field:fieldOrNull,
  value:(name,arg)=>{const f=fieldOrNull(name,arg);return f?f.value:null},
  async type(name,text,o={}){
    text=String(text===undefined||text===null?'':text);
    let f=fieldOrNull(name,o.arg),ok=!!f&&(!o.guard||o.guard());
    if(ok){
      const pace=o.pace!==undefined?o.pace:view.pace?view.pace():25;
      if(!pace)view.set(f,text);
      else{
        view.focus(f);view.set(f,'');
        for(let i=1;i<=text.length;i++){
          await view.pause(pace);
          f=fieldOrNull(name,o.arg);
          if(!f||f.value!==text.slice(0,i-1)||(o.guard&&!o.guard())){ok=false;break}
          view.set(f,text.slice(0,i));
        }
      }
    }
    emit('input.done',{control:name,ok});
    return ok;
  },
  focus(name,arg){
    const f=fieldOrNull(name,arg);
    if(f)view.focus(f);
    emit('input.done',{control:name,ok:!!f});
    return !!f;
  },
  // o.by names who presses: the player (default) or a script such as EGO's runner; a control reads it with OS.input.actor() while it runs.
  activate(name,arg,o={}){
    const f=fieldOrNull(name,arg),prev=actor;
    actor=o.by||'player';
    let ok;
    try{ok=f&&view.click?view.click(f):OS.activate(name,dataFor(name,arg),f)}finally{actor=prev}
    emit('input.done',{control:name,ok:!!ok});
    return !!ok;
  },
  actor:()=>actor,
  touched:0   // counts the real (trusted) keys and pointer presses of the player: the page raises it, a script that must yield to the player compares it
};

// ---- capture
let sink=null;
function finish(res,mode){
  let ok=false,id=null;
  if(res&&res.layout){const a=sink?sink(res.layout):null;ok=!!a;id=a&&a.id||null}
  else if(res&&res.nothing&&sink)sink(null);
  emit('capture.done',{mode,ok,id});
  return !!(res&&res.layout);
}
OS.capture=o=>{
  if(o.pick){
    if(!view.pick||view.pickActive())return false;
    view.pick(res=>finish(res,'pick'));
    emit('capture.started',{mode:'pick'});
    return true;
  }
  return finish(view.measure(o),o.window?'window':'region');
};
OS.capture.sink=fn=>{sink=fn};
OS.capture.active=()=>!!(view&&view.pickActive&&view.pickActive());
OS.capture.cancel=()=>{if(OS.capture.active()){view.pickCancel();emit('capture.done',{mode:'pick',ok:false,id:null})}};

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
