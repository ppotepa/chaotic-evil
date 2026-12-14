'use strict';
// VR2 same-minute collision: real clock/session/bus paths, entirely offline.
const test = require('node:test');
const assert = require('node:assert/strict');
const { newGame, sandbox } = require('../helpers/game.cjs');
const morningLoader = require('../helpers/load-game.cjs').load({ suffix: '({ get state(){return state}, BUS, TALK, WORLD, CLOCK, SESSION, PRESENCE, HINTS, LLMHOOK, MORNINGS })' });
const flush = () => new Promise(resolve => setImmediate(resolve));

const abs = s => s.day * 1440 + s.minute;
function addQuestion(g, s, npc, text) {
  const m = g.TALK.add(s, { chat: npc, who: 'it', source: 'player', day: s.day, min: s.minute,
    at: g.CLOCK.hhmm(s.minute), text, matterId: null });
  const e = g.PRESENCE.enqueue(s, npc, { text, source: m.id, topic: null, claims: [], classifying: false });
  e.due = abs(s) + 1;
  g.PRESENCE.hold(s, npc, 'online', 60);
  return e;
}
function replyText(s, npc) { return s.chats[npc].filter(m => m.who === 'npc' && m.source === 'reply.model').map(m => m.text); }

async function collision(mode) {
  const t = newGame({ seed: 'col-1', day: 0, minute: 17 * 60 + 29, lang: 'EN' });
  const { g, s } = t;
  g.HINTS.setMode(s, mode === 'skipped' ? 'on' : mode);
  if (mode === 'skipped') {
    g.HINTS.guideStart(s);
    g.HINTS.guideEnd(s, true);
    assert.equal(s.hints.guide.skipped, true, 'skipped mode comes from the actual guide state');
  }
  s.queue = s.queue.filter(e => e.id === 'w0_1730_piotr');
  s.weekLoaded = [0, 1, 2, 3, 4, 5, 6, 7];
  g.PRESENCE.reset();
  const events = [];
  for (const kind of ['scheduled.due', 'line.held', 'line.added', 'mail.received', 'reply.queued', 'reply.delivered'])
    g.BUS.on(kind, e => events.push({ busKind: kind, at: abs(s), ...e.data }));

  // The actual authored Piotr question carries the 19:00 deadline.
  g.SESSION.advance(s, { minutes: 1 });
  const piotr = s.chats.piotr.find(m => m.week === 'w0_1730_piotr');
  assert.ok(piotr, 'real week row is delivered through SESSION.advance');
  assert.equal(piotr.until, 19 * 60);
  piotr.seenAt = { day: 0, minute: 17 * 60 + 30 };

  // Arrange two delayed model answers and independent scheduled events for 19:00.
  s.minute = 19 * 60 - 1;
  s.beats = (g.SESSION.BEATS_PER_MINUTE || 20) - 1;
  const answers = {};
  g.LLMHOOK.reply = (_st, id) => new Promise(resolve => { answers[id] = resolve; });
  const verdicts = [];
  g.LLMHOOK.done = (id, verdict) => verdicts.push({ id, via: verdict.via, applied: verdict.applied.map(x => x.op), dropped: verdict.dropped });
  addQuestion(g, s, 'adam', 'Can you tell me what happened?');
  addQuestion(g, s, 'marta', 'Are we still meeting?');
  g.PRESENCE.prime(s, 'adam');
  g.PRESENCE.prime(s, 'marta');
  await flush();
  assert.deepEqual(Object.keys(answers).sort(), ['adam', 'marta']);
  g.CLOCK.schedule(s, { id: 'collision_story', day: 0, minute: 19 * 60, kind: 'chat', from: 'adam', to: 'it',
    pl: 'Jutro spróbuję jeszcze raz.', en: 'I will try again tomorrow.', motive: 'scheduled story' });
  g.CLOCK.schedule(s, { id: 'collision_letter', day: 0, minute: 19 * 60, kind: 'mail', from: 'club', to: 'it',
    subject_pl: 'Plan klubu', subject_en: 'Club plan', pl: 'Sala jest zarezerwowana.', en: 'The room is booked.' });

  const tick = g.SESSION.advance(s, { minutes: 1 });
  assert.equal(s.minute, 19 * 60, 'the collision lands at exactly 19:00');
  assert.equal(s.mail.filter(m => m.week === 'collision_letter').length, 1, 'letter delivered once');
  assert.equal(replyText(s, 'adam').length + replyText(s, 'marta').length, 0, 'model replies are still pending');
  assert.ok(s.queue.some(e => e.id === 'collision_story'), 'same-contact story waits behind the owed reply');
  assert.ok(events.some(e => e.busKind === 'line.held' && e.id === 'collision_story'), 'held story is observable');
  const agenda = s.world.log.filter(e => e.type === 'agenda' && e.minute === 19 * 60);
  assert.equal(agenda.length, 1, 'the real hour.struck OVERMIND path records one autonomous act');
  assert.ok(s.queue.some(e => e.id === agenda[0].id), 'autonomous act reserves its own scheduled event');
  assert.ok(tick.minutes >= 1);
  const piotrMatterId = 'm:piotr:' + piotr.id;
  assert.equal(g.HINTS.matters(s).find(x => x.id === piotrMatterId)?.state, 'open', 'Piotr deadline remains actionable at its exact boundary');
  assert.equal(g.HINTS.matters(s).find(x => x.id === piotrMatterId)?.until, 19 * 60);
  const priorityAtBoundary = g.HINTS.next(s, { chatId: 'piotr' });

  // Re-running delivery at the same clock minute cannot duplicate either event.
  g.CLOCK.deliverDue(s);
  assert.equal(s.mail.filter(m => m.week === 'collision_letter').length, 1);
  assert.equal(s.chats.adam.filter(m => m.week === 'collision_story').length, 0);
  assert.equal(agenda.length, 1);

  const held = g.SESSION.advance(s, { minutes: 1 });
  assert.ok(g.SESSION.held(s).includes('reply'), 'session holds at the due model replies');
  assert.equal(s.minute, 19 * 60, 'the hold keeps the deadline minute stable');
  assert.equal(held.minutes, 0);
  answers.adam({ callId: 'adam-collision', ops: [
    { kind: 'SAY', data: { npc: 'adam', text: 'When should I call you?' } },
    { kind: 'SAY', data: { npc: 'adam', text: 'Could you check the notes tomorrow?' } }
  ] });
  answers.marta({ callId: 'marta-collision', ops: [{ kind: 'SAY', data: { npc: 'marta', text: 'Yes, the room is booked.' } }] });
  await flush();
  for (let i = 0; i < 30 && (s.presence.queue.adam || s.presence.queue.marta); i++) { g.SESSION.beat(s); await flush(); }
  assert.equal(s.presence.queue.adam, undefined);
  assert.equal(s.presence.queue.marta, undefined);
  assert.ok(!g.SESSION.held(s).includes('reply'), 'completed answers release the clock hold');
  assert.equal(replyText(s, 'adam').length, 2, 'one model turn can contain both distinct questions');
  assert.equal(replyText(s, 'marta').length, 1);
  assert.equal(events.filter(e => e.busKind === 'reply.delivered' && e.chat === 'adam').length, 1);
  assert.equal(events.filter(e => e.busKind === 'reply.delivered' && e.chat === 'marta').length, 1);
  assert.ok(verdicts.some(v => v.id === 'adam-collision' && v.via === 'model' && v.applied.includes('SAY') && !v.dropped.length));
  assert.ok(verdicts.some(v => v.id === 'marta-collision' && v.via === 'model' && v.applied.includes('SAY') && !v.dropped.length));

  const adamReply = s.chats.adam.filter(m => m.who === 'npc' && m.source === 'reply.model');
  for (const m of adamReply) m.seenAt = { day: s.day, minute: s.minute };
  const adamMatters = g.HINTS.matters(s).filter(x => adamReply.some(m => x.id === 'm:adam:' + m.id));
  assert.equal(adamMatters.length, 2, 'both distinct questions become separate matters independent of UI language: ' + JSON.stringify({adamReply, verdicts}));
  const secondId = 'm:adam:' + adamReply[1].id;
  g.TALK.add(s, { chat: 'adam', who: 'it', source: 'player', day: s.day, min: s.minute,
    at: g.CLOCK.hhmm(s.minute), text: 'I will check those notes.', matterId: secondId });
  assert.equal(g.HINTS.matters(s).find(x => x.id === secondId)?.state, 'done', 'explicitly linked answer settles only the second question');
  assert.equal(g.HINTS.matters(s).find(x => x.id === 'm:adam:' + adamReply[0].id)?.state, 'open');

  // Time resumes; the scheduled story follows Adam's model reply, never precedes it.
  g.SESSION.advance(s, { minutes: 15 });
  const adamLines = s.chats.adam;
  const modelIndices = adamLines.map((m, i) => m.source === 'reply.model' ? i : -1).filter(i => i >= 0);
  const storyIndex = adamLines.findIndex(m => m.week === 'collision_story');
  assert.ok(modelIndices.length === 2 && storyIndex > Math.max(...modelIndices), 'story appears after the complete actual reply turn');
  assert.equal(adamLines.filter(m => m.week === 'collision_story').length, 1);
  assert.equal(s.mail.filter(m => m.week === 'collision_letter').length, 1);
  assert.equal(s.world.log.filter(e => e.type === 'agenda' && e.minute === 19 * 60).length, 1);
  assert.equal(s.chats.ania.filter(m => m.week === agenda[0].id).length, 1,
    'the autonomous action is delivered once: ' + JSON.stringify({ agenda: agenda[0], queue: s.queue.filter(e => e.id === agenda[0].id), chats: s.chats.ania.slice(-4) }));
  assert.equal(g.HINTS.matters(s).find(x => x.id === piotrMatterId)?.state, 'lapsed', 'Piotr item remains visible with an honest expired state');
  assert.equal(events.filter(e => e.busKind === 'scheduled.due' && e.id === 'collision_letter').length, 1);
  assert.equal(events.filter(e => e.busKind === 'scheduled.due' && e.id === 'collision_story').length, 1);
  if (mode !== 'off') {
    assert.equal(priorityAtBoundary?.id?.startsWith('deadline:'), true,
      `${mode}: Piotr's live deadline has priority; got ${JSON.stringify(priorityAtBoundary)}`);
  } else {
    assert.equal(priorityAtBoundary, null, 'off mode does not offer a hint');
  }
}

