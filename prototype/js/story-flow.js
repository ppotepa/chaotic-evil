'use strict';
// A stamp (NOTED!, x2, WRECKED...) is a large notice in the middle of the active window: one at a time, never cut by the frame,
// and it waits while two notices are up (docs/director-review.md 8.2).
const stampQueue=[];let stampBusy=false;
function ego(label){
  const mode=state.egoFx||'full';
  if(!state.fx||mode==='off'){soundscape.announce(label);return}
  if(stampQueue.length>=4)stampQueue.shift();
  stampQueue.push(label);pumpStamps();
}
function pumpStamps(){
  if(stampBusy||!stampQueue.length)return;
  if(document.querySelectorAll('#presenceToasts .ptoast').length>=2){setTimeout(pumpStamps,400);return}
  const label=stampQueue.shift();stampBusy=true;
  soundscape.announce(label);
  const mode=state.egoFx||'full',el=$('#ego'),reduced=mode==='reduced',b=el.querySelector('b');
  el.style.setProperty('--ego-color',EGO_COLORS[label]||'#e4ed89');
  b.textContent=label;
  b.style.fontSize=label.length>13?'45px':label.length>9?'54px':'72px';
  el.classList.remove('pop','finale-fx');el.classList.toggle('ego-reduced',reduced);
  if(label==='RUINED!!'&&!reduced)el.classList.add('finale-fx');
  el.style.zoom='';el.style.left='50%';el.style.top='44%';
  el.classList.add('pop');
  egoPlace(el,b,reduced);
  void el.offsetWidth;el.classList.remove('pop');void el.offsetWidth;el.classList.add('pop');
  const ms=reduced?900:label==='RUINED!!'?2200:1750;
  clearTimeout(fxTimer);fxTimer=setTimeout(()=>{el.classList.remove('pop','finale-fx');stampBusy=false;pumpStamps()},ms);
}
// The stamp sits in the middle of the active window (the desktop when no window is open), shrunk to fit and moved in so no edge cuts it.
function egoPlace(el,b,reduced){
  const d=$('#desktop'),w=activeWin&&$('#win-'+activeWin);
  const natW=Math.max(b.scrollWidth+60,200),natH=reduced?110:200,k=reduced?.6:1;
  const DW=d?d.clientWidth:960,DH=d?d.clientHeight:686,win=w&&!w.classList.contains('minimized');
  const box=win?{x:w.offsetLeft,y:w.offsetTop,w:w.offsetWidth,h:w.offsetHeight}:{x:0,y:0,w:DW,h:DH};
  const s=Math.max(.3,Math.min(k,(DW-12)/natW,(DH-12)/natH,win?Math.max(.45,(box.w-16)/natW):k));
  const hw=natW*s/2+6,hh=natH*s/2+6;
  const cx=Math.max(hw,Math.min(DW-hw,box.x+box.w/2)),cy=Math.max(hh,Math.min(DH-hh,box.y+box.h/2));
  el.style.zoom=s;el.style.left=cx/s+'px';el.style.top=cy/s+'px';
}
function readContact(id){TALK.seen(state,id);save()}
function freeReply(id,t,topic){
  const heard=topic && peerTopic(id,topic);
  if(heard)return OVERMIND[topic].links[heard.from].reply;
  const n=state.contacts[id];
  const question=plainWords(t).replace(/[’']/g,'').replace(/[!?,.\s]+/g,' ').trim();
  const greeting=/^(czesc|hej|hi|hey|hello|witam)( |$)/;
  const subject=question.replace(greeting,'');
  if(/^(jak masz na imie|jak sie nazywasz|kim jestes|kto tam|what is your name|whats your name|who are you|whos this)$/.test(subject)){
    return B('Tu '+n.name+' :)',"I'm "+n.en+' :)');
  }
  if(!subject&&greeting.test(question))return B('Hej! Co u Ciebie?','Hey! How are you?');
  if(/(quake|heroes|gry|games|komp|computer|pc|ram)/i.test(t))return id==='robert'?B('mam jeszcze stary zestaw na athlonie. chodzi :)','still have an old Athlon setup. works :)'):B('hehe, jak bedzie czas to mozemy pograc','heh, we can play when there’s time');
  if(/(plik|file|firm|company|job|notat)/i.test(t)&&['adam','tomek'].includes(id))return B('Nie mam jeszcze pełnego potwierdzenia. Wolałbym poczekać na dokumenty.','I don’t have full confirmation yet. I’d rather wait for the documents.');
  if(/(kauc|zalic|rachun|deposit|receipt|payment)/i.test(t)&&['kasia','ewa','marta'].includes(id))return B('Czekamy na potwierdzenie księgowania. Nie mam więcej informacji.','Waiting for processing confirmation. I don’t have more information.');
  if(/(dysk|drive)/i.test(t)&&['piotr','robert'].includes(id))return B('najpierw trzeba ustalic do kogo nalezy','first need to find out who owns it');
  if(/(forum|plotk|rumor|rumour)/i.test(t)&&['jacek','robert'].includes(id))return B('nie rozstrzygam plotek. pelne watki zostaja w archiwum','not adjudicating rumors. full threads stay in the archive');
  if(/(zdjec|zdjęc|photo)/i.test(t)&&id==='ania')return B('wolalabym sama decydowac gdzie trafia moje zdjecia','i’d rather decide where my photos go myself');
  let generic=n.params[5]<50?[B('nie mam teraz za duzo czasu','don’t have much time right now'),B('moze innym razem','maybe another time'),B('nie wiem, nie bylem przy tym','i don’t know, wasn’t there')]:[B('hmm, musze sie zastanowic','hmm, need to think about that'),B('dobra, odezwe sie wieczorem :)','alright, talk later tonight :)'),B('no jasne. a co u ciebie?','sure. how are things with you?'),B('nie jestem pewien, sprawdze to pozniej','not sure, will check later')];
  return generic[state.chats[id].length%generic.length];
}
