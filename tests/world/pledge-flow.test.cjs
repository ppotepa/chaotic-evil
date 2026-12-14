'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {load}=require('../helpers/load-game.cjs');
const {sandbox}=require('../helpers/game.cjs');

const loader=load({suffix:'({get state(){return state},initial,TALK,PIPE,WORLD,CLOCK,EGO,save})'});
function run(store=new Map()){
  const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
  return loader.run(sandbox({localStorage}));
}
function game(store=new Map()){
  const g=run(store),s=g.state;
  s.started=true;s.region='PL';s.day=0;s.minute=15*60;g.WORLD.ensure(s).seed='pledge-flow';g.CLOCK.start(s);
  return {g,s,store};
}
function send(g,s,who,text,matterId=null){
  const line=g.TALK.add(s,{chat:who,who:'it',source:'player',text,matterId,day:s.day,at:'15:00'});
  assert.ok(line,'the player line was recorded through TALK.add');
  return g.PIPE.turn(s,'classify',who,text,{offline:true,channel:'chat',source:line.id});
}
function saved(game){
  game.g.save();
  const raw=game.store.get('ce-desktop-v04-campaign');
  assert.ok(raw,'the normal game save wrote to in-memory localStorage');
  return game.store;
}

test('only the exact linked chat update keeps its tell through a real save/load round trip',()=>{
  let t=game(),{g,s}=t;
  const martaQuestion='m:marta:office-question',kasiaQuestion='m:kasia:office-question';
  send(g,s,'marta','Dam znać jutro.',martaQuestion);
  send(g,s,'kasia','Dam znać jutro.',kasiaQuestion);
  const [martaTell,kasiaTell]=s.world.pledges;
  assert.equal(martaTell.kind,'tell');assert.equal(kasiaTell.kind,'tell');
  assert.equal(martaTell.due,1440+60,'the actual 15:00 promise is due next day at 01:00');
  assert.equal(kasiaTell.due,1440+60);

  send(g,s,'marta','Mam już odpowiedź, dam znać później.',null);
  send(g,s,'marta','Wiem już coś z biura.',`m:pledge:${kasiaTell.id}`);
  assert.equal(martaTell.state,'open','unlinked and wrong-contact updates do not keep Marta’s tell');
  assert.equal(kasiaTell.state,'open','a line linked to Marta’s conversation cannot keep Kasia’s promise');
  send(g,s,'marta','Biuro potwierdziło termin.',`m:pledge:${martaTell.id}`);
  assert.equal(martaTell.state,'kept','the exact linked ordinary player chat update keeps the promise');
  assert.equal(kasiaTell.state,'open');

  t={g,s,store:saved(t)};
  const reloaded=run(t.store),r=reloaded.state;
  const mp=r.world.pledges.find(p=>p.id===martaTell.id),kp=r.world.pledges.find(p=>p.id===kasiaTell.id);
  assert.equal(mp.state,'kept');assert.equal(kp.state,'open');
  assert.equal(mp.due,1440+60);assert.equal(kp.due,1440+60);
  r.day=1;r.minute=59;
  assert.equal(reloaded.EGO.matters.find(r,`m:pledge:${kp.id}`)?.state,'open','the deadline has not expired at 00:59');
  r.minute=60;
  assert.equal(reloaded.EGO.matters.find(r,`m:pledge:${kp.id}`)?.state,'open','the promise remains open through its exact 01:00 due minute');
  r.minute=61;
  assert.equal(reloaded.EGO.matters.find(r,`m:pledge:${kp.id}`)?.state,'lapsed','the promise lapses one minute after its 01:00 due minute');
  reloaded.WORLD.catchUp(r,1);
  assert.equal(mp.state,'kept');
  assert.equal(kp.broken,true,'the unkept promise breaks at the first daily world sweep after its 01:00 deadline');
  assert.equal(kp.reminded,true,'the broken promise schedules its reminder');
  assert.ok((r.queue||[]).some(e=>e.id==='pl1_kasia'&&e.from==='kasia'&&e.kind==='chat'));

  reloaded.save();
  const final=run(t.store).state;
  const kept=final.world.pledges.find(p=>p.id===martaTell.id),broken=final.world.pledges.find(p=>p.id===kasiaTell.id);
  assert.equal(kept.state,'kept');assert.equal(broken.broken,true);assert.equal(broken.reminded,true);
  assert.ok(final.queue.some(e=>e.id==='pl1_kasia'),'the scheduled reminder survives reload: '+JSON.stringify(final.queue));
});

test('the 40-record cap remains bounded and admits a new promise with only active records present',()=>{
  const {g,s}=game();
  s.world.pledges=Array.from({length:40},(_,i)=>({id:`active-${i}`,to:`legacy-${i}`,kind:'tell',state:'open',due:1440}));
  send(g,s,'marta','Dam znać jutro.','m:marta:new-promise');
  assert.equal(s.world.pledges.length,40);
  assert.equal(s.world.pledges.some(p=>p.id==='active-0'),false,'the oldest active record is evicted at the cap when no kept record exists');
  assert.equal(s.world.pledges.some(p=>p.kind==='tell'&&p.to==='marta'&&p.state==='open'),true,'the incoming promise is retained');
});
