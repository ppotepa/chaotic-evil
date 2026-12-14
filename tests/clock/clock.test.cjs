'use strict';
// The clock of Chapter 1 (prototype/js/clock.js): the queue, the minute tick, "Czekaj", "Idź spać", the window end and the finale.
// Most tests run on a small week of their own (WEEK of data-week.js is swapped out); the last ones run the real week.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');

const expose = `
  refreshAll=save; renderApp=refreshIcons=()=>{};
  let finishCalls=0;
  if(typeof ENDING!=='undefined'){const real=ENDING.finish;ENDING.finish=st=>{finishCalls++;return real(st)}}
  ({get state(){return state}, CLOCK, PRESENCE, WORLD, MAX_DAY, advanceTo, ENDING:typeof ENDING!=='undefined'?ENDING:null,
    get finishCalls(){return finishCalls}, get week(){return typeof WEEK!=='undefined'?WEEK:null}})
`;
const TEST_WEEK = `globalThis.WEEK={days:8,start:{day:0,minute:900},finale:{day:7,minute:1080},events:[
  {id:'a',day:0,at:'15:05',kind:'chat',from:'adam',pl:'hej',en:'hey'},
  {id:'b',day:0,at:'15:03',kind:'mail',from:'club',pl:'Program',en:'Agenda',subject_pl:'Spotkanie',subject_en:'Meeting'},
  {id:'c',day:0,at:'16:00',kind:'online',from:'marta'},
  {id:'d',day:0,at:'00:30',kind:'chat',from:'piotr',pl:'jeszcze nie spisz?',en:'still up?'},
  {id:'e',day:1,at:'09:00',kind:'mail',from:'hall',pl:'Potwierdzamy',en:'Confirmed',subject_pl:'Sala',subject_en:'Hall'},
  {id:'f',day:1,at:'15:30',kind:'chat',from:'ania',pl:'czesc',en:'hi'},
  {id:'g',day:1,at:'16:00',kind:'chat',from:'adam',pl:'nie pokaze sie',en:'never shown',if:'never'},
  {id:'h',day:2,at:'17:00',kind:'post',from:'jacek',pl:'Temat',en:'Topic',subject_pl:'Forum',subject_en:'Forum'},
  {id:'i',day:3,at:'18:00',kind:'status',from:'robert',status:'away',pl:'w warsztacie',en:'in the workshop'},
  {id:'j',day:7,at:'17:00',kind:'chat',from:'marta',pl:'do zobaczenia o 18',en:'see you at 6'}
],conditions:{never:()=>false}};`;
const small = load({ replace: [[/const WEEK\s*=/, 'const WEEK_FILE=']], suffix: TEST_WEEK + expose });
const real = load({ suffix: expose });

function play(loader, seed = 'clock-test') {
  const g = loader.run({ localStorage: { getItem: () => null, setItem() {} }, tutorialDid() {} });
  const st = g.state;
  st.started = true;
  g.WORLD.ensure(st).seed = seed;
  g.CLOCK.start(st);
  return g;
}
const J = x => JSON.parse(JSON.stringify(x)), eq = (a, b, m) => assert.deepEqual(J(a), b, m);
const last = (st, id) => st.chats[id].at(-1);

test('the clock runs a week: 8 days, the window 15:00-01:00, 3 s a minute', () => {
  const g = play(small);
  assert.equal(g.MAX_DAY, 7);
  assert.equal(g.CLOCK.MIN_MS, 3000);
  assert.equal(g.state.day, 0);
  assert.equal(g.state.minute, 900);
  assert.equal(g.CLOCK.minuteOfAt('00:30'), 1470);
  assert.equal(g.CLOCK.hhmm(1470), '00:30');
});

