'use strict';
// @OPEN say:"<line>": the bank line an opener replaces, so the model voices that news and invents none.
const test = require('node:test');
const assert = require('node:assert/strict');
const WCL = require('../../prototype/js/game/wcl/wcl.js');

const view = (open) => ({
  day: 3, date: '2006-09-04', weekday: 'mon', time: '18:17', lang: 'en',
  npc: { id: 'ewa', params: [50, 48, 80, 83, 74, 45], mood: 'calm', style: 'casual' },
  neighbours: [], img: { trust: 48, clean_hands: 90, usefulness: 50, closeness: 45 }, mem: '',
  chan: { channel: 'chat', late: 2, unread: 0 }, open, last: []
});
const openLine = (text) => text.split('\n').find((l) => l.startsWith('@OPEN '));

test('@OPEN writes say: after why:, encoded as a string and parsed back', () => {
  const text = WCL.encode(view({ by: 'ewa', why: 'ewa trusts It', say: 'they are painting the "hall" corridor', day: 3, time: '18:10' }), 'reply');
  assert.equal(openLine(text), '@OPEN by:ewa why:"ewa trusts It" say:"they are painting the \\"hall\\" corridor" day:3 18:10');
  assert.deepEqual(WCL.parse(text).errors, []);
});

test('@OPEN say: is cut to 220 characters and left out when empty', () => {
  const long = openLine(WCL.encode(view({ by: 'ewa', why: 'x', say: 'y'.repeat(400), day: 3, time: '18:10' }), 'reply'));
  assert.ok(long.includes(' say:"' + 'y'.repeat(220) + '" day:'));
  for (const say of [undefined, null, '  ']) assert.equal(openLine(WCL.encode(view({ by: 'ewa', why: 'x', say, day: 3, time: '18:10' }), 'reply')), '@OPEN by:ewa why:"x" day:3 18:10');
});
