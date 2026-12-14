// Offline UI coverage for organizing EGO matters. run.mjs owns the isolated browser.
async function setup(ctx, lang) {
  const { js, start, settle } = ctx;
  await start(lang);
  await js(`(()=>{
    state.ui={booting:false};
    state.settings={autopilot:false};
    state.day=1;state.minute=18*60;
    state.activeNpc='adam';
    state.hints={shown:{}};
    state.chats=Object.fromEntries(Object.keys(state.chats).map(id=>[id,[]]));
    state.mail=[];
    const add=(who,id,minute,until,seen,pl,us)=>{
      const m={who:'npc',source:'reply.model',id,week:id,day:1,min:minute,at:'18:00',until,
        pl,us,text:SETTINGS.get('region')==='PL'?pl:us,seenAt:seen?{day:1,minute:1080}:null};
      state.chats[who].push(m);return m;
    };
    add('piotr','org-early',1070,1440+1100,false,'Czy odpiszesz przed 18:20?','Can you reply before 18:20?');
    add('piotr','org-late',1071,1440+1140,false,'Czy porozmawiamy przed 19:00?','Can we talk before 19:00?');
    add('ania','org-unrelated',1072,1440+1200,true,'Czy możesz to sprawdzić?','Could you check this for me?');
    add('kasia','org-completed',1060,1440+1250,true,'Czy dostałeś wiadomość?','Did you get my message?');
    state.chats.kasia.push({who:'it',source:'player',id:'org-completed-reply',matterId:'m:kasia:org-completed',
      day:1,min:1075,at:'17:55',text:'Tak, już dostałem odpowiedź.',pl:'Tak, już dostałem odpowiedź.',us:'Yes, I got the reply.',seenAt:{day:1,minute:1075}});
    window.__org={early:'m:piotr:org-early',late:'m:piotr:org-late',unrelated:'m:ania:org-unrelated',completed:'m:kasia:org-completed'};
  })()`);
  await js(`document.querySelector('#trayEgo').click()`);
  await settle(`OS.dialog.isOpen('egoLog')`, 'dialog.opened', 'd.id==="egoLog"');
}

async function tab(ctx, name) {
  const { js } = ctx;
  const clicked = await js(`(()=>{const b=document.querySelector('#egoLog [data-act="ego.tab"][data-tab="${name}"]');if(!b)return false;b.click();return true})()`);
  if (!clicked) throw new Error('missing EGO tab: ' + name);
}

async function op(ctx, id, operation) {
  const clicked = await ctx.js(`(()=>{
    const row=document.querySelector('#egoLog [data-matter="${id}"]');
    const b=row?.querySelector('[data-act="ego.organize"][data-op="${operation}"]');
    if(!b)return false;b.click();return true;
  })()`);
  if (!clicked) throw new Error(`missing ${operation} control for ${id}`);
}

async function globalOp(ctx, operation) {
  const clicked = await ctx.js(`(()=>{
    const b=document.querySelector('#egoLog [data-act="ego.organize"][data-op="${operation}"]');
    if(!b)return false;b.click();return true;
  })()`);
  if (!clicked) throw new Error('missing organization control: ' + operation);
}

async function exists(ctx, id) {
  return ctx.js(`!!document.querySelector('#egoLog [data-matter="${id}"]')`);
}

async function assertCount(ctx, expected) {
  const result = await ctx.js(`({count:EGO.matters.openCount(state),badge:document.querySelector('#trayEgo')?.dataset.unseen||''})`);
  if (result.count !== expected || Number(result.badge) !== expected) {
    const tray = await ctx.js(`({tray:OS.tray.get('ego'),header:document.querySelector('.ego-matters-head')?.innerText})`);
    throw new Error('active matter count/badge mismatch: ' + JSON.stringify({ expected, result, tray, errors:ctx.errors }));
  }
}

