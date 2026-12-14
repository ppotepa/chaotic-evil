'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {newGame,sandbox}=require('../helpers/game.cjs');
const {load}=require('../helpers/load-game.cjs');
const {WEEK}=require('../../prototype/js/data-week.js');
const earlyLoader=load({suffix:'({get state(){return state},EGO,WORLD,CLOCK,SESSION,SETTINGS,OS,TALK,WEEK})'});

async function follow(seed,lang,slowReader=false){
  const {g,s}=newGame({seed,lang}),H=g.HINTS;
  H.guideStart(s);
  const seen=[],read=new Set();
  for(let i=0;i<100&&s.day===0&&s.minute<=1140;i++){
    H.guideSync(s);
    const h=H.next(s);
    if(h?.id==='guide:evening')assert.fail('stale instruction');
    let did=false;
    if(h){
      seen.push(h.id);
      if(h.deadline){
        assert.equal(h.who,'piotr');
        assert.match(lang==='PL'?h.pl:h.en,/19:00/);
        assert.ok(s.minute<1140);
        const minute=s.minute;
        g.OS.activate('time-wait',{});
        assert.equal(s.minute,minute,'a second skip must not consume his decision');
      }
      H.mark(s,h);
      if(slowReader){
        // A simulated second is one normal beat. Include every fresh visible chat line,
        // the hint, the outgoing preview, then a three-second decision.
        const key=lang==='PL'?'pl':'en',text=[h[key],h.act?.[key]];
        if(g.OS.top()==='chat'){
          for(const row of s.chats[s.activeNpc]||[]){
            if(read.has(row)||row.source==='past')continue;
            read.add(row);text.push(row.text||(lang==='PL'?row.pl:row.us));
          }
        }
        const words=text.filter(Boolean).join(' ').trim().split(/\s+/).length;
        for(let n=0;n<3+Math.ceil(words*60/120);n++)g.SESSION.beat(s);
        assert.ok(s.minute<1140,'lost the first decision while reading '+h.id);
      }
      did=await H.perform(s,h);
      if(h.guide||h.deadline)assert.ok(did,h.id);
      if(h.deadline&&h.act.type==='say')break;
    }
    if(!did)g.SESSION.wait(s,60);
    await new Promise(resolve=>setImmediate(resolve));
  }
  assert.ok(seen.includes('guide:card'));
  assert.ok(s.hints.guide.inspectedId);
  assert.ok(!H.guideOn(s));
  const q=H.matters(s).find(m=>m.who==='piotr'&&m.until===1140);
  assert.equal(q?.state,'done_for_you',seed+' '+lang+' '+seen.join(' '));
  assert.ok(s.minute<1140);
}
for(const lang of ['PL','EN'])test('guide to first answered timed question in twelve seeds '+lang,async()=>{
  for(let i=1;i<=12;i++)await follow('demo-'+i,lang);
});
for(const lang of ['PL','EN'])test('first evening at 120 wpm plus three seconds per choice '+lang,
  ()=>follow('demo-3',lang,true));

for(const mode of ['on','rare','off'])test('skipped guide keeps a timed decision reachable through Wait and sleep in '+mode,()=>{
  const {g,s}=newGame({seed:'demo-3',minute:1050}),H=g.HINTS;
  H.guideStart(s);H.guideEnd(s,true);H.setMode(s,mode);
  s.queue=[];s.weekLoaded=[0,1,2,3,4,5,6,7];
  const until=1140;
  s.chats.piotr.push({id:'skip',who:'npc',source:'week',day:0,min:1050,at:'17:30',until,pl:'Przyjdziesz?',us:'Coming?',seenAt:null});
  const enabled=mode!=='off';
  assert.equal(H.next(s)?.deadline,undefined,'the current conversation gets time before the warning');
  assert.equal(H.waitCap(s),enabled?80:Infinity);
  if(!enabled){assert.equal(H.guardSkip(s,true),false);return}
  assert.equal(H.guardSkip(s),false,'a short Wait is safe');
  s.minute=1129;
  assert.equal(H.waitCap(s),1);
  assert.equal(H.guardSkip(s),false);
  g.OS.activate('time-wait',{});
  assert.equal(s.minute,1130);
  assert.equal(H.next(s)?.deadline,'m:piotr:skip');
  assert.equal(H.guardSkip(s),true);
  assert.equal(H.guardSkip(s,true),true);
  H.start(()=>s);
  g.OS.activate('ego.defer',{});
  assert.equal(H.waitCap(s),Infinity);
  assert.equal(H.guardSkip(s,true),false);
  assert.equal(H.matters(s).find(x=>x.id==='m:piotr:skip').until,1140);
});

