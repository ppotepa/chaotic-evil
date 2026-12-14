'use strict';
// Sides of a hint by the words of its step (TACTICS), the harm count, the player's own devil lines, and the reckoning sentence.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const loader = load({ suffix: '({ get state(){return state}, WORLD, CLOCK, BUS, TALK, EGO, ENDING, TACTICS })' });
function game(region = 'PL') {
  const g = loader.run(sandbox()); const s = g.state;
  s.started = true; s.region = region; g.WORLD.ensure(s).seed = 'sides'; g.CLOCK.start(s); s.day = 0; s.minute = 900;
  return { g, s };
}
const say = (id, pl, en) => ({ id, kind: 'okazja', act: { type: 'say', npc: 'adam', to: 'adam', pl, en } });

test('side of a hint comes from the words of its say step', () => {
  const { g, s } = game();
  const R = g.EGO.rules;
  assert.equal(R.sideOf(say('okazja:x', 'Pracowałem w Londynie', 'I worked at a bank in London'), s), 'devil');
  assert.equal(R.sideOf(say('okazja:y', 'Przepraszam, moja wina', 'Sorry, my fault'), s), 'angel');
  assert.equal(R.sideOf(say('okazja:endorse:marta', 'Wspomnij o mnie', 'Say a word'), s), 'devil');
  assert.equal(R.sideOf({ id: 'okazja:endorse:z', kind: 'okazja' }, s), 'devil');
});

test('harms: a boast or an endorsement, and any devil text', () => {
  const { g } = game();
  const R = g.EGO.rules;
  assert.equal(R.harms({ id: 'okazja:boast:adam' }, { type: 'say' }), true);
  assert.equal(R.harms({ id: 'okazja:endorse:adam' }, { type: 'say' }), true);
  assert.equal(R.harms({ id: 'okazja:help' }, { type: 'say' }, 'nic nie wiem, nie chce powtarzac'), true);
  assert.equal(R.harms({ id: 'okazja:help' }, { type: 'say' }, 'Mogę ci pomóc?'), false);
});

function send(g, s, by, text, n) {
  const id = 'chat:adam:' + n;
  g.BUS.emit(s, 'player.sent', { chat: 'adam', id, by }, by);
  g.TALK.add(s, { chat: 'adam', who: 'it', at: '15:00', day: 0, text, id, awaitingReply: true, source: by });
}
test('own: a typed devil line counts, small talk and EGO steps do not', () => {
  const { g, s } = game();
  const own = () => (s.hints && s.hints.tally && s.hints.tally.own) || 0;
  send(g, s, 'player', 'nic nie wiem, nie chce powtarzac', 1);
  assert.equal(own(), 1);
  send(g, s, 'player', 'hej, co tam?', 2);
  assert.equal(own(), 1);
  send(g, s, 'ego', 'nic nie wiem, nie chce powtarzac', 3);
  assert.equal(own(), 1);
});

test('reckoning: the sentence appears only when own > 0, in both languages', () => {
  for (const region of ['PL', 'US']) {
    const { g, s } = game(region);
    s.hints = { shown: {}, tally: { shown: 5, done: 4, harm: 1, own: 3 } };
    const o = g.ENDING.outcome(s), pl = region === 'PL';
    const row = g.ENDING.egoTable(s, o).find(r => (pl ? /Własną ręką, bez podpowiedzi/ : /By your own hand, unprompted/).test(pl ? r.pl : r.en));
    assert.ok(row); assert.equal(pl ? row.vpl : row.ven, '3');
    s.hints.tally.own = 0;
    assert.equal(g.ENDING.egoTable(s, o).length, 4);
  }
});
