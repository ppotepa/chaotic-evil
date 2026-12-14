'use strict';
// Stamps (NOTED!, x2, RUINED!!) are OS.stamp (shell/notices.js). This file keeps the scripted keyword answers; the offline voice by act is game/replies/.
const greetingRe=/^(czesc|hej|hi|hey|hello|witam)( |$)/;
// The scripted answers that are specific to a topic or a word: an Overmind relay, the name, a few keywords. null when none fits.
function specificReply(id,t,topic){
  const heard=topic && peerTopic(id,topic);
  if(heard)return OVERMIND[topic].links[heard.from].reply;
  const n=state.contacts[id];
  const question=plainWords(t).replace(/[’']/g,'').replace(/[!?,.\s]+/g,' ').trim();
  const subject=question.replace(greetingRe,'');
  if(/^(jak masz na imie|jak sie nazywasz|kim jestes|kto tam|what is your name|whats your name|who are you|whos this)$/.test(subject)){
    return B('Tu '+n.name+' :)',"I'm "+n.en+' :)');
  }
  if(/\b(quake|heroes|gry|games?|komp\w*|computer|pc|ram)\b/i.test(t))return id==='robert'?B('mam jeszcze stary zestaw na athlonie. chodzi :)','still have an old Athlon setup. works :)'):B('hehe, jak bedzie czas to mozemy pograc','heh, we can play when there’s time');
  if(/(plik|file|firm|company|job|notat)/i.test(t)&&['adam','tomek'].includes(id))return B('Nie mam jeszcze pełnego potwierdzenia. Wolałbym poczekać na dokumenty.','I don’t have full confirmation yet. I’d rather wait for the documents.');
  if(/(kauc|zalic|rachun|deposit|receipt|payment)/i.test(t)&&['kasia','ewa','marta'].includes(id))return B('Czekamy na potwierdzenie księgowania. Nie mam więcej informacji.','Waiting for processing confirmation. I don’t have more information.');
  if(/(dysk|drive)/i.test(t)&&['piotr','robert'].includes(id))return B('najpierw trzeba ustalic do kogo nalezy','first need to find out who owns it');
  if(/(forum|plotk|rumor|rumour)/i.test(t)&&['jacek','robert'].includes(id))return B('nie rozstrzygam plotek. pelne watki zostaja w archiwum','not adjudicating rumors. full threads stay in the archive');
  if(/(zdjec|zdjęc|photo)/i.test(t)&&id==='ania')return B('wolalabym sama decydowac gdzie trafia moje zdjecia','i’d rather decide where my photos go myself');
  return null;
}
// The old all-purpose reply (the mail answers of clock.js still use it): the specific one, a bare greeting, else a line by the length of the chat.
function freeReply(id,t,topic){
  const sp=specificReply(id,t,topic);
  if(sp)return sp;
  const n=state.contacts[id];
  const question=plainWords(t).replace(/[’']/g,'').replace(/[!?,.\s]+/g,' ').trim();
  if(!question.replace(greetingRe,'')&&greetingRe.test(question))return B('Hej! Co u Ciebie?','Hey! How are you?');
  let generic=n.params[5]<50?[B('nie mam teraz za duzo czasu','don’t have much time right now'),B('moze innym razem','maybe another time'),B('nie wiem, mnie przy tym nie bylo','i don’t know, I wasn’t there')]:[B('hmm, musze sie zastanowic','hmm, need to think about that'),B('dobra, odezwe sie wieczorem :)','alright, talk later tonight :)'),B('no jasne. a co u ciebie?','sure. how are things with you?'),B('nie mam pewnosci, sprawdze to pozniej','not sure, will check later')];
  return generic[state.chats[id].length%generic.length];
}
