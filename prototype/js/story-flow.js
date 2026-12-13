'use strict';
function ego(label){soundscape.announce(label);if(!state.fx)return;let el=$('#ego');el.style.setProperty('--ego-color',EGO_COLORS[label]||'#e4ed89');el.querySelector('b').textContent=label;el.querySelector('b').style.fontSize=label.length>13?'45px':label.length>9?'54px':'72px';el.classList.remove('pop','finale-fx');if(label==='RUINED!!')el.classList.add('finale-fx');void el.offsetWidth;el.classList.add('pop');clearTimeout(fxTimer);fxTimer=setTimeout(()=>el.classList.remove('pop','finale-fx'),label==='RUINED!!'?2200:1750);}
// The overlay expresses It’s subjective reaction to authored fictional events,
// never a score or verified judgment about an NPC.
function episodeEffect(e){let prior=Object.values(state.choices),d=prior.filter(x=>x.kind==='doubt').length,c=prior.filter(x=>x.kind==='context').length;if(e.key==='receipt')return mode('deposit')==='doubt'?'BACKFIRE!':'GREAT!';if(e.key==='rumour')return d>=2?'CHAIN REACTION!':'PLOT TWIST!';if(e.key==='meeting')return d>=3?'WICKED!':c>=4?'GREAT!':'ECHO!';if(e.key==='hall')return d>=4?'CHAOS!':'PLOT TWIST!';if(e.key==='copies')return mode('files')==='doubt'||mode('photo')==='doubt'?'BUSTED!':'ECHO!';if(e.key==='finale')return (state.engine==='ladder'?ladderRuined():PIPE.anyDeparted(state))?'RUINED!!':state.ending==='fracture'?'CHAOTIC EVIL!':'SEASON END!';return e.effect;}
function readContact(id){state.unread[id]=0;let e=episode();if(e?.focus===id&&!state.seen[e.key]&&e.day===state.day){state.seen[e.key]=true;ego(episodeEffect(e));}save();}
function resolveChoice(index){
  const e=episode(),opt=e?.choices[index];
  if(!opt||state.activeNpc!==e.focus||state.choices[e.key]||pending.has(e.focus))return;
  const id=e.focus,kind=opt[2],source='choice:'+e.key;
  state.choices[e.key]={kind,day:state.day,index};
  addMessage(id,opt[0],'it');
  addMessage(id,opt[1]);
  soundscape.cue('send');soundscape.cue('receive',.2);
  state.unread[id]=0;
  const n=state.contacts[id];
  n.params[5]=Math.max(0,Math.min(100,n.params[5]+(kind==='context'?2:kind==='doubt'?-1:0)));
  state.events.push({type:'choice',id:source,key:e.key,index,day:state.day});
  if(kind!=='wait')rememberTopic(e.key,'it',id,'choice',source);
  if(state.engine==='ladder'){if(kind==='doubt')ladderSeed(e)}else PIPE.choice(state,e,kind);
  if(['rumour','meeting','hall'].includes(e.key))state.standing[id]=kind==='doubt'?'contested':'uncertain';
  save();renderApp('chat');refreshIcons();tutorialDid(2);
}
function freeReply(id,t,topic){
  const heard=topic && peerTopic(id,topic);
  if(heard)return OVERMIND[topic].links[heard.from].reply;
  const e=episode(),n=state.contacts[id];
  const question=plainWords(t).replace(/[’']/g,'').replace(/[!?,.\s]+/g,' ').trim();
  const greeting=/^(czesc|hej|hi|hey|hello|witam)( |$)/;
  const subject=question.replace(greeting,'');
  if(/^(jak masz na imie|jak sie nazywasz|kim jestes|kto tam|what is your name|whats your name|who are you|whos this)$/.test(subject)){
    return B('Tu '+n.name+' :)',"I'm "+n.en+' :)');
  }
  if(!subject&&greeting.test(question))return B('Hej! Co u Ciebie?','Hey! How are you?');
  if(/(quake|heroes|gry|games|komp|computer|pc|ram)/i.test(t))return id==='robert'?B('mam jeszcze stary zestaw na athlonie. chodzi :)','still have an old Athlon setup. works :)'):B('hehe, jak bedzie czas to mozemy pograc','heh, we can play when there’s time');
  if(/(plik|file|firm|company|job|notat)/i.test(t)&&['adam','tomek'].includes(id))return state.day>=49?B('Firma potwierdziła rozliczenie materiałów. To już zamknięte.','The company confirmed the material handover. That’s closed now.'):B('Nie mam jeszcze pełnego potwierdzenia. Wolałbym poczekać na dokumenty.','I don’t have full confirmation yet. I’d rather wait for the documents.');
  if(/(kauc|zalic|rachun|deposit|receipt|payment)/i.test(t)&&['kasia','ewa','marta'].includes(id))return state.day>=42?B('Rozliczenie jest potwierdzone. Możesz sprawdzić wiadomość od klubu.','The accounts are confirmed. Check the message from the club.'):B('Czekamy na potwierdzenie księgowania. Nie mam więcej informacji.','Waiting for processing confirmation. I don’t have more information.');
  if(/(dysk|drive)/i.test(t)&&['piotr','robert'].includes(id))return state.day>=49?B('dysk wrocil do wlasciciela, temat zamkniety','drive returned to its owner, case closed'):B('najpierw trzeba ustalic do kogo nalezy','first need to find out who owns it');
  if(/(forum|plotk|rumor|rumour)/i.test(t)&&['jacek','robert'].includes(id))return B('nie rozstrzygam plotek. pelne watki zostaja w archiwum','not adjudicating rumors. full threads stay in the archive');
  if(/(zdjec|zdjęc|photo)/i.test(t)&&id==='ania')return B('wolalabym sama decydowac gdzie trafia moje zdjecia','i’d rather decide where my photos go myself');
  // A casual speaker (no diacritics, short) does not answer in the formal register.
  if(e?.focus===id&&!state.choices[e.key]&&e.choices.length){return LADDER_CASUAL.has(id)?B('hmm, nie wiem za duzo. a co, cos slyszales?','hmm, don’t know much. why, heard something?'):B('Mogę powiedzieć tylko tyle, ile wiem na ten moment.','I can only tell you what I know right now.');}
  let generic=n.params[5]<50?[B('nie mam teraz za duzo czasu','don’t have much time right now'),B('moze innym razem','maybe another time'),B('nie wiem, nie bylem przy tym','i don’t know, wasn’t there')]:[B('hmm, musze sie zastanowic','hmm, need to think about that'),B('dobra, odezwe sie wieczorem :)','alright, talk later tonight :)'),B('no jasne. a co u ciebie?','sure. how are things with you?'),B('nie jestem pewien, sprawdze to pozniej','not sure, will check later')];
  return generic[state.chats[id].length%generic.length];
}
