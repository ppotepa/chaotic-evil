'use strict';
globalThis.OS=globalThis.OS||{};
/* The recording shell: the same OS as the page shell, with no page (docs/architecture-review.md 2.3). Headless runs and tests load it after
 * shell/os.js, which keeps the windows, the programs and the named controls; this file gives OS a view in memory instead of the page and
 * adds what the page files (dialogs, notices, page.js) do for the page: dialogs, notices, stamps, the taskbar and the tray.
 *
 *   OS.record   every command the game or a script gave, in order: {cmd,args}. A command that another command makes inside OS (open
 *               focuses, activate runs a function that refreshes) is not listed again. OS.record.length=0 starts a new record.
 *   Windows     kept in memory: open, focused, minimized, what is visible; the same BUS events as the page shell
 *               (window.opened|visible|..., control.activated, notice.raised|shown, dialog.opened|closed, input.done, capture.done, power.up|down).
 *   Fields      a field of the page (the chat box, the send button, a contact, the mail form) exists while the window it belongs to is open; it
 *               has a value, so OS.input.type into 'chat.box' and OS.input.activate('send') reach sendChat() exactly as on the page.
 *   Time        nothing waits: typing is at once, power screens take no time, a notice shows when no dialog is open.
 *
 * Members it gives OS (the twins of the page files): attach (with the view in memory); taskbar.reason, taskbar.sync, taskbar.reflect;
 * dialog (open, close, closeKind, closeOverlay, top, isOpen, onOverlay, sync, idle, list, KINDS: as shell/dialogs.js); notify (pending, shown,
 * place, clear) and stamp (pending, clear); balloon (show, hide, fade, shown, current, working, isWorking, height, history, history.close) and
 * highlight (follow, sync, clear, lasting); power (hold, release, shutdown, boot); controls 'time-wait' and 'nextday' (SESSION.wait and SESSION.sleep without a page), 'newmail' and the fields of FIELD_OWNER. */
