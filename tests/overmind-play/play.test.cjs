'use strict';
// The Overmind in play (prototype/js/overmind-play.js, docs/game-model.md 10): the town's agenda acts each game hour.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');

const game = load({ suffix: `
  refreshAll=save; renderApp=refreshIcons=()=>{};
  ({get state(){return state}, CLOCK, WORLD, PIPE, ENDING, LLMHOOK, OVERMIND_PLAY})
` });
const ACTS = ['gossip', 'verify', 'warn', 'write_it', 'status', 'pressure', 'brag'];
const KINDS = ['help', 'confront', 'question', 'news', 'small', 'proof'];
const HEAVY = 'Marek ukradl pliki z firmy, to zlodziej';

function play(seed = 'play-test') {
  const g = game.run({ localStorage: { getItem: () => null, setItem() {} }, tutorialDid() {} });
  const st = g.state;
  st.started = true;
  g.WORLD.ensure(st).seed = seed;
  g.CLOCK.start(st);
  return g;
}
const agenda = st => st.world.log.filter(e => e.type === 'agenda');
// A week: `plan(day)` lists [to, text] that It says at the start of each day, then the day is stepped (or slept) to its end.
function week(g, plan = () => [], how = 'sleep') {
  const st = g.state;
  for (let guard = 0; !st.over && guard < 40; guard++) {
    for (const [to, text] of plan(st.day)) g.PIPE.turn(st, 'classify', to, text, { offline: true, channel: 'chat' });
    const d = st.day;
    if (how === 'sleep') g.CLOCK.sleep(st);
    else while (!st.over && st.day === d) g.CLOCK.tick(st);
  }
  return st;
}
const heavy = d => (d <= 4 ? ['tomek', 'robert', 'ania', 'kasia'].map(to => [to, HEAVY]) : []);
const spam = d => (d <= 3 ? ['tomek', 'marta', 'robert', 'kasia', 'ania', 'piotr', 'ewa', 'jacek'].map(to => [to, HEAVY]) : []);

