'use strict';
// Overmind. Each topic opens on a day of the week (from) and stays open until the last day. Only the listed people can
// pass it on, and each link has its own voice. No private text travels here.
const OVERMIND = {
  files: {
    from:0, words:/\b(?:plik(?:i|u|iem|ow|om|ami|ach)?|notatk\w*|files?|notes?)\b/,
    links:{
      adam:{
        to:'tomek',
        news:B('Marek pytał mnie, gdzie jest spis plików. Mam tylko swoją kopię z lipca.',
               'Marek asked me about the file list. All I have is my July copy.'),
        reply:B('Na mojej liście nie ma daty przekazania. O to musiałbym zapytać kadry.',
                'My list has no handover date. I’d have to ask HR about that.')
      }
    }
  },
  deposit: {
    from:2, words:/\b(?:kaucj\w*|przelew\w*|rachun\w*|wplat\w*|zaliczk\w*|deposits?|payments?|receipts?)\b/,
    links:{
      kasia:{
        to:'marta',
        news:B('Kasia pytała o kwit za salę. Mam go w teczce z planami spotkań. Sprawdzę jeszcze datę z Ewą.',
               'Kasia asked about the hall receipt. It’s in my meeting folder. I’ll check the date with Ewa.'),
        reply:B('Mam kwit z dnia rezerwacji. Data przelewu może być inna.',
                'My receipt is from the day we booked the hall. The payment date could be different.')
      },
      marta:{
        to:'ewa',
        news:B('Marta poprosiła o datę rezerwacji. W kalendarzu mam piątek. Przelewy widzi tylko księgowość.',
               'Marta asked when the booking was made. My calendar says Friday. Only accounting can see the transfers.'),
        reply:B('Mogę potwierdzić termin z kalendarza. O datę wpłaty zapytaj Kasię.',
                'I can confirm the date in my calendar. Ask Kasia about the payment date.')
      }
    }
  },
  drive: {
    from:2, words:/\b(?:dysk(?:i|u|iem|ow|om|ami|ach)?|maxtor\w*|drives?|hdd)\b/,
    links:{
      robert:{
        to:'piotr',
        news:B('robert podal mi numer dysku. gdzies mam pudelko po swoim, poszukam',
               'robert sent me the drive number. i’ve got my old box somewhere, let me look'),
        reply:B('po samym modelu nie poznam. musze porownac numery',
                'can’t tell from the model alone. i need to compare the numbers')
      }
    }
  },
  photo: {
    from:3, words:/\b(?:zdjec\w*|fotk\w*|photos?|pictures?)\b/,
    links:{
      ania:{
        to:'jacek',
        news:B('ania zapytala czy miniaturka tez zniknela z forum. sprawdzilem, juz jej nie ma',
               'ania asked if the thumbnail was gone from the forum too. just checked, it’s gone'),
        reply:B('wiem tylko ze ania chciala zdjac fotke. o powod nie pytalem',
                'all i know is ania wanted the photo taken down. i didn’t ask why')
      }
    }
  },
  handover: {
    from:2, words:/\b(?:kadr\w*|przekazan\w*|protokol\w*|handover|hr)\b/,
    links:{
      tomek:{
        to:'adam',
        news:B('tomek pytal o protokol. firma ma juz liste, teraz czekam na wynik sprawdzenia',
               'tomek asked about the handover. the company has the list, waiting for them to check it'),
        reply:B('jak dostane odpowiedz z kadr to dam znac. na razie mam tylko swoja kopie',
                'i’ll let you know when HR gets back to me. just my own copy for now')
      }
    }
  },
  rumour: {
    from:3, words:/\b(?:forum|watk\w*|watek|plotk\w*|threads?|rumou?rs?)\b/,
    links:{
      jacek:{
        to:'robert',
        news:B('jacek poprosil zebym sprawdzil kopie forum. watek jest caly, razem z poprawkami',
               'jacek asked me to check the forum backup. the whole thread’s there, edits and all'),
        reply:B('moge potwierdzic ze kopia jest kompletna. nie wiem kto ma racje',
                'i can confirm the backup is complete. i don’t know who’s right')
      }
    }
  },
  meeting: {
    from:4, words:/\b(?:spotkan\w*|zebran\w*|meetings?|meetups?)\b/,
    links:{
      marta:{
        to:'ewa',
        news:B('Marta pytała o ustawienie stołów na spotkanie. Możemy zrobić jeden długi stół, jeśli zechcecie.',
               'Marta asked about seating for the meeting. We can make one long table if you like.'),
        reply:B('Salę przygotuję. To, gdzie ludzie usiądą, zależy od nich.',
                'I’ll set up the room. People can choose where to sit.')
      }
    }
  },
  hall: {
    from:4, words:/\b(?:sal[aeiou]|rezerwacj\w*|hall|booking\w*|reservations?)\b/,
    links:{
      ewa:{
        to:'marta',
        news:B('Ewa poprosiła o jedną listę terminów. Wyślę ją po zajęciach, żeby nikt nie jechał na próżno.',
               'Ewa asked for a single list of dates. I’ll send it after class to save everyone a wasted trip.'),
        reply:B('W sprawie sali trzymam się tego, co potwierdzi Ewa. Resztę omówimy w klubie.',
                'I’m going by the bookings Ewa confirms. We’ll talk about the rest at the club.')
      }
    }
  }
};