BUS.declare(['dialog.opened','dialog.closed','notice.shown','notice.dismissed','balloon.shown','balloon.hidden','highlight.done'],{log:false});
(()=>{
const FIELD_OWNER={'chat.box':'chat','chat.wait':'chat','send':'chat','contact':'chat','mail.to':'mail','mail.subject':'mail','mail.attachment':'mail',
  'mail.body':'mail','mail.send':'mail','archive':'archive'};
const wins=new Map(),fields=new Map(),shownLog=[];
let z=10;

// ---- the view in memory
const fieldFor=(name,arg)=>{
  const key=name+'|'+(arg===undefined?'':arg);
  if(name in FIELD_OWNER){if(!wins.has(FIELD_OWNER[name]))return null}
  else if((name==='titlebar'||name==='win')&&!wins.has(arg))return null;
  else if(name!=='titlebar'&&name!=='win'&&name!=='open'&&name!=='time-wait'&&name!=='nextday')return null;
  let f=fields.get(key);
  if(!f){
    f={name,arg,value:'',readOnly:false,disabled:false,dataset:{},classList:{add(){},remove(){},toggle(){},contains:()=>false},focus(){},blur(){},click(){},remove(){},querySelector:()=>null};
    fields.set(key,f);
  }
  return f;
};
const dropFields=app=>{for(const [k,f] of [...fields])if(FIELD_OWNER[f.name]===app||((f.name==='titlebar'||f.name==='win')&&f.arg===app))fields.delete(k)};
const prog=app=>OS.programs().find(p=>p.id===app);

const view={
  list:()=>[...wins.keys()],
  has:app=>wins.has(app),
  create:app=>{wins.set(app,{minimized:false,max:false,active:false,z:0})},
  remove:app=>{wins.delete(app);dropFields(app)},
  flag:(app,f)=>wins.get(app)[f],
  setFlag:(app,f,on)=>{wins.get(app)[f]=on},
  raise:app=>{wins.get(app).z=++z},
  z:app=>wins.get(app).z,
  noDraw:true,   // a window is not drawn: what a program would draw needs a page (its canvas, its markup)
  setTop(){},paint(){},title(){},tasks(){},icons(){},paintTop(){},paintStart(){},changed(){},
  start:()=>false,taskbar(){},tray(){},menu(){},menuClose(){},
  field:fieldFor,
  pace:()=>0,
  pause:()=>Promise.resolve(),
  focus:f=>f.focus(),
  set:(f,v)=>{f.value=v},
  // what a capture of a window keeps: the window, and the last lines of the open talk when it is the messenger
  measure(o){
    const app=o.window||OS.top();
    if(!app||!wins.has(app)||!state.started)return o.window?null:{nothing:true};
    const p=prog(app),all=app==='chat'&&!wins.get(app).minimized?(state.chats[state.activeNpc]||[]):null;
    const n=all?Math.min(8,all.length):0;
    return {layout:{W:640,H:480,fullWindow:!!o.window,items:[],fonts:[],lines:all?Array.from({length:n},(_,i)=>({i:all.length-n+i,cut:false})):null,key:app,title:p?p.title():''}};
  },
  pickActive:()=>false
};
OS.attach({view,state:()=>state});
BUS.on('window.closed',e=>dropFields(e.data.app));

// ---- the taskbar's time buttons, as on the page: off with a reason while the clock is held
OS.taskbar.reason=()=>state.over?L('Tydzień się skończył.','The week is over.'):L('Zegar stoi: zamknij najpierw kartę albo dziennik na środku ekranu.','The clock is paused: close the card or the diary in the middle of the screen first.');
OS.taskbar.sync=()=>{
  const why=SESSION.held(state).filter(r=>!OS.dialog.idle(r)),off=!!state.over||why.length>0;
  OS.taskbar.set('sleep',{label:state.over?L('KONIEC TYGODNIA','WEEK OVER'):L('IDŹ SPAĆ ☾','GO TO SLEEP ☾'),enabled:!off,locked:why.length>0,reason:OS.taskbar.reason()});
  OS.taskbar.set('wait',{label:L('CZEKAJ ▸','WAIT ▸'),enabled:!off,locked:why.length>0,reason:OS.taskbar.reason()});
};
OS.taskbar.reflect=()=>{};

// ---- dialogs: a stack, a hold on the session for each, the same events as shell/dialogs.js
OS.dialog=(()=>{
  const KINDS=['card','diary','screen','popup'],IDLE=['not-started','reckoning'],stack=[];
  const find=id=>stack.find(e=>e.id===id);
  const emit=(kind,e)=>BUS.emit(state,kind,{id:e.id,kind:e.kind},'shell');
  const drop=e=>{stack.splice(stack.indexOf(e),1);if(e.hold){SESSION.release(e.held,e.id);SESSION.release(state,e.id)}};
  function open(kind,o={}){
    if(!KINDS.includes(kind))throw new Error('OS.dialog.open: unknown kind '+kind);
    const id=o.id;if(!id)throw new Error('OS.dialog.open: id is required');
    const onOverlay=kind==='screen'&&!o.parent,old=find(id);
    if(old&&onOverlay&&old.onOverlay){old.onClose=o.onClose||old.onClose;return old.handle}
    if(old){drop(old);emit('dialog.closed',old)}
    if(onOverlay)for(const e of stack.filter(x=>x.onOverlay)){drop(e);emit('dialog.closed',e)}
    const e={id,kind,onOverlay,onClose:o.onClose||null,hold:o.hold!==undefined?!!o.hold:kind!=='popup',idle:o.idle!==undefined?!!o.idle:kind==='screen',held:state,handle:{id,kind,recorded:true}};
    stack.push(e);
    if(e.hold)SESSION.hold(state,id);
    emit('dialog.opened',e);
    return e.handle;
  }
  function close(id){
    const e=find(id);if(!e)return false;
    drop(e);emit('dialog.closed',e);
    if(e.onClose)e.onClose(e);
    return true;
  }
  return {
    open,close,KINDS,
    closeKind:kind=>{for(const e of stack.filter(x=>x.kind===kind).reverse())close(e.id)},
    closeOverlay:()=>{for(const e of stack.filter(x=>x.onOverlay).reverse())close(e.id)},
    top:()=>{const e=stack.at(-1);return e?{id:e.id,kind:e.kind}:null},
    isOpen:x=>x===undefined?stack.length>0:stack.some(e=>e.id===x||e.kind===x),
    onOverlay:()=>stack.some(e=>e.onOverlay),
    sync(){},
    idle:reason=>IDLE.includes(reason)||stack.some(e=>e.id===reason&&e.idle)
  };
})();

// ---- notices: raised, then shown at once unless a dialog is open (then they wait for it to close); nothing expires by itself
{
  let wait=[],seq=0;const shown=[];
  const nowMin=()=>(state.day||0)*1440+(state.minute||0);
  const inView=id=>!!id&&OS.isOpen('chat')&&!OS.isMinimized('chat')&&state.activeNpc===id&&OS.top()==='chat';
  const about=n=>({text:n.text,rank:n.rank,who:n.who||null});
  function flush(){
    if(OS.dialog.isOpen()||!wait.length)return;
    const r=noticePlan(wait,nowMin(),{free:99,lang:pl()?'pl':'en'});
    wait=r.wait;
    for(const n of r.show){shown.push(n);BUS.emit(state,'notice.shown',about(n),'shell')}
  }
  const notify=o=>{
    if(state&&state.over)return false;
    const rank=Number.isInteger(o.rank)&&o.rank>=1&&o.rank<=5?o.rank:4,who=o.who||null;
    if(who&&inView(who))return false;
    BUS.emit(state,'notice.raised',{text:o.text,rank,who},'shell');
    if(o.tag){wait=wait.filter(n=>n.tag!==o.tag);for(const n of shown.filter(x=>x.tag===o.tag))shown.splice(shown.indexOf(n),1)}
    const look=o.kind||null,status=['online','away','offline'].includes(look);
    wait.push({text:o.text,st:look,rank,who,state:o.state||(rank===5&&status?look:undefined),name:o.name,t:nowMin(),seq:seq++,ms:o.ms,tag:o.tag});
    flush();
    return true;
  };
  notify.pending=()=>wait.slice();
  notify.shown=()=>shown.slice();
  notify.place=()=>{};
  notify.clear=()=>{wait=[];for(const n of shown.splice(0))BUS.emit(state,'notice.dismissed',about(n),'shell')};
  OS.notify=notify;
  BUS.on('dialog.closed',flush);
  const stamps=[];
  OS.stamp=label=>{stamps.push(label);if(stamps.length>4)stamps.shift()};
  OS.stamp.pending=()=>stamps.slice();
  OS.stamp.clear=()=>{stamps.length=0};
}

// ---- EGO's balloon and the one highlight, in memory (the same members as shell/balloon.js)
{
  let shown=null,working=false,follow=null,lasting=null;
  const emit=(kind,data)=>BUS.emit(state,kind,data,'shell');
  OS.balloon={
    show(o){shown=o;emit('balloon.shown',{id:o.id})},
    hide(){if(shown){const id=shown.id;shown=null;emit('balloon.hidden',{id})}},
    fade(){},
    shown:()=>!!shown,
    current:()=>shown,
    working(on){working=!!on},
    isWorking:()=>working,
    height:()=>0,
    history:(groups,o)=>OS.dialog.open('popup',{id:'egoLog'})
  };
  OS.balloon.history.close=()=>OS.dialog.close('egoLog');
  OS.control('ego.logclose',()=>OS.dialog.close('egoLog'));
  OS.highlight=(name,o={})=>{
    if(!o.ms){lasting={name,arg:o.arg};return Promise.resolve(true)}
    emit('highlight.done',{name});
    return Promise.resolve(true);
  };
  OS.highlight.follow=fn=>{follow=fn;OS.highlight.sync()};
  OS.highlight.sync=()=>{if(follow)lasting=follow()||null};
  OS.highlight.clear=()=>{lasting=null};
  OS.highlight.lasting=()=>lasting?{...lasting}:null;
}

// ---- the controls whose work is the page's (the time buttons, the compose form of the mail): a recording answers them with the game's own steps
OS.control('time-wait',()=>{if(!HINTS.guardSkip(state))SESSION.wait(state,Math.min(120,HINTS.waitCap(state)))});
OS.control('nextday',()=>{if(!HINTS.guardSkip(state,true))SESSION.sleep(state)});
OS.control('newmail',()=>{});   // the compose form of the mail is a page; the fields exist as soon as the window does
// The page replaces the compose form with the sent folder. Its recording must release the completed draft too.
BUS.on('mail.sent',()=>dropFields('mail'));
// The letter (mail.send) and the line of the chat (send) are the page's own controls (shell/programs.js): a recording sends them exactly as the page does,
// with the scheduled answer to a letter and the follow-up cancelled by WORLD.playerWrote.

// ---- the record
const record=OS.record=[];
let depth=0;
const plain=a=>{try{return JSON.parse(JSON.stringify(a))}catch{return String(a)}};
function wrap(obj,name,cmd){
  const fn=obj[name];
  if(!fn)return;
  const w=function(...args){
    if(depth===0)record.push({cmd,args:args.map(a=>a instanceof Function?'[function]':plain(a))});
    depth++;
    try{return fn.apply(this,args)}finally{depth--}
  };
  Object.assign(w,fn);
  obj[name]=w;
}
for(const n of ['open','focus','minimize','restore','close','closeAll','closeTop','toggleMax','toggleTask','refresh','setBadge','activate','paintBadges'])wrap(OS,n,n);
for(const n of ['type','focus','activate'])wrap(OS.input,n,'input.'+n);
wrap(OS,'capture','capture');
wrap(OS,'notify','notify');
wrap(OS,'stamp','stamp');
for(const n of ['set'])wrap(OS.taskbar,n,'taskbar.'+n);
wrap(OS.taskbar,'sync','taskbar.sync');
wrap(OS.tray,'set','tray.set');
for(const n of ['toggle','hide'])wrap(OS.start,n,'start.'+n);
for(const n of ['context','close'])wrap(OS.menu,n,'menu.'+n);
for(const n of ['open','close','closeKind','closeOverlay'])wrap(OS.dialog,n,'dialog.'+n);
for(const n of ['show','hide','history'])wrap(OS.balloon,n,'balloon.'+n);
wrap(OS,'highlight','highlight');
for(const n of ['hold','release','shutdown','boot'])wrap(OS.power,n,'power.'+n);
})();