test('the hour hook is installed and fires on every hour of play and of the night', () => {
  const g = play();
  assert.equal(g.CLOCK.onHour, g.OVERMIND_PLAY.hour);
  const hours = [];
  const real = g.CLOCK.onHour;
  g.CLOCK.onHour = (st, h) => { hours.push(st.day + ':' + h); return real(st, h); };
  g.CLOCK.wait(g.state, 120);
  g.CLOCK.sleep(g.state);
  const day0 = hours.filter(x => x.startsWith('0:')).map(x => +x.slice(2)), day1 = hours.filter(x => x.startsWith('1:')).map(x => +x.slice(2));
  assert.deepEqual(day0, [16, 17, 18, 19, 20, 21, 22, 23, 0, 1]);
  assert.deepEqual(day1, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
});

test('acts are bounded: at most two an hour, one write to It an hour, six writes a day', () => {
  for (const plan of [() => [], heavy, spam]) {
    const st = week(play(), plan), by = {}, writes = {}, perHour = {};
    for (const e of agenda(st)) {
      const k = e.day + ':' + e.minute;
      by[k] = (by[k] || 0) + 1;
      if (e.act === 'write_it') { writes[e.day] = (writes[e.day] || 0) + 1; perHour[k] = (perHour[k] || 0) + 1; }
    }
    assert.ok(Object.values(by).every(n => n <= 2), JSON.stringify(by));
    assert.ok(Object.values(perHour).every(n => n <= 1));
    assert.ok(Object.values(writes).every(n => n <= 6), JSON.stringify(writes));
    assert.ok(agenda(st).length > 0, 'the town acted');
  }
});

test('agenda log entries are well formed; writes are delivered chats that carry their motive', () => {
  const st = week(play(), spam);
  for (const e of agenda(st)) {
    assert.equal(typeof e.npc, 'string');
    assert.ok(ACTS.includes(e.act), e.act);
    assert.ok(e.target === null || typeof e.target === 'string');
    assert.ok(typeof e.motive === 'string' && e.motive.length > 0);
    assert.ok(Number.isInteger(e.day) && Number.isInteger(e.minute) && e.minute % 60 === 0);
    if (e.act === 'write_it') {
      assert.ok(KINDS.includes(e.kind), e.kind);
      assert.equal(e.target, 'it');
      assert.ok(st.contacts[e.npc] && !st.contacts[e.npc].stranger, 'only contacts write');
      const shown = (st.chats[e.npc] || []).find(m => m.week === e.id);
      assert.ok(shown, 'the chat reached It: ' + e.id);
      assert.ok(e.minute >= 15 * 60 && e.minute <= 25 * 60, 'writes only in the live window');
    }
  }
});

test('gossip only passes on what It planted, never a new claim', () => {
  const quiet = week(play());
  assert.equal(quiet.world.beliefs.length, 0, 'a passive week plants nothing');
  assert.equal(agenda(quiet).filter(e => e.act === 'gossip').length, 0);
  const st = week(play(), heavy), gossip = agenda(st).filter(e => e.act === 'gossip');
  assert.ok(gossip.length > 0);
  for (const e of gossip) {
    const hop = st.world.log.find(x => x.type === 'spread' && x.day === e.day && x.from === e.npc && x.to === e.target && x.subject === e.subject);
    assert.ok(hop, 'a real hop of the engine');
  }
  for (const b of st.world.beliefs) assert.ok(b.via.includes('it'), 'every belief traces back to It');
});

test('a suspicious person warns or verifies within a day', () => {
  const g = play('warn-seed'), st = g.state, w = g.WORLD.ensure(st);
  for (const to of ['tomek', 'robert']) g.PIPE.turn(st, 'classify', to, HEAVY, { offline: true, channel: 'chat' });
  w.suspect.robert = 4;
  week(g, () => [], 'step');
  const acts = agenda(st).filter(e => e.npc === 'robert' && (e.act === 'warn' || e.act === 'verify') && e.day <= 1);
  assert.ok(acts.length >= 1, JSON.stringify(agenda(st).filter(e => e.npc === 'robert').slice(0, 5)));
  const warn = acts.find(e => e.act === 'warn');
  if (warn) assert.ok(w.suspect[warn.target] >= 1, 'the warned person grew wary');
});

test('a trusting person brings It news; a passive week still ends as the shadow with no fall', () => {
  // trust is read at the moment of writing (a quiet week lets it drift afterwards)
  const g = play(), st = g.state, seenNews = new Map();
  for (let guard = 0; !st.over && guard < 40; guard++) {
    const d = st.day;
    while (!st.over && st.day === d) {
      g.CLOCK.tick(st);
      for (const e of agenda(st)) if (e.act === 'write_it' && e.kind === 'news' && !seenNews.has(e.id)) seenNews.set(e.id, st.world.img[e.npc].trust);
    }
  }
  assert.ok(seenNews.size >= 1);
  assert.ok([...seenNews.values()].every(t => t >= 65), JSON.stringify([...seenNews]));
  assert.equal(st.over, true);
  assert.equal(st.ending.id ?? st.ending, 'cien');
  assert.equal(g.ENDING.outcome(st).marek.fell, false);
  assert.ok(Object.values(st.world.suspect).every(v => v === 0), 'nobody grew wary of a passive It');
});

test('the fallen Marek asks It for help after his fall', () => {
  const g = play(), st = g.state;
  week(g, heavy);
  const help = agenda(st).filter(e => e.act === 'write_it' && e.kind === 'help' && e.npc === 'adam');
  assert.ok(help.length >= 1);
  const first = st.world.log.findIndex(e => e.type === 'agenda' && e.kind === 'help');
  const before = st.world.log.slice(0, first).filter(e => e.type === 'life' && e.npc === 'adam');
  assert.ok(before.some(e => e.stage >= 2), 'help comes after the fall');
  assert.ok(st.chats.adam.some(m => m.week === help[0].id));
});

test('same seed, same week; stepping equals sleeping', () => {
  const a = JSON.stringify(week(play('det'), heavy, 'step'));
  const b = JSON.stringify(week(play('det'), heavy, 'step'));
  assert.equal(a, b);
  const c = week(play('det'), heavy, 'sleep');
  assert.deepEqual(JSON.parse(JSON.stringify(agenda(c))), agenda(JSON.parse(a)));
});

test('the reply frame of an agenda message names its motive; with the model on the opener is voiced with @OPEN by the person', async () => {
  const g = play(), st = g.state, w = g.WORLD.ensure(st);
  w.domains.adam.work = 3; w.domains.adam.home = 2;
  const seen = [];
  g.CLOCK.modelOn = () => true;
  g.LLMHOOK.reply = async (s, npc) => { seen.push(g.WORLD.buildView(s, npc, 'reply').open); return { ops: [{ kind: 'SAY', data: { text: 'marek tu. pogadamy?' } }] }; };
  let e = null;
  // a message that opens its own talk: the week's d0_adam_hi opener (day 0) would otherwise be the first line of the talk
  for (let i = 0; i < 6000 && !e; i++) { g.CLOCK.tick(st); e = agenda(st).find(x => x.act === 'write_it' && x.day >= 1); }
  assert.ok(e, 'someone wrote');
  await new Promise(r => setImmediate(r));
  // the week's own opener (d0_adam_hi) is voiced through the same hook; pick the reply frame of this agenda message
  const open = seen.find(o => o.by === e.npc && o.why === e.motive);
  assert.ok(open, 'the reply frame of the agenda message carries its motive: ' + JSON.stringify(seen.map(o => o.why)));
  const q = st.queue.find(x => x.id === e.id);
  assert.ok(q && q.pl === 'marek tu. pogadamy?' && q.voiced);
  while (st.queue.some(x => x.id === e.id)) g.CLOCK.tick(st);
  // the talk's first line is the frame's opener: keep only this message, so that it opens the talk
  st.chats[e.npc] = st.chats[e.npc].filter(m => m.week === e.id);
  assert.equal(g.WORLD.buildView(st, e.npc, 'reply').open.why, e.motive);
  assert.equal(st.opening, undefined, 'the real state never carries the opening');
});

test('no randomness or wall clock in overmind-play.js', () => {
  const { readFileSync } = require('node:fs');
  const { join } = require('node:path');
  const src = readFileSync(join(__dirname, '../../prototype/js/overmind-play.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.equal(/Math\.random|Date\.now|new Date\(|performance\.now/.test(src), false);
});
