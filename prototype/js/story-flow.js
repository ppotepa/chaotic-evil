'use strict';
// Stamps (NOTED!, x2, RUINED!!) are OS.stamp (shell/notices.js). This file keeps the scripted keyword answers; the offline voice by act is game/replies/.
const greetingRe=/^(czesc|hej|hi|hey|hello|witam)( |$)/;
// The register of the person: the casual six write lowercase without diacritics, Marta, Kasia and Ewa write correct Polish (LADDER_CASUAL, data-ladder-content.js).
const casualId=id=>LADDER_CASUAL.has(id);
// A text this person has not sent yet in this chat (a variant said before is chosen last): [pl, en].
function freshOf(id,list){
  const fold=x=>plainWords(String(x||'')).replace(/\s+/g,' ').trim(),said=new Set((state.chats[id]||[]).filter(m=>m.who!=='it').map(m=>fold(m.pl||m.text)));
  return list.find(p=>!said.has(fold(p[0])))||list[(state.chats[id]||[]).length%list.length];
}
// What a keyword answer says, by register: {c: [[pl,en]..], p: [[pl,en]..]} (a person's own list: by id).
const KW={
  games:{c:[['hehe, jak bedzie czas to mozemy pograc','heh, we can play when there’s time'],['no, kiedys chetnie pogram. daj znac','well, i’d gladly play some time. let me know']],
    p:[['Może kiedyś zagram, jeśli będzie czas.','Maybe I’ll play some day, if there is time.'],['Chętnie posłucham o grach, ale sama nie gram zbyt często.','I’d gladly hear about games, but I don’t play much myself.']],
    robert:[['mam jeszcze stary zestaw na athlonie. chodzi :)','still have an old Athlon setup. works :)'],['stary athlon dalej daje rade. w heroesa na nim pogram :)','the old athlon still does fine. i can play heroes on it :)']]},
  // a boast or an offer that is about a job or a firm: Marek, who needs work, jumps at it; Tomek is curious
  help:{adam:[['serio? to by mi bardzo pomoglo. powiedz tylko, co mam zrobic','really? that would help me a lot. just tell me what to do'],['no no, jakbys mogl szepnac slowko, bylbym wdzieczny. dzieki','well, if you could put in a word, i’d be grateful. thanks'],['nie pogardze zadnym kontaktem. gdzie to jest?','i won’t turn down any contact. where is it?']],
    tomek:[['hm, ciekawe. w firmie tez by sie ktos taki przydal','hm, interesting. someone like that would be useful at the firm too'],['no no. a daleko od nas to jest?','well well. is it far from us?']]},
  files:{c:[['nie mam jeszcze pelnego potwierdzenia. wolalbym poczekac na dokumenty','i don’t have full confirmation yet. i’d rather wait for the documents'],['na razie nic pewnego, czekam na papiery z firmy','nothing certain yet, i’m waiting for the papers from the firm']]},
  dues:{p:[['Czekamy na potwierdzenie księgowania. Nie mam więcej informacji.','Waiting for processing confirmation. I don’t have more information.'],['Księgowanie jeszcze nie przyszło. Dam znać, gdy będzie wiadomo więcej.','The posting has not come yet. I’ll let you know when there is more.']]},
  drive:{c:[['najpierw trzeba ustalic do kogo nalezy','first need to find out who owns it'],['a czyj to wlasciwie dysk? od tego zalezy reszta','whose drive is it actually? the rest depends on it']]},
  forum:{c:[['nie rozstrzygam plotek. pelne watki zostaja w archiwum','not adjudicating rumors. full threads stay in the archive'],['plotki zostaw w watku, ja tego nie rozsadze','leave the rumours in the thread, i won’t settle them']]},
  photos:{c:[['wolalabym sama decydowac gdzie trafia moje zdjecia','i’d rather decide where my photos go myself'],['moje zdjecia zostaja u mnie, dopoki nie zdecyduje inaczej','my photos stay with me until i decide otherwise']]}
};
const kw=(id,k)=>{const T=KW[k];return freshOf(id,(T[id]||T[casualId(id)?'c':'p']||[]))};
// The scripted answers that are specific to a topic or a word: an Overmind relay, the name, a few keywords. null when none fits.
// cls (optional): what the line does (REPLY_ACTS), so that a boast about a firm that is also an offer of help is answered as one.
function specificReply(id,t,topic,cls){
  const heard=topic && peerTopic(id,topic);
  if(heard)return OVERMIND[topic].links[heard.from].reply;
  const n=state.contacts[id];
  const question=plainWords(t).replace(/[’']/g,'').replace(/[!?,.\s]+/g,' ').trim();
  const subject=question.replace(greetingRe,'');
  if(/^(jak masz na imie|jak sie nazywasz|kim jestes|kto tam|what is your name|whats your name|who are you|whos this)$/.test(subject)){
    return B('Tu '+n.name+' :)',"I'm "+n.en+' :)');
  }
  if(/\b(quake|heroes|gry|games?|komp\w*|computer|pc|ram)\b/i.test(t))return kw(id,'games');
  if(['adam','tomek'].includes(id)){
    if(cls&&['boast','offer','proposal'].includes(cls.act)&&/(dyrektor|szef|firm|prac|director|company|job|boss)/i.test(t))return freshOf(id,KW.help[id]);
    if(/(plik|file|firm|company|job|notat)/i.test(t)&&(!cls||['ask_self','ask_other','news','other'].includes(cls.act)))return kw(id,'files');
  }
  if(/(kauc|zalic|rachun|deposit|receipt|payment)/i.test(t)&&['kasia','ewa','marta'].includes(id))return kw(id,'dues');
  if(/(dysk|drive)/i.test(t)&&['piotr','robert'].includes(id))return kw(id,'drive');
  if(/(forum|plotk|rumor|rumour)/i.test(t)&&['jacek','robert'].includes(id))return kw(id,'forum');
  if(/(zdjec|zdjęc|photo)/i.test(t)&&id==='ania')return kw(id,'photos');
  return null;
}
// The old all-purpose reply (the mail answers of clock.js still use it): the specific one, a bare greeting, else a line by the length of the chat. By register.
function freeReply(id,t,topic){
  const sp=specificReply(id,t,topic);
  if(sp)return sp;
  const n=state.contacts[id],c=casualId(id);
  const question=plainWords(t).replace(/[’']/g,'').replace(/[!?,.\s]+/g,' ').trim();
  if(!question.replace(greetingRe,'')&&greetingRe.test(question))return c?B('hej! co u ciebie?','hey! how are you?'):B('Cześć! Co u Ciebie?','Hello! How are you?');
  const busy=n.params[5]<50;
  const generic=c
    ?(busy?[B('nie mam teraz za duzo czasu','don’t have much time right now'),B('moze innym razem','maybe another time'),B('nie wiem, mnie przy tym nie bylo','i don’t know, I wasn’t there')]
      :[B('hmm, musze sie zastanowic','hmm, need to think about that'),B('dobra, odezwe sie wieczorem :)','alright, talk later tonight :)'),B('no jasne. a co u ciebie?','sure. how are things with you?'),B('nie mam pewnosci, sprawdze to pozniej','not sure, will check later')])
    :(busy?[B('Nie mam teraz zbyt wiele czasu.','I don’t have much time right now.'),B('Może innym razem.','Maybe another time.'),B('Nie wiem, mnie przy tym nie było.','I don’t know, I wasn’t there.')]
      :[B('Hm, muszę się nad tym zastanowić.','Hmm, I need to think about that.'),B('Dobrze, odezwę się wieczorem.','All right, I’ll write this evening.'),B('Oczywiście. A co u Ciebie?','Of course. How are things with you?'),B('Nie mam pewności, sprawdzę to później.','Not sure, I’ll check later.')]);
  return generic[state.chats[id].length%generic.length];
}
