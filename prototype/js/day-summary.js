'use strict';
/* The diary window that closes a day: what It did, in Its own voice, and what It thinks it achieved. Words only, no numbers or meters.
   lines(state,day) is pure text (headless-safe); show(state,day) opens the window. */
const DaySummary=(()=>{
  const times=n=>n<=1?L('raz','once'):n===2?L('dwa razy','twice'):n===3?L('trzy razy','three times'):L('wiele razy','many times');
  const list=a=>a.length<3?a.join(L(' i ',' and ')):a.slice(0,-1).join(', ')+L(' i ',' and ')+a.at(-1);
  const who=id=>typeof name==='function'?name(id):id;
  const dayIs=(x,day)=>(x.day??-1)===day;
  // The diary's last lines, each once, in the game language: what was learned today ("Dziś:"), and one "Jutro:" line that joins the advice of the hints
  // with the next lesson. HINTS.lessonLine(state,day) -> {today,tomorrow}: strings with their own labels, or {pl,en}.
  const unlabel=t=>String(t||'').replace(/^(Dziś|Jutro|Today|Tomorrow):?\s*/i,'');
  function lesson(out,state,day,advice){
    let r=null;
    try{if(typeof HINTS!=='undefined'&&HINTS&&typeof HINTS.lessonLine==='function')r=HINTS.lessonLine(state,day)}catch(e){}
    const txt=v=>!v?'':typeof v==='string'?v:L(v.pl,v.en);
    const today=txt(r&&r.today),next=unlabel(txt(r&&r.tomorrow));
    if(today&&!out.includes(today))out.push(today);
    const tom=[advice,next&&L('Lekcja: ','Lesson: ')+next].filter(Boolean).join(' ');
    if(tom)out.push(L('Jutro: ','Tomorrow: ')+tom);
  }
  function lines(state,day){
    const out=[];
    const sent={};
    for(const id of Object.keys(state.chats||{}))for(const m of state.chats[id]||[])if(m.who==='it'&&dayIs(m,day))sent[id]=(sent[id]||0)+1;
    for(const id of Object.keys(sent))out.push(L(`Pisałem do: ${who(id)} (${times(sent[id])}).`,`I wrote to ${who(id)} ${times(sent[id])}.`));
    const shots=(state.archives||[]).filter(a=>a.kind==='snip'&&dayIs(a,day)).length;
    if(shots)out.push(shots===1?L('Zrobiłem zrzut.','I took a capture.'):L(`Zrobiłem zrzuty (${times(shots)}).`,`I took captures (${times(shots)}).`));
    const mails=(state.mail||[]).filter(m=>m.folder==='sent'&&dayIs(m,day)).map(m=>m.toId).filter(Boolean);
    if(mails.length)out.push(L(`Wysłałem listy: ${list([...new Set(mails)].map(who))}.`,`I sent letters to ${list([...new Set(mails)].map(who))}.`));
    const w=state.world,log=(w&&w.log||[]).filter(e=>dayIs(e,day));
    const seen=new Set();
    for(const e of log){
      let t=null;
      if(e.type==='post')t=L('Na forum trafiła moja wzmianka.','A line of mine went up on the forum.');
      else if(e.type==='claim'&&e.from==='it'&&e.subject)t=L(`Podsunąłem ludziom wieść o: ${who(e.subject)}.`,`I slipped people a story about ${who(e.subject)}.`);
      else if(e.type==='rude'&&e.npc)t=e.how==='nonsense'?L(`Napisałem do: ${who(e.npc)} bez ładu i składu. ${/a$/.test(who(e.npc))?'Zakończyła':'Zakończył'} rozmowę.`,`I wrote ${who(e.npc)} pure nonsense. The talk ended.`)
        :L(`Byłem niegrzeczny wobec: ${who(e.npc)}. ${/a$/.test(who(e.npc))?'Zakończyła':'Zakończył'} rozmowę i mniej mi ufa.`,`I was rude to ${who(e.npc)}. The talk ended and the trust is lower.`);
      else if(e.type==='strike')t=L('Pierwszy raz ktoś mnie przyłapał. Drugi raz będzie ostatni.','Someone caught me for the first time. A second time will be the last.');
      else if(e.type==='exposed'&&e.npc)t=L(`${who(e.npc)} chyba coś zauważył${/a$/.test(who(e.npc))?'a':''}.`,`${who(e.npc)} may have noticed something.`);
      else if(e.type==='departure'&&e.npc)t=L(`${who(e.npc)} zniknął z mojego świata.`,`${who(e.npc)} dropped out of my world.`);
      else if(e.type==='defend'&&e.npc)t=L(`Zatarłem ślady przed: ${who(e.npc)}.`,`I covered my tracks with ${who(e.npc)}.`);
      else if(e.type==='reversal'&&e.npc)t=L(`${who(e.npc)} zmienił${/a$/.test(who(e.npc))?'a':''} zdanie.`,`${who(e.npc)} changed ${/a$/.test(who(e.npc))?'her':'his'} mind.`);
      if(t&&!seen.has(t)){seen.add(t);out.push(t)}
    }
    // Gains and losses of the day, from the world log: words only.
    const fem=id=>/a$/.test(who(id)),gain=[],loss=[],add=(arr,t)=>{if(!arr.includes(t))arr.push(t)};
    for(const e of log){
      if(e.type==='claim'&&e.from==='it')add(gain,L('wieść o '+who(e.subject)+' poszła w świat','the story about '+who(e.subject)+' is out there'));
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
    const tomorrow=()=>{try{const t=typeof HINTS!=='undefined'&&HINTS&&typeof HINTS.tomorrow==='function'?HINTS.tomorrow(state):null;return t?unlabel(t):null}catch(e){return null}};
    if(!out.length){const q=[L('Spokojny dzień.','A quiet day.')];lesson(q,state,day,tomorrow());return q}
    const img=w&&w.img||{},v=Object.values(img);
    if(v.length){
      const avg=k=>v.reduce((a,x)=>a+(x[k]??50),0)/v.length;
      const t=avg('trust'),c=avg('closeness');
      out.push(t>=65&&c>=55?L('Myślę, że idzie dobrze: ufają mi.','I think it goes well: they trust me.'):t>=45?(causesToday?L('Myślę, że dziś coś zepsułem.','I think I spoiled something today.'):L('Myślę, że niczego nie zepsułem.','I think I did not spoil anything.')):L('Myślę, że muszę być ostrożniejszy.','I think I must be more careful.'));
    }
    {const t=tomorrow();if(t)out.push(t)}
    lesson(out,state,day);
    return out;
  }
  function show(state,day,onClose){
    if(typeof document==='undefined')return;
    const host=document.querySelector('#windows')||document.body;
    document.querySelector('#daySummary')?.remove();
    const el=document.createElement('section');
    el.className='ds-win';el.id='daySummary';el.setAttribute('role','dialog');
    el.setAttribute('aria-label',L('Dziennik','Diary'));
    const title=L('Dziennik: ','Diary: ')+dateAt(day);
    const esc2=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
    el.innerHTML=`<div class="ds-title"><span>${esc2(title)}</span></div><div class="ds-body"><ul>${lines(state,day).map(x=>`<li>${esc2(x)}</li>`).join('')}</ul><div class="ds-actions"><button class="classic" data-ds="ok">OK</button></div></div>`;
    host.append(el);
    SESSION.hold(state,'diary');
    const lock=()=>{if(typeof refreshTimeControls==='function')refreshTimeControls()};lock();
    const close=()=>{if(!el.isConnected)return;el.remove();SESSION.release(state,'diary');lock();if(typeof queueTutorial==='function')queueTutorial();if(typeof onClose==='function')onClose()};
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
