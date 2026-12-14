'use strict';
// The session (prototype/js/kernel/session.js): game time in beats, no page and no real timer.
const test = require('node:test');
const assert = require('node:assert/strict');
const { newGame } = require('../helpers/game.cjs');

const J = x => JSON.parse(JSON.stringify(x));   // the game runs in its own realm
const OPEN = 15 * 60, END = 25 * 60;
const lines = s => Object.entries(s.chats).flatMap(([id, l]) => l.map(m => `d${m.day} ${m.at} ${id} ${m.who} ${m.source} ${m.week || ''} ${m.text ?? m.pl ?? ''}`)).sort();

test('a beat is a third of a game minute; the minute ticks on every third beat', () => {
  const { g, s } = newGame({ seed: 'beat' });
  assert.equal(g.SESSION.BEATS_PER_MINUTE, 3);
  const at = [];
  for (let i = 0; i < 7; i++) { const r = g.SESSION.beat(s); at.push([r.beat, r.minute, s.minute]); }
  assert.deepEqual(at, [[1, false, 900], [2, false, 900], [3, true, 901], [4, false, 901], [5, false, 901], [6, true, 902], [7, false, 902]]);
});

test('a whole day driven only by beats gives the lines of the clock, at the same game times', () => {
  const a = newGame({ seed: 'day-0' });
  const r = a.g.SESSION.advance(a.s, { minutes: 1000 });
  assert.equal(r.windowEnd, true, 'it stops at the window end');
  assert.equal(a.s.minute, END);
  assert.equal(r.minutes, END - OPEN);
  const b = newGame({ seed: 'day-0' });
  while (b.s.minute < END) b.g.CLOCK.tick(b.s);
  const want = lines(b.s);
  assert.ok(want.length > 5, 'the day has lines');
  assert.deepEqual(lines(a.s), want);
  // every scripted line sits at its own time: the beat delivers on the minute the row names
  for (const [id, list] of Object.entries(a.s.chats)) for (const m of list) if (m.week) assert.ok(/^\d\d:\d\d$/.test(m.at), id + ' ' + m.week);
});

test('Czekaj stops at the next event and at its limit', () => {
  const { g, s } = newGame({ seed: 'wait' });
  const r = g.SESSION.wait(s, 600);
  assert.ok(r.interrupt && ['chat', 'mail', 'event', 'online', 'reply'].includes(r.interrupt.kind), JSON.stringify(r.interrupt));
  assert.ok(r.minutes > 0 && r.minutes < 600);
  assert.equal(s.minute, OPEN + r.minutes);
  assert.equal(r.delivered.at(-1).shown, true);
  const t = newGame({ seed: 'wait' });
  t.s.queue = [];                       // nothing scheduled: only the limit can stop it
  t.s.watch = []; t.s.presence = { v: 1, queue: {} };
  const l = t.g.SESSION.wait(t.s, 5);
  assert.deepEqual([l.minutes, J(l.interrupt)], [5, null]);
  assert.equal(t.s.minute, OPEN + 5);
});

test('sleep is closeDay, night, morning, with their three events in that order', () => {
  const { g, s } = newGame({ seed: 'sleep', minute: 20 * 60 });
  const log = [];
  g.BUS.on('*', e => { if (['day.closing', 'night.ran', 'morning.reached'].includes(e.kind)) log.push([e.kind, e.at.day, e.at.minute]); });
  const a = g.SESSION.closeDay(s);
  assert.deepEqual([a.day, s.minute, a.over], [0, END, false]);
  assert.ok(g.SESSION.held(s).includes('night'), 'the clock waits from closeDay');
  assert.deepEqual(log.map(x => x[0]), ['day.closing']);
  const b = g.SESSION.night(s);
  assert.deepEqual([b.day, s.day, s.minute], [1, 1, OPEN], 'the next day opens at 15:00');
  assert.deepEqual(log.map(x => x[0]), ['day.closing', 'night.ran']);
  const c = g.SESSION.morning(s);
  assert.deepEqual(log.map(x => x[0]), ['day.closing', 'night.ran', 'morning.reached']);
  assert.equal(c.start, 0);
  assert.equal(c.day, 1);
  assert.equal(c.over, false);
  assert.deepEqual(J(c.delivered), J([...a.delivered, ...b.delivered]));
  assert.equal(g.SESSION.held(s).includes('night'), false);
  // the morning's first minute: the clock is at 15:00 and the third beat makes it 15:01
  assert.equal(s.minute, OPEN);
  g.SESSION.advance(s, { beats: 2 }); assert.equal(s.minute, OPEN);
  g.SESSION.advance(s, { beats: 1 }); assert.equal(s.minute, OPEN + 1);
});

