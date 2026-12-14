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

const personName=(id,L)=>{
  if(!id)return '';
  const c=state.contacts&&state.contacts[id];return c?(L==='pl'?(c.name||c.pl):(c.en||c.name))||id:id;
};
const attachmentName=id=>{const a=(state.archives||[]).find(x=>x&&x.id===id);return a&&(a.filename||a.displayName)||id||''};
function actionView(m,L){
  const a=m&&m.act||{},who=a.npc||a.to,n=m?.name||personName(who,L),text=a[L]||a.text||'';
  let label='',detail='';
  if(m?.review){label=L==='pl'?'Sprawdź':'Review';detail=L==='pl'?'Sprawdź aktualną czynność.':'Review the current action.'}
  else if(m?.state==='unread'||a.type==='read'){label=L==='pl'?'Przeczytaj':'Read';detail=(L==='pl'?'Rozmowa · ':'Chat · ')+n}
  else if(a.type==='say'){label=L==='pl'?'Wyślij wiadomość':'Send message';detail=(L==='pl'?'Odbiorca · ':'To · ')+n}
  else if(a.type==='send_capture'){label=L==='pl'?'Wyślij e-mail':'Send email';detail=(L==='pl'?'Odbiorca · ':'To · ')+n}
  else if(a.type==='open'){
    if(m.kind==='promise'){label=L==='pl'?'Zobacz obietnicę':'Review promise';detail=n?label+' · '+n:label}
    else if(m.kind==='mail'||a.app==='mail'){label=L==='pl'?'Otwórz list':'Open letter';detail=n?label+' · '+n:label}
    else if(a.app==='chat'){
      label=m.ended||!m.state?(L==='pl'?'Otwórz rozmowę':'Open chat'):(L==='pl'?'Napisz odpowiedź':'Write a reply');
      detail=n?(L==='pl'?'Rozmowa · ':'Chat · ')+n:label;
    }
    else{const apps={archive:['Otwórz dokumenty','Open documents'],briefcase:['Otwórz teczkę','Open file'],calendar:['Otwórz kalendarz','Open calendar'],web:['Otwórz forum','Open forum'],profile:['Otwórz profil','Open profile'],ego:['Otwórz historię EGO','Open EGO history']},app=apps[a.app]||['Otwórz aplikację','Open app'];label=app[L==='pl'?0:1];detail=n?label+' · '+n:label}
  }
  else if(a.type==='capture'){label=L==='pl'?'Zrób zrzut':'Capture';detail=(L==='pl'?'Rozmowa · ':'Chat · ')+n}
  else if(a.type==='wait'){label=L==='pl'?'Czekaj':'Wait';detail=label}
  else if(a.type==='sleep'){label=L==='pl'?'Idź spać':'Go to sleep';detail=label}
  else if(a.type){label=L==='pl'?'Zrób to':'Do it';detail=text}
  return {a,who,name:n,text,label,detail};
}
function actionPreview(v,L,cls){
  if(!v||!v.a?.type)return '';
  if(!['say','send_capture'].includes(v.a.type))return '';
  const attachment=v.a.type==='send_capture'&&v.a.attachment;
  return `<div class="${cls}" data-effect="${esc(v.a.type)}"><span class="ego-effect-label">${esc(v.detail)}</span>${v.text?`<p class="ego-effect-text">${esc(v.text)}</p>`:''}${attachment?`<small class="ego-effect-attachment">${esc(L==='pl'?'Załącznik: ':'Attachment: ')}${esc(attachmentName(v.a.attachment))}</small>`:''}</div>`;
}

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
    const sending=o.act?.type==='say'&&o.act[L2];
    const effect=actionView(o,L2),label=sending?(L2==='pl'?'Wyślij':'Send'):(effect.label||(L2==='pl'?'Zrób to':'Do it'));
    el.dataset.kind=o.kind;el.dataset.side=o.side||'devil';
    el.innerHTML=`<div class="ego-hint-title"><i class="ego-icon${fig?' ego-fig':''}" aria-hidden="true">${fig}</i><span>EGO</span><b>${o.lesson?'<em class="ego-new">'+(L2==='pl'?'Nowe':'New')+'</em>':''}</b><button type="button" class="ego-hint-x" data-act="ego.close" aria-label="${L2==='pl'?'Zamknij':'Close'}">×</button></div>`+
      `<p class="ego-hint-text">${esc(o[L2])}</p>`+(o.act||o.button||o.guide||o.deadline?`${o.act&&o.act.type?actionPreview(effect,L2,'ego-hint-preview'):''}<div class="ego-hint-act">${o.guide?`<button type="button" class="ego-skip" data-act="ego.skip">${L2==='pl'?'Pomiń samouczek':'Skip tutorial'}</button>`:''}${o.deadline?`<button type="button" class="ego-defer" data-act="ego.defer">${L2==='pl'?'Później':'Later'}</button>`:''}${o.button?`<button type="button" class="ego-hint-btn" data-act="ego.button">${esc(L2==='pl'?o.button.pl:o.button.en)}</button>`:''}${o.act&&o.act.type?`<button type="button" class="ego-hint-do" data-act="ego.do" data-offer="${esc(o.offer||'')}"${o.matterId?` data-matter="${esc(o.matterId)}"`:''} title="${esc(effect.detail||label)}">${label}</button>`:''}</div>`:'');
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
    (m.state==='open'||m.state==='unread')&&m.left!=null?(m.left>90?(pl2?`jeszcze ${Math.round(m.left/60)} h`:`${Math.round(m.left/60)} h left`):(pl2?`jeszcze ${Math.round(m.left)} min`:`${Math.round(m.left)} min left`)):'';
  const pending=m=>m.state==='open'||m.state==='unread';
  const organize=(m,op,label)=>`<button type="button" class="ego-organize" data-act="ego.organize" data-op="${op}" data-arg="${esc(m.id)}" data-offer="${esc(m.offer||'')}">${label}</button>`;
  const row=m=>{
    const has=(m.state==='open'&&m.can)||m.state==='unread',v=actionView(m,L2);
    const n=m.filed?(pl2?'oznaczono ręcznie':'marked by you'):m.late?(pl2?'po terminie':'answered late'):note(m);
    const expand=m.more?organize(m,'expand',m.expanded?(pl2?'Zwiń':'Collapse'):(pl2?'Rozwiń':'Expand')):'';
    const later=m.deferred?organize(m,'resume',pl2?'Przywróć':'Resume'):organize(m,'later',pl2?'Później':'Later');
    const file=m.kind==='promise'?'':organize(m,'file',pl2?'Oznacz jako zrobione':'Mark handled');
    const options=m.filed?organize(m,'undo',pl2?'Cofnij':'Undo'):pending(m)?expand+later+file:'';
    const status=m.ended&&pending(m)?(pl2?'Na dziś koniec rozmowy.':'The conversation is over for today.'):'';
    const btn=has?`<button type="button" class="ego-matter-do" data-act="ego.matter" data-arg="${esc(m.id)}" data-offer="${esc(m.offer||'')}" data-review="${m.review?'true':'false'}" title="${esc(v.detail||v.label)}">${esc(v.label)}</button>`:'',preview=has&&m.act?actionPreview(v,L2,'ego-matter-effect'):'';
    return `<div class="ego-matter" data-state="${esc(m.state)}" data-matter="${esc(m.id)}" data-kind="${esc(m.kind||'')}" data-act-type="${esc(m.act?.type||'')}"><div class="ego-matter-main"><b>${esc(m.name)}</b>${m.more>0?` <span class="ego-matter-more">+${m.more|0}</span>`:''} <time>${esc(m.time)}</time><p>${esc(m.text)}</p>${status?`<small>${status}</small>`:''}${preview}${options?`<div class="ego-row-options">${options}</div>`:''}</div>`+
      (btn||n?`<div class="ego-matter-side">${btn}${n?`<small${(m.state==='open'||m.state==='unread')&&m.left!=null&&m.left<30?' class="urgent"':''}>${esc(n)}</small>`:''}</div>`:'')+`</div>`;
  };
  const active=matters.filter(m=>pending(m)&&!m.deferred),later=matters.filter(m=>pending(m)&&m.deferred);
  const history=matters.filter(m=>!pending(m));
  const focusOp=document.activeElement?.dataset?.op,focusTab=document.activeElement?.dataset?.tab;
  const reviewing=document.activeElement?.dataset?.review==='true';
  const prior=o.refresh?document.querySelector('#egoLog'):null,scroll=prior?.querySelector?.('.ego-log-body')?.scrollTop||0,focusMatter=document.activeElement?.closest?.('.ego-matter')?.dataset.matter||'';
  const feedback=o.feedback?`<div class="ego-log-feedback" role="status" aria-live="polite" tabindex="-1">${esc(o.feedback)}</div>`:'';
  const selected=prior?.dataset.tab||(o.historyOnly||!matters.length?'history':'active');
  const tab=(id,label)=>`<button type="button" data-act="ego.tab" data-tab="${id}" class="${id==='active'?'ego-matters-head':''}" aria-pressed="${selected===id}">${label}</button>`;
  const tabs=matters.length?`<nav class="ego-tabs">${tab('active',(pl2?'Sprawy':'Matters')+' ('+(o.activeCount??active.length)+')')}${tab('later',(pl2?'Później':'Later')+' ('+later.length+')')}${tab('history',pl2?'Historia':'History')}</nav>`:'';
  const pendingView=(id,rows,empty)=>`<section data-list="${id}"${selected===id?'':' hidden'}>${rows.length?rows.map(row).join(''):`<p class="ego-log-empty">${empty}</p>`}</section>`;
  const toggle=history.length?`<button class="ego-organize ego-completed" type="button" data-act="ego.organize" data-op="completed">${o.hideCompleted?(pl2?'Pokaż zakończone':'Show completed'):(pl2?'Ukryj zakończone':'Hide completed')} (${history.length})</button>`:'';
  const html=`<div class="ego-log-title"><i class="ego-icon-s" aria-hidden="true"></i><b>EGO</b><span>${matters.length?(pl2?'Sprawy i podpowiedzi':'Matters and hints'):(pl2?'Historia EGO':'EGO history')}</span><button type="button" class="ego-hint-x" data-act="ego.logclose" aria-label="${pl2?'Zamknij':'Close'}">×</button></div>${tabs}${feedback}<div class="ego-log-body">`+
    (matters.length?pendingView('active',active,pl2?'Brak pilnych spraw.':'No active matters.')+pendingView('later',later,pl2?'Nie masz odłożonych spraw.':'No deferred matters.'):'')+
    `<section data-list="history"${selected==='history'?'':' hidden'}>${toggle}${o.hideCompleted?'':history.map(row).join('')}`+
    (groups.length?groups.map(d=>`<div class="ego-log-day">${esc(d.label)}</div>`+d.items.map(e=>
      `<div class="ego-log-item" data-side="${esc(e.side)}" data-tone="${esc(e.tone||'even')}"><i class="ego-icon-s" aria-hidden="true"></i><div><time>${hhmm(e.minute,false)}</time><p>${esc(e[L2]||e.en)}</p>`+(e.done_for_you?`<small class="ego-done">${L2==='pl'?'zrobione za ciebie':'done for you'}</small>`:'')+
      `</div></div>`).join('')).join('')
      :history.length?'':`<p class="ego-log-empty">${L2==='pl'?'Cisza. Nie ma jeszcze nic do powiedzenia.':'Silence. Nothing to say yet.'}</p>`)+`</section></div>`;
  const el=prior||OS.dialog.open('popup',{id:'egoLog',className:'ego-log',content:html});
  if(prior)prior.innerHTML=html;
  if(el.dataset)el.dataset.tab=selected;
  if(prior){const body=el.querySelector('.ego-log-body');if(body)body.scrollTop=Math.min(scroll,Math.max(0,body.scrollHeight-body.clientHeight));
    const row=focusMatter?[...el.querySelectorAll('section:not([hidden]) .ego-matter')].find(x=>x.dataset.matter===focusMatter):null;
    const target=focusOp?[...(row||el).querySelectorAll('[data-op]')].find(x=>x.dataset.op===focusOp&&(row||!x.dataset.arg)):
      focusMatter?(reviewing?row:row?.querySelector('.ego-matter-do')||row):focusTab?el.querySelector('.ego-tabs [aria-pressed="true"]'):null;
    const next=target||(focusMatter?el.querySelector('.ego-log-feedback'):null);
    if(next){if(!next.hasAttribute('tabindex'))next.setAttribute('tabindex','-1');next.focus({preventScroll:true})}}
  return el;
};
OS.balloon.history.close=()=>OS.dialog.close('egoLog');
OS.control('ego.tab',d=>{
  const el=document.querySelector('#egoLog');
  if(!el||!['active','later','history'].includes(d.tab))return;
  el.dataset.tab=d.tab;
  for(const btn of el.querySelectorAll('.ego-tabs button'))btn.setAttribute('aria-pressed',String(btn.dataset.tab===d.tab));
  for(const list of el.querySelectorAll('[data-list]'))list.hidden=list.dataset.list!==d.tab;
  el.querySelector('.ego-log-body').scrollTop=0;
});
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
