// Isolated browser regressions for EGO history actions; run.mjs owns the offline context.
async function setup(ctx, lang, { seed = false, seen = true, until = null, openChat = false } = {}) {
  const { js, start, settle } = ctx;
  await start(lang);

  const untilCode = until == null ? '' : `m.until=${until};`;
  await js(`(()=>{
    state.ui={booting:false};
    state.settings={autopilot:false};
    state.hints={shown:{}};
    let m;
    if(${seed}){
      state.day=0; state.minute=0;
      for(let i=0;i<1100&&!m;i++){
        CLOCK.tick(state);
        m=state.chats.piotr.find(x=>x.until===1140);
      }
      if(!m)throw Error('missing seeded Piotr question due at 19:00');
      state.minute=1050;
    }else{
      state.day=1; state.minute=1150;
      m={who:'npc',source:'reply.model',id:'fx-'+${JSON.stringify(lang)},week:'fx-'+${JSON.stringify(lang)},
        day:1,min:1148,at:'19:08',pl:'Czy możesz mi odpowiedzieć?',us:'Can you answer me?',
        text:'Can you answer me?',seenAt:{day:1,minute:1150}};
      ${untilCode}
      state.chats.piotr.push(m);
    }
    if(${seen})m.seenAt=m.seenAt||{day:state.day,minute:state.minute};
    else m.seenAt=null;
    const raw=m.id||m.week||String(state.chats.piotr.indexOf(m));
    window.__fx={raw,matter:'m:piotr:'+raw,sent:[],taken:[],failed:[]};
    state.activeNpc='piotr';
    BUS.on('player.sent',e=>window.__fx.sent.push(e.data));
    BUS.on('hint.taken',e=>window.__fx.taken.push(e.data));
    BUS.on('ego.step.failed',e=>window.__fx.failed.push(e.data));
  })()`);

  if (openChat) {
    await js(`OS.open('chat',{who:'piotr'});OS.refresh('chat')`);
    await settle(`!!document.querySelector('#win-chat:not(.hidden)')`, 'window.visible', 'd.app==="chat"');
  }
  await js(`document.querySelector('#trayEgo').click()`);
  await settle(`OS.dialog.isOpen('egoLog')`, 'dialog.opened', 'd.id==="egoLog"');
  const matter = await js(`window.__fx.matter`);
  if (!await js(`!!document.querySelector('#egoLog [data-matter="${matter}"]')`)) {
    throw new Error('question not present in history: ' + matter);
  }
  return { matter };
}

async function runnerIdle(ctx) {
  await ctx.js(`new Promise(resolve=>{
    const poll=()=>EGO.runner.busy()?requestAnimationFrame(poll):resolve(true);
    poll();
  })`);
}

async function clickMatter(ctx, id) {
  const action = await ctx.js(`(()=>{
    const row=document.querySelector('#egoLog [data-matter="${id}"]');
    const b=row?.querySelector('.ego-matter-do');
    if(!b)return null;
    const result={arg:b.dataset.arg,offer:b.dataset.offer,label:b.textContent.trim()};
    b.click();
    return result;
  })()`);
  if (!action) throw new Error('no enabled action for ' + id);
  return action;
}

async function openHistory(ctx) {
  if (await ctx.js(`OS.dialog.isOpen('egoLog')`)) return;
  await ctx.js(`document.querySelector('#trayEgo').click()`);
  await ctx.settle(`OS.dialog.isOpen('egoLog')`, 'dialog.opened', 'd.id==="egoLog"');
}

async function read(ctx, lang) {
  const { js } = ctx;
  const { matter } = await setup(ctx, lang, { seed: true, seen: false, openChat: true });
  const original = await js(`(()=>{
    const b=document.querySelector('#egoLog [data-matter="${matter}"] .ego-matter-do');
    if(!b)return null;
    window.__fxOriginalButton=b;
    return b.textContent.trim();
  })()`);
  if (!original || !/Read|Przeczytaj/.test(original)) throw new Error('unread row did not present Read: ' + original);

  const [x,y] = await js(`(()=>{
    PULSE.stop();
    const r=__fxOriginalButton.getBoundingClientRect();
    return [r.left+r.width/2,r.top+r.height/2];
  })()`);
  await ctx.mouse('mousePressed',x,y);
  await ctx.step(3);
  await ctx.mouse('mouseReleased',x,y);
  const type = await js(`EGO.matters.list(state).find(x=>x.id===${JSON.stringify(matter)})?.act?.type||null`);
  if (type !== 'say') throw new Error('question did not refresh from Read to a sendable answer: ' + type);
  await js(`window.__fxOriginalButton.click()`);
  await runnerIdle(ctx);
  const result = await js(`({sent:__fx.sent.length,it:state.chats.piotr.filter(m=>m.who==='it').length})`);
  if (result.sent || result.it) throw new Error('stale Read activation sent the refreshed answer: ' + JSON.stringify(result));
  const review = await js(`(()=>{
    const b=document.querySelector('#egoLog [data-matter="${matter}"] .ego-matter-do');
    if(b?.dataset.review!=='true')return false;
    b.focus();return document.activeElement===b;
  })()`);
  if(!review)throw new Error('the changed action has no focusable Review step');
  await ctx.press(' ','Space',32);
  const ready=await js(`(()=>{
    const r=document.querySelector('#egoLog [data-matter="${matter}"]');
    return !__fx.sent.length&&!EGO.runner.busy()&&r?.querySelector('.ego-matter-do')?.dataset.review==='false'
      &&document.activeElement!==r.querySelector('.ego-matter-do')
      &&!!r.querySelector('.ego-effect-text')?.innerText;
  })()`);
  if(!ready||ctx.errors.length)throw new Error('keyboard Review must expose the exact answer without sending: '+
    JSON.stringify(await js(`({active:document.activeElement?.outerHTML.slice(0,200),sent:__fx.sent.length,busy:EGO.runner.busy()})`))+ctx.errors);
  return 'Stale Read cannot become a send action (' + lang + ')';
}

