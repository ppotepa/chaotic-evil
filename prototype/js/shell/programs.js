globalThis.OS=globalThis.OS||{};
/* The programs of the desktop: what each draws, what its badge says, which controls it owns. The manifest data (icon, titles, position) is
 * the table `configs` of ui-config.js; this file adds the behaviour and hands each program to OS.program. Loaded after the apps. */
(()=>{
// Activating a text field is putting the cursor in it.
const focusField=(name,arg)=>{const f=OS.input.field(name,arg);if(f&&f.focus)f.focus()};
const unreadMail=()=>state.mail.filter(m=>!m.read&&m.folder==='inbox').length;
const impl={
  chat:{
    // chatHtml restores the per-contact draft. Reusing the previous window's textarea leaks it into a different chat.
    draw:()=>chatHtml(),status:()=>L('Połączono','Connected'),scrollEnd:'.messages',
    what:()=>state.activeNpc,
    onOpen:a=>{if(a?.who&&state.contacts[a.who])state.activeNpc=a.who},
    badge:()=>({unread:Object.values(state.unread||{}).reduce((a,b)=>a+(b||0),0),typing:pending.has(state.activeNpc)?name(state.activeNpc)+' '+L('pisze…','is typing…'):null}),
    afterOpen:()=>tutorialDid(0),
    onReveal:()=>OS.refresh('chat'),
    controls:{
      send:()=>sendChat({source:OS.input.actor()}),   // who presses: 'player', or 'ego' when the runner does
      'chat.box':()=>focusField('chat.box'),
      contact:(d,el)=>{
        const box=OS.input.field('chat.box');
        if(box&&d.contact===state.activeNpc){if(el)el.querySelector('.unread')?.remove();return}
        if(box)chatDrafts[box.dataset.id||state.activeNpc]=box.value;
        state.activeNpc=d.contact;OS.refresh('chat');OS.refresh('icons');tutorialDid(1);
      }
    }
  },
  mail:{
    draw:()=>mailHtml(),status:()=>L('Skrzynka odbiorcza','Mailbox'),
    what:()=>selectedMail,
    // a script may open the mail on the letter about the dues
    onOpen:a=>{
      if(!a?.id&&a?.pick!=='dues')return;
      const m=state.mail.find(x=>a.id?x.id===a.id:x.folder==='inbox'&&x.week==='w2_1700_club_club_dues');
      if(m){selectedMail=m.id;mailFolder=m.folder;m.read=true}
    },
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
        body:d.body!==undefined?d.body:OS.input.value('mail.body'),attachment:d.attachment!==undefined?d.attachment:OS.input.value('mail.attachment'),replyTo:d.replyTo})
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
    onOpen:a=>{
      if(a?.id&&state.archives.some(x=>x.id===a.id))selectedArchive=a.id;
      else if(a?.pick==='first'&&state.archives[0])selectedArchive=state.archives[0].id;
    },
    afterOpen:a=>{if(a?.id&&selectedArchive===a.id)EGO.guide.inspected?.(state,selectedArchive)},
    controls:{
      archive:d=>{selectedArchive=d.archive;OS.refresh('archive');EGO.guide.inspected?.(state,selectedArchive)},
      exportcapture:d=>{const a=state.archives.find(x=>x.id===d.id);if(a){const link=document.createElement('a');link.download=capName(a)+'.png';link.href=snapshotImage(a);link.click()}},
      deletecapture:d=>{snapCache.delete(d.id);state.archives=state.archives.filter(a=>a.id!==d.id);selectedArchive=null;save();OS.refresh('archive')}
    }
  },
  briefcase:{draw:()=>briefcaseHtml(),status:()=>Briefcase.countText(Briefcase.model(state)),what:()=>Briefcase.ui.sel,onOpen:a=>{if(a&&a.who!=null)Briefcase.ui.sel=a.who}},
  phone:{
    draw:()=>phoneHtml(),status:()=>L('Sieć dostępna','Network available'),
    controls:{
      dial:d=>{phoneNumber=d.dial;phoneText='';OS.refresh('phone')},
      digit:d=>{if(phoneNumber.length<15)phoneNumber+=d.digit;phoneText='';OS.refresh('phone')},
      hang:()=>{soundscape.cue('hang');phoneNumber='';phoneText=L('Połączenie zakończone','Call ended');OS.refresh('phone')}
    }
  },
  calendar:{draw:()=>calendarHtml(),status:()=>date(),what:()=>calIdx(),onOpen:a=>{if(Number.isInteger(a?.day))calSel=a.day}},
  profile:{draw:()=>ProfileWin.html(),status:()=>name(ProfileWin.target),what:()=>({who:ProfileWin.target,tab:ProfileWin.tab}),onOpen:a=>{if(a&&a.who)ProfileWin.use(a.who,a.tab)}}
};
for(const [id,c] of Object.entries(configs))OS.program({...c,id,...impl[id]});
})();