test('a refused time command does not spend a hint or increase the tally',async()=>{
  const {g,s}=newGame();
  for(const reason of ['reply','guide','daySummary']){
    g.SESSION.hold(s,reason);
    for(const type of ['wait','sleep']){
      const before=g.HINTS.tally(s).done;
      assert.equal(await g.HINTS.perform(s,{id:'blocked',act:{type}}),false);
      assert.equal(g.HINTS.tally(s).done,before);
      assert.equal(s.hints.spent?.blocked,undefined);
    }
    g.SESSION.release(s,reason);
  }
});

test('read, deliberately deferred, expired and answered are different states',async()=>{
  const {g,s}=newGame({seed:'demo-3'}),H=g.HINTS;
  H.guideStart(s);H.guideEnd(s,false);
  while(s.minute<1050)g.CLOCK.tick(s);
  const d=H.next(s),row=()=>H.matters(s).find(x=>x.id===d.deadline);
  assert.equal(row().state,'unread');
  assert.equal(H.mattersView(s).find(x=>x.id===d.deadline).left,90);
  assert.ok(await H.perform(s,d));
  assert.equal(row().state,'open');
  assert.ok(H.guardSkip(s));
  H.start(()=>s);
  g.OS.activate('ego.defer',{});
  assert.equal(row().state,'open','the chat is still available through Matters');
  assert.equal(H.guardSkip(s),false);
  while(s.minute<=1140)g.CLOCK.tick(s);
  assert.equal(row().state,'lapsed');
});

test('no firing or capture guidance precedes Marek\'s actual 15:40 disclosure',()=>{
  const hi=WEEK.events.find(e=>e.id==='d0_adam_hi');
  const disclosure=WEEK.events.find(e=>e.from==='adam'&&e.day===0&&e.at==='15:40'&&e.kind==='chat');
  assert.ok(hi&&disclosure,'the opening and disclosure story rows exist');
  assert.equal(hi.at,'15:01');
  assert.ok(hi.at<disclosure.at,'Marek opens the conversation before the later disclosure');

  for(const lang of ['PL','EN']){
    const g=earlyLoader.run(sandbox()),s=g.state;
    s.started=true;s.region=lang==='PL'?'PL':'US';s.day=0;s.minute=900;s.activeNpc='adam';
    g.WORLD.ensure(s).seed='first-evening-order';g.CLOCK.start(s);g.EGO.guide.guideStart(s);
    const first={who:'npc',id:hi.id,week:hi.id,source:'week',day:0,min:901,at:hi.at,pl:hi.pl,en:hi.en,text:lang==='PL'?hi.pl:hi.en,seenAt:{day:0,minute:901}};
    s.chats.adam.push(first);
    g.OS.open('chat',{who:'adam'});g.EGO.guide.guideSync(s);
    const guide=g.EGO.guide.guideHint(s);
    assert.equal(guide?.id,'guide:answer',lang+' answer step follows the opener');
    assert.doesNotMatch(guide.pl+' '+guide.en,/fired|firing|laid off|zwolni|zwolili|zwolnili/i);
    const early=[...g.EGO.O.answers(s),...g.EGO.O.openings(s)];
    assert.ok(!early.some(h=>h.id==='okazja:capture'),lang+' capture is gated');
    assert.ok(!early.some(h=>/fired|firing|laid off|zwolni|zwolili|zwolnili/i.test(h.pl+' '+h.en)),lang+' answer copy does not reveal the firing');
    assert.equal(g.EGO.F.heardLine(s),false);

    const text=lang==='PL'?disclosure.pl:disclosure.en;
    s.chats.adam.push({who:'npc',id:disclosure.id,week:disclosure.id,source:'week',day:0,min:940,at:disclosure.at,pl:disclosure.pl,en:disclosure.en,text,seenAt:{day:0,minute:940}});
    assert.equal(g.EGO.F.heardLine(s),true);
    assert.ok(g.EGO.O.openings(s).some(h=>h.id==='okazja:capture'),lang+' capture becomes available after the seen disclosure');
  }
});
