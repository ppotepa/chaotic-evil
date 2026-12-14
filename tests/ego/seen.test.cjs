'use strict';
// EGO knows only what was seen, offers "read" first, remembers what it sent, waits for the answer, and keeps a lesson on offer until it is taken
// (docs/game-model.md 14b items 11-14).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const loader = load({ suffix: '({ get state(){return state}, BUS, TALK, WORLD, HINTS, CLOCK, SESSION, PRESENCE, OS, EGO })' });
function newGame({ seed = 'seen-test', day = 0, minute = 900 } = {}) {
  const g = loader.run(sandbox());
  const s = g.state; s.started = true; s.region = 'PL';
  g.WORLD.ensure(s).seed = seed; g.CLOCK.start(s); s.day = day; s.minute = minute;
  return { g, s };
}

const readAll = s => { for (const list of Object.values(s.chats)) for (const m of list) if (m.seenAt === null) m.seenAt = { day: s.day, minute: s.minute }; };
const weekLine = (g, s, chat, week, pl, en) => g.TALK.add(s, { chat, who: 'npc', at: '19:45', day: s.day, pair: [pl, en], source: 'week', week });

test('a premise that is an unseen line is no premise: the capture waits for the line to be read, and the offer meanwhile is "read"', async () => {
  const { g, s } = newGame({ minute: 20 * 60 });
  readAll(s);
  weekLine(g, s, 'adam', 'w0_1945_adam', 'mam jeszcze troche plikow z firmy', 'i still have some files');
  assert.equal(g.HINTS.next(s, {}).id.startsWith('czytaj:adam'), true);
  assert.equal(g.HINTS.next(s, {}).act.type, 'read');
  const h = g.HINTS.next(s, {});
  g.HINTS.mark(s, h);
  assert.equal(await g.HINTS.perform(s, h), true, '"Zrób to" opens the chat and the dwell passes');
  assert.equal(g.TALK.unseen(s, 'adam').length, 0);
  s.minute += 30;
  assert.equal(g.HINTS.next(s, {}).id, 'okazja:capture', 'after line.seen the rules run again');
});

test('the runner never types into a chat whose lines from the person are unseen', async () => {
  const { g, s } = newGame({ minute: 20 * 60 });
  readAll(s);
  const sent = [];
  g.BUS.on('player.sent', (e, st) => sent.push(st.chats[e.data.chat].filter(m => m.who === 'npc' && m.seenAt === null).length));
  weekLine(g, s, 'ania', 'x_ania', 'hej', 'hey');
  assert.equal(await g.HINTS.perform(s, { id: 't:say', act: { type: 'say', npc: 'ania', to: 'ania', pl: 'cześć, co słychać?', en: 'hi, how are you?' } }), true);
  assert.deepEqual(sent, [0], 'the runner read the line first');
});

test('a text already sent to a person is not offered to them again, and one subject goes to one person once a day', async () => {
  const { g, s } = newGame({ day: 2, minute: 17 * 60 });
  readAll(s);
  const asks = g.EGO.T.ASKS.robert;
  assert.ok(asks.length >= 3);
  for (const [pl] of asks.slice(0, 2)) s.chats.robert.push({ who: 'it', at: '16:00', day: 1, text: pl });
  const act = g.EGO.rules.fresh(s, { type: 'say', npc: 'robert', to: 'robert', pl: asks[0][0], en: asks[0][1], alts: asks, subject: 'ask' });
  assert.equal(act.pl, asks[2][0]);
  s.chats.robert.push({ who: 'it', at: '16:30', day: 1, text: asks[2][0] });
  assert.equal(g.EGO.rules.fresh(s, { type: 'say', npc: 'robert', to: 'robert', pl: asks[0][0], en: asks[0][1], alts: asks, subject: 'ask' }), null, 'every variant was sent');
  g.EGO.rules.noteSaid(s, 'tomek', 'ask');
  assert.equal(g.EGO.rules.fresh(s, { type: 'say', npc: 'tomek', to: 'tomek', pl: 'a', en: 'b', subject: 'ask' }), null, 'the same subject twice in a day');
  s.day = 3;
  assert.ok(g.EGO.rules.fresh(s, { type: 'say', npc: 'tomek', to: 'tomek', pl: 'a', en: 'b', subject: 'ask' }));
});

