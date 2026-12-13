'use strict';
/* The tutorial: six steps that follow the genre (open the messenger, pick a contact, type a message, open a profile, take a screenshot, end the day).
   Hints live here and only here. The card sits outside the window it points at; the player can skip one step or end the tutorial.
   Step 3 teaches typing: the tutorial types a suggested line into the real chat input, the player sends it (or types over it) through the normal send path. */
let tutorialRAF=0,tutorialHtml='';
const TUT_EVENTS=['open','contact','send','profile','capture','nextday'];
// Older call sites pass a number: 0 open the messenger, 1 pick a contact, 2 send a message, 3 capture, 4 open mail, 5 next day.
const TUT_LEGACY={0:'open',1:'contact',2:'send',3:'capture',4:'mail',5:'nextday'};
const tutorialTyping={step:-1,i:0,text:'',stopped:false,done:false,timer:0};
function tutorialStopTimer(){clearTimeout(tutorialTyping.timer);tutorialTyping.timer=0}
function tutorialResetTyping(){tutorialStopTimer();Object.assign(tutorialTyping,{step:-1,i:0,text:'',stopped:false,done:false})}
function hideTutorial(){$('#tutorialLayer').classList.add('hidden');tutorialStopTimer()}
function queueTutorial(){if(tutorialRAF)return;tutorialRAF=requestAnimationFrame(()=>{tutorialRAF=0;renderTutorial()})}
function handOver(){if(state.tutorial>=6&&typeof HINTS!=='undefined'&&HINTS.flush)HINTS.flush(state)}   // the tutorial is over or skipped: EGO takes over at once
function finishTutorial(){state.tutorial=6;tutorialResetTyping();save();hideTutorial();handOver()}
function tutorialEvent(ev){if(!state.started||TUT_EVENTS[state.tutorial]!==ev||!$('#overlay').classList.contains('hidden'))return;tutorialAdvance()}
function tutorialDid(i){const ev=typeof i==='string'?i:TUT_LEGACY[i];if(ev)tutorialEvent(ev)}
function tutorialAdvance(){const t=tutorialTyping;if(state.tutorial===2&&!t.done&&!t.stopped){const box=$('#chatInput');if(box&&t.i&&box.value===t.text.slice(0,t.i))box.value=''}tutorialResetTyping();state.tutorial++;save();queueTutorial();handOver()}
function restartTutorial(){if(!state.started)return;$('.frame').inert=false;soundscape.enter('desktop');$('#startMenu').classList.add('hidden');$('#overlay').classList.add('hidden');tutorialResetTyping();state.tutorial=0;save();queueTutorial()}
function visibleChatForTutorial(){const c=$('#win-chat');return !!c&&!c.classList.contains('minimized')&&activeWin==='chat'}
function tutorialTarget(){
  const vis=visibleChatForTutorial(),reopen='.deskicon[data-open="chat"]',t=tutorialTyping;
  const who=(typeof NAME_FORMS!=='undefined'&&NAME_FORMS[state.activeNpc]?.acc)||name(state.activeNpc);
  switch(state.tutorial){
    case 0:return [reopen,L('Otwórz komunikator','Open the messenger'),L('Kliknij ikonę Gadu-Gadu na pulpicie. Znajomi mogą pisać także wtedy, gdy Cię nie ma.','Click the messenger icon on the desktop. Friends can leave messages while you are away.')];
    case 1:return [vis?`[data-contact="${state.activeNpc}"]`:reopen,L('Wybierz rozmowę','Choose a conversation'),vis?L(`Kliknij ${who} na liście kontaktów.`,`Click ${name(state.activeNpc)} in the contact list.`):L('Kliknij ikonę Gadu-Gadu na pulpicie.','Click the messenger icon on the desktop.')];
    case 2:return [vis?'#chatInput':reopen,L('Napisz własną wiadomość','Write your own message'),!vis?L('Kliknij ikonę Gadu-Gadu na pulpicie.','Click the messenger icon on the desktop.'):(t.done||t.stopped)?L('Tak piszesz do ludzi. Wyślij Enterem albo zmień tekst.','This is how you talk to people. Send it with Enter, or change the text.'):L('Pokażę Ci, jak to wygląda. Możesz w każdej chwili pisać sam.','Watch how it looks. You can type over it at any time.')];
    case 3:return [vis?'#win-chat .convhead':reopen,L('Otwórz profil','Open a profile'),vis?L('Kliknij imię rozmówcy nad rozmową, aby zobaczyć jego profil.','Click the name above the conversation to see their profile.'):L('Kliknij ikonę Gadu-Gadu na pulpicie.','Click the messenger icon on the desktop.')];
    case 4:return ['#traySnap',L('Zrób zrzut ekranu','Take a screenshot'),L('Kliknij PrtSc w zasobniku (albo klawisz Print Screen). Przeciągnij prostokąt nad tym, co chcesz zachować, albo kliknij okno. Obraz trafi do Moich dokumentów.','Click PrtSc in the tray (or press Print Screen). Drag a rectangle over what you want to keep, or click a window. The image goes to My Documents.')];
    case 5:return ['#nextDayBtn',L('Zakończ dzień','End the day'),L('Kliknij „IDŹ SPAĆ” na pasku zadań. „CZEKAJ” przewija czas do następnego zdarzenia.','Click “GO TO SLEEP” in the taskbar. “WAIT” skips ahead to the next event.')];
    default:return null}
}
function tutorialTypeTick(){
  const t=tutorialTyping;t.timer=0;const box=$('#chatInput');
  if(state.tutorial!==2||t.stopped||t.done||!box||!visibleChatForTutorial())return;
  if(t.i>0&&box.value!==t.text.slice(0,t.i)){t.stopped=true;queueTutorial();return}
  t.i++;box.value=t.text.slice(0,t.i);box.dispatchEvent(new Event('input',{bubbles:true}));
  if(t.i>=t.text.length){t.done=true;queueTutorial();return}
  t.timer=setTimeout(tutorialTypeTick,35);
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
function tutorialMaybeType(){
  const t=tutorialTyping;
  if(state.tutorial!==2){if(t.step!==-1)tutorialResetTyping();return}
  if(t.step!==2){tutorialResetTyping();t.step=2;t.text=(typeof HINTS!=='undefined'&&HINTS.line&&HINTS.line(state,state.activeNpc))||L('hej, co tam u ciebie?','hey, how are you doing?')}
  const box=$('#chatInput');
  if(t.stopped||t.done||t.timer||!box||!visibleChatForTutorial())return;
  if(!t.i&&box.value.trim()){t.stopped=true;return}
  t.timer=setTimeout(tutorialTypeTick,35);
}
function tutorialPlace(card,R,T,FW,deskB){
  const cw=270,ch=card.offsetHeight,m=10,g=14;
  const hit=(a,b,pad)=>a.l<b.r+pad&&a.r>b.l-pad&&a.t<b.b+pad&&a.b>b.t-pad;
  const clampY=y=>Math.max(m,Math.min(deskB-ch-m,y)),clampX=x=>Math.max(m,Math.min(FW-cw-m,x));
  const cands=[[R.r+g,clampY(T.t)],[R.l-cw-g,clampY(T.t)],[clampX(R.l),R.b+g],[clampX(R.l),R.t-ch-g]];
  for(const [x,y] of cands){
    if(x<m||y<m||x+cw>FW-m||y+ch>deskB-m)continue;
    const box={l:x,t:y,r:x+cw,b:y+ch};
    if(hit(box,R,4)||hit(box,T,4))continue;
    return {left:x,top:y,bar:false}}
  return {bar:true}
}
function renderTutorial(){
  const layer=$('#tutorialLayer');
  if(!state.started||state.tutorial>=6||!$('#overlay').classList.contains('hidden')||$('#goalCard')){hideTutorial();return}   // the goal card comes alone
  if(state.tutorial===3&&$('#win-profile')&&!$('#win-profile').classList.contains('minimized')){tutorialAdvance();return}
  tutorialMaybeType();
  const t=tutorialTarget();if(!t)return hideTutorial();
  const el=$(t[0]);if(!el||!el.getClientRects().length)return hideTutorial();
  const frame=$('.frame').getBoundingClientRect(),s=scaleFactor||1;
  const rel=r=>({l:(r.left-frame.left)/s,t:(r.top-frame.top)/s,r:(r.right-frame.left)/s,b:(r.bottom-frame.top)/s});
  const T=rel(el.getBoundingClientRect()),win=el.closest('.win'),R=win?rel(win.getBoundingClientRect()):T;
  const FW=frame.width/s,deskB=rel($('.taskbar').getBoundingClientRect()).t;
  if(state.tutorial===2){const sb=$('#win-chat [data-act=send]');if(sb&&sb.getClientRects().length){const S=rel(sb.getBoundingClientRect());T.l=Math.min(T.l,S.l);T.t=Math.min(T.t,S.t);T.r=Math.max(T.r,S.r);T.b=Math.max(T.b,S.b)}}   // the input and "Wyślij" are lit together
  const card=$('#tutorialCard'),focus=$('#tutorialFocus');
  layer.classList.remove('hidden');
  Object.assign(focus.style,{left:`${Math.max(1,T.l-4)}px`,top:`${Math.max(1,T.t-4)}px`,width:`${T.r-T.l+8}px`,height:`${T.b-T.t+8}px`});
  const html=`<div class="tut-kicker">${L('SAMOUCZEK','TUTORIAL')} · ${state.tutorial+1}/6</div><h3>${t[1]}</h3><p>${t[2]}</p><div class="tut-bottom"><button data-tut="end">${L('Zakończ samouczek','End tutorial')}</button><button data-tut="skip">${L('Pomiń krok','Skip step')}</button></div>`;
  if(html!==tutorialHtml){card.innerHTML=html;tutorialHtml=html}
  card.classList.remove('bar');card.style.width='';
  let p=tutorialPlace(card,R,T,FW,deskB);
  if(p.bar){card.classList.add('bar');card.style.width=`${FW-20}px`;const ch=card.offsetHeight;p={left:10,top:deskB-ch-8}}
  Object.assign(card.style,{left:`${p.left}px`,top:`${p.top}px`});
}
if(typeof document.addEventListener==='function'){
document.addEventListener('click',e=>{
  const b=e.target.closest?.('[data-tut]');
  if(b){e.stopPropagation();
    if(b.dataset.tut==='skip')tutorialAdvance();
    else if(window.confirm(L('Zakończyć samouczek? Możesz go uruchomić ponownie w Ustawieniach.','End the tutorial? You can replay it from Settings.')))finishTutorial();
    return}
  if(state.tutorial===3&&e.target.closest?.('#win-chat .convhead'))tutorialEvent('profile');
},true);
// Any real keystroke or edit in the chat input stops the virtual typing.
function tutorialUserTyped(e){if(e.target?.id==='chatInput'&&e.isTrusted&&tutorialTyping.step===2){tutorialTyping.stopped=true;tutorialStopTimer();queueTutorial()}}
document.addEventListener('keydown',tutorialUserTyped,true);
document.addEventListener('input',tutorialUserTyped,true);
}
