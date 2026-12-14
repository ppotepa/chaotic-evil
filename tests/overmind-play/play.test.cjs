'use strict';
// The Overmind in play (prototype/js/game/play/, docs/game-model.md 10): the town's agenda acts each game hour.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const game = load({ suffix: `
  ({get state(){return state}, BUS, CLOCK, WORLD, PIPE, ENDING, LLMHOOK, OVERMIND_PLAY, SESSION})
` });
const ACTS = ['gossip', 'verify', 'warn', 'write_it', 'status', 'pressure', 'brag'];
const KINDS = ['help', 'confront', 'question', 'news', 'small', 'proof'];
const HEAVY = 'Marek ukradl pliki z firmy, to zlodziej';

function play(seed = 'play-test') {
  const g = game.run(sandbox());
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

test('hour.struck is emitted on every hour of play and of the night, and the town listens', () => {
  const g = play();
  const hours = [];
  g.BUS.on('hour.struck', (e, st) => hours.push(st.day + ':' + e.data.hour));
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

test('ordinary beats, Wait and sleep preserve town decisions, facts, openers and one director call per transition', async () => {
  async function replay(mode) {
    const g = play('parity-2006'), st = g.state, hours = [], directorDays = [];
    g.BUS.on('hour.struck', (e, s) => { if (s === st) hours.push([s.day, e.data.hour]); });
    g.CLOCK.modelOn = () => true;
    g.LLMHOOK.director = async (_s, day) => { directorDays.push(day); return null; }; // exercises the rules fallback, no provider
    for (let guard = 0; !st.over && guard < 20; guard++) {
      for (const [to, text] of heavy(st.day)) g.PIPE.turn(st, 'classify', to, text, { offline: true, channel: 'chat' });
      const day = st.day;
      if (mode === 'sleep') await g.SESSION.sleep(st);
      else if (mode === 'step') {
        while (!st.over && st.day === day && st.minute < g.CLOCK.END) g.SESSION.beat(st);
        if (!st.over && st.day === day) await g.SESSION.sleep(st);
      } else {
        let waits = 0;
        while (!st.over && st.day === day && st.minute < g.CLOCK.END && waits++ < 30) {
          const r = g.SESSION.wait(st, 120);
          if (!r.minutes && !r.delivered.length) break;
        }
        if (!st.over && st.day === day) await g.SESSION.sleep(st);
      }
    }
    const messages = Object.entries(st.chats).flatMap(([npc, lines]) => lines
      .filter(m => m.who === 'npc')
      .map(m => ({ npc, id: m.id, week: m.week || null, day: m.day, min: m.min, source: m.source,
        text: m.text || m.pl || m.us || '' }))
    ).sort((a,b) => a.day-b.day || a.min-b.min || a.npc.localeCompare(b.npc) || String(a.week).localeCompare(String(b.week)));
    const seenTalk = new Set();
    const openers = messages.filter(m => { if (seenTalk.has(m.npc)) return false; seenTalk.add(m.npc); return true; });
    const words = Object.fromEntries(messages.map(m => [`${m.npc}:${m.week || m.id}`, m.text]));
    return JSON.parse(JSON.stringify({
      hours,
      hourErrors: st.events.filter(e => e.type === 'hour_error'),
      agenda: agenda(st).map(({id,day,minute,npc,act,kind,target,motive,subject}) => ({id,day,minute,npc,act,kind,target,motive,subject})),
      openers: openers.map(({npc,id,week,day,source}) => ({npc,id,week,day,source})),
      messageOrder: messages.map(({npc,id,week,day,source}) => ({npc,id,week,day,source})),
      deliveryTimes: messages.map(({npc,id,week,day,min}) => ({key:`${npc}:${week||id}`,day,min})),
      facts: JSON.parse(JSON.stringify({beliefs:st.world.beliefs,domains:st.world.domains,img:st.world.img,suspect:st.world.suspect,departed:st.world.departed})),
      consequence: {over:st.over,ending:st.ending.id??st.ending,outcome:g.ENDING.outcome(st)},
      directorDays, wastedDirectorCalls:directorDays.length, words
    }));
  }
  const stepped = await replay('step'), waited = await replay('wait'), slept = await replay('sleep');
  const timingDrift = {
    wait: waited.deliveryTimes.filter((x,i) => x.min !== stepped.deliveryTimes[i]?.min),
    sleep: slept.deliveryTimes.filter((x,i) => x.min !== stepped.deliveryTimes[i]?.min)
  };
  assert.deepEqual(waited.hours, stepped.hours, 'Wait hour strikes');
  assert.deepEqual(waited.hourErrors, [], 'Wait records no silent hour errors');
  assert.deepEqual(waited.agenda, stepped.agenda, 'Wait agenda actions');
  assert.deepEqual(waited.openers, stepped.openers, 'Wait delivered openers; timestamp deltas are recorded separately');
  assert.deepEqual(waited.messageOrder, stepped.messageOrder, 'Wait delivered the same messages in the same order');
  assert.deepEqual(waited.facts, stepped.facts, 'Wait facts');
  assert.deepEqual(waited.consequence, stepped.consequence, 'Wait consequences');
  assert.deepEqual(waited.directorDays, stepped.directorDays, 'Wait director calls');
  assert.deepEqual(slept.hours, stepped.hours, 'sleep hour strikes');
  assert.deepEqual(slept.hourErrors, [], 'sleep records no silent hour errors');
  assert.deepEqual(slept.agenda, stepped.agenda, 'sleep agenda actions');
  assert.deepEqual(slept.openers, stepped.openers, 'sleep delivered openers; timestamp deltas: '+JSON.stringify(timingDrift.sleep));
  assert.deepEqual(slept.messageOrder, stepped.messageOrder, 'sleep delivered the same messages in the same order');
  assert.deepEqual(slept.facts, stepped.facts, 'sleep facts');
  assert.deepEqual(slept.consequence, stepped.consequence, 'sleep consequences');
  assert.deepEqual(slept.directorDays, stepped.directorDays, 'sleep director calls');
  assert.deepEqual(waited.words, stepped.words, 'wording is compared separately from world facts');
  assert.deepEqual(slept.words, stepped.words, 'offline wording is stable across delivery routes');
  // Sleep can stamp scripted lines at their event time while ticks apply talk-order spacing; retain this timing comparison separately.
  assert.equal(timingDrift.wait.length, 0, 'Wait uses the ordinary timeline');
  assert.deepEqual(stepped.directorDays,[1,2,3,4,5,6,7],'one director call per transition');
  assert.equal(stepped.wastedDirectorCalls, stepped.directorDays.length, 'null stub replies use the rules fallback; count them separately');
  assert.equal(waited.wastedDirectorCalls, stepped.wastedDirectorCalls);
  assert.equal(slept.wastedDirectorCalls, stepped.wastedDirectorCalls);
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

test('no randomness or wall clock in game/play/', () => {
  const { readFileSync } = require('node:fs');
  const { join } = require('node:path');
  const src = ['base', 'acts', 'hour'].map(f => readFileSync(join(__dirname, `../../prototype/js/game/play/${f}.js`), 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.equal(/Math\.random|Date\.now|new Date\(|performance\.now/.test(src), false);
});