test('schedule keeps the queue sorted by time, stable for equal times, and skips failing conditions', () => {
  const g = play(small), q = () => g.state.queue.map(e => e.id);
  eq(q(), ['b', 'a', 'c', 'd']);
  g.CLOCK.schedule(g.state, { id: 'x', day: 0, minute: 905, kind: 'chat', from: 'robert', pl: 'x', en: 'x' });
  g.CLOCK.schedule(g.state, { id: 'y', day: 0, at: '15:01', kind: 'chat', from: 'robert', pl: 'y', en: 'y' });
  g.CLOCK.schedule(g.state, { id: 'z', day: 1, at: '00:10', kind: 'chat', from: 'robert', pl: 'z', en: 'z' });
  eq(q(), ['y', 'b', 'a', 'x', 'c', 'd', 'z']);
  assert.equal(g.CLOCK.schedule(g.state, { id: 'a', day: 0, minute: 901 }), null, 'an id is queued once');
  g.CLOCK.loadDay(g.state, 1);
  assert.ok(!q().includes('g'), 'the condition "never" keeps g out');
  assert.ok(q().includes('e') && q().includes('f'));
});

test('the minute tick delivers what is due: mail, then chat as from its sender', () => {
  const g = play(small), st = g.state;
  for (let i = 0; i < 2; i++) eq(g.CLOCK.tick(st), []);
  const out = g.CLOCK.tick(st);
  eq(out.map(e => e.id), ['b']);
  assert.equal(st.mail[0].subjectPL, 'Spotkanie');
  assert.equal(st.mail[0].date, '15:03');
  g.CLOCK.tick(st); g.CLOCK.tick(st);
  const m = last(st, 'adam');
  assert.equal(m.who, 'npc'); assert.equal(m.pl, 'hej'); assert.equal(m.at, '15:05'); assert.equal(m.day, 0);
  assert.equal(st.unread.adam, 1);
  assert.equal(g.PRESENCE.status(st, 'adam'), 'online', 'someone who just wrote is online');
});

test('Czekaj stops at the first interrupt: mail, chat, a watched contact coming online; else after 2 hours', () => {
  const g = play(small), st = g.state;
  let r = g.CLOCK.wait(st, 120);
  assert.equal(r.interrupt.kind, 'mail'); assert.equal(r.minutes, 3);
  r = g.CLOCK.wait(st, 120);
  assert.equal(r.interrupt.kind, 'chat'); assert.equal(r.interrupt.from, 'adam'); assert.equal(st.minute, 905);
  st.watch = ['marta'];
  assert.notEqual(g.PRESENCE.status(st, 'marta'), 'online');
  r = g.CLOCK.wait(st, 120);
  assert.equal(r.interrupt.kind, 'online'); assert.equal(r.interrupt.from, 'marta'); assert.equal(st.minute, 960);
  assert.equal(g.PRESENCE.status(st, 'marta'), 'online', 'the event holds her status against the routine');
  st.watch = [];
  r = g.CLOCK.wait(st, 120);
  assert.equal(r.interrupt, null); assert.equal(r.minutes, 120); assert.equal(st.minute, 1080);
});

test('Idź spać runs the night offstage: events keep their own times, the next day opens at 15:00', () => {
  const g = play(small), st = g.state;
  const out = g.CLOCK.sleep(st), authored = e => !/^(a[gsp]\d|ig\d)/.test(e.id);   // ag/as/ap: the town's own acts (overmind-play.js); ig: follow-ups of ignored talks (14a.7)
  eq(out.filter(authored).map(e => e.id), ['b', 'a', 'c', 'd', 'e']);
  assert.equal(st.day, 1); assert.equal(st.minute, 900);
  const p = last(st, 'piotr');
  assert.equal(p.at, '00:30'); assert.equal(p.day, 0);
  const hall = st.mail.find(m => m.subjectPL === 'Sala');
  assert.equal(hall.date, '09:00'); assert.equal(hall.day, 1);
  assert.equal(st.world.tick, 1, 'the world day tick ran for the new day');
  eq(st.queue.filter(authored).map(e => e.id), ['f']);
});

test('the window end forces sleep: 01:00 is the last minute of a day', () => {
  const g = play(small), st = g.state;
  st.minute = 1499;
  g.CLOCK.tick(st);
  assert.equal(st.minute, 1500); assert.equal(st.day, 0);
  assert.equal(g.CLOCK.wait(st, 60).interrupt.kind, 'window');
  g.CLOCK.tick(st);
  assert.equal(st.day, 1); assert.equal(st.minute, 900);
});

