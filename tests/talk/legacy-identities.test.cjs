'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { sandbox } = require('../helpers/game.cjs');
const loader = require('../helpers/load-game.cjs').load({ suffix: '({ get state(){return state}, EGO, WORLD, CLOCK, TALK })' });

const question = () => ({ who: 'npc', source: 'week', day: 0, min: 960, at: '16:00', seenAt: { day: 0, minute: 960 },
  pl: 'Co zrobisz?', us: 'What will you do?' });
function addEarlier(g, s) {
  return g.TALK.add(s, { chat: 'adam', who: 'npc', source: 'week', day: 0, min: 959, at: '15:59',
    text: 'Wiadomość chronologicznie wcześniejsza.', sort: true });
}
function matter(g, s) { return g.EGO.matters.all(s).find(x => x.who === 'adam' && x.kind !== 'promise'); }
function game() {
  const g = loader.run(sandbox()), s = g.state;
  s.started = true; s.day = 0; s.minute = 960; s.region = 'EN';
  g.WORLD.ensure(s); g.CLOCK.start(s);
  for (const id of Object.keys(s.chats)) s.chats[id].length = 0;
  return { g, s };
}

test('sorted insertion preserves positional legacy identity for deferred and filed matters, including index zero', () => {
  for (const action of ['defer', 'file']) {
    const { g, s } = game();
    s.day = 0; s.minute = 960; s.chats.adam = [question()];
    const id = 'm:adam:0';
    assert.equal(g.EGO.matters[action](s, id), true);
    addEarlier(g, s);
    const row = matter(g, s);
    assert.equal(row?.id, id, action + ': original matter id must survive insertion');
    if (action === 'defer') assert.equal(row.deferred, true);
    else assert.equal(row.filed, true);
  }
});

test('sorted insertion preserves a saved matterId link to a legacy question at index zero', () => {
  const { g, s } = game();
  s.day = 0; s.minute = 961;
  const q = question();
  s.chats.adam = [q, { who: 'it', source: 'player', day: 0, min: 961, at: '16:01', seenAt: { day: 0, minute: 961 },
    matterId: 'm:adam:0', text: 'I will take care of it.' }];
  addEarlier(g, s);
  const row = matter(g, s);
  assert.equal(row?.id, 'm:adam:0');
  assert.equal(row?.state, 'done');
});