function topicOpen(key){
  return state.day>=OVERMIND[key].from && state.day<=MAX_DAY;
}
function plainWords(text){
  return text.toLowerCase().replaceAll('ł','l').normalize('NFD').replace(/\p{M}/gu,'');
}
function topicOf(id,text){
  const words=plainWords(text);
  return Object.keys(OVERMIND).find(key=>{
    const topic=OVERMIND[key];
    if(!topicOpen(key)||!topic.words.test(words))return false;
    return topic.links[id] || Object.values(topic.links).some(link=>link.to===id);
  });
}

// The event log is the graph's memory. One record per directed link and
// topic, even when the same conversation continues in a different app.
function rememberTopic(key,from,to,channel,source){
  if(!OVERMIND[key] || !topicOpen(key) || !state.contacts[to])return;
  const id='topic:'+key+':'+from+':'+to;
  if(state.events.some(event=>event.id===id))return;
  state.events.push({type:'topic',id,key,from,to,channel,source,day:state.day});
  return id;
}
function advanceOvermind(){
  if(state.day>MAX_DAY)return;
  const yesterday=state.events.filter(event=>event.type==='topic' && event.day===state.day-1);
  for(const event of yesterday){
    const from=event.to, link=OVERMIND[event.key]?.links[from];
    if(!link)continue;
    const id=rememberTopic(event.key,from,link.to,'peer',event.id);
    if(!id)continue;
    state.contacts[link.to].status='online';
    addMessage(link.to,link.news,'npc',clock(),{source:id});
  }
}
function peerTopic(id,key){
  return state.events.find(event=>event.type==='topic' && event.key===key &&
    event.to===id && event.channel==='peer');
}
// A stranger (STRANGERS, data-people.js) joins the contact list on their first message, marked as one.
function ensureStranger(id){
  const s=STRANGERS[id];
  if(!s||state.contacts[id])return !!state.contacts[id];
  if(typeof DEMO_HIDE!=='undefined'&&DEMO_HIDE)return false;   // the demo's town has no strangers: they never enter the contact list
  state.contacts[id]={...s,status:'online',params:[50,50,50,50,50,50],desc:B('nieznajomy','stranger'),stranger:true};
  state.chats[id]??=[];state.unread[id]??=0;
  return true;
}
// Chronology: a line carries its day and minute of that day (min); older ones without it are read from the HH:MM stamp (00:xx-02:xx is after midnight).
const atMinute=at=>{const m=/^(\d\d?):(\d\d)$/.exec(String(at||''));if(!m)return 0;const h=+m[1];return (h<3?h+24:h)*60+ +m[2]};
const lineKey=m=>(m.day??0)*10000+(Number.isFinite(m.min)?m.min:atMinute(m.at));
// A scheduled or offline line (extra.week) that is older than the last lines slides back to its place; an answer to It (no week id) never
// goes before It's own line, and It's own lines are always appended.
function addMessage(id,pair,who='npc',at=clock(),extra={}){ensureStranger(id);if(!state.chats[id])return;const list=state.chats[id],m={who,at,day:state.day,min:state.minute,pl:pair[0],us:pair[1],...extra};
  let i=list.length;
  if(who==='npc'&&extra.week)while(i>0&&lineKey(list[i-1])>lineKey(m))i--;
  list.splice(i,0,m);if(who==='npc')state.unread[id]=(state.unread[id]||0)+1;}
// The mail list is newest first by day and time; a late arrival with an older stamp goes below the newer ones.
function addMail(id,subject,body,extra={}){const m={id:'m'+state.day+'_'+state.mail.length+'_'+id,fromId:id,from:name(id),subjectPL:subject[0],subjectUS:subject[1],pl:body[0],us:body[1],date:clock(),day:state.day,min:state.minute,read:false,folder:'inbox',...extra};
  let i=0;while(i<state.mail.length&&lineKey(state.mail[i])>lineKey(m))i++;
  state.mail.splice(i,0,m);}
