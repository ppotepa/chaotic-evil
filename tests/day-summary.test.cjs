'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./helpers/load-game.cjs');

const campaign = load({ suffix: '({state, DaySummary, WORLD})' });
function game(region = 'PL') {
  const g = campaign.run({ localStorage: { getItem: () => null, setItem() {} }, tutorialDid() {} });
  g.state.region = region; g.state.started = true; g.state.day = 4;
  g.WORLD.ensure(g.state);
  return g;
}

test('day summary: an empty day is a quiet one', () => {
  const g = game();
  assert.deepEqual([...g.DaySummary.lines(g.state, 3)], ['Spokojny dzień.']);
  assert.deepEqual([...game('US').DaySummary.lines(g.state, 3)], ['A quiet day.']);
});

test('day summary: messages, screenshots and mail are told in words, without digits', () => {
  const g = game('US'), s = g.state;
  s.chats.marta = [{ who: 'it', day: 3, text: 'a' }, { who: 'it', day: 3, text: 'b' }, { who: 'it', day: 2, text: 'old' }];
  s.archives.push({ kind: 'snip', day: 3 });
  s.mail.push({ folder: 'sent', day: 3, toId: 'marta' });
  const out = [...g.DaySummary.lines(s, 3)];
  assert.ok(out.some(l => /twice/.test(l)), out.join('|'));
  assert.ok(out.some(l => /screenshot/.test(l)));
  assert.ok(out.some(l => /letters/.test(l)));
  assert.ok(!out.some(l => /\d/.test(l)));
  assert.ok(!out.includes('A quiet day.'));
});

test('day summary: gains and losses from the world log, and the Jutro line from HINTS', () => {
  const g = game('US'), s = g.state;
  s.world.log.push({ type: 'claim', from: 'it', subject: 'adam', day: 3 }, { type: 'life', npc: 'adam', domain: 'work', stage: 1, day: 3 }, { type: 'alarm', npc: 'marta', day: 3 }, { type: 'end', npc: 'marta', day: 3 });
  const out = [...g.DaySummary.lines(s, 3)];
  assert.ok(out.some(l => /^Gains: /.test(l)), out.join('|'));
  assert.ok(out.some(l => /^Losses: /.test(l)));
  assert.ok(!out.some(l => /\d/.test(l)));
  assert.ok(!out.some(l => /^Tomorrow/.test(l)));
  const h = load({ suffix: '({state, DaySummary, WORLD})' }).run({ localStorage: { getItem: () => null, setItem() {} }, tutorialDid() {}, HINTS: { tomorrow: () => 'call Marta early' } });
  h.state.region = 'US'; h.state.started = true; h.state.day = 4; h.WORLD.ensure(h.state);
  assert.equal([...h.DaySummary.lines(h.state, 3)].at(-1), 'Tomorrow: call Marta early');
});

test('day summary: losses and gains are plain sentences, no jargon or raw ids (PL and EN)', () => {
  for (const region of ['PL', 'US']) {
    const g = game(region), s = g.state, w = s.world;
    w.log = [];
    for (const type of ['alarm', 'traced', 'exposed', 'life', 'give', 'reversal', 'defend', 'departure'])
      w.log.push({ type, day: 3, npc: 'ewa' });
    w.log.push({ type: 'legend_clash', day: 3, a: 'ewa', b: 'adam' }, { type: 'claim', from: 'it', subject: 'adam', day: 3 }, { type: 'life', npc: 'adam', day: 3 });
    const text = [...g.DaySummary.lines(s, 3)].join('\n');
    assert.ok(text.length > 20);
    assert.ok(!/podejrzliwo|suspicion|trust:|closeness|it_boasts|_|\bewa\b|\badam\b|undefined|\[object/.test(text), text);
    assert.ok(!/\d/.test(text), text);
  }
});