test('posts land on the forum list and status events set the description and the shown status', () => {
  const g = play(small), st = g.state;
  g.advanceTo(3);
  assert.ok(st.street.some(x => x.kind === 'forum' && x.t[0] === 'Forum' && x.day === 2));
  while (st.minute < 1080) g.CLOCK.tick(st);
  eq([...st.contacts.robert.desc], ['w warsztacie', 'in the workshop']);
  assert.equal(st.contacts.robert.status, 'away');
});

test('the finale: day 7 at 18:00 calls ENDING.finish once, then the clock stops', () => {
  const g = play(small), st = g.state;
  g.advanceTo(7);
  assert.equal(st.day, 7); assert.ok(!st.over);
  const r = g.CLOCK.wait(st, 240);
  assert.equal(r.interrupt.kind, 'chat');   // Marta at 17:00
  const f = g.CLOCK.wait(st, 240);
  assert.equal(f.interrupt.kind, 'finale'); assert.equal(st.minute, 1080);
  assert.equal(st.over, true);
  assert.equal(g.finishCalls, g.ENDING ? 1 : 0);
  if (g.ENDING) assert.ok(g.ENDING.OUTCOMES.includes(st.ending.id ?? st.ending));
  eq(g.CLOCK.tick(st), []); eq(g.CLOCK.sleep(st), []);
  assert.equal(st.minute, 1080); assert.equal(st.day, 7);
  assert.equal(g.finishCalls, g.ENDING ? 1 : 0);
});

test('sleeping through day 7 reaches the finale too', () => {
  const g = play(small), st = g.state;
  g.advanceTo(90);
  assert.equal(st.day, 7); assert.equal(st.minute, 1080); assert.equal(st.over, true);
});

// The whole week three ways: minute by minute, "Czekaj" to each interrupt, and sleeping at once each day.
function weekBy(loader, how, seed) {
  const g = play(loader, seed), st = g.state;
  for (let guard = 0; !st.over && guard < 20000; guard++) {
    if (how === 'step') g.CLOCK.tick(st);
    else if (how === 'wait') { const r = g.CLOCK.wait(st, 120); if (r.interrupt && r.interrupt.kind === 'window') g.CLOCK.sleep(st); }
    else g.CLOCK.sleep(st);
  }
  assert.equal(st.over, true, how + ' reached the finale');
  // The offline marker only tells how a line arrived; the bus log (state.log) records the path taken (sleeping at once closes the day
  // before the day's events, stepping closes it after them), so it is left out of the comparison of the worlds.
  const { log, logSeq, ...world } = JSON.parse(JSON.stringify(st));
  return JSON.stringify(world).replace(/,"offline":true/g, '');
}

test('stepping, waiting and sleeping give the same world (small week)', () => {
  const a = weekBy(small, 'step'), b = weekBy(small, 'wait'), c = weekBy(small, 'sleep');
  assert.equal(b, a); assert.equal(c, a);
});

test('the real week: stepping equals waiting on the same seed, and the week ends in one outcome', () => {
  const a = weekBy(real, 'step', 'seed-1'), b = weekBy(real, 'wait', 'seed-1');
  assert.equal(b, a);
  const st = JSON.parse(a);
  assert.equal(st.day, 7); assert.equal(st.over, true);
  assert.equal(st.queue.filter(e => e.day < 7 || (e.day === 7 && e.minute <= 1080)).length, 0, 'nothing due before the finale is left');
  const g = play(real);
  if (g.ENDING) assert.ok(g.ENDING.OUTCOMES.includes(st.ending.id ?? st.ending));
  if (g.week) assert.ok(st.events.filter(e => e.type === 'week' && e.shown).length > 10, 'the week delivered its events');
});

test('no randomness or wall clock in clock.js', () => {
  const { readFileSync } = require('node:fs');
  const { join } = require('node:path');
  const src = readFileSync(join(__dirname, '../../prototype/js/clock.js'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.equal(/Math\.random|Date\.now|new Date\(|performance\.now/.test(src), false);
});