test('every kind of line has at least three variants, per person or per kind', () => {
  const T = g => g.EGO.T;
  const { g } = newGame();
  for (const id of Object.keys(T(g).ASKS)) assert.ok(T(g).ASKS[id].length >= 3, 'ask ' + id);
  for (const k of ['COMFORTS', 'EVES', 'HELPS', 'EXITS', 'HEARDS', 'CHECKS', 'REMINDS']) assert.ok(T(g)[k].length >= 3, k);
  for (const b of T(g).BRIDGES) assert.ok(1 + b.alts.length >= 3, 'bridge ' + b.id);
  assert.ok(T(g).endorseLines('Marcie', 'Marta').length >= 3);
});

test('EGO waits for the answer: no offer for the person until the reply was seen, then one sentence on whether it landed', async () => {
  const { g, s } = newGame({ minute: 20 * 60 });
  readAll(s);
  g.PRESENCE.hold(s, 'ania', 'online', 120);
  const h = { id: 'okazja:boast:ania', kind: 'okazja', who: 'ania', act: { type: 'say', npc: 'ania', to: 'ania', pl: 'robiłem kiedyś okładki płyt dla wydawnictwa', en: 'i did record covers once', subject: 'boast' } };
  assert.equal(await g.EGO.runner.perform(s, h), true);
  const offersFor = () => { const x = g.HINTS.next(s, { force: true }); return x; };
  for (let i = 0; i < 60; i++) { const x = g.HINTS.next(s, { force: true }); if (x && x.who === 'ania' && x.kind !== 'zegar') assert.ok(false, 'an offer for ania before her answer: ' + x.id); g.SESSION.advance(s, { beats: 3 }); await Promise.resolve(); if (s.chats.ania.some(m => m.who === 'npc' && /^reply/.test(m.source))) break; }
  assert.ok(s.chats.ania.some(m => m.who === 'npc' && /^reply/.test(m.source)), 'her reply arrived');
  const x = offersFor();
  assert.match(x.id, /^czytaj:ania/, 'the reply is not seen yet: the offer is to read it');
  assert.equal(await g.HINTS.perform(s, x), true);
  const j = g.HINTS.next(s, { force: true });
  assert.match(j.id, /^ocena:ania/, 'one short sentence on whether it landed');
  assert.ok(!j.act, 'a sentence, not a step');
  g.HINTS.mark(s, j);
  const after = g.HINTS.next(s, { force: true });
  assert.ok(!after || !/^ocena:/.test(after.id));
  assert.equal(s.hints.wait.ania, undefined, 'the person is free for the next offer');
});

test('a lesson of the day stays on offer until taken; the meeting lesson goes first from 17:30', async () => {
  const { g, s } = newGame();
  g.SESSION.advanceTo(s,2);
  while(s.minute<17*60)g.CLOCK.tick(s);
  assert.ok(s.mail.some(m=>m.week==='w2_1700_club_club_dues'));
  readAll(s);
  s.hints = { shown: {} };
  const h = g.HINTS.next(s, {});
  assert.ok(h);
  g.HINTS.mark(s, h);
  // dismissed (a lesson is marked shown, not taken): it comes back later the same day
  s.minute += 100; delete s.hints.last;
  const again = [];
  for (let i = 0; i < 8; i++) { const x = g.HINTS.next(s, {}); if (x && x.lesson) again.push(x.lesson); if (x) g.HINTS.mark(s, x); s.minute += 25; delete s.hints.last; if (s.minute > 1480) break; }
  assert.ok(again.length >= 1, 'a lesson not taken is offered again');
  assert.equal(s.hints.lessons && s.hints.lessons[again[0]], undefined, 'shown is not taken');
  const m = newGame({ day: 7, minute: 17 * 60 + 29 });
  readAll(m.s);
  assert.notEqual((m.g.HINTS.next(m.s, {}) || {}).id, 'lekcja:meeting', 'not before 17:30');
  m.s.minute += 1; m.s.hints = { last: m.s.day * 1440 + m.s.minute - 1 };   // the cooldown is on: the meeting lesson still goes first
  assert.equal(m.g.HINTS.next(m.s, {}).id, 'lekcja:meeting');
});
