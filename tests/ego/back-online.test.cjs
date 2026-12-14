'use strict';
// The clock line ties people's hours to EGO's matters: a person with an open matter is online now, or comes later today.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loader } = require('../replies/helpers.cjs');
const { sandbox } = require('../helpers/game.cjs');

function game(minute) {
  const g = loader.run(sandbox()), s = g.state;
  s.started = true; s.region = 'PL'; g.WORLD.ensure(s).seed = 'back'; g.CLOCK.start(s);
  s.day = 1; s.minute = minute;
  for (const id of Object.keys(s.chats)) s.chats[id].length = 0;
  return { g, s };
}
const ask = (s, npc, { min = s.minute, at = '16:00' } = {}) => s.chats[npc].push({ who: 'npc', day: s.day, min, at, pl: 'co u ciebie?', us: 'what is up?', id: 'b' + npc, source: 'week', seenAt: { day: s.day, minute: min } });
const clock = (g, s) => g.EGO.O.clock(s);

test('a person online with an open matter: the first line, with a step that opens the chat', () => {
  const { g, s } = game(22 * 60 + 10);
  ask(s, 'jacek');
  assert.equal(g.PRESENCE.status(s, 'jacek'), 'online');
  const h = clock(g, s).find(x => x.id === 'zegar:matter:jacek');
  assert.ok(h); assert.equal(h.kind, 'zegar'); assert.equal(h.side, 'angel');
  assert.equal(h.step.type, 'open'); assert.equal(h.step.who, 'jacek');
});

test('a fresh incoming line overrides the routine while a line from 21 minutes ago does not', () => {
  const { g, s } = game(16 * 60);
  ask(s, 'jacek');
  assert.equal(g.PRESENCE.status(s, 'jacek'), 'online');

  s.chats.jacek.length = 0;
  ask(s, 'jacek', { min: s.minute - 21, at: '15:39' });
  assert.equal(g.PRESENCE.status(s, 'jacek'), 'offline');
  const h = clock(g, s).find(x => x.id === 'zegar:later:jacek');
  assert.ok(h, JSON.stringify(clock(g, s).map(x => x.id)));
  assert.match(h.pl, /22:00/); assert.match(h.en, /22:00/);
});

test('a person who comes later today: the second line with the hour, once a day', () => {
  const { g, s } = game(16 * 60);
  ask(s, 'jacek', { min: s.minute - 21, at: '15:39' });
  const first = g.EGO.O.clock(s);
  const h = first.find(x => x.id === 'zegar:later:jacek');
  assert.ok(h, JSON.stringify(first.map(x => x.id))); assert.match(h.pl, /22:00/); assert.match(h.en, /22:00/);
  assert.equal(first.length, 1);
  g.HINTS.mark(s, h);
  assert.ok(!clock(g, s).some(x => /^zegar:later:/.test(x.id)), 'not twice a day');
});

test('no open matter: neither line', () => {
  for (const m of [16 * 60, 22 * 60 + 10]) {
    const { g, s } = game(m);
    assert.ok(!clock(g, s).some(x => /^zegar:(matter|later):/.test(x.id)));
  }
});
