'use strict';
// A runner step crosses highlights, typing and a synchronous control event before committing.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');
const loader = load({ suffix: '({get state(){return state}, WORLD,CLOCK,BUS,OS,EGO,HINTS,TALK,SESSION,resetForTest(){state=initial()}})' });
const say = { id:'assist', kind:'okazja', act:{type:'say',npc:'piotr',to:'piotr',pl:'jasne',en:'sure'} };
const mail = { id:'letter', kind:'okazja', act:{...say.act,type:'send_capture'} };
function fixture(){
  const g=loader.run(sandbox()),s=g.state;
  s.started=true;s.region='US';g.WORLD.ensure(s).seed='intent';g.CLOCK.start(s);s.minute=975;
  const events=[];
  g.BUS.on('*',e=>events.push(e.kind));
  const perform=h=>g.HINTS.perform(s,h);
  function clean(){
    for(const k of ['player.sent','reply.queued','mail.sent','hint.taken'])assert.ok(!events.includes(k),'unexpected '+k);
    assert.equal(g.EGO.runner.busy(),false);
    assert.equal(g.HINTS.tally(s).done,0);
    assert.equal(s.hints?.lastAct,undefined);
    assert.equal(Object.values(s.chats).flat().filter(m=>m.who==='it').length,0);
    assert.equal(s.mail.filter(m=>m.folder==='sent').length,0);
  }
  return {g,s,events,perform,clean};
}
for(const when of ['switch','minimize','incoming','edit','reset','end of day','end of conversation']){
  test('cancel before Send at final control event on '+when,async()=>{
    const {g,s,perform,clean}=fixture();
    let reached=false;
    g.BUS.on('control.activated',e=>{
      if(e.data.name!=='send')return;
      reached=true;
      if(when==='switch')s.activeNpc='ania';
      if(when==='minimize')g.OS.minimize('chat');
      if(when==='incoming')g.TALK.add(s,{chat:'piotr',source:'week',text:'are you there?',day:s.day,at:'16:15'});
      if(when==='edit')g.OS.input.field('chat.box').value='my own draft';
      if(when==='reset')g.resetForTest();
      if(when==='end of day')s.day++;
      if(when==='end of conversation')g.WORLD.ensure(s).ended={piotr:s.day};
    });
    const ok=await perform(say);
    assert.equal(reached,true);
    assert.equal(ok,false);
    clean();
    if(when==='edit')assert.equal(g.OS.input.value('chat.box'),'my own draft');
  });
}
test('no assisted chat to a contact who has already signed off for today',async()=>{
  const {g,s,perform,clean}=fixture();
  g.WORLD.ensure(s).ended={piotr:s.day};
  assert.equal(await perform(say),false);
  clean();
});
test('a missing attachment never sends the text to a chat',async()=>{
  const {perform,clean}=fixture();
  assert.equal(await perform(mail),false); clean();
});

test('a contact change during the capture highlight cannot file an unrelated window',async()=>{
  const {g,s,perform,clean}=fixture();
  const n=s.archives.length;
  g.BUS.on('window.visible',e=>{if(e.data.app==='chat')s.activeNpc='ania'});
  const did=await perform({id:'snap',kind:'okazja',act:{type:'capture',npc:'adam',to:'adam'}});
  assert.equal(did,false);
  assert.equal(s.archives.length,n);
  clean();
});

test('leaving after a committed chat send preserves its single effect and credit',async()=>{
  const {g,s,events,perform}=fixture();
  g.BUS.on('reply.queued',()=>{s.activeNpc='ania';g.OS.minimize('chat')});
  assert.equal(await perform(say),true);
  assert.equal(s.chats.piotr.at(-1).text,'sure');
  assert.equal(s.chats.ania.filter(m=>m.who==='it').length,0);
  for(const name of ['player.sent','reply.queued','hint.taken'])assert.equal(events.filter(x=>x===name).length,1,name);
  assert.equal(g.HINTS.tally(s).done,1);
});
for(const what of ['to','body','attachment','deleted','subject']){
  test('cancel if mail '+what+' changes immediately before sending',async()=>{
    const {g,s,perform,clean}=fixture();
    const id='picture-test';
    s.archives.unshift({kind:'snip',npc:'adam',filename:'ok.png',id,day:0});
    let reached=false;
    g.BUS.on('control.activated',e=>{
      if(e.data.name!=='mail.send')return;
      reached=true;
      if(what==='deleted')s.archives=[];
      else g.OS.input.field('mail.'+what).value=what==='to'?'ania':'changed';
    });
    const ok=await perform({...mail,act:{...mail.act,attachment:id}});
    assert.equal(reached,true);
    assert.equal(ok,false);
    clean();
  });
}
test('double activation reserves and credits only one outgoing line',async()=>{
  const {g,s,perform,events}=fixture();
  const answers=await Promise.all([perform(say),perform(say)]);
  assert.deepEqual(answers,[true,false]);
  for(const k of ['player.sent','reply.queued','hint.taken'])assert.equal(events.filter(x=>x===k).length,1,k);
  assert.equal(s.chats.piotr.at(-1).text,'sure');
  assert.equal(g.HINTS.tally(s).done,1);
});