test('the steps give the same world as the clock sleeping', () => {
  const a = newGame({ seed: 'same', minute: 21 * 60 }), b = newGame({ seed: 'same', minute: 21 * 60 });
  a.g.SESSION.closeDay(a.s); a.g.SESSION.night(a.s); a.g.SESSION.morning(a.s);
  b.g.CLOCK.sleep(b.s);
  assert.deepEqual(lines(a.s), lines(b.s));
  assert.deepEqual([a.s.day, a.s.minute], [b.s.day, b.s.minute]);
  assert.equal(JSON.stringify(a.s.world), JSON.stringify(b.s.world));
});

test('every hold reason stops the beat; releasing the last one resumes it', () => {
  const { g, s } = newGame({ seed: 'hold' });
  const S = g.SESSION;
  for (const reason of ['overlay', 'goalcard', 'diary', 'night']) {
    S.hold(s, reason);
    assert.deepEqual(J(S.held(s)), [reason]);
    const m = s.minute, n = s.beats || 0, r = S.beat(s);
    assert.deepEqual([J(r.held), s.minute, s.beats || 0], [[reason], m, n], reason + ' stops the beat');
    assert.equal(S.wait(s, 30).minutes, 0, reason + ' stops Czekaj');
    S.release(s, reason);
    assert.deepEqual(J(S.held(s)), []);
  }
  S.hold(s, 'overlay'); S.hold(s, 'diary');
  assert.deepEqual(J(S.held(s)), ['overlay', 'diary']);
  S.release(s, 'overlay');
  assert.equal(S.beat(s).beat, 0, 'one reason is left');
  S.release(s, 'diary');
  assert.equal(S.beat(s).beat, 1, 'the last release resumes');
  // reasons from state: booting (power screens), the week over, no game yet
  s.ui = { booting: true };
  assert.deepEqual(J(S.held(s)), ['boot']);
  s.ui = { booting: false };
  s.started = false; assert.deepEqual(J(S.held(s)), ['not-started']); s.started = true;
  s.over = true; assert.deepEqual(J(S.held(s)), ['reckoning']); s.over = false;
  // a guided step of EGO is a reason set by the guide
  g.HINTS.guideStart(s);
  assert.deepEqual(J(S.held(s)), [], 'the first steps let the clock run');
  s.hints.guide.step = 3;               // "capture": the clock waits for the player's act
  g.HINTS.guideSync(s);                 // the guide sets its hold on the session when it moves (SESSION.hold)
  assert.equal(g.HINTS.guideHolds(s), true);
  assert.deepEqual(J(S.held(s)), ['guide']);
  assert.equal(S.beat(s).beat, 0);
  g.HINTS.guideEnd(s, true);
  assert.deepEqual(J(S.held(s)), []);
});

// The player writes to Adam (as the chat window does) and the answer arrives after a number of beats that depends on the seed only.
async function replyBeats(seed) {
  const { g, s } = newGame({ seed });
  g.PRESENCE.hold(s, 'adam', 'online', 120);
  await g.HINTS.perform(s, { id: 'say-test', act: { type: 'say', npc: 'adam', pl: 'czesc, co slychac?', en: 'hi, how are you?' } });
  const before = s.chats.adam.length;
  let n = 0, typing = 0;
  for (; n < 600 && s.chats.adam.length === before; n++) {
    const r = g.SESSION.advance(s, { beats: 1 });
    typing += r.typing.filter(t => t.on).length;
    await Promise.all(r.answered.map(a => a.done));
  }
  return { n, typing, last: s.chats.adam.at(-1), s, g };
}

test('a reply to the player arrives after the same number of beats for the same seed', async () => {
  const a = await replyBeats('talk-1'), b = await replyBeats('talk-1'), c = await replyBeats('talk-2');
  assert.ok(a.n > 2 && a.n < 600, 'it takes a few beats: ' + a.n);
  assert.equal(a.n, b.n);
  assert.equal(a.typing, 1, 'one typing notice');
  assert.equal(a.last.who, 'npc');
  assert.equal(a.last.source, 'reply.bank');
  assert.equal(a.last.text ?? a.last.pl, b.last.text ?? b.last.pl);
  assert.ok(Number.isFinite(c.n));
});

test('two runs with the same seed give the same BUS log', async () => {
  const run = async () => {
    const { g, s } = newGame({ seed: 'twice' });
    g.PRESENCE.hold(s, 'adam', 'online', 120);
    await g.HINTS.perform(s, { id: 'say-test', act: { type: 'say', npc: 'adam', pl: 'czesc', en: 'hi' } });
    for (let i = 0; i < 40; i++) { const r = g.SESSION.advance(s, { minutes: 5 }); await Promise.all(r.answered.map(a => a.done)); if (r.windowEnd) break; }
    g.SESSION.sleep(s);
    return J(s.log);
  };
  const a = await run(), b = await run();
  assert.ok(a.length > 20);
  assert.deepEqual(a, b);
  const kinds = new Set(a.map(e => e.kind));
  for (const k of ['scheduled.due', 'reply.queued', 'reply.delivered', 'day.closing', 'night.ran', 'morning.reached']) assert.ok(kinds.has(k), k);
});
