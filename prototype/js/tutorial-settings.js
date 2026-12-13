'use strict';
let settingsFromGame=false,tutorialRAF=0,mailPending=0;
function hideTutorial(){ $('#tutorialLayer').classList.add('hidden'); }
function queueTutorial(){ if(tutorialRAF)return;tutorialRAF=requestAnimationFrame(()=>{tutorialRAF=0;renderTutorial()}) }
function finishTutorial(){state.tutorial=6;save();hideTutorial()}
function tutorialDid(i){if(!state.started||state.tutorial!==i||!$('#overlay').classList.contains('hidden'))return;state.tutorial++;save();queueTutorial()}
function restartTutorial(){if(!state.started)return;$('.frame').inert=false;soundscape.enter('desktop');$('#startMenu').classList.add('hidden');$('#overlay').classList.add('hidden');state.tutorial=0;save();queueTutorial()}
function tutorialTarget(){let c=$('#win-chat'),visible=c&&!c.classList.contains('minimized')&&activeWin==='chat';let reopen='.deskicon[data-open="chat"]';switch(state.tutorial){case 0:return [reopen,L('Otwórz komunikator','Open the messenger'),L('Kliknij ikonę na pulpicie. Znajomi mogą pisać także wtedy, gdy Cię nie ma.','Click the desktop icon. Friends can leave messages while you are away.')];case 1:return [visible?`[data-contact="${state.activeNpc}"]`:reopen,L('Wybierz rozmowę','Choose a conversation'),L('Kliknij kontakt, aby przeczytać jego wiadomości.','Click a contact to read their messages.')];case 2:return [visible?'#chatInput':reopen,L('Odpowiedz','Reply'),L('Napisz wiadomość i naciśnij Enter lub wybierz jedną z gotowych odpowiedzi.','Type a message and press Enter, or choose one of the quick replies.')];case 3:return [visible?'[data-act="capture"]':reopen,L('Zrób zrzut ekranu','Take a screenshot'),L('PrtSc w zasobniku (albo klawisz Print Screen) przyciemnia ekran. Przeciągnij prostokąt nad tym, co chcesz zachować, albo kliknij okno. Obraz trafi do Moich dokumentów.','PrtSc in the tray (or the Print Screen key) dims the screen. Drag a rectangle over what you want to keep, or click a window. The image goes to My Documents.')];case 4:return ['.deskicon[data-open="mail"]',L('Sprawdź pocztę','Check your mail'),L('Wiadomości od znajomych i instytucji pojawiają się także w poczcie.','Messages from friends and institutions also arrive by email.')];case 5:return ['#nextDayBtn',L('Kolejny dzień','Next day'),L('Gdy skończysz, przejdź do jutra. Podwójna strzałka przewija czas do kolejnych wydarzeń.','When you are finished, move to tomorrow. The double arrow skips ahead to new events.')];default:return null}}
function renderTutorial(){let layer=$('#tutorialLayer');if(!state.started||state.tutorial>=6||!$('#overlay').classList.contains('hidden')){hideTutorial();return}let t=tutorialTarget();if(!t)return hideTutorial();let el=$(t[0]);if(!el||!el.getClientRects().length)return hideTutorial();let frame=$('.frame').getBoundingClientRect(),r=el.getBoundingClientRect(),s=scaleFactor||1,x=(r.left-frame.left)/s,y=(r.top-frame.top)/s,w=r.width/s,h=r.height/s;let card=$('#tutorialCard');layer.classList.remove('hidden');Object.assign($('#tutorialFocus').style,{left:`${Math.max(1,x-4)}px`,top:`${Math.max(1,y-4)}px`,width:`${w+8}px`,height:`${h+8}px`});card.innerHTML=`<div class="tut-kicker">${L('SAMOUCZEK','TUTORIAL')} · ${state.tutorial+1}/6</div><h3>${t[1]}</h3><p>${t[2]}</p><div class="tut-bottom"><span>${L('Wykonaj czynność','Complete the action')}</span><button data-act="tutorial-skip">${L('Pomiń','Skip')}</button></div>`;let cw=270,ch=card.offsetHeight,px=x+w+14;if(px+cw>948)px=x-cw-14;if(px<10)px=Math.max(10,Math.min(678,x));let py=Math.max(10,Math.min(710-ch,y));if(x<px+cw&&x+w>px&&y<py+ch&&y+h>py){py=y-ch-14;if(py<10)py=Math.min(710-ch,y+h+14)}if(state.tutorial===2&&visibleChatForTutorial()){px=672;py=88}Object.assign(card.style,{left:`${px}px`,top:`${Math.max(10,py)}px`});}
function visibleChatForTutorial(){let c=$('#win-chat');return c&&!c.classList.contains('minimized')&&activeWin==='chat'}
function refreshTimeControls(){let btn=$('#nextDayBtn'),menu=$('#timeMenuBtn');btn.textContent=state.day>=MAX_DAY?L('KONIEC SEZONU','SEASON END'):L('NAST. DZIEŃ ▸','NEXT DAY ▸');btn.disabled=menu.disabled=state.day>=MAX_DAY;menu.title=L('Przewiń czas','Time skip');$('#trayRegion').title=L('Język i ustawienia','Language and settings');if(state.day>=MAX_DAY)$('#timeMenu').classList.add('hidden')}
function toggleTimeMenu(){let m=$('#timeMenu');let open=m.classList.toggle('hidden')===false;$('#timeMenuBtn').setAttribute('aria-expanded',String(open));if(!open)return;m.innerHTML=`<button data-act="time-wait" data-min="30">▸ ${L('30 minut','30 minutes')}</button><button data-act="time-wait" data-min="60">▸ ${L('1 godzina','1 hour')}</button><button data-act="time-skip" data-days="3">▸▸ ${L('3 dni','3 days')}</button><button data-act="time-skip" data-days="7">▸▸ ${L('7 dni','7 days')}</button><button data-act="time-skip" data-days="event">▸▸ ${L('Następne wydarzenie','Next event')}</button><small>${L('Przewijanie zatrzyma się przy następnym ważnym wydarzeniu.','Time skip stops at the next important event.')}</small>`;let f=$('.frame').getBoundingClientRect(),r=$('#timeMenuBtn').getBoundingClientRect();m.style.right=Math.max(4,(f.right-r.right)/scaleFactor)+'px'}
function advancePlay(target){
  if(state.day>=MAX_DAY)return;
  if(pending.size||mailPending){
    showToast(L('Poczekaj na odpowiedź.','Wait for the reply.'));
    return;
  }
  $('#timeMenu').classList.add('hidden');
  $('#timeMenuBtn').setAttribute('aria-expanded','false');
  $('#startMenu').classList.add('hidden');
  const start=state.day,next=STORY.find(e=>e.day>start)?.day??MAX_DAY;
  target=Math.min(target,next,MAX_DAY);
  if(target<=start)return;
  tutorialDid(5);
  const beforeMail=state.mail.length;
  advanceTo(target);
  soundscape.cue('day');
  const ladderEgo=state.ladderEgo;state.ladderEgo=null;
  const e=STORY.find(e=>e.day===state.day);
  if(e?.key==='finale'&&!state.egoFinalSeen){
    state.egoFinalSeen=true;state.seen[e.key]=true;save();ego(episodeEffect(e));
  }else PIPE.showEgo(ladderEgo);
  // Coalesce all deliveries across a skip. The finale has its own announcement.
  const mailArrived=state.mail.length>beforeMail;
  const chatArrived=Object.values(state.chats).some(messages=>messages.at(-1)?.day>start);
  const hasNews=mailArrived||chatArrived;
  if(hasNews && !state.ending){
    const peer=state.events.some(event=>event.channel==='peer' && event.day>start);
    soundscape.deliveries(mailArrived,peer);
  }
  showToast(date()+' · '+(hasNews?L('Nowe wiadomości.','New messages.'):L('Nowy dzień.','New day.')));
  queueTutorial();
}
function enterDesktop(){$('.frame').inert=false;soundscape.enter('desktop');$('#overlay').classList.add('hidden');$('#overlay').innerHTML='';state.started=true;refreshAll();queueTutorial()}
function newGame(){if(state.started&&!confirm(L('Rozpocząć nową grę? Bieżący zapis zostanie zastąpiony.','Start a new game? The current save will be replaced.')))return;let prefs={region:state.region,fx:state.fx,...soundPrefs(),intro:state.intro};sessionToken++;marekChat?.setEnabled(marekChat.enabled);PRESENCE.reset();if(typeof LLM!=='undefined')LLM.reset();state={...initial(),...prefs,started:true};pending.clear();mailPending=0;document.querySelectorAll('.win').forEach(w=>w.remove());activeWin=null;selectedArchive=null;selectedMail=null;mailFolder='inbox';phoneNumber='';phoneText='';webPage='home';injectEpisode(STORY[0]);save();refreshAll();if(state.intro)boot();else enterDesktop()}
function updateSpeaker(){
  const button=$('#traySound');
  button.setAttribute('aria-pressed',String(state.sound));
  button.setAttribute('aria-label',L('Dźwięk','Sound'));
  button.title=state.sound?L('Wycisz dźwięk','Mute audio'):L('Włącz dźwięk','Enable audio');
}
function updateMixer(){
  for(const slider of document.querySelectorAll('[data-volume]')){
    const channel=slider.dataset.volume,value=state.volumes[channel];
    slider.value=value;
    slider.setAttribute('aria-valuetext',value+'%');
    slider.disabled=!state.sound;
    const row=slider.closest('.mix-row');
    row.querySelector('output').value=value+'%';
    row.querySelector('button').disabled=!state.sound||!value;
  }
}
function setSound(enabled){
  state.sound=enabled;
  if(enabled)soundscape.unlock();
  soundscape.mix();
  updateSpeaker();updateMixer();save();
}
function mixerRow(channel,title){
  const id=channel+'Volume';
  return `<div class="mix-row">
    <label for="${id}">${title}</label>
    <input type="range" min="0" max="100" step="1" id="${id}" data-volume="${channel}">
    <output for="${id}"></output>
    <button data-preview="${channel}" aria-label="${L('Odsłuch','Preview')} · ${title}">▶ ${L('Test','Test')}</button>
  </div>`;
}
function settingsScreen(){
  const o=$('#overlay');
  if(!o.querySelector('.ce-settings'))settingsFromGame=o.classList.contains('hidden');
  $('.frame').inert=true;
  hideTutorial();$('#startMenu').classList.add('hidden');$('#timeMenu').classList.add('hidden');
  o.classList.remove('hidden');
  o.innerHTML=`<div class="launcher ce-settings">
    <h2>${L('Ustawienia','Settings')}</h2>
    <div class="region-row">${L('Język i region','Language and region')}
      <div class="main-language">
        <button data-act="language" data-lang="PL" class="${pl()?'selected':''}" aria-pressed="${pl()}">PL</button>
        <button data-act="language" data-lang="US" class="${!pl()?'selected':''}" aria-pressed="${!pl()}">EN</button>
      </div>
    </div>
    <label class="settings"><input id="introSetting" type="checkbox" ${state.intro?'checked':''}> ${L('Intro i logowanie przy nowej grze','Intro and login on new game')}</label>
    <label class="settings"><input id="fxSetting" type="checkbox" ${state.fx?'checked':''}> ${L('Animacje arcade','Arcade animations')}</label>
    ${marekChat?`<div class="online-chat">
      <label class="settings"><input id="marekSetting" type="checkbox" aria-describedby="marekNotice" ${marekChat.enabled?'checked':''}>
        ${L('Rozmowa online z Markiem','Chat online with Mark')}</label>
      <div id="marekNotice">${L(
        'W tej karcie gra wysyła do DeepSeek przez Token Harbor Twoją wiadomość do Marka, do dwóch ostatnich wymian online z tej gry i kontekst fabularny. Nie wpisuj danych osobowych. Bez połączenia odpowie gra.',
        'This tab sends your message to Mark, up to two recent online exchanges from this game and story context to DeepSeek via Token Harbor. Keep personal details out. The game replies locally if unavailable.'
      )}</div>
    </div>`:`<div class="online-chat" id="localChatNotice">${L(
      'Czat offline. Postacie korzystają z gotowych odpowiedzi.',
      'Offline chat. Characters use scripted replies.'
    )}</div>`}
    ${typeof LLMSettings!=='undefined'?LLMSettings.row():''}
    <div class="mixer">
      <div class="mix-head">
        <label><input id="soundSetting" type="checkbox" ${state.sound?'checked':''}> ${L('Dźwięk','Sound')}</label>
        <small>${L('Głos EGO po angielsku','English EGO voice')}</small>
      </div>
      ${mixerRow('music',L('Muzyka','Music'))}
      ${mixerRow('desktop',L('Pulpit','Desktop'))}
      ${mixerRow('voice',L('Głos EGO','EGO voice'))}
    </div>
    <div class="launcher-note">${L('Internet i telefon działają wyłącznie w grze.','Internet and phone work only inside the game.')}${!storageOK?`<br>${L('Uwaga: zapis niedostępny.','Warning: save unavailable.')}`:''}</div>
    <div class="settings-actions">
      ${state.started?`<button data-act="tutorial-restart">${L('Uruchom samouczek','Replay tutorial')}</button>`:''}
      <button data-act="settings-back">${L('Wróć','Back')} ↩</button>
    </div>
  </div>`;
  updateMixer();
}
function settingsBack(){if(settingsFromGame)enterDesktop();else launcher()}
function changeLanguage(region){if(!['PL','US'].includes(region)||state.region===region)return;state.region=region;save();refreshAll();if($('#overlay').querySelector('.ce-settings'))settingsScreen();else if($('#overlay').querySelector('.ce-main'))launcher();else queueTutorial()}
document.addEventListener('click',e=>{if(!e.target.closest('#timeMenu,#timeMenuBtn')){$('#timeMenu').classList.add('hidden');$('#timeMenuBtn').setAttribute('aria-expanded','false')}queueTutorial()});
window.addEventListener('resize',queueTutorial);document.addEventListener('pointerup',queueTutorial);document.addEventListener('keydown',queueTutorial);

