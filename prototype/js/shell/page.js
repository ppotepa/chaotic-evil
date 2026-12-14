globalThis.OS=globalThis.OS||{};
/* The page view of the shell: the one place that builds, paints and removes the windows, the taskbar, the tray, the start menu and the
 * context menu (OS, shell/os.js, gives it commands). A test supplies a recording view with the same members instead of this file. */
(()=>{
const win=app=>document.getElementById('win-'+app);
const BUTTONS=[['min','Zminimalizuj','Minimize'],['max','Maksymalizuj','Maximize'],['close','Zamknij','Close']];
function labelWindow(w){for(const [a,p,e] of BUTTONS){const b=w.querySelector('[data-window="'+a+'"]');if(b){b.setAttribute('aria-label',L(p,e));b.title=L(p,e)}}}
const FLAG={minimized:'minimized',max:'max',active:'active'};
const TIME={wait:'waitBtn',sleep:'nextDayBtn'};
const TRAY={clock:'#trayClock',region:'#trayRegion',snap:'#traySnap',sound:'#traySound',ego:'#trayEgo',model:'#trayModel'};

function create(app,p){
  const w=document.createElement('section');
  w.className='win';w.id='win-'+app;w.dataset.key=app;w.setAttribute('aria-label',p.title());
  const g=cascadeBox(p.pos);
  w.style.cssText=`left:${g[0]}px;top:${g[1]}px;width:${g[2]}px;height:${g[3]}px;`;
  w.innerHTML=`<div class="titlebar"><span class="small-icon">${p.icon}</span><span class="titletext"></span><button data-window="min" aria-label="Minimize">–</button><button data-window="max" aria-label="Maximize">□</button><button class="close" data-window="close" aria-label="Close">×</button></div><div class="winbody"></div><div class="statusbar"></div>`;
  $('#windows').append(w);fit(w);
  w.addEventListener('pointerdown',()=>OS.focus(app));
  const bar=w.querySelector('.titlebar');
  bar.addEventListener('dblclick',e=>{if(!e.target.closest('button'))OS.toggleMax(app)});
  bar.addEventListener('pointerdown',e=>{
    if(e.button!==0||e.target.closest('button')||w.classList.contains('max'))return;
    const start=[e.clientX,e.clientY,w.offsetLeft,w.offsetTop];
    bar.setPointerCapture(e.pointerId);bar.style.cursor='grabbing';
    const move=ev=>{const d=$('#desktop');w.style.left=Math.max(0,Math.min(d.clientWidth-w.offsetWidth,start[2]+(ev.clientX-start[0])/scaleFactor))+'px';w.style.top=Math.max(0,Math.min(d.clientHeight-w.offsetHeight,start[3]+(ev.clientY-start[1])/scaleFactor))+'px'};
    const stop=()=>{bar.removeEventListener('pointermove',move);bar.removeEventListener('pointerup',stop);bar.removeEventListener('pointercancel',stop);bar.style.cursor='grab'};
    bar.addEventListener('pointermove',move);bar.addEventListener('pointerup',stop);bar.addEventListener('pointercancel',stop);
  });
}
function paint(app,o){
  const w=win(app);if(!w)return;
  const draft=w.querySelector('textarea')?.value||'';
  w.querySelector('.titletext').textContent=o.title;
  w.setAttribute('aria-label',o.aria);
  labelWindow(w);
  w.querySelector('.winbody').innerHTML=o.html;
  w.querySelector('.statusbar').innerHTML=`<span>${esc(o.status)}</span><span>${clock()}</span>`;
  if(o.scrollEnd){const m=w.querySelector(o.scrollEnd);if(m)m.scrollTop=m.scrollHeight}
  if(o.keepDraft&&draft){const t=w.querySelector('textarea');if(t)t.value=draft}
}
function tasks(items){
  const t=$('#tasks');
  document.querySelectorAll('.win').forEach(labelWindow);
  t.classList.toggle('compact',items.length>5);
  t.innerHTML=items.map(i=>`<button class="taskbtn ${i.active?'active':i.flash?'flash':''}" data-task="${i.app}" title="${esc(i.label)}" aria-label="${esc(i.label)}"><span class="tb-i">${i.icon}</span><span class="tb-l"> ${esc(i.label)}</span></button>`).join('');
}
function icons(){
  $('#icons').innerHTML=OS.programs().filter(p=>p.id!=='calendar'&&!p.hidden&&!demoOff(p.id)).map(p=>`<button class="deskicon" data-open="${p.id}" title="${esc(p.title())}">${icon(p.id)}<span>${esc(p.label())}${p.id==='mail'&&state.mail.some(m=>!m.read&&m.folder==='inbox')?' •':p.id==='chat'&&Object.values(state.unread).some(x=>x>0)?' •':''}</span></button>`).join('');
}
function start(how){
  const m=$('#startMenu');
  if(how==='toggle')m.classList.toggle('hidden');
  else if(how==='hide')m.classList.add('hidden');
  return !m.classList.contains('hidden');
}
function tray(item,v){
  const el=$(TRAY[item]);if(!el)return;
  if(item==='clock'){if(v.text!==undefined)$('#trayTime').textContent=v.text;if(v.badge!==undefined)$('#trayDate').textContent=v.badge}
  else if(v.text!==undefined)el.textContent=v.text;
  if(v.title!==undefined&&el.title!==v.title)el.title=v.title;
  if(item==='sound'){el.setAttribute('aria-pressed',String(!!v.state));if(v.label!==undefined)el.setAttribute('aria-label',v.label)}
  else if(item==='ego'&&v.badge!==undefined)el.dataset.unseen=String(v.badge);
  else if(v.state!==undefined)el.dataset.state=String(v.state);
}
function taskbar(item,v){
  const b=document.getElementById(TIME[item]);if(!b)return;
  if(v.label!==undefined&&b.textContent!==v.label)b.textContent=v.label;
  b.disabled=v.enabled===false;
  b.classList.toggle('locked',!!v.locked);
  const t=v.enabled===false&&v.reason?v.reason:v.title;
  if(t!==undefined&&b.title!==t)b.title=t;
}
function menu(items,at){
  menuClose();
  const m=document.createElement('div');m.className='ctxmenu';m.id='ctxMenu';
  m.innerHTML=items.map(i=>`<button data-cmenu="${esc(i.key)}" data-id="${esc((i.data&&i.data.id)||'')}">${esc(i.label)}</button>`).join('');
  m.style.left=at.x+'px';m.style.top=at.y+'px';document.body.appendChild(m);
}
function menuClose(){document.getElementById('ctxMenu')?.remove()}

// The top of the page: the language, the era, the tray and the time buttons.
function paintTop(){
  SKY.paint(state);
  document.body.dataset.region=SETTINGS.get('region');document.body.dataset.era=era().id;document.documentElement.lang=pl()?'pl':'en';
  OS.tray.set('clock',{text:clock(),badge:date(),title:date()});
  OS.tray.set('region',{text:pl()?'PL':'EN',title:L('Zmień język: PL / EN','Switch language: PL / EN')});
  OS.tray.set('snap',{title:L('Zrzut (Print Screen): kliknij okno albo zaznacz fragment ekranu','Capture (Print Screen): click a window or select part of the screen')});
  $('#startLabel').textContent=['classic','aero'].includes(era().id)?(era().id==='classic'?'start':''):'';
  document.title='CHAOTIC EVIL · Autumn 2006';
  OS.taskbar.sync();
  OS.tray.set('sound',{state:SETTINGS.get('sound'),label:L('Dźwięk','Sound'),title:SETTINGS.get('sound')?L('Wycisz dźwięk','Mute audio'):L('Włącz dźwięk','Enable audio')});
}
// A disabled time control names the active reason the shared session clock cannot move.
function timeReason(){
  if(state.over)return L('Tydzień się skończył.','The week is over.');
  const held=SESSION.held(state).filter(r=>!OS.dialog.idle(r));
  const top=OS.dialog.top();
  if(top&&held.includes(top.id))return L('Dokończ lub zamknij otwarte okno dialogowe.','Finish or close the open dialog.');
  if(held.includes('boot')||held.includes('night')||state.ui?.booting)return L('Zmiana dnia trwa. Poczekaj na pulpit.','The day is changing. Wait for the desktop.');
  if(held.includes('guide'))return L('Dokończ bieżący krok EGO albo pomiń samouczek.','Finish EGO’s current step or skip the tutorial.');
  if(held.includes('reply')){
    const id=PRESENCE.owedNow(state)[0],who=id?name(id):'';
    return who?L('Czekaj na odpowiedź od '+who+'.','Waiting for '+who+' to reply.'):L('Czekaj na odpowiedź w rozmowie.','Waiting for a chat reply.');
  }
  if(held.length){
    return L('Najpierw dokończ bieżącą czynność.','Finish the current action first.');
  }
  return L('Zegar stoi.','The clock is paused.');
}
OS.taskbar.reason=timeReason;
OS.taskbar.sync=()=>{
  const locked=timeLocked(),why=SESSION.held(state).filter(r=>!OS.dialog.idle(r)),off=!!state.over||locked;
  OS.taskbar.set('sleep',{label:state.over?L('KONIEC TYGODNIA','WEEK OVER'):L('IDŹ SPAĆ ☾','GO TO SLEEP ☾'),enabled:!off,locked:why.length>0,reason:timeReason(),title:L('Zakończ dzień; noc minie poza ekranem','End the day; the night passes offscreen')});
  OS.taskbar.set('wait',{label:L('CZEKAJ ▸','WAIT ▸'),enabled:!off,locked:why.length>0,reason:timeReason(),title:L('Czekaj do następnego zdarzenia (najwyżej 2 godziny)','Wait for the next thing to happen (2 hours at most)')});
};
// Other parts still set these buttons by hand: whatever they set, a disabled button gets its reason and the language button its tip.
OS.taskbar.reflect=()=>{
  for(const id of Object.values(TIME)){const b=document.getElementById(id);if(b&&b.disabled){const why=timeReason();if(b.title!==why)b.title=why}}
  const r=$('#trayRegion');if(r){const t=L('Zmień język: PL / EN','Switch language: PL / EN');if(r.title!==t)r.title=t}
};
{const obs=new MutationObserver(()=>{try{OS.taskbar.reflect()}catch{}});for(const id of ['waitBtn','nextDayBtn','trayRegion']){const b=document.getElementById(id);if(b)obs.observe(b,{attributes:true,attributeFilter:['disabled','title']})}}

// The fields behind control names: what a script may type into or press, found by name (and an argument: a contact, an app, a capture).
const FIELDS={
  'chat.box':()=>'#chatInput','chat.wait':()=>'#chatWait','send':()=>'#win-chat [data-act="send"]',
  'contact':id=>'#win-chat [data-contact="'+id+'"]',
  'mail.to':()=>'#mailCompose [name=to]','mail.subject':()=>'#mailCompose [name=subject]','mail.attachment':()=>'#mailCompose [name=attachment]',
  'mail.body':()=>'#mailCompose [name=body]','mail.send':()=>'#mailCompose [type=submit]',
  'time-wait':()=>'#waitBtn','nextday':()=>'#nextDayBtn',
  'titlebar':app=>'#win-'+app+' .titlebar','win':app=>'#win-'+app,
  'archive':id=>'#win-archive [data-archive="'+id+'"]','open':app=>'.deskicon[data-open="'+app+'"]',
  'goal.ok':()=>'#goalCard button','diary.ok':()=>'#daySummary [data-ds="ok"]',
  'tray.snap':()=>'#traySnap','tray.ego':()=>'#trayEgo','ego.log':()=>'#egoLog'
};
const field=(name,arg)=>{const sel=FIELDS[name];return sel?document.querySelector(sel(arg)):null};

const view={
  field,
  pace:()=>globalThis.QUICK_BOOT?0:25,
  pause:ms=>new Promise(r=>setTimeout(r,ms)),
  focus:el=>el.focus(),
  set:(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))},
  click:el=>{if(el.disabled)return false;el.click();return true},
  measure:OS.snap.measure,pick:OS.snap.pick,pickActive:OS.snap.active,pickCancel:OS.snap.cancel,
  list:()=>[...document.querySelectorAll('.win')].map(w=>w.dataset.key),
  has:app=>!!win(app),
  create,paint,tasks,icons,start,tray,taskbar,menu,menuClose,paintTop,
  remove:app=>win(app)?.remove(),
  flag:(app,f)=>win(app).classList.contains(FLAG[f]),
  setFlag:(app,f,on)=>win(app).classList.toggle(FLAG[f],on),
  raise:app=>{win(app).style.zIndex=++z},
  z:app=>Number(win(app).style.zIndex),
  setTop:app=>{activeWin=app},
  title:(app,text,aria)=>{const w=win(app);if(!w)return;const t=w.querySelector('.titletext');if(t.textContent!==text)t.textContent=text;w.setAttribute('aria-label',aria)},
  paintStart:()=>renderStart(),
  changed:()=>queueTutorial()
};
OS.attach({view,state:()=>state});

