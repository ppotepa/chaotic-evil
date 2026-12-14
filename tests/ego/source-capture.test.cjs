'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {sandbox}=require('../helpers/game.cjs');
const {load}=require('../helpers/load-game.cjs');
const loader=load({suffix:'({get state(){return state},EGO,WORLD,CLOCK,HINTS})'});

function fixture(region='PL'){
  const g=loader.run(sandbox()),s=g.state;
  s.started=true;s.region=region;s.day=0;g.WORLD.ensure(s).seed='source-capture';g.CLOCK.start(s);
  g.EGO.guide.guideStart(s);
  s.hints.guide.step=6;
  const pl='mam odpowiedź z firmy. oddam pliki w poniedziałek',us='the firm replied. I will return the files on Monday',text=region==='PL'?pl:us;
  s.chats.adam.push({who:'npc',id:'w0-source',week:'w0_1945_adam',source:'week',day:0,min:1185,at:'19:45',pl,us,text,seenAt:{day:0,minute:1185}});
  const line={i:s.chats.adam.length-1,who:'npc',day:0,at:'19:45',text};
  const capture=(id,extra={})=>({id,kind:'snip',npc:'adam',appKey:'chat',fullWindow:true,partial:0,omitted:0,messages:[{...line}],day:0,...extra});
  return {g,s,line,capture};
}

test('guide reuses a manual full-window capture and only completes for its exact card id',()=>{
  const {g,s,capture}=fixture();
  const manual=capture('manual-source-card');
  s.archives.unshift(manual);
  const hint=g.EGO.guide.guideHint(s);
  assert.equal(hint?.id,'guide:card');
  assert.equal(hint.act.id,manual.id);
  assert.equal(g.EGO.guide.inspected(s,'another-card'),false);
  assert.equal(g.EGO.guide.guideHint(s)?.id,'guide:card');
  assert.equal(g.EGO.guide.inspected(s,manual.id),true);
  assert.equal(s.hints.guide.inspectedId,manual.id);
});

test('cropped, partial, omitted, unrelated and cut source captures cannot satisfy the guide',()=>{
  const rejects=[
    ['crop',{fullWindow:false}],
    ['partial',{fullWindow:null,partial:1}],
    ['omitted',{fullWindow:null,omitted:1}],
    ['wrong-text',{messages:[{i:0,who:'npc',day:0,at:'19:45',text:'not the source'}]}],
    ['cut',{messages:[{i:0,who:'npc',day:0,at:'19:45',text:'mam odpowiedź z firmy. oddam pliki w poniedziałek',cut:true}]}]
  ];
  for(const [id,extra] of rejects){
    const {g,s,capture}=fixture(),bad=capture(id,extra);
    s.archives.unshift(bad);
    assert.equal(g.EGO.guide.inspected(s,id),false,id);
    assert.ok(g.EGO.guide.guideHint(s)?.id.startsWith('guide:capture'),id);
  }
});

test('a current-day crop or missed source line gets localized recovery guidance without advancing capture',()=>{
  for(const [region,badExtra,needle] of [
    ['PL',{fullWindow:false},'przycięty'],
    ['US',{messages:[{i:0,who:'npc',day:0,at:'19:45',text:'inna wiadomość'}]},'missed Marek’s message']
  ]){
    const {g,s,capture}=fixture(region),bad=capture('current-attempt',badExtra);
    s.archives.unshift(bad);
    const hint=g.EGO.guide.guideHint(s);
    assert.equal(hint?.id,'guide:capture:'+(badExtra.fullWindow===false?'crop':'missed'));
    assert.match(region==='PL'?hint.pl:hint.en,new RegExp(needle,'i'));
    assert.match(region==='PL'?hint.pl:hint.en,region==='PL'?/PrtSc.*okno czatu/:/PrtSc.*chat window/i);
    assert.equal(s.hints.guide.step,6,'the explanation keeps the same lesson step');
  }
});

test('stale or unrelated captures do not earn credit; a reusable exact full capture still wins',()=>{
  const {g,s,capture}=fixture();
  const line=capture('stale-day',{day:-1});
  const unrelated={...capture('other-person'),npc:'kasia'};
  s.archives.unshift(line,unrelated);
  assert.equal(g.EGO.guide.inspected(s,'stale-day'),false);
  assert.equal(g.EGO.guide.inspected(s,'other-person'),false);
  assert.ok(g.EGO.guide.guideHint(s)?.id.startsWith('guide:capture'));
  const valid=capture('reusable-full');s.archives.unshift(valid);
  assert.equal(g.EGO.guide.guideHint(s)?.id,'guide:card','a full exact capture is still reusable');
  assert.equal(g.EGO.guide.inspected(s,valid.id),true);
  assert.equal(g.EGO.guide.guideOn(s),false,'inspecting that exact card completes the guide');
});
