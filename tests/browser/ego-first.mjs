// Optional, wall-clock first evening. The same offline tab and controls as the normal smoke suite.
// Count new visible lines once. No beat stepping, test clock, accelerated reply or direct chat insertion.
async function firstEvening({js,settle,waitFor,type,press,shot},lang){
  const region=lang==='PL'?'PL':'US',start=Date.now(),seen=new Set();
  const stats={words:0,decisions:0,replaced:0,waits:0};
  const delay=ms=>new Promise(r=>setTimeout(r,ms));
  const read=async(lines)=>{
    const words=lines.filter(Boolean).filter(t=>!seen.has(t)&&seen.add(t))
      .reduce((n,t)=>n+(t.match(/\S+/g)||[]).length,0);
    stats.words+=words;stats.decisions++;
    await delay(words*500+3000);
  };
  const click=selector=>js(`document.querySelector(${JSON.stringify(selector)}).click()`);
  await js(`window.SKIP_SETUP=true;window.QUICK_BOOT=true;state.intro=false;document.querySelector('[data-act="language"][data-lang="${region}"]').click()`);
  await click('[data-act="new-game"]');
  await settle("!!document.querySelector('#goalCard')",'dialog.opened','d.id==="goalCard"');
  await js("WORLD.ensure(state).seed='demo-3'");
  if(!await js(`!new URLSearchParams(location.search).has('pace')&&PRESENCE.speed===1&&SETTINGS.get('region')==='${region}'`))
    throw Error(lang+' needs default pace and reply speed');
  await read([await js("document.querySelector('#goalCard').innerText")]);
  await click('#goalCard button');
  const snapshot=()=>js(`(()=>{
    const e=document.querySelector('#egoHint:not(.hidden)'),b=e?.querySelector('.ego-hint-do');
    const latest=EGO.guide.guideHint(state),q=state.chats.piotr.find(m=>m.week==='w0_1730_piotr');
    const box=document.querySelector('#win-chat .messages')?.getBoundingClientRect();
    const lines=OS.top()!=='chat'||!box?[]:[...document.querySelectorAll('#win-chat .msg:not(.past) p')].filter(p=>{
      const r=p.getBoundingClientRect();return r.top<box.bottom&&r.bottom>box.top;
    }).map(p=>p.innerText);
    return {minute:state.day*1440+state.minute,guide:HINTS.guideOn(state),id:latest?.id,
      inspected:state.hints?.guide?.inspectedId,active:state.activeNpc,front:OS.top(),lines,
      text:e?.querySelector('.ego-hint-text')?.innerText||'',preview:e?.querySelector('.ego-effect-text')?.innerText||'',
      offer:b?.dataset.offer||'',busy:!!b?.disabled||e?.classList.contains('working'),seen:!!q?.seenAt,q:q?.id,
      canWait:!document.querySelector('#waitBtn')?.disabled};
  })()`);
  let answered=false,last;
  while(Date.now()-start<300000){
    const s=last=await snapshot();
    if(s.minute>=1140)throw Error(lang+' missed the 19:00 deadline');
    if(s.busy||s.guide&&!s.offer){await delay(400);continue}
    const timed=/Piotr.*19:00/i.test(s.text);
    if(!s.guide&&!s.inspected)throw Error(lang+' lost the guide before inspecting the card');
    if(!timed&&!s.guide&&!s.canWait){await delay(400);continue}
    await read([s.text,s.preview,...s.lines]);
    const now=await snapshot();
    if(s.offer!==now.offer||s.id!==now.id||s.text!==now.text||now.busy||now.lines.some(t=>!seen.has(t))){
      stats.replaced++;continue;
    }
    if(timed&&s.seen&&s.active==='piotr'&&s.front==='chat'){
      await shot('first-real-'+lang);
      await js("document.querySelector('#chatInput').focus()");
      await type(lang==='PL'?'moim zdaniem warto':'I think so');
      await press('Enter','Enter',13);
      await settle("state.chats.piotr.some(m=>m.who==='it')",'player.sent','d.chat==="piotr"');
      answered=true;break;
    }
    if(s.guide||timed){
      const ok=await js(`(()=>{const b=document.querySelector('#egoHint:not(.hidden) .ego-hint-do');
        if(!b||b.disabled||b.dataset.offer!==${JSON.stringify(s.offer)})return false;
        b.click();return true})()`);
      if(!ok){stats.replaced++;continue}
      await waitFor('balloon.hidden',null,12000).catch(()=>{});
    }else{
      await click('#waitBtn');stats.waits++;
    }
    await delay(1200);
  }
  const r=await js(`(()=>{const m=state.chats.piotr.find(x=>x.week==='w0_1730_piotr'),sent=state.chats.piotr.filter(x=>x.who==='it');
    return {at:state.day*1440+state.minute,inspected:state.hints.guide?.inspectedId,
      answer:HINTS.matters(state).find(x=>x.id==='m:piotr:'+m?.id)?.state,count:sent.length,linked:!!m&&sent[0]?.matterId==='m:piotr:'+m.id}})()`);
  if(!answered||!r.inspected||r.at>=1140||r.count!==1||!r.linked||r.answer!=='done')
    throw Error(lang+' failed first evening '+JSON.stringify({r,stats,last}));
  return lang+' default 1x, 120 wpm + 3s, '+JSON.stringify(stats)+', Piotr '+Math.floor(r.at/60)+':'+String(r.at%60).padStart(2,'0')+', '+Math.round((Date.now()-start)/1000)+'s';
}
export const egoFirst={egoFirstPL:ctx=>firstEvening(ctx,'PL'),egoFirstEN:ctx=>firstEvening(ctx,'EN')};