async function switchRecipient(ctx, lang) {
  const { js, waitFor } = ctx;
  const { matter } = await setup(ctx, lang, { seed: true });
  const action = await clickMatter(ctx, matter);
  if (!/Zrób to|Do it|Send|Wyślij/i.test(action.label)) {
    throw new Error('fixture did not produce an actionable answer: ' + JSON.stringify(action));
  }
  await waitFor('window.visible', 'd.app==="chat"');
  const switched = await js(`(()=>{
    const b=document.querySelector('#win-chat [data-contact="ania"]');
    if(!b)return false;
    b.click();
    return state.activeNpc==='ania';
  })()`);
  if (!switched) throw new Error('could not select Ania through the contact list');
  await runnerIdle(ctx);
  const result = await js(`({npc:state.activeNpc,
    piotr:state.chats.piotr.filter(m=>m.who==='it').length,
    ania:state.chats.ania.filter(m=>m.who==='it').length,sent:__fx.sent.length})`);
  if (result.piotr || result.ania || result.sent) {
    throw new Error('recipient change still sent EGO text: ' + JSON.stringify(result));
  }
  return 'Changing recipient cancels the offered answer (' + lang + ')';
}

async function draft(ctx, lang) {
  const { js, type, waitFor, settle } = ctx;
  const { matter } = await setup(ctx, lang, { seed: true });
  await js(`document.querySelector('#trayEgo').click()`);
  await settle(`!OS.dialog.isOpen('egoLog')`, 'dialog.closed', 'd.id==="egoLog"');
  await js(`document.querySelector('.deskicon[data-open="chat"]').click()`);
  await waitFor('window.visible', 'd.app==="chat"');
  await js(`document.querySelector('#win-chat [data-contact="piotr"]')?.click();document.querySelector('#chatInput').focus()`);
  const value = lang === 'PL' ? 'mój niedokończony szkic' : 'my unfinished draft';
  await type(value);
  await js(`document.querySelector('#trayEgo').click()`);
  await settle(`OS.dialog.isOpen('egoLog')`, 'dialog.opened', 'd.id==="egoLog"');
  const action = await clickMatter(ctx, matter);
  if (!/Zrób to|Do it|Send|Wyślij/i.test(action.label)) {
    throw new Error('fixture did not produce an actionable answer: ' + JSON.stringify(action));
  }
  await runnerIdle(ctx);
  const result = await js(`({draft:document.querySelector('#chatInput')?.value||'',sent:__fx.sent.length})`);
  if (result.draft !== value || result.sent) {
    throw new Error('existing draft was replaced or sent without consent: ' + JSON.stringify(result));
  }
  return 'Existing draft survives without a confirmed replacement (' + lang + ')';
}

async function manual(ctx, lang) {
  const { js } = ctx;
  const { matter } = await setup(ctx, lang, { openChat: true });
  const before = await js(`({done:state.hints.tally?.done||0,it:state.chats.piotr.filter(m=>m.who==='it').length})`);
  await clickMatter(ctx, matter);
  await runnerIdle(ctx);
  const focused = await js(`document.activeElement===document.querySelector('#chatInput')`);
  await openHistory(ctx);
  await clickMatter(ctx, matter);
  await runnerIdle(ctx);
  const after = await js(`({done:state.hints.tally?.done||0,it:state.chats.piotr.filter(m=>m.who==='it').length})`);
  if (!focused || before.done !== after.done || before.it !== after.it) {
    throw new Error('manual action did not focus the editor cleanly or repeated credit: ' + JSON.stringify({ focused, before, after }));
  }
  return 'Manual action focuses chat without false completion (' + lang + ')';
}

async function expired(ctx, lang) {
  const { js, step } = ctx;
  const { matter } = await setup(ctx, lang, { until: 1440 + 19 * 60 + 11 });
  await js(`window.__fxOld=document.querySelector('#egoLog [data-matter="${matter}"] .ego-matter-do')`);
  if (!await js(`!!window.__fxOld`)) throw new Error('no pre-expiry action');
  await step(12);
  const result = await js(`({minute:state.minute,
    button:!!document.querySelector('#egoLog [data-matter="${matter}"] .ego-matter-do'),
    feedback:document.querySelector('#egoLog .ego-log-feedback')?.innerText||'',
    it:state.chats.piotr.filter(m=>m.who==='it').length})`);
  if (result.minute <= 19 * 60 + 11 || result.button || !result.feedback) {
    throw new Error('expired item did not refresh in place with explanation: ' + JSON.stringify(result));
  }
  await js(`window.__fxOld.click()`);
  if (await js(`state.chats.piotr.filter(m=>m.who==='it').length`) !== result.it) {
    throw new Error('stale action still acted after expiry');
  }
  return 'Expired action refreshes and stale activation is inert (' + lang + ')';
}

export const egoCases = {
  egoReadPL: ctx => read(ctx, 'PL'),
  egoReadEN: ctx => read(ctx, 'US'),
  egoSwitchPL: ctx => switchRecipient(ctx, 'PL'),
  egoSwitchEN: ctx => switchRecipient(ctx, 'US'),
  egoDraftPL: ctx => draft(ctx, 'PL'),
  egoDraftEN: ctx => draft(ctx, 'US'),
  egoManualPL: ctx => manual(ctx, 'PL'),
  egoManualEN: ctx => manual(ctx, 'US'),
  egoExpiredPL: ctx => expired(ctx, 'PL'),
  egoExpiredEN: ctx => expired(ctx, 'US'),
};
