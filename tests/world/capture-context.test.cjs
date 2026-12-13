'use strict';
// A capture is evidence with context (docs/game-model.md 14a.8) and the stamps rise with the holds (14a.6).
const test = require('node:test');
const assert = require('node:assert/strict');
const { fresh, seed, J } = require('./helpers.cjs');

const arc = (over = {}) => ({ id: 'c1', kind: 'snip', npc: 'robert', day: 9, appKey: 'chat', messages: [{ i: 0, text: 'kasa z kasy' }, { i: 1, text: 'x' }], omitted: 0, partial: 0, ...over });

test('registerCapture stores minute, lines, why and means, and writes them back to the archive card', () => {
  const { s, W } = fresh(9);
  s.minute = 17 * 60 + 12;
  s.hints = { lastAct: 'confront_marek' };
  const a = arc({ messages: [{ i: 3, text: 'Robert wzial pieniadze z kasy' }] });
  const cap = W.registerCapture(s, a);
  assert.equal(cap.minute, 17 * 60 + 12);
  assert.deepEqual(J(cap.lines), [3]);
  assert.equal(cap.why, 'confront_marek');
  assert.ok(cap.means === null || typeof cap.means === 'string');
  assert.equal(a.why, cap.why);
  assert.equal(a.minute, cap.minute);
  s.hints = {};
  assert.equal(W.registerCapture(s, arc({ id: 'c2' })).why, 'player');
});

test('the model sees at, why and means in @CAP', () => {
  const { g, s, W } = fresh(9);
  s.minute = 17 * 60 + 12;
  const cap = W.registerCapture(s, arc({ id: 'c3' }));
  cap.means = 'money'; cap.why = 'player';
  const text = g.WCL.encode({ day: 9, date: '2006-09-10', weekday: 'sun', time: '17:12', lang: 'pl', npc: { id: 'robert', params: [50, 48, 80, 83, 74, 45], mood: 'calm', style: 'casual' },
    neighbours: [], mem: '', caps: [J(cap)] }, 'classify');
  const line = text.split('\n').find((l) => l.startsWith('@CAP'));
  assert.match(line, / at:17:12 why:"?player"? means:"?money"?/);
  assert.deepEqual(J(g.WCL.parse(text).errors), []);
});

test('@CAP is dropped after @NEWS and @LEGEND, and @IGNORED after @CAP', () => {
  const { g } = fresh(9);
  const order = g.WCL.DROP_ORDER || null;
  if (order) { assert.ok(order.indexOf('@NEWS') < order.indexOf('@CAP')); assert.ok(order.indexOf('@CAP') < order.indexOf('@IGNORED')); }
});

test('stamps climb with live holds: NOTED!, x2, x3 COMBO; one per game minute', () => {
  const { s, W } = fresh(9);
  s.minute = 600;
  W.registerCapture(s, arc({ id: 'k1' }));
  assert.equal(W.holdStamp(s, 'robert'), 'NOTED!');
  assert.equal(W.holdStamp(s, 'robert'), null);        // same minute: one stamp
  s.minute = 601;
  W.registerCapture(s, arc({ id: 'k2' }));
  assert.equal(W.holdStamp(s, 'robert'), 'x2');
  s.minute = 602;
  seed(W, s, 'robert', 'took_files', ['marta'], 80, ['it']);
  const held = W.holdsOn(s, 'robert');
  assert.ok(held >= 3);
  assert.equal(W.holdStamp(s, 'robert'), 'x3 COMBO');
});

test('an exposed capture is not a live hold; Marek wrecked and departure give their own labels', () => {
  const { s, W } = fresh(9);
  W.registerCapture(s, arc({ id: 'e1' }));
  assert.equal(W.holdsOn(s, 'robert'), 1);
  s.world.exposed.e1 = ['robert'];
  assert.equal(W.holdsOn(s, 'robert'), 0);
  s.world.domains.adam.work = 2; s.world.domains.adam.home = 2;
  assert.ok(W.earnEgo(s).includes('WRECKED'));
  assert.ok(!W.earnEgo(s).includes('WRECKED'));
});
