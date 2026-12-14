// A real EGO choice is displayed, used, then its saved morning is restored.
// run.mjs owns the isolated offline Chrome context and imports morningCases.
async function morning(ctx, lang) {
  const { js, start, settle, waitFor, shot, type } = ctx;
  await start(lang);
  await js(`(()=>{
    PULSE.stop();state.ui={booting:false};state.day=0;state.minute=900;
    state.settings={...(state.settings||{}),autopilot:false};state.hints={shown:{}};
    for(const rows of Object.values(state.chats))rows.length=0;
    const pl=${JSON.stringify(lang==='PL'?'Czy możesz mi odpowiedzieć?':'Can you answer me?')};
    const us='Can you answer me?';
    state.queue=[];state.weekLoaded=[0];state.mail=[];PRESENCE.hold(state,'piotr','online',60);
    const q={who:'npc',source:'week',id:'morning-'+${JSON.stringify(lang)},day:0,min:900,at:'15:00',pl,us,text:pl,seenAt:{day:0,minute:900}};
    state.chats.piotr.push(q);state.activeNpc='piotr';
    window.__morning={id:'m:piotr:'+q.id,seen:[],sent:[]};
    BUS.on('hint.taken',e=>window.__morning.seen.push(e.data));
    BUS.on('player.sent',e=>window.__morning.sent.push(e.data));
  })()`);
  if (!await js('MORNINGS.save(state)')) throw new Error('could not save the real morning snapshot');
  if (!await js("localStorage.getItem('ce-morning-0')?.includes('morning-')")) throw new Error('morning snapshot was not persisted in browser storage');

  await js("document.querySelector('#trayEgo').click()");
  await settle('OS.dialog.isOpen("egoLog")','dialog.opened','d.id==="egoLog"');
  const id=await js('window.__morning.id');
  const choice=await js(`(()=>{
    const row=document.querySelector('#egoLog [data-matter="${id}"]');
    const button=row?.querySelector('.ego-matter-do');
    if(!button)return null;
    window.__morning.oldButton=button;
    return {label:button.innerText.trim(),offer:button.dataset.offer,active:row.dataset.state,
      badge:Number(document.querySelector('#trayEgo')?.dataset.unseen||0),count:EGO.matters.openCount(state)};
  })()`);
  if(!choice||!choice.offer||!choice.label)throw new Error('no real EGO choice was displayed for the saved question');
  if(choice.badge!==1||choice.count!==1)throw new Error('EGO badge/history did not show one pending matter: '+JSON.stringify(choice));
  await shot('ego-morning-before-'+lang);
  await js(`window.__morning.oldButton.click()`);
  await js(`new Promise(resolve=>{const poll=()=>EGO.runner.busy()?requestAnimationFrame(poll):resolve(true);poll()})`);
  const sent=await js(`({out:state.chats.piotr.filter(x=>x.who==='it').map(x=>({source:x.source,matterId:x.matterId})),events:window.__morning.sent.length})`);
  if(sent.out.length!==1||sent.out[0].source!=='ego'||sent.out[0].matterId!==id||sent.events!==1)
    throw new Error('displayed EGO choice did not send its linked answer: '+JSON.stringify(sent));

  // This draft is newer than the morning snapshot and must not survive its rollback.
  await js("OS.activate('time-wait',{})");
  await settle("!chatLocked('piotr')",'reply.delivered','d.chat==="piotr"');
  await js("document.querySelector('#egoLog [data-act=\"ego.logclose\"]')?.click();OS.open('chat',{who:'piotr'});OS.refresh('chat')");
  await settle('!!document.querySelector("#win-chat:not(.hidden)")','window.visible','d.app==="chat"');
  const futureDraft=lang==='PL'?'szkic po poranku':'draft after the morning';
  await js("document.querySelector('#chatInput')?.focus()"); await type(futureDraft);
  if(await js("document.querySelector('#chatInput')?.value||''")!==futureDraft)throw new Error('could not type a post-snapshot chat draft');

  // Return through the shell's actual mornings dialog and restore control.
  await js('MORNINGS.open()');
  await settle('OS.dialog.isOpen("mornings")','dialog.opened','d.id==="mornings"');
  if(!await js("!!document.querySelector('#mornings [data-morning=\"0\"]')"))throw new Error('saved morning is missing from the shell return dialog');
  await js("document.querySelector('#mornings [data-morning=\"0\"]').click()");
  await waitFor('session.reset','d.cause==="restore"&&d.day===0');
  if(await js('OS.dialog.isOpen("mornings")||state.day!==0'))throw new Error('morning restore did not finish drawing the desktop');

  const restored=await js(`(()=>{
    const row=EGO.matters.find(state,${JSON.stringify(id)});
    return {sameQuestion:state.chats.piotr.some(m=>m.id===${JSON.stringify('morning-'+lang)}),
      row:row&&{state:row.state,act:row.act?.type},count:EGO.matters.openCount(state),
      badge:Number(document.querySelector('#trayEgo')?.dataset.unseen||0),oldConnected:window.__morning.oldButton.isConnected,
      sent:state.chats.piotr.filter(x=>x.who==='it').length};
  })()`);
  if(!restored.sameQuestion||restored.row?.state!=='open'||restored.count!==1||restored.badge!==1||restored.sent!==0||restored.oldConnected)
    throw new Error('restore did not reconstitute the morning matter and detach the old choice: '+JSON.stringify(restored));

  await js('window.__morning.oldButton.click()');
  const after=await js(`({sent:state.chats.piotr.filter(x=>x.who==='it').length,
    events:window.__morning.sent.length,row:EGO.matters.find(state,${JSON.stringify(id)})?.state,
    badge:Number(document.querySelector('#trayEgo')?.dataset.unseen||0)})`);
  if(after.sent!==0||after.events!==sent.events||after.row!=='open'||after.badge!==1)
    throw new Error('pre-restore EGO choice caused an effect after rollback: '+JSON.stringify(after));

  // Check normal UI selection and History rendering from the restored state.
  await js("document.querySelector('#trayEgo').click()");
  await settle('OS.dialog.isOpen("egoLog")','dialog.opened','d.id==="egoLog"');
  if(!await js(`!!document.querySelector('#egoLog [data-matter="${id}"] .ego-matter-do')`))throw new Error('restored question is absent from EGO history UI');
  await js("document.querySelector('#egoLog [data-act=\"ego.logclose\"]')?.click();OS.open('chat',{who:'piotr'});OS.refresh('chat')");
  await settle('!!document.querySelector("#win-chat:not(.hidden)")','window.visible','d.app==="chat"');
  const selected=await js(`({who:state.activeNpc,target:document.querySelector('#chatReply')?.value||'',draft:document.querySelector('#chatInput')?.value||'',matter:EGO.matters.find(state,${JSON.stringify(id)})?.id||''})`);
  if(selected.who!=='piotr'||selected.matter!==id||selected.target!==id||selected.draft)
    throw new Error('restored chat did not select the same question: '+JSON.stringify(selected));
  return `saved morning restores the pending EGO choice and rejects its stale DOM action (${lang})`;
}

export const morningCases={
  egoMorningPL:ctx=>morning(ctx,'PL'),
  egoMorningEN:ctx=>morning(ctx,'EN')
};
