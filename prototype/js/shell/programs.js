globalThis.OS=globalThis.OS||{};
/* The programs of the desktop: what each draws, what its badge says, which controls it owns. The manifest data (icon, titles, position) is
 * the table `configs` of ui-config.js; this file adds the behaviour and hands each program to OS.program. Loaded after the apps. */
(()=>{
// Activating a text field is putting the cursor in it.
const focusField=(name,arg)=>{const f=OS.input.field(name,arg);if(f&&f.focus)f.focus()};
const unreadMail=()=>state.mail.filter(m=>!m.read&&m.folder==='inbox').length;
const impl={
  chat:{
    draw:()=>chatHtml(),status:()=>L('Połączono','Connected'),scrollEnd:'.messages',keepDraft:true,
    what:()=>state.activeNpc,
    badge:()=>({unread:Object.values(state.unread||{}).reduce((a,b)=>a+(b||0),0),typing:pending.has(state.activeNpc)?name(state.activeNpc)+' '+L('pisze…','is typing…'):null}),
    onOpen:()=>readContact(state.activeNpc),
    afterOpen:()=>tutorialDid(0),
    onReveal:()=>{readContact(state.activeNpc);OS.refresh('chat')},
    controls:{
      send:()=>sendChat({source:OS.input.actor()}),   // who presses: 'player', or 'ego' when the runner does
      'chat.box':()=>focusField('chat.box'),
      contact:(d,el)=>{
        const box=OS.input.field('chat.box');
        if(box&&d.contact===state.activeNpc){readContact(d.contact);if(el)el.querySelector('.unread')?.remove();return}
        if(box)chatDrafts[state.activeNpc]=box.value;
        state.activeNpc=d.contact;readContact(d.contact);OS.refresh('chat');OS.refresh('icons');tutorialDid(1);
      }
    }
  },
  mail:{
    draw:()=>mailHtml(),status:()=>L('Skrzynka odbiorcza','Mailbox'),
    what:()=>selectedMail,
    // a script may open the mail on the letter about the dues
    onOpen:a=>{if(a&&a.pick==='dues'){const m=state.mail.find(x=>/sk[łl]adk|dues/i.test([x.subject,x.subject_pl,x.subject_en,x.text].join(' ')));if(m){selectedMail=m.id;mailFolder='inbox'}}},
    badge:()=>({unread:mailAttn?unreadMail():0}),
    onFocus:()=>{mailAttn=false},
    afterOpen:()=>tutorialDid(4),
    controls:{
      folder:d=>{mailFolder=d.folder;selectedMail=null;OS.refresh('mail')},
      mail:d=>{selectedMail=d.mail;const m=state.mail.find(x=>x.id===d.mail);if(m)m.read=true;OS.refresh('mail');OS.refresh('icons');save()},
      newmail:()=>composeMail(false),
      replymail:()=>composeMail(true),
      'mail.to':()=>focusField('mail.to'),'mail.subject':()=>focusField('mail.subject'),'mail.attachment':()=>focusField('mail.attachment'),'mail.body':()=>focusField('mail.body'),
      'mail.send':d=>submitMail({to:d.to!==undefined?d.to:OS.input.value('mail.to'),subject:d.subject!==undefined?d.subject:OS.input.value('mail.subject'),
        body:d.body!==undefined?d.body:OS.input.value('mail.body'),attachment:d.attachment!==undefined?d.attachment:OS.input.value('mail.attachment')})
    }
  },
  web:{
    draw:()=>webHtml(),status:()=>L('Gotowe','Done'),
    what:()=>webPage,
    onOpen:a=>{if(a&&a.page)webPage=a.page},
    controls:{
      web:d=>{webPage=d.web;OS.refresh('web')},
      navigate:()=>{const v=$('#address').value.toLowerCase();webPage=DEMO_HIDE?'forum':/market|allegro|ebay|aukc/.test(v)?'market':/forum/.test(v)?'forum':/institut|polic/.test(v)?'institutions':'home';OS.refresh('web')}
    }
  },
  archive:{
    draw:()=>archiveHtml(),status:()=>L('Zrzuty: ','Captures: ')+state.archives.length,
    what:()=>selectedArchive,
    onOpen:a=>{if(a&&a.pick==='first'&&state.archives[0])selectedArchive=state.archives[0].id},
    controls:{
      archive:d=>{selectedArchive=d.archive;OS.refresh('archive')},
      exportcapture:d=>{const a=state.archives.find(x=>x.id===d.id);if(a){const link=document.createElement('a');link.download=capName(a)+'.png';link.href=snapshotImage(a);link.click()}},
      deletecapture:d=>{snapCache.delete(d.id);state.archives=state.archives.filter(a=>a.id!==d.id);selectedArchive=null;save();OS.refresh('archive')}
    }
  },
  briefcase:{draw:()=>briefcaseHtml(),status:()=>Briefcase.countText(Briefcase.model(state)),onOpen:a=>{if(a&&a.who!=null)Briefcase.ui.sel=a.who}},
  phone:{
    draw:()=>phoneHtml(),status:()=>L('Sieć dostępna','Network available'),
    controls:{
      dial:d=>{phoneNumber=d.dial;phoneText='';OS.refresh('phone')},
      digit:d=>{if(phoneNumber.length<15)phoneNumber+=d.digit;phoneText='';OS.refresh('phone')},
      hang:()=>{soundscape.cue('hang');phoneNumber='';phoneText=L('Połączenie zakończone','Call ended');OS.refresh('phone')}
    }
  },
  calendar:{draw:()=>calendarHtml(),status:()=>date()},
  profile:{draw:()=>ProfileWin.html(),status:()=>name(ProfileWin.target),onOpen:a=>{if(a&&a.who)ProfileWin.use(a.who,a.tab)}}
};
for(const [id,c] of Object.entries(configs))OS.program({...c,id,...impl[id]});
})();
