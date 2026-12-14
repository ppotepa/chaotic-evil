'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { sandbox } = require('../helpers/game.cjs');
const loader = require('../helpers/load-game.cjs').load({ suffix: '({ get state(){return state}, EGO, WORLD, CLOCK, SESSION, MORNINGS, HINTS, SETTINGS, OS })' });

let serial = 0;
function makeGame() {
  const store = new Map();
  const g = loader.run(sandbox());
  g.MORNINGS.setStorage({ getItem: k => store.get(k) ?? null, setItem: (k,v) => store.set(k,String(v)), removeItem: k => store.delete(k) });
  const s = g.state;
  s.started = true; s.region = 'PL'; g.WORLD.ensure(s).seed = 'vr2-morning'; g.CLOCK.start(s);
  s.day = 2; s.minute = 15 * 60 + 50;
  for (const id of Object.keys(s.chats)) s.chats[id].length = 0;
  s.mail.length = 0;
  return { g, s, store };
}
function ask(s, who, id, opts = {}) {
  const m = { who:'npc', id:id||`q${++serial}`, day:s.day, min:s.minute, at:'15:50', source:'reply.model', seenAt:{day:s.day,minute:s.minute}, pl:'Co zrobisz?', us:'What will you do?', ...opts };
  s.chats[who].push(m); return m;
}
function outgoing(s, who, text, matterId, source='player') {
  const m={who:'it',id:`out${++serial}`,day:s.day,min:s.minute+1,at:'15:51',text,source,seenAt:{day:s.day,minute:s.minute+1}};
  if (matterId !== undefined) m.matterId=matterId;
  s.chats[who].push(m); return m;
}
const key=(who,m)=>`m:${who}:${m.id}`;

test('VR2 morning snapshot restores linked EGO state, pledges, and rejects stale offers', async () => {
  const {g,s,store}=makeGame();
  const first=ask(s,'marta','same-a',{until:2*1440+16*60});
  const second=ask(s,'marta','same-b',{min:s.minute+2,until:2*1440+17*60,seenAt:null});
  outgoing(s,'marta','Zajmę się tym.',key('marta',first),'ego');
  const kasia=ask(s,'kasia','late',{until:2*1440+15*60+50});
  outgoing(s,'kasia','Już wysyłam.',key('kasia',kasia),'player');
  const legacy=ask(s,'ewa','legacy');
  const old=outgoing(s,'ewa','Zrobię to.');
  delete old.source; // missing link and actor are legacy evidence
  const unrelated=ask(s,'ania','unlinked');
  outgoing(s,'ania','OK.',null,'player');
  const toFile=ask(s,'piotr','file-me');
  const mailA={id:'vr2-letter-a',fromId:'kasia',folder:'inbox',day:2,min:s.minute,read:true,subjectPL:'Wpłacisz?',subjectUS:'Will you pay?',pl:'Daj znać.',us:'Let me know.'};
  const mailB={id:'vr2-letter-b',fromId:'kasia',folder:'inbox',day:2,min:s.minute+1,read:true,subjectPL:'Jeszcze jedno?',subjectUS:'Another thing?',pl:'Mam jeszcze pytanie?',us:'One more question?'};
  s.mail.push(mailA,mailB,{id:'sent-a',folder:'sent',toId:'kasia',day:2,min:s.minute+2,matterId:'m:mail:vr2-letter-a',source:'player'});
  const pledges=[];
  for(const [who,line] of [['marta','Dam znać jutro.'],['kasia','Wpadnę na spotkanie.'],['ewa','Szepnę słówko.'],['ania','Załatwię to.']]) pledges.push(g.WORLD.notePledge(s,who,line));
  assert.equal(pledges.length,4); assert.ok(pledges.every(Boolean));
  const deferred=key('marta',second);
  const filed=key('piotr',toFile); assert.equal(g.EGO.matters.file(s,filed),true);
  s.hints ||= {}; s.hints.log=Array.from({length:200},(_,i)=>({id:`old${i}`}));
  g.EGO.rules.mark(s,{id:'trim-trigger',pl:'Podpowiedź.',en:'A hint.'});
  assert.equal(s.hints.log.length,200); assert.notEqual(s.hints.log[0].id,'old0','the oldest item was trimmed');
  g.SETTINGS.set('hintsMode','on',s); g.HINTS.start(()=>g.state);
  s.minute=952;
  assert.equal(g.EGO.matters.defer(s,deferred),true);
  assert.equal(g.MORNINGS.save(s),true);
  // Mutate every persisted concern, then restore through the real morning path.
  s.day=3; s.minute=900; s.chats.marta.length=0; s.mail.length=0; s.world.pledges=[]; s.hints.log.push({id:'extra'});
  assert.equal(g.MORNINGS.restore(2),true);
  const r=g.state;
  assert.notEqual(r,s,'restore installs the serialized morning snapshot');
  assert.equal(r.day,2);
  const matters=g.EGO.matters.all(r), get=id=>matters.find(x=>x.id===id);
  assert.equal(get(key('marta',first))?.state,'done_for_you');
  assert.equal(get(key('marta',second))?.state,'unread');
  assert.equal(get(key('marta',second))?.deferred,true);
  assert.equal(get(key('kasia',kasia))?.state,'done');
  assert.equal(get(key('kasia',kasia))?.late,true);
  assert.equal(get(key('kasia',kasia))?.until,kasia.until);
  assert.equal(get(key('ewa',legacy))?.state,'done');
  assert.equal(get(key('ewa',legacy))?.source,undefined);
  assert.equal(get(key('ania',unrelated))?.state,'open');
  assert.equal(get(filed)?.state,'done');
  assert.equal(get(filed)?.filed,true);
  assert.equal(get('m:mail:vr2-letter-a')?.state,'done');
  assert.equal(get('m:mail:vr2-letter-b')?.state,'open');
  assert.equal(r.world.pledges.length,4);
  assert.equal(r.world.pledges.map(p=>p.id).join('|'),pledges.map(p=>p.id).join('|'));
  assert.equal(r.world.pledges.map(p=>p.due).join('|'),pledges.map(p=>p.due).join('|'));
  assert.equal(r.hints.log.length,200,'hint history remains capped at 200 after rollback');
  const before=g.OS.top(), active=r.activeNpc;
  assert.equal(await g.HINTS.doMatter(s,key('ania',unrelated)),false,'a pre-restore action cannot open a chat in the restored session');
  assert.equal(r.activeNpc,active);
  assert.equal(g.OS.top(),before);
  assert.ok([...store.keys()].some(k=>k.includes('2')),'morning snapshot was stored in in-memory storage');
});
