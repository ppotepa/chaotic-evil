'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./helpers/load-game.cjs');

const campaign = load({ suffix: '({state, DaySummary, WORLD, HINTS})' });
function game(region = 'PL') {
  const g = campaign.run({ localStorage: { getItem: () => null, setItem() {} }, tutorialDid() {} });
  g.state.region = region; g.state.started = true; g.state.day = 4;
  g.WORLD.ensure(g.state);
  return g;
}

test('day summary: an empty day is a quiet one', () => {
  const g = game();
  // the first line says it; whatever follows is the voice of the hints (tomorrow, the lesson), never a claim about the day
  const pl = [...g.DaySummary.lines(g.state, 3)], en = [...game('US').DaySummary.lines(g.state, 3)];
  assert.equal(pl[0], 'Spokojny dzień.'); assert.equal(en[0], 'A quiet day.');
  assert.ok(!pl.concat(en).some(l => /zepsułem|spoil/.test(l)));
});

test('day summary: messages, screenshots and mail are told in words, without digits', () => {
  const g = game('US'), s = g.state;
  s.chats.marta = [{ who: 'it', day: 3, text: 'a' }, { who: 'it', day: 3, text: 'b' }, { who: 'it', day: 2, text: 'old' }];
  s.archives.push({ kind: 'snip', day: 3 });
  s.mail.push({ folder: 'sent', day: 3, toId: 'marta' });
  const out = [...g.DaySummary.lines(s, 3)];
  assert.ok(out.some(l => /twice/.test(l)), out.join('|'));
  assert.ok(out.some(l => /capture/.test(l)));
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
  const t = g.HINTS.tomorrow(s);
  if (t) assert.ok(out.some(l => /^Tomorrow: /.test(l)), 'the Jutro line is the hints\' tomorrow, when there is one');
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

test('day summary: the lesson lines appear once, in the game language, with a single "Jutro:" line', () => {
  for (const [region, today, tomorrow, other] of [['PL', /^Dziś: /, /^Jutro: /, /^(Today|Tomorrow): /], ['US', /^Today: /, /^Tomorrow: /, /^(Dziś|Jutro): /]]) {
    const g = game(region), s = g.state;
    s.chats.marta = [{ who: 'it', day: 3, text: 'a' }];
    const l = g.HINTS.lessonLine(s);
    assert.ok(tomorrow.test(l.tomorrow) && today.test(l.today), JSON.stringify(l));
    const out = [...g.DaySummary.lines(s, 3)];
    assert.equal(out.filter(x => today.test(x)).length, 1, out.join('|'));
    assert.equal(out.filter(x => tomorrow.test(x)).length, 1, out.join('|'));
    assert.ok(!out.some(x => other.test(x)), out.join('|'));
    assert.equal(new Set(out).size, out.length, 'no line twice');
    assert.ok(out.find(x => tomorrow.test(x)).includes(l.tomorrow.replace(tomorrow, '')), 'the next lesson is on the Jutro line');
    assert.ok(out.includes(l.today));
  }
});