async function organize(ctx, lang) {
  const { js, shot, settle } = ctx;
  await setup(ctx, lang);
  const ids = await js(`window.__org`);
  const first = await js(`document.querySelector('#egoLog [data-matter="${ids.early}"]')?.dataset.matter||''`);
  if (first !== ids.early || !await exists(ctx, ids.unrelated) || !await exists(ctx, ids.completed)) {
    throw new Error('seeded active and completed matters are missing: ' + JSON.stringify({ first, ids }));
  }
  const text = await js(`document.querySelector('#egoLog').innerText`);
  if (lang === 'PL' ? !/Sprawy|Aktywne/.test(text) : !/Matters|Active/.test(text)) {
    throw new Error('EGO list language did not match ' + lang);
  }
  await shot('ego-organize-active-' + lang);
  await assertCount(ctx, 2);
  await js("SETTINGS.set('textSize',130)");

  // Two unread Piotr questions collapse to their earliest deadline; expand exposes the later one.
  await op(ctx, ids.early, 'expand');
  if (!await exists(ctx, ids.late)) throw new Error('expanding the Piotr group did not show the later deadline');
  const layout=await js(`(()=>{
    const log=document.getElementById('egoLog'),body=log.querySelector('.ego-log-body'),r=log.getBoundingClientRect();
    const clipped=[...log.querySelectorAll('button')].filter(e=>e.offsetWidth&&e.scrollWidth>e.clientWidth+1);
    const focused=log.querySelector('[data-op="expand"]');focused.focus();body.scrollTop=15;
    const before=body.scrollTop;
    PULSE.stop();state.minute++;PULSE.step();
    return {fits:r.top>=0&&r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,
      clipped:clipped.map(e=>e.textContent),before,after:log.querySelector('.ego-log-body').scrollTop,
      op:document.activeElement?.dataset.op};
  })()`);
  if(!layout.fits||layout.clipped.length||layout.before!==layout.after||layout.op!=='expand')
    throw new Error('130% text, focus or scroll failed after refresh: '+JSON.stringify(layout));
  await shot('ego-organize-large-'+lang);
  await op(ctx, ids.early, 'later');
  await tab(ctx, 'later');
  if (!await exists(ctx, ids.early)) throw new Error('Later does not contain the deferred early question');
  const deferred = await js(`state.hints.deferred?.[${JSON.stringify(ids.early)}]`);
  if (deferred == null) throw new Error('Later did not preserve the original deadline deferral');
  await op(ctx, ids.early, 'resume');
  await tab(ctx, 'active');
  if (!await exists(ctx, ids.early) || !await exists(ctx, ids.late)) throw new Error('resume did not restore both active questions');
  if (await js(`state.hints.deferred?.[${JSON.stringify(ids.early)}]`) != null) throw new Error('resume left the matter deferred');
  await assertCount(ctx, 2);

  // Filing is an undoable organization choice; it cannot edit the conversation.
  const messages = await js(`JSON.stringify(Object.fromEntries(Object.entries(state.chats).map(([id,rows])=>[id,rows.filter(m=>m.who==='it').map(m=>m.id+':'+m.text)])))`);
  await op(ctx, ids.unrelated, 'file');
  await assertCount(ctx, 1);
  await tab(ctx, 'history');
  if (!await exists(ctx, ids.unrelated)) throw new Error('filed matter is missing from History');
  await op(ctx, ids.unrelated, 'undo');
  await tab(ctx, 'active');
  if (!await exists(ctx, ids.unrelated)) throw new Error('undo did not return the filed matter to Active');
  await assertCount(ctx, 2);
  if (await js(`JSON.stringify(Object.fromEntries(Object.entries(state.chats).map(([id,rows])=>[id,rows.filter(m=>m.who==='it').map(m=>m.id+':'+m.text)])))`) !== messages) {
    throw new Error('filing or undo changed player messages');
  }

  await tab(ctx, 'history');
  if (!await exists(ctx, ids.completed)) throw new Error('completed matter is missing from History');
  await globalOp(ctx, 'completed');
  if (await exists(ctx, ids.completed)) throw new Error('hide completed left the completed row visible');
  await globalOp(ctx, 'completed');
  if (!await exists(ctx, ids.completed)) throw new Error('show completed did not restore the completed row');
  await shot('ego-organize-history-' + lang);

  // Save, deserialize the same campaign record, and rebuild the visible list.
  await js(`document.querySelector('#egoLog [data-act="ego.logclose"]').click()`);
  await settle(`!OS.dialog.isOpen('egoLog')`, 'dialog.closed', 'd.id==="egoLog"');
  const restored = await js(`(()=>{
    save();
    const saved=JSON.parse(STORAGE.get('ce-desktop-v04-campaign'));
    state=JSON.parse(JSON.stringify(saved));
    OS.refresh('all');
    return {hidden:state.hints.hideCompleted,early:state.hints.deferred?.[${JSON.stringify(ids.early)}],filed:state.hints.filed?.[${JSON.stringify(ids.unrelated)}],count:EGO.matters.openCount(state)};
  })()`);
  if (restored.hidden || restored.early != null || restored.filed || restored.count !== 2) {
    throw new Error('organization state did not survive the save round trip: ' + JSON.stringify(restored));
  }
  await js(`document.querySelector('#trayEgo').click()`);
  await settle(`OS.dialog.isOpen('egoLog')`, 'dialog.opened', 'd.id==="egoLog"');
  await tab(ctx, 'active');
  if (!await exists(ctx, ids.early) || !await exists(ctx, ids.unrelated)) throw new Error('restored active matters are not visible');
  await tab(ctx, 'history');
  if (!await exists(ctx, ids.completed)) throw new Error('completed item was not restored after deserialization');
  await assertCount(ctx, 2);
  if(ctx.errors.length)throw new Error(ctx.errors.join(' | '));
  return 'EGO organization, counts, and saved rows round-trip (' + lang + ')';
}

export const organizeCases = {
  egoOrganizePL: ctx => organize(ctx, 'PL'),
  egoOrganizeEN: ctx => organize(ctx, 'US'),
};