// The hook of the browser suite (tests/browser): the last events of the bus, and a wait for one of them. n counts every event; a wait looks
// back at the events after `since` (the count taken before the act it waits for), so an event that came at once is not missed.
{
  const seen=[];let n=0;
  BUS.on('*',e=>{n++;seen.push({n,kind:e.kind,data:e.data});if(seen.length>800)seen.splice(0,200)});
  globalThis.TEST_HOOK={
    get n(){return n},
    recent:k=>seen.slice(-(k||30)).map(e=>e.n+" "+e.kind+" "+JSON.stringify(e.data||null).slice(0,80)),
    waitFor(kind,pred,ms,since){
      const test=pred?new Function('d','return ('+pred+')'):()=>true,hit=e=>(kind==='*'||e.kind===kind)&&!!test(e.data);
      return new Promise((resolve,reject)=>{
        const old=seen.find(e=>e.n>since&&hit(e));
        if(old){resolve({n:old.n,data:old.data});return}
        const h=e=>{if(hit(e)){clearTimeout(t);BUS.off('*',h);resolve({n:n,data:e.data})}};
        const t=setTimeout(()=>{BUS.off('*',h);reject(new Error('timeout waiting for '+kind+(pred?' where '+pred:'')))},ms);
        BUS.on('*',h);
      });
    }
  };
}
})();
