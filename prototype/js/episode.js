'use strict';
const mode=k=>state.choices[k]?.kind??'silent';
function earlierConsequences(e){
 if(e.key==='ownership' && peerTopic('tomek','files') &&
    state.events.some(event=>event.type==='topic' && event.key==='files' && event.from==='it' && event.to==='tomek')){
   addMessage('tomek',B('Pamiętasz mój spis z lipca? Porównałem go z listą Marka. Brakowało mi całego sierpnia.',
                        'Remember my July list? I compared it with Marek’s. Mine was missing all of August.'));
 }
 if(e.key==='receipt'){if(mode('deposit')==='doubt')addMessage('kasia',B('Pamiętam, że pytałeś o wpis do zestawienia. Teraz jest zamknięte.','I remember you asked about the ledger entry. It’s closed now.'));else if(mode('deposit')==='context')addMessage('kasia',B('Obiecałam dać znać po rozliczeniu, więc piszę.','I promised to let you know when the accounts were ready, so here I am.'));}
 if(e.key==='ownership'){if(mode('files')==='doubt'||mode('handover')==='doubt')addMessage('adam',B('wiem ze sprawa wygladala dziwnie. teraz jest czarno na bialym','i know it looked odd. now it’s in writing'));else if(mode('files')==='context')addMessage('adam',B('pytales kiedys o pliki — juz wszystko zalatwione','you asked about those files once — all sorted now'));}
 if(e.key==='meeting'){if(mode('rumour')==='context')addMessage('jacek',B('mam ten pelny watek, o ktory pytales. niczego nie usunalem','still have the full thread you asked about. haven’t deleted anything'));else if(mode('rumour')==='doubt')addMessage('jacek',B('od tamtej rozmowy ludzie nadal pytaja. nie mam nowych faktow','people still ask since that chat. no new facts'));}
 if(e.key==='copies'){if(mode('files')==='context')addMessage('adam',B('pytales mnie co to za pliki, pamietasz? dobrze ze to wyjasnilismy','you asked what those files were, remember? glad we cleared it up'));if(mode('photo')==='doubt')addMessage('ania',B('Wracam do twojego pytania o zdjęcie: nie było żadnego innego zdarzenia.','About your photo question: there was no other incident.'));}
 if(e.key==='after'){if(mode('meeting')==='wait'||mode('last')==='wait')addMessage('marta',B('Nie udało nam się już porozmawiać na spokojnie. Może innym razem.','We never got to talk properly. Maybe another time.'));else if(mode('meeting')==='context')addMessage('marta',B('Dzięki za tamtą rozmowę o faktach. Jeszcze próbujemy się dogadać.','Thanks for that talk about the facts. We’re still trying to work things out.'));}
}
function injectEpisode(e){if(state.events.some(x=>x.type==='episode'&&x.key===e.key))return;state.events.push({type:'episode',key:e.key,day:e.day});state.contacts[e.focus].status='online';for(let [id,messages] of Object.entries(e.chats)){state.contacts[id].status='online';messages.forEach((pair,i)=>addMessage(id,pair,'npc',`${String(Math.floor(state.minute/60)).padStart(2,'0')}:${String(Math.max(0,state.minute%60-messages.length+i)).padStart(2,'0')}`,{episode:e.key}));}for(let [id,s,b] of e.mail)addMail(id,s,b);earlierConsequences(e);}
// The 14 episodes no longer run on a calendar (D10): the week (data-week.js, clock.js) drives the days and ENDING (game/ending.js) ends
// the chapter. injectEpisode stays for the material of later threads; nothing calls it on a day.
