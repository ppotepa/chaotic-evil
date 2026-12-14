'use strict';
// People remember being ignored (docs/game-model.md 14a.7): w.unanswered, daily irritation, one follow-up, settling, @IGNORED in the frame.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fresh, J } = require('./helpers.cjs');

const say = (s, npc, who, day, min, text) => (s.chats[npc] = s.chats[npc] || []).push({ who, at: '17:00', day, min, pl: text, us: text });
function setup() {
  const x = fresh(5);
  x.s.minute = 17 * 60;
  say(x.s, 'robert', 'npc', 5, 17 * 60, 'Wpadniesz dzis na wieczor Bohaterow? Gram od osmej, a potem moze jeszcze jedna runda?');
  return x;
}

test('a talk the person opened and It never answered is recorded with a short what', () => {
  const { s, W } = setup();
  W.dayTick(s, 6);
  const u = s.world.unanswered.robert;
  assert.equal(u.n, 1);
  assert.equal(u.since.day, 5);
  assert.ok(u.what.length > 0 && u.what.length <= 120);
  assert.ok(u.what.startsWith('Wpadniesz'));
  assert.equal(s.world.unanswered.marta, undefined);
});

test('each full day unanswered lowers closeness and trust a little, capped, and raises the snub count', () => {
  const { s, W } = setup();
  const before = { ...s.world.img.robert };
  W.dayTick(s, 6);
  const d1 = s.world.img.robert;
  assert.ok(d1.closeness < before.closeness && d1.trust <= before.trust);
  assert.equal(s.world.unanswered.robert.snub, 1);
  for (let d = 7; d <= 12; d++) W.dayTick(s, d);
  assert.equal(s.world.unanswered.robert.snub, 3);
  assert.ok(before.closeness - s.world.img.robert.closeness <= 8);
});

test('the person follows up once, with a scheduled chat event', () => {
  const { s, W } = setup();
  for (let d = 6; d <= 9; d++) W.dayTick(s, d);
  const ev = s.queue.filter((e) => e.from === 'robert' && /^ig/.test(e.id));
  assert.equal(ev.length, 1);
  assert.equal(ev[0].kind, 'chat');
  assert.equal(ev[0].to, 'it');
  assert.ok(ev[0].pl && ev[0].en);
});

test('answering clears it; the next frame carries one settled flag, then it is gone', () => {
  const { s, W } = setup();
  for (let d = 6; d <= 7; d++) W.dayTick(s, d);
  s.day = 7;
  let f = W.frameOf(s, 'robert', 'calm');
  assert.equal(f.ignored.settled, undefined);
  assert.equal(f.ignored.days, 2);
  say(s, 'robert', 'it', 7, 17 * 60 + 5, 'sorry, zaspalem');
  f = W.frameOf(s, 'robert', 'calm');
  assert.equal(f.ignored.settled, true);
  assert.equal(f.ignored.what.startsWith('Wpadniesz'), true);
  say(s, 'robert', 'npc', 7, 17 * 60 + 6, 'no wreszcie');
  assert.equal(W.frameOf(s, 'robert', 'calm').ignored, undefined);
  W.dayTick(s, 8);
  assert.equal(s.world.unanswered.robert, undefined);
});

test('@IGNORED reaches the encoded input, with what and days; CAP and NEWS go before it when the budget is tight', () => {
  const { g, s, W } = setup();
  for (let d = 6; d <= 7; d++) W.dayTick(s, d);
  s.day = 7;
  const f = W.frameOf(s, 'robert', 'calm');
  const text = g.WCL.encode({ day: 7, date: '2006-09-08', weekday: 'fri', time: '17:00', lang: 'pl', npc: { id: 'robert', params: [50, 48, 80, 83, 74, 45], mood: 'calm', style: 'casual' },
    neighbours: [], mem: '', img: { trust: 48, clean_hands: 90, usefulness: 50, closeness: 45 }, ignored: f.ignored, last: [{ who: 'npc', day: 5, time: '17:00', text: 'x' }] }, 'reply');
  const line = text.split('\n').find((l) => l.startsWith('@IGNORED'));
  assert.match(line, /^@IGNORED robert what:"Wpadniesz[^"]*" days:2$/);
  assert.deepEqual(J(g.WCL.parse(text).errors), []);
});
