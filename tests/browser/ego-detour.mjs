// Offline coverage for Later, a short detour, and recovering an expired matter.
async function detour(ctx, lang) {
  const { js, start, settle, shot } = ctx;
  const advance = minutes => js(`(()=>{
    for(let i=0;i<${minutes}*SESSION.BEATS_PER_MINUTE;i++)PULSE.step();
    return state.day*1440+state.minute;
  })()`);
  await start(lang);
  const day=2, minute=1136, deadline=day*1440+1140, id='m:piotr:detour-'+lang;
  await js(`(()=>{
    state.ui={booting:false};state.settings={autopilot:false};state.day=${day};state.minute=${minute};state.activeNpc='piotr';
    PULSE.stop();state.beats=0;state.queue=[];state.weekLoaded=[0,1,2];
    state.hints={shown:{}};state.mail=[];
    state.chats=Object.fromEntries(Object.keys(state.chats).map(who=>[who,[]]));
    const text=state.region==='PL'?'Czy możesz odpowiedzieć przed 19:00?':'Can you reply before 19:00?';
    state.chats.piotr.push({who:'npc',source:'reply.model',id:'detour-'+${JSON.stringify(lang)},week:'detour-'+${JSON.stringify(lang)},
      day:${day},min:18*60,until:${deadline},at:'18:00',pl:text,us:text,text,seenAt:{day:${day},minute:18*60}});
    window.__detour={sent:[]};BUS.on('player.sent',e=>window.__detour.sent.push(e.data));
  })()`);
  const open=async()=>{await js(`document.querySelector('#trayEgo').click()`);await settle(`OS.dialog.isOpen('egoLog')`,'dialog.opened','d.id==="egoLog"')};
  const close=async()=>{await js(`document.querySelector('#egoLog [data-act="ego.logclose"]').click()`);await settle(`!OS.dialog.isOpen('egoLog')`,'dialog.closed','d.id==="egoLog"')};
  await open();
  const before=await js(`(()=>{const x=EGO.matters.view(state,SETTINGS.get('region')==='PL'?'pl':'en').find(r=>r.id===${JSON.stringify(id)});return x&&{left:x.left,state:x.state}})()`);
  if(!before||before.left!==4||before.state!=='open') throw new Error('fixture did not expose the original four-minute deadline: '+JSON.stringify(before));
  const later=await js(`(()=>{const b=document.querySelector('#egoLog [data-matter="${id}"] [data-act="ego.organize"][data-op="later"]');if(!b)return false;b.click();return true})()`);
  if(!later) throw new Error('timed matter has no visible Later control');
  const deferred=await js(`({value:state.hints.deferred?.[${JSON.stringify(id)}],until:EGO.matters.all(state).find(x=>x.id===${JSON.stringify(id)})?.until})`);
  if(deferred.value==null||deferred.until!==deadline) throw new Error('Later changed or lost the original absolute deadline: '+JSON.stringify(deferred));
  await shot('ego-detour-later-'+lang);

  // Close the overlay and take a real UI detour into Mail while time advances by controlled pulses.
  await close();
  await js(`document.querySelector('.deskicon[data-open="mail"]').click()`);
  const beforeDetour=await js('state.day*1440+state.minute');
  const afterDetour=await advance(2);
  if(afterDetour<=beforeDetour||afterDetour>=deadline) throw new Error('Mail detour did not advance toward the same deadline: '+JSON.stringify({beforeDetour,afterDetour,deadline}));

  await open();
  await js(`document.querySelector('#egoLog [data-act="ego.tab"][data-tab="later"]').click()`);
  const laterLeft=await js(`EGO.matters.view(state,SETTINGS.get('region')==='PL'?'pl':'en').find(r=>r.id===${JSON.stringify(id)})?.left`);
  if(laterLeft!==deadline-afterDetour) throw new Error('deferred matter lost its deadline during the detour: '+JSON.stringify({laterLeft,afterDetour,deadline}));
  const resumed=await js(`(()=>{const b=document.querySelector('#egoLog [data-matter="${id}"] [data-act="ego.organize"][data-op="resume"]');if(!b)return false;b.click();return true})()`);
  if(!resumed) throw new Error('Later item could not be restored from its visible tab');
  const restored=await js(`({deferred:state.hints.deferred?.[${JSON.stringify(id)}],until:EGO.matters.all(state).find(x=>x.id===${JSON.stringify(id)})?.until,left:EGO.matters.view(state,SETTINGS.get('region')==='PL'?'pl':'en').find(x=>x.id===${JSON.stringify(id)})?.left})`);
  if(restored.deferred!=null||restored.until!==deadline||restored.left!==deadline-afterDetour) throw new Error('restoring the item changed its original deadline: '+JSON.stringify(restored));
  await js(`document.querySelector('#egoLog [data-act="ego.tab"][data-tab="active"]').click()`);
  await shot('ego-detour-restored-'+lang);
  await close();

  // Let the restored item expire through deterministic pulses, then reopen EGO and check the explanation survives popup recovery.
  const expiredAt=await advance(deadline-afterDetour+1);
  if(expiredAt<=deadline) throw new Error('controlled pulses did not cross the original deadline: '+expiredAt+' <= '+deadline);
  await open();
  await js(`document.querySelector('#egoLog [data-act="ego.tab"][data-tab="history"]')?.click()`);
  const expired=await js(`(()=>{const row=document.querySelector('#egoLog [data-matter="${id}"]');const view=EGO.matters.view(state,SETTINGS.get('region')==='PL'?'pl':'en').find(x=>x.id===${JSON.stringify(id)});return {state:row?.dataset.state,left:view?.left,text:row?.innerText||'',action:!!row?.querySelector('.ego-matter-do'),until:EGO.matters.all(state).find(x=>x.id===${JSON.stringify(id)})?.until,sent:__detour.sent.length,activeNpc:state.activeNpc}})()`);
  if(expired.state!=='lapsed'||expired.left!==null||expired.until!==deadline||expired.action||expired.sent||expired.activeNpc!=='piotr') throw new Error('expired item did not explain itself without an outgoing side effect: '+JSON.stringify(expired));
  if(lang==='PL'?!/przepad|termin/i.test(expired.text):!/lapsed|deadline|expired/i.test(expired.text)) throw new Error('expiry reason is not visible in '+lang+': '+expired.text);
  await shot('ego-detour-expired-'+lang);
  await close();await open();await js(`document.querySelector('#egoLog [data-act="ego.tab"][data-tab="history"]')?.click()`);
  const recovered=await js(`(()=>{const row=document.querySelector('#egoLog [data-matter="${id}"]');return {open:OS.dialog.isOpen('egoLog'),state:row?.dataset.state,text:row?.innerText||'',sent:__detour.sent.length}})()`);
  if(!recovered.open||recovered.state!=='lapsed'||recovered.sent) throw new Error('closing and reopening the popup lost the expiry explanation or changed the story: '+JSON.stringify(recovered));
  if(ctx.errors.length) throw new Error(ctx.errors.join(' | '));
  return 'Later detour preserves deadline and expiry recovery ('+lang+')';
}

export const detourCases = {
  egoDetourPL: ctx => detour(ctx,'PL'),
  egoDetourEN: ctx => detour(ctx,'US'),
};
