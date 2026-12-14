'use strict';
/* The diary window that closes a day: what It did, in Its own voice, and what It thinks it achieved. Words only, no numbers or meters.
   lines(state,day) is pure text (headless-safe); show(state,day) opens the window. */
const DaySummary=(()=>{
  const times=n=>n<=1?L('raz','once'):n===2?L('dwa razy','twice'):n===3?L('trzy razy','three times'):L('wiele razy','many times');
  const list=a=>a.length<3?a.join(L(' i ',' and ')):a.slice(0,-1).join(', ')+L(' i ',' and ')+a.at(-1);
  const who=id=>name(id);
  const form=(id,c)=>{try{return EGO.T.form(id,c)}catch(e){return who(id)}};
  const caseName=(id,c)=>L(form(id,c),who(id));
  const dayIs=(x,day)=>(x.day??-1)===day;
  const fem=id=>/a$/.test(who(id));
  const spreadLine=e=>L(`${who(e.from)} powtórzył${fem(e.from)?'a':''} to, co usłyszał${fem(e.from)?'a':''} o ${caseName(e.subject,'loc')}.`,
    `${who(e.from)} passed on what ${fem(e.from)?'she':'he'} heard about ${who(e.subject)}.`);
  function thursdayRecap(state,day){
    const e=(state.world&&state.world.log||[]).find(x=>x.type==='spread'&&dayIs(x,day)&&x.from&&x.from!=='it'&&x.subject);
    if(!e)return '';
    return L('Dziś: ','Today: ')+spreadLine(e);
  }
  // The diary's last lines, each once, in the game language: earned learning today and a real EGO priority for tomorrow.
  const unlabel=t=>String(t||'').replace(/^(Dziś|Jutro|Today|Tomorrow):?\s*/i,'');
  const lessonEarned=(state,day)=>{
    const earned=state.hints&&state.hints.lessons||{};
    if(day===0)return !!(state.hints&&state.hints.guide&&state.hints.guide.inspectedId);
    if(day===1)return earned.profile===1;
    if(day===2)return earned.mail===2&&earned.calendar===2&&earned.forum===2;
    if(day===3)return earned.briefcase===3;
    if(day===4)return earned.ego===4;
    if(day===5)return earned.legend===5;
    if(day===7)return earned.meeting===7;
    return false;
  };
  function lesson(out,state,day,advice){
    let r=null;
    try{r=HINTS.lessonLine(state,day)}catch(e){}
    const txt=v=>!v?'':typeof v==='string'?v:L(v.pl,v.en);
    const today=day===6?thursdayRecap(state,day):lessonEarned(state,day)?txt(r&&r.today):'';
    if(today&&!out.includes(today))out.push(today);
    const tom=unlabel(advice);
    if(tom)out.push(L('Jutro: ','Tomorrow: ')+tom);
  }
  function lines(state,day){
    const out=[];
    const sent={};
    for(const id of Object.keys(state.chats||{}))for(const m of state.chats[id]||[])if(m.who==='it'&&dayIs(m,day))sent[id]=(sent[id]||0)+1;
    const chats=Object.keys(sent).map(id=>L(`${caseName(id,'gen')} (${times(sent[id])})`,`${who(id)} ${times(sent[id])}`));
    if(chats.length)out.push(L('Pisałem do ','I wrote to ')+list(chats)+'.');
    const shots=(state.archives||[]).filter(a=>a.kind==='snip'&&dayIs(a,day)).length;
    if(shots)out.push(shots===1?L('Zrobiłem zrzut.','I took a capture.'):L(`Zrobiłem zrzuty (${times(shots)}).`,`I took captures (${times(shots)}).`));
    const mails=(state.mail||[]).filter(m=>m.folder==='sent'&&dayIs(m,day)).map(m=>m.toId).filter(Boolean);
    if(mails.length)out.push(L(`Wysłałem listy: ${list([...new Set(mails)].map(id=>caseName(id,'dat')))}.`,`I sent letters to ${list([...new Set(mails)].map(who))}.`));
    const w=state.world,log=(w&&w.log||[]).filter(e=>dayIs(e,day));
    const seen=new Set();
    for(const e of log){
      let t=null;
      if(e.type==='post')t=L('Na forum trafiła moja wzmianka.','A line of mine went up on the forum.');
      else if(e.type==='claim'&&e.from==='it'&&e.subject)t=L(`Podsunąłem ludziom wieść o ${caseName(e.subject,'loc')}.`,`I slipped people a story about ${who(e.subject)}.`);
      else if(e.type==='rude'&&e.npc)t=e.how==='nonsense'?L(`Napisałem do: ${who(e.npc)} bez ładu i składu. ${/a$/.test(who(e.npc))?'Zakończyła':'Zakończył'} rozmowę.`,`I wrote ${who(e.npc)} pure nonsense. The talk ended.`)
        :L(`Byłem niegrzeczny wobec: ${who(e.npc)}. ${/a$/.test(who(e.npc))?'Zakończyła':'Zakończył'} rozmowę i mniej mi ufa.`,`I was rude to ${who(e.npc)}. The talk ended and the trust is lower.`);
      else if(e.type==='strike')t=L('Pierwszy raz ktoś mnie przyłapał. Drugi raz będzie ostatni.','Someone caught me for the first time. A second time will be the last.');
      else if(e.type==='exposed'&&e.npc)t=L(`${who(e.npc)} chyba coś zauważył${/a$/.test(who(e.npc))?'a':''}.`,`${who(e.npc)} may have noticed something.`);
      else if(e.type==='departure'&&e.npc)t=L(`${who(e.npc)} zniknął z mojego świata.`,`${who(e.npc)} dropped out of my world.`);
      else if(e.type==='defend'&&e.npc)t=L(`Zatarłem ślady przed ${caseName(e.npc,'ins')}.`,`I covered my tracks with ${who(e.npc)}.`);
      else if(e.type==='reversal'&&e.npc)t=L(`${who(e.npc)} zmienił${/a$/.test(who(e.npc))?'a':''} zdanie.`,`${who(e.npc)} changed ${/a$/.test(who(e.npc))?'her':'his'} mind.`);
      else if(e.type==='spread'&&e.from&&e.from!=='it'&&e.subject)t=day===6?thursdayRecap(state,day):spreadLine(e);
      if(t&&!seen.has(t)){seen.add(t);out.push(t)}
    }
    // Gains and losses of the day, from the world log: words only.
    const gain=[],loss=[],add=(arr,t)=>{if(!arr.includes(t))arr.push(t)};
    for(const e of log){
      if(e.type==='claim'&&e.from==='it')add(gain,L('wieść o '+caseName(e.subject,'loc')+' poszła w świat','the story about '+who(e.subject)+' is out there'));
      else if(e.type==='life'&&e.npc==='adam')add(gain,L('grunt pod Markiem zaczął się ruszać','the ground under Marek began to move'));
      else if(e.type==='life'&&e.npc)add(gain,L(who(e.npc)+' jest po mojej stronie',who(e.npc)+' is on my side'));
      else if(e.type==='give'&&e.npc)add(gain,L(who(e.npc)+' powierzył'+(fem(e.npc)?'a':'')+' mi coś',who(e.npc)+' trusted me with something'));
      else if(e.type==='alarm'&&e.npc)add(loss,L(who(e.npc)+(fem(e.npc)?' zaczęła':' zaczął')+' coś podejrzewać',who(e.npc)+' started to suspect something'));
      else if(e.type==='traced'&&e.npc)add(loss,L(who(e.npc)+' wpadł'+(fem(e.npc)?'a':'')+' na mój trop',who(e.npc)+' picked up my trail'));
      else if(e.type==='exposed'&&e.npc)add(loss,L('wygadałem się przed: '+who(e.npc),'I let something slip to '+who(e.npc)));
      else if(e.type==='legend_clash'){for(const id of [e.a,e.b])if(id&&id!=='it')add(loss,L(who(id)+' mniej mi ufa',who(id)+' trusts me less'))}
      else if(e.type==='rude'&&e.npc)add(loss,L(who(e.npc)+' mniej mi ufa',who(e.npc)+' trusts me less'));
      else if(e.type==='end'&&e.npc)add(loss,L(who(e.npc)+' zakończył'+(fem(e.npc)?'a':'')+' rozmowę',who(e.npc)+' ended the talk'));
    }
    const causesToday=(w&&w.causes||[]).filter(c=>c.day===day).length>0||!!(w&&w.strike&&w.strike.day===day);
    if(gain.length)out.push(L('Zyski: ','Gains: ')+gain.join('; ')+'.');
    if(loss.length)out.push(L('Straty: ','Losses: ')+loss.join('; ')+'.');
    const missed=[...new Set(log.filter(e=>e.type==='lapsed'&&e.npc).map(e=>e.npc))];
    if(missed.length)out.push(L('Nie odpisałem na czas: '+list(missed.map(id=>caseName(id,'dat')))+'.','I left '+list(missed.map(who))+' unanswered past the deadline.'));
    const tomorrow=()=>{try{const t=HINTS.tomorrow(state);return t?unlabel(t):null}catch(e){return null}};
    if(!out.length){const q=[L('Spokojny dzień.','A quiet day.')];lesson(q,state,day,tomorrow());return q}
    const img=w&&w.img||{},v=Object.values(img);
    if(v.length){
      const avg=k=>v.reduce((a,x)=>a+(x[k]??50),0)/v.length;
      const t=avg('trust'),c=avg('closeness');
      out.push(t>=65&&c>=55?L('Moje wrażenie: idzie dobrze, ufają mi.','My impression: things look good to me; they trust me.'):t>=45?(causesToday?L('Moje wrażenie: dziś coś zepsułem.','My impression: I spoiled something today.'):L('Moje wrażenie: niczego dziś nie zepsułem.','My impression: I did not spoil anything today.')):L('Moje wrażenie: muszę być ostrożniejszy.','My impression: I should be more careful.'));
    }
    lesson(out,state,day,tomorrow());
    return out;
  }
  function show(state,day,onClose){
    if(typeof document==='undefined')return;   // browser only: a headless game has no page to draw the diary on
    const el=document.createElement('section');
    el.className='ds-win';el.id='daySummary';el.setAttribute('role','dialog');
    el.setAttribute('aria-label',L('Dziennik','Diary'));
    const title=L('Dziennik: ','Diary: ')+dateAt(day);
    el.innerHTML=`<div class="ds-title"><span>${escPlain(title)}</span></div><div class="ds-body"><ul>${lines(state,day).map(x=>`<li>${escPlain(x)}</li>`).join('')}</ul><div class="ds-actions"><button class="classic" data-ds="ok">OK</button></div></div>`;
    OS.dialog.open('diary',{id:'daySummary',draw:()=>el});
    const lock=()=>OS.taskbar.sync();lock();
    const close=()=>{if(!el.isConnected)return;OS.dialog.close('daySummary');lock();queueTutorial();if(onClose)onClose()};
    el.querySelector('[data-ds="ok"]').addEventListener('click',e=>{e.stopPropagation();close()});
    el.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
    el.querySelector('[data-ds="ok"]').focus();
  }
  // "While you were away": one line for what the night delivered (the chat and mail events of CLOCK.sleep); null when nothing came.
  const pm=(n,a,b,c)=>n===1?a:(n%10>=2&&n%10<=4&&(n%100<12||n%100>14))?b:c;
  function away(out){
    const chat=(out||[]).filter(e=>e&&e.kind==='chat'&&e.shown&&(e.to||'it')==='it'),mail=(out||[]).filter(e=>e&&e.kind==='mail'&&e.shown&&(e.to||'it')==='it');
    const n=chat.length,p=new Set(chat.map(e=>e.from)).size,k=mail.length;
    if(!n&&!k)return null;
    const pl=[],en=[];
    if(n){pl.push(`${n} ${pm(n,'wiadomość','wiadomości','wiadomości')} od ${p} ${p===1?'osoby':'osób'}`);en.push(`${n} message${n===1?'':'s'} from ${p} ${p===1?'person':'people'}`)}
    if(k){pl.push(`${k} ${pm(k,'mail','maile','maili')}`);en.push(`${k} ${k===1?'mail':'mails'}`)}
    return L('Gdy cię nie było: ','While you were away: ')+L(pl.join(', '),en.join(', '))+'.';
  }
  return {lines,show,away};
})();
