'use strict';
// Profile window: "Profil" (what the town shows) and "Archiwum IT" (what It has gathered, with confidence and source).
// The archive reads only what It saw, said or captured. It never reads the person's real sheet or beliefs It never heard.
const ProfileWin=(()=>{
  const word=c=>c>=70?'pewne':c>=40?'chyba':'plotka';
  const wordEn={pewne:'sure',chyba:'maybe',plotka:'rumour'};
  const nice=s=>String(s||'').replace(/_/g,' ');
  const chan=c=>({chat:['rozmowa','conversation'],mail:['poczta','mail'],peer:['plotka z miasta','town talk'],forum:['forum','forum']}[c]||['rozmowa','conversation']);
  const who=id=>id==='it'?L('ty','you'):(state.contacts[id]?name(id):id);
  const st=()=>state;
  // Public layer: what the town shows.
  function publicData(s,id){
    const c=s.contacts[id];if(!c)return null;
    const person=typeof PEOPLE!=='undefined'?PEOPLE[id]:null;
    const theirs=(s.chats?.[id]||[]).filter(m=>m.who!=='it');
    const last=theirs.at(-1);
    return {id,initial:c.initial,nick:{pl:c.nick,en:c.usNick},role:person?.role||null,status:c.status,statusText:c.desc||null,
      num:person?.num||null,screen:person?.screen||null,age:person?.age||null,home:person?.home||null,work:person?.work||null,
      interests:person?.interests||[],about:person?.about||null,knowsIt:person?.knowsIt||null,      lastSeen:c.status==='online'?'now':last?{day:last.day??0,at:last.at}:null};
  }
  // It's layer: only topics It raised or heard, beliefs It holds or planted itself, and captures It owns.
  function archiveData(s,id){
    const w=WORLD.ensure(s),out={topics:[],beliefs:[],caps:[],facts:[],legend:[]};
    const seen=new Set();
    for(const e of s.events||[]){
      if(e.type!=='topic'||seen.has(e.key))continue;
      if(!((e.from==='it'&&e.to===id)||(e.from===id&&e.to==='it')))continue;
      seen.add(e.key);
      out.topics.push({key:e.key,topic:nice(e.key),src:e.channel||'chat',day:e.day,from:e.from,conf:100,word:'pewne'});
    }
    for(const b of w.beliefs){
      const mine=b.holder==='it'&&b.subject===id;
      const planted=b.subject===id&&b.holder!=='it'&&b.via.length===1&&b.via[0]==='it';
      if(!mine&&!planted)continue;
      out.beliefs.push({kind:mine?'holds':'told',holder:b.holder,subject:b.subject,pred:nice(b.pred),conf:b.c,word:word(b.c),src:mine?(b.via.length?b.via[b.via.length-1]:'it'):'it',holder:b.holder,day:b.day});
    }
    for(const cap of Object.values(w.caps)){
      if(cap.npc!==id||!cap.owners.includes('it'))continue;
      out.caps.push({id:cap.id,day:cap.day,app:cap.app,conf:100,word:'pewne',src:'capture'});
    }
    // What the person handed over in a talk (GIVE): a fact or a file, with its source and day.
    for(const f of w.facts||[])if(f.npc===id)out.facts.push({type:f.type,what:f.what,src:f.src,day:f.day,conf:100,word:'pewne'});
    // "Moja legenda": what It told this person about its own past (game-model 8.3a), slot by slot, and whether they seem to believe it. Words only.
    const laughs=w.beliefs.some(b=>b.holder===id&&b.subject==='it'&&b.pred==='it_boasts'&&b.c>=30);
    for(const e of (w.legend||[]))if(e.to===id&&e.from==='it')out.legend.push({slot:e.slot,value:e.value,take:laughs?'laughs':e.take==='impressed'?'believes':'doubts',lang:e.lang,
      heard:(w.legend||[]).filter(x=>x.to===id&&x.from!=='it'&&x.slot===e.slot&&x.value&&x.value!==e.value).map(x=>x.value).at(-1)||null});
    return out;
  }
  // The legend as sentences in It's voice: a clause per slot (Artur's past is masculine), wrapped by what the person takes of it.
  const FEM=new Set(['marta','ania','kasia','ewa']);
  const CITY_LOC={Warszawa:'Warszawie',Kraków:'Krakowie',Londyn:'Londynie',Berlin:'Berlinie',Wrocław:'Wrocławiu',Gdańsk:'Gdańsku',Poznań:'Poznaniu',Dublin:'Dublinie',Niemcy:'Niemczech',Anglia:'Anglii',Ameryka:'Ameryce','Nowy Jork':'Nowym Jorku'};
  const EMP_LOC={korpo:'korpo','duża firma':'dużej firmie','międzynarodowa firma':'międzynarodowej firmie','agencja reklamowa':'agencji reklamowej',bank:'banku',wydawnictwo:'wydawnictwie',telewizja:'telewizji',radio:'radiu',gazeta:'gazecie',startup:'startupie','software house':'software housie'};
  const ROLE_INS={kierownik:'kierownikiem',szef:'szefem',dyrektor:'dyrektorem',menedżer:'menedżerem',programista:'programistą',grafik:'grafikiem',informatyk:'informatykiem',konsultant:'konsultantem',admin:'adminem','lider zespołu':'liderem zespołu',specjalista:'specjalistą',projektant:'projektantem',fotograf:'fotografem',dziennikarz:'dziennikarzem',handlowiec:'handlowcem',prezes:'prezesem',właściciel:'właścicielem',ekspert:'ekspertem'};
  const CONTACT_ACC={prezes:'prezesa',dyrektor:'dyrektora',szef:'szefa',właściciel:'właściciela',wydawca:'wydawcę',minister:'ministra',poseł:'posła',burmistrz:'burmistrza',redaktor:'redaktora',gwiazda:'gwiazdę',muzyk:'muzyka',piłkarz:'piłkarza',producent:'producenta','organizatorzy festiwali':'organizatorów festiwali',wszyscy:'wszystkich','pół miasta':'pół miasta','kumpel z hurtowni':'kumpla z hurtowni','kumpel z branży':'kumpla z branży'};
  const clause=(slot,v,lang)=>{
    v=String(v||'').trim();
    if(pl()){
      switch(slot){
        case 'city':return `pracowałem ${CITY_LOC[v]?'w '+CITY_LOC[v]:'w mieście '+v}`;
        case 'employer':return EMP_LOC[v]?`pracowałem w ${EMP_LOC[v]}`:`pracowałem w „${v}”`;
        case 'role':return ROLE_INS[v]?`byłem ${ROLE_INS[v]}`:`miałem stanowisko: ${v}`;
        case 'money':return 'dobrze zarabiałem';
        case 'famous_contact':return CONTACT_ACC[v]?`znam ${CONTACT_ACC[v]}`:`znam ważnych ludzi (${v})`;
        case 'project':return `robiłem ${v}`;
        default:return lang==='en'?'miałem swoje przygody':v;
      }
    }
    switch(slot){
      case 'city':return `I worked in ${v}`;
      case 'employer':return `I worked at ${v}`;
      case 'role':return `I was ${v}`;
      case 'money':return 'I earned well';
      case 'famous_contact':return `I know ${v}`;
      case 'project':return `I made ${v}`;
      default:return lang==='en'?v:'I had my adventures';
    }
  };
  function legendSentence(id,x){
    const n=name(id),f=FEM.has(id),c=clause(x.slot,x.value,x.lang);
    let s;
    if(pl())s={believes:`${n} myśli, że ${c}.`,doubts:`${n} ma wątpliwości, czy ${c}.`,laughs:`${n} śmieje się z tego, że ${c}.`}[x.take];
    else s={believes:`${n} thinks ${c}.`,doubts:`${n} doubts ${c}.`,laughs:`${n} laughs at the idea that ${c}.`}[x.take];
    if(x.heard){const h=clause(x.slot,x.heard,x.lang);s=s.replace(/\.$/,'')+(pl()?` (już ${f?'słyszała':'słyszał'}, że ${h}).`:` (${f?'she':'he'} has already heard ${h}).`)}
    return s;
  }
  let target=null,tab='public';
  const when=d=>d?(d==='now'?L('teraz','now'):dateAt(d.day)+' '+d.at):'—';
  function publicHtml(s,id){
    const p=publicData(s,id);
    const row=(k,v)=>`<dt>${k}</dt><dd>${esc(v)}</dd>`,t=x=>x?tr(x):'—';
    return `<dl>`+row(pl()?'Numer':'Screen name',pl()?(p.num||'—'):(p.screen||'—'))+row(L('Nick','Nick'),pl()?p.nick.pl:p.nick.en)+row(L('Awatar','Avatar'),p.initial)+
      row(L('Wiek','Age'),p.age||'—')+row(L('Miasto','Town'),t(p.home))+row(L('Zajęcie','Occupation'),t(p.work))+
      row(L('Zainteresowania','Interests'),p.interests.length?p.interests.map(tr).join(', '):'—')+row(L('O mnie','About'),t(p.about||p.role))+
      row(L('Status','Status'),contactStatus(id))+row(L('Opis statusu','Status text'),t(p.statusText))+row(L('Ostatnio widziany','Last seen'),when(p.lastSeen))+`</dl>`;
  }
  const wl=w=>pl()?w:wordEn[w];
  function archiveHtml(s,id){
    const a=archiveData(s,id),li=(w,t)=>`<li><span class="conf ${w}">${esc(wl(w))}</span> ${t}</li>`;
    let h='';
    h+=`<h4>${L('Tematy','Topics')}</h4><ul>`+(a.topics.map(t=>li(t.word,`${esc(t.topic)} · ${esc(L(...chan(t.src)))}, ${L('dzień','day')} ${t.day}`)).join('')||`<li class="muted">${L('Nic jeszcze.','Nothing yet.')}</li>`)+'</ul>';
    h+=`<h4>${L('Przekonania','Beliefs')}</h4><ul>`+(a.beliefs.map(b=>li(b.word,`${b.kind==='holds'?esc(L(itName()+' sądzi',itName()+' thinks')):esc(L('Powiedziałeś: ','You told ')+who(b.holder))}: ${esc(b.pred)} · ${esc(L('źródło','source'))}: ${esc(who(b.src))}, ${L('dzień','day')} ${b.day}`)).join('')||`<li class="muted">${L('Nic jeszcze.','Nothing yet.')}</li>`)+'</ul>';
    h+=`<h4>${L('Fakty','Facts')}</h4><ul>`+(a.facts.map(f=>li(f.word,`${esc(f.what)} · ${esc(L('źródło','source'))}: ${esc(who(f.src))}, ${L('dzień','day')} ${f.day}`)).join('')||`<li class="muted">${L('Nic jeszcze.','Nothing yet.')}</li>`)+'</ul>';
    h+=`<h4>${L('Moja legenda','My legend')}</h4><ul>`+(a.legend.map(x=>`<li class="legend-${x.take}">${esc(legendSentence(id,x))}</li>`).join('')||`<li class="muted">${L('Nic mu jeszcze o sobie nie opowiedziałeś.','You have told them nothing about yourself yet.')}</li>`)+'</ul>';
    h+=`<h4>${L('Zrzuty','Captures')}</h4><ul>`+(a.caps.map(c=>li(c.word,`${esc(c.app)} · ${esc(L('zrzut','capture'))}, ${L('dzień','day')} ${c.day}`)).join('')||`<li class="muted">${L('Brak.','None.')}</li>`)+'</ul>';
    return h;
  }
  function html(){
    const s=st(),id=target&&s.contacts[target]?target:s.activeNpc,n=s.contacts[id];
    return `<div class="profile"><div class="profile-head"><div class="avatar">${esc(n.initial)}</div><div><b>${esc(name(id))}</b><br><span class="muted">${esc(pl()?n.nick:n.usNick)} · ${esc(contactStatus(id))}</span></div></div>`+
      `<div class="profile-tabs"><button data-ptab="public" class="${tab==='public'?'on':''}">${L('Profil','Profile')}</button><button data-ptab="archive" class="${tab==='archive'?'on':''}">${L('Teczka','File')}</button></div>`+
      `<div class="profile-body">${tab==='public'?publicHtml(s,id):archiveHtml(s,id)}</div>`+
      `<div class="profile-foot">${L('To tylko Twój obraz tej osoby, nie prawda.','This is only your picture of this person, not the truth.')}</div></div>`;
  }
  function open(id,t){target=id;tab=t||'public';openApp('profile')}
  function render(){
    const w=$('#win-profile');if(!w)return;
    w.querySelector('.titletext').textContent=configs.profile.title();
    w.querySelector('.winbody').innerHTML=html();
    w.querySelector('.statusbar').innerHTML=`<span>${esc(name(target))}</span><span>${clock()}</span>`;
  }
  function menu(e,id){
    closeMenu();
    const m=document.createElement('div');m.className='ctxmenu';m.id='ctxMenu';
    const items=[['profile',L('Profil','Profile')],['briefcase',L('Pokaż w Aktówce','Show in Briefcase')],['capture',L('Zrzut rozmowy','Capture the chat')],...(DEMO_HIDE?[]:[['watch',(state.watch||[]).includes(id)?L('Przestań obserwować','Unwatch'):L('Obserwuj','Watch')]])];
    m.innerHTML=items.map(i=>`<button data-cmenu="${i[0]}" data-id="${id}">${esc(i[1])}</button>`).join('');
    m.style.left=e.clientX+'px';m.style.top=e.clientY+'px';document.body.appendChild(m);
  }
  function closeMenu(){document.getElementById('ctxMenu')?.remove()}
  function pick(kind,id){
    closeMenu();
    if(kind==='profile')open(id);
    else if(kind==='briefcase'){if(typeof Briefcase!=='undefined'&&Briefcase.open)Briefcase.open(id);else open(id,'archive')}
    else if(kind==='watch'){if(typeof toggleWatch==='function')toggleWatch(id)}
    else if(kind==='capture'){state.activeNpc=id;openApp('chat');if(typeof capture==='function')capture()}
  }
  const legendLines=(s,id)=>archiveData(s,id).legend.map(x=>legendSentence(id,x));
  return {publicData,archiveData,legendLines,open,render,html,menu,closeMenu,pick,get target(){return target},get tab(){return tab},setTab(t){tab=t}};
})();
if(typeof PIXELS!=='undefined'&&!PIXELS.profile)PIXELS.profile=PIXELS.chat;
if(typeof configs!=='undefined'&&!configs.profile)configs.profile={icon:'☻',cls:'profile',title:()=>L('Profil','Profile')+(ProfileWin.target&&state.contacts[ProfileWin.target]?' — '+name(ProfileWin.target):''),label:()=>L('Profil','Profile'),pos:[250,50,400,470],hidden:true};
// The shared window code knows its apps by name; this layer adds the profile without touching it.
if(typeof renderApp==='function'&&typeof refreshIcons==='function'){
  const baseRender=renderApp,baseIcons=refreshIcons;
  renderApp=function(key){if(key==='profile')return ProfileWin.render();return baseRender(key)};
  refreshIcons=function(){baseIcons();document.querySelectorAll('.deskicon[data-open="profile"]').forEach(b=>b.remove())};
}
if(typeof document!=='undefined'&&document.addEventListener){
  document.addEventListener('click',e=>{
    const c=e.target.closest('[data-cmenu]');
    if(c){pick(c.dataset.cmenu,c.dataset.id);return}
    ProfileWin.closeMenu();
    const t=e.target.closest('[data-ptab]');
    if(t){ProfileWin.setTab(t.dataset.ptab);ProfileWin.render();return}
    const h=e.target.closest('.convhead[data-profile]');
    if(h)ProfileWin.open(h.dataset.profile);
  });
  document.addEventListener('contextmenu',e=>{
    const b=e.target.closest('#win-chat [data-contact]');
    if(b){e.preventDefault();ProfileWin.menu(e,b.dataset.contact)}
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape')ProfileWin.closeMenu()});
}