test('same-minute collision, two-question reply and Piotr deadline across actual hint modes', async t => {
  for (const mode of ['on', 'rare', 'off', 'skipped']) {
    await t.test(mode, () => collision(mode));
  }
});

test('guide and meeting lesson priorities follow actual guide and day settings', () => {
  const { g, s } = newGame({ seed: 'guide-prio', day: 0, minute: 17 * 60 + 29, lang: 'EN' });
  g.HINTS.setMode(s, 'on');
  g.HINTS.guideStart(s);
  assert.equal(g.HINTS.guideHint(s)?.id, 'guide:open', 'active guide step takes precedence in the guided state');
  g.HINTS.guideEnd(s, true);
  assert.equal(s.hints.guide.skipped, true);
  s.day = 7; s.minute = 17 * 60 + 30;
  assert.equal(g.HINTS.next(s)?.id, 'lekcja:meeting', 'the meeting lesson is first at its actual start time');
});

async function savedMorning(mode) {
  const store = new Map(), stale = [];
  const g = morningLoader.run(sandbox());
  g.MORNINGS.setStorage({ getItem: k => store.get(k) ?? null, setItem: (k,v) => store.set(k,String(v)), removeItem: k => store.delete(k) });
  let s = g.state;
  s.started = true; s.region = 'US'; g.WORLD.ensure(s).seed = 'saved-collision-' + mode; g.CLOCK.start(s);
  s.weekLoaded = [0,1,2,3,4,5,6,7];
  s.queue = s.queue.filter(e => e.id === 'w0_1730_piotr');
  g.HINTS.setMode(s, mode === 'skipped' ? 'on' : mode);
  if (mode === 'skipped') { g.HINTS.guideStart(s); g.HINTS.guideEnd(s, true); }
  for (const [id, text] of [['adam','Can you tell me what happened?'],['marta','Are we still meeting?']]) {
    const line = g.TALK.add(s, { chat:id, who:'it', source:'player', day:0, min:15*60+50, at:'15:50', text, matterId:null });
    const e = g.PRESENCE.enqueue(s, id, { text, source:line.id, topic:null, claims:[], classifying:false });
    e.due = 19*60;
  }
  g.LLMHOOK.reply = (_st,id) => new Promise(resolve => stale.push({id,resolve}));
  g.PRESENCE.prime(s,'adam');
  await flush();
  assert.equal(stale.length,1,'pre-morning reply is genuinely in flight before snapshot');
  g.CLOCK.schedule(s, { id:'saved_collision_story', day:0, minute:19*60, kind:'chat', from:'adam', to:'it',
    pl:'Jutro spróbuję jeszcze raz.', en:'I will try again tomorrow.', motive:'saved morning story' });
  g.CLOCK.schedule(s, { id:'saved_collision_letter', day:0, minute:19*60, kind:'mail', from:'club', to:'it',
    subject_pl:'Plan klubu', subject_en:'Club plan', pl:'Sala jest zarezerwowana.', en:'The room is booked.' });
  s.minute = 15*60+50;
  assert.equal(g.MORNINGS.save(s), true, `${mode}: actual morning snapshot saved`);
  const old = s; s.day = 4; s.minute = 20*60; s.queue = []; s.chats.adam.length = 0;
  assert.equal(g.MORNINGS.restore(0), true, `${mode}: actual saved snapshot restored`);
  s = g.state;
  assert.notEqual(s, old);
  assert.equal(s.minute, 15*60+50);
  assert.equal(s.presence.queue.adam.source, s.chats.adam.find(m=>m.who==='it')?.id, 'queued input is restored with its original line identity');
  assert.ok(s.queue.some(e => e.id === 'saved_collision_story'));
  assert.ok(s.queue.some(e => e.id === 'saved_collision_letter'));
  stale[0].resolve({callId:'stale-pre-restore',ops:[{kind:'SAY',data:{npc:'adam',text:'This answer belongs to the old session.'}}]});
  await flush();
  assert.equal(s.chats.adam.filter(m=>m.source==='reply.model').length,0,'old in-flight callback cannot write into restored morning');
  return { g, s, store, stale };
}

