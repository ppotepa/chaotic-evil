// Offline UI collision coverage. run.mjs owns browser setup and isolation.
async function collision(ctx, lang) {
  const { js, start, type, settle, waitFor, shot } = ctx;
  await start(lang);
  const draft = lang === 'PL' ? 'szkic bez wysyłania' : 'draft kept unsent';
  await js(`(()=>{
    PULSE.stop();
    state.ui={booting:false};
    state.settings={autopilot:false};
    state.day=1;state.minute=18*60;state.activeNpc='piotr';
    state.hints={shown:{}};state.queue=[];state.weekLoaded=[0,1];
    state.chats=Object.fromEntries(Object.keys(state.chats).map(id=>[id,[]]));
    state.mail=[];
    const line=(who,id,min,until,seen,text)=>({who:'npc',source:'reply.model',id,week:id,day:1,min,until,at:'18:00',
      pl:text,us:text,text,seenAt:seen?{day:1,minute:1080}:null});
    state.chats.piotr.push(line('piotr','collision-piotr',1080,1440+1140,true,state.region==='PL'?'Czy odpowiesz przed 19:00?':'Will you reply before 19:00?'));
    window.__collision={draft:${JSON.stringify(draft)},sent:[]};
    BUS.on('player.sent',e=>window.__collision.sent.push(e.data));
    OS.open('chat',{who:'piotr'});OS.refresh('chat');
  })()`);
  await settle(`!!document.querySelector('#win-chat:not(.hidden)')`, 'window.visible', 'd.app==="chat"');
  await js(`document.querySelector('#chatInput').focus()`);
  await type(draft);
  await js(`document.querySelector('#trayEgo').click()`);
  await settle(`OS.dialog.isOpen('egoLog')`, 'dialog.opened', 'd.id==="egoLog"');
  const piotr='m:piotr:collision-piotr', ania='m:ania:collision-ania', letter='m:mail:collision-letter';
  const focusBefore=await js(`(()=>{const b=document.querySelector('#egoLog [data-act="ego.tab"][data-tab="active"]');b?.focus();return document.activeElement===b})()`);
  if(!focusBefore) throw new Error('could not establish focus on the active EGO list tab');
  await shot('ego-collision-open-'+lang);

  // Deliver an unseen chat question and an inbox letter while the list and a hidden player draft are open.
  const changed=await js(`(()=>{
    const add=(who,id,min,until,text)=>state.chats[who].push({who:'npc',source:'reply.model',id,week:id,day:1,min,until,at:'18:02',pl:text,us:text,text,seenAt:null});
    add('ania','collision-ania',1082,1440+1200,state.region==='PL'?'Czy możesz to sprawdzić?':'Can you check this?');
    state.mail.push({id:'collision-letter',folder:'inbox',fromId:'kasia',toId:'it',day:1,min:1083,
      subjectPL:'Ważne pytanie',subjectUS:'A question',pl:'Czy odpiszesz?',us:'Can you reply?',text:'Can you reply?',read:false});
    PULSE.stop();state.minute=1084;PULSE.step();
    const rows=[...document.querySelectorAll('#egoLog [data-matter]')];
    const focus=document.activeElement;
    return {ids:rows.map(x=>x.dataset.matter),states:Object.fromEntries(rows.map(x=>[x.dataset.matter,x.dataset.state])),
      focusTab:focus?.dataset?.tab||'',focusMatter:focus?.closest?.('[data-matter]')?.dataset?.matter||'',
      activeNpc:state.activeNpc,draft:document.querySelector('#chatInput')?.value||'',sent:__collision.sent.length,
      badge:document.querySelector('#trayEgo')?.dataset.unseen||'',count:EGO.matters.openCount(state),
      piotrLeft:EGO.matters.view(state).find(x=>x.id==='${piotr}')?.left,text:document.querySelector('#egoLog').innerText};
  })()`);
  if(!changed.ids.includes(piotr)||!changed.ids.includes(ania)||!changed.ids.includes(letter)) {
    throw new Error('new question, letter, or existing deadline vanished from the open EGO list: '+JSON.stringify(changed));
  }
  if(changed.piotrLeft!==56||!/56/.test(changed.text)) throw new Error('Piotr deadline was not surfaced accurately in the collision list: '+JSON.stringify(changed));
  if(changed.focusTab!=='active'||changed.focusMatter) throw new Error('list refresh stole focus from the selected tab: '+JSON.stringify(changed));
  if(changed.activeNpc!=='piotr'||changed.draft!==draft||changed.sent!==0) throw new Error('collision changed recipient or consumed the unsent draft: '+JSON.stringify(changed));
  if(Number(changed.badge)!==changed.count||changed.count<3) throw new Error('EGO badge does not match active people with new matters: '+JSON.stringify(changed));
  await shot('ego-collision-delivery-'+lang);

  // Recover through the visible Piotr action; the exact existing draft remains untouched.
  const recovered=await js(`(()=>{const b=document.querySelector('#egoLog [data-matter="${piotr}"] .ego-matter-do');if(!b)return false;b.click();return true})()`);
  if(!recovered) throw new Error('the existing Piotr deadline has no recoverable action');
  await waitFor('window.visible','d.app==="chat"');
  const end=await js(`({npc:state.activeNpc,draft:document.querySelector('#chatInput')?.value||'',sent:__collision.sent.length})`);
  if(end.npc!=='piotr'||end.draft!==draft||end.sent) throw new Error('recovering the due chat changed the draft, recipient, or send count: '+JSON.stringify(end));
  if(ctx.errors.length) throw new Error(ctx.errors.join(' | '));
  return 'EGO collision preserves deadline, new matters, focus, and draft ('+lang+')';
}

export const collisionCases = {
  egoCollisionPL: ctx => collision(ctx,'PL'),
  egoCollisionEN: ctx => collision(ctx,'US'),
};
