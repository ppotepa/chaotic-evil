'use strict';
function ego(label){
  soundscape.announce(label);
  const mode=state.egoFx||'full';
  if(!state.fx||mode==='off')return;
  const el=$('#ego'),reduced=mode==='reduced',b=el.querySelector('b');
  el.style.setProperty('--ego-color',EGO_COLORS[label]||'#e4ed89');
  b.textContent=label;
  b.style.fontSize=label.length>13?'45px':label.length>9?'54px':'72px';
  el.classList.remove('pop','finale-fx');el.classList.toggle('ego-reduced',reduced);
  if(label==='RUINED!!'&&!reduced)el.classList.add('finale-fx');
  el.style.zoom='';el.style.left='50%';el.style.top='44%';
  el.classList.add('pop');
  egoPlace(el,b,reduced);
  void el.offsetWidth;el.classList.remove('pop');void el.offsetWidth;el.classList.add('pop');
  clearTimeout(fxTimer);fxTimer=setTimeout(()=>el.classList.remove('pop','finale-fx'),reduced?900:label==='RUINED!!'?2200:1750);
}
// The overlay never covers text: it goes to the larger free strip of the desktop beside the active window, or, when there is none, onto the window's title bar edge.
function egoPlace(el,b,reduced){
  const d=$('#desktop'),w=activeWin&&$('#win-'+activeWin);
  const natW=Math.max(b.scrollWidth+60,200),natH=reduced?110:200,k=reduced?.6:1;
  if(!d||!w||w.classList.contains('minimized')){el.style.zoom=k;return}
  const L0=w.offsetLeft,T0=w.offsetTop,R0=L0+w.offsetWidth,B0=T0+w.offsetHeight,DW=d.clientWidth,DH=d.clientHeight;
  const zones=[[0,0,L0,DH],[R0,0,DW-R0,DH],[0,0,DW,T0],[0,B0,DW,DH-B0]].map(z=>({z,s:Math.min(k,z[2]/natW,z[3]/natH)})).sort((a,c)=>c.s-a.s);
  let best=zones[0];
  if(best.s>=.3){
    const[x,y,zw,zh]=best.z;el.style.zoom=best.s;
    el.style.left=(x+zw/2)/best.s+'px';el.style.top=(y+zh/2)/best.s+'px';
  }else{
    const s=.3;el.style.zoom=s;
    el.style.left=(L0+w.offsetWidth/2)/s+'px';el.style.top=(T0+10)/s+'px';
  }
}
function readContact(id){state.unread[id]=0;save()}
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