test('real saved MORNINGS restores the same collision in all four hint modes', async t => {
  for (const mode of ['on','rare','off','skipped']) await t.test(mode, async () => {
    const fixture = await savedMorning(mode), { g, s } = fixture, calls = {}, delivered = [];
    g.LLMHOOK.reply = (_st,id) => new Promise(resolve => { calls[id] = resolve; });
    g.LLMHOOK.done = () => {};
    g.BUS.on('reply.delivered', e => delivered.push(e.data.chat));
    g.SESSION.advance(s, { minutes:99 });
    assert.equal(s.minute,17*60+29);
    g.SESSION.advance(s, { minutes:1 });
    const piotr=s.chats.piotr.find(m=>m.week==='w0_1730_piotr');
    assert.ok(piotr,'actual Piotr story arrived from the restored morning queue');
    assert.equal(piotr.until,19*60); piotr.seenAt={day:0,minute:17*60+30};
    const piotrMatterId='m:piotr:'+piotr.id;
    g.SESSION.advance(s, { minutes:89 });
    assert.equal(s.minute,19*60-1);
    g.PRESENCE.hold(s,'marta','online',60);
    g.PRESENCE.prime(s,'adam'); g.PRESENCE.prime(s,'marta');
    await flush(); assert.deepEqual(Object.keys(calls).sort(),['adam','marta']);
    g.SESSION.advance(s, { minutes:1 });
    assert.equal(g.HINTS.matters(s).find(x=>x.id===piotrMatterId)?.state,'open','the restored deadline is actionable at 19:00');
    assert.equal(s.mail.filter(m=>m.week==='saved_collision_letter').length,1);
    assert.ok(s.queue.some(e=>e.id==='saved_collision_story'));
    assert.deepEqual(delivered,[],'saved queued answers stay pending at the exact collision');
    g.CLOCK.deliverDue(s);
    assert.equal(s.mail.filter(m=>m.week==='saved_collision_letter').length,1,'restore and repeated delivery do not duplicate mail');
    calls.adam({callId:'saved-adam',ops:[{kind:'SAY',data:{npc:'adam',text:'I can tell you more now.'}}]});
    calls.marta({callId:'saved-marta',ops:[{kind:'SAY',data:{npc:'marta',text:'Yes, the room is booked.'}}]});
    await flush();
    for(let i=0;i<30&&(s.presence.queue.adam||s.presence.queue.marta);i++){g.SESSION.beat(s);await flush()}
    assert.equal(s.chats.adam.filter(m=>m.source==='reply.model').length,1);
    assert.equal(s.chats.marta.filter(m=>m.source==='reply.model').length,1);
    assert.deepEqual(delivered.sort(),['adam','marta']);
    assert.ok(!g.SESSION.held(s).includes('reply'));
    calls.adam({callId:'duplicate-adam',ops:[{kind:'SAY',data:{npc:'adam',text:'A duplicate must not replace this.'}}]});
    calls.marta({callId:'duplicate-marta',ops:[{kind:'SAY',data:{npc:'marta',text:'A duplicate must not replace this.'}}]});
    await flush();
    assert.equal(s.chats.adam.filter(m=>m.source==='reply.model').length,1,'duplicate saved callback cannot add another line');
    assert.equal(s.chats.marta.filter(m=>m.source==='reply.model').length,1,'duplicate saved callback cannot add another line');
    g.SESSION.advance(s,{minutes:15});
    const adam=s.chats.adam, replyAt=adam.findIndex(m=>m.source==='reply.model'),storyAt=adam.findIndex(m=>m.week==='saved_collision_story');
    assert.ok(replyAt>=0&&storyAt>replyAt,'restored story follows the complete reply turn');
    assert.equal(adam.filter(m=>m.week==='saved_collision_story').length,1);
    assert.equal(s.mail.filter(m=>m.week==='saved_collision_letter').length,1);
    assert.equal(g.HINTS.matters(s).find(x=>x.id===piotrMatterId)?.state,'lapsed');
  });
});
