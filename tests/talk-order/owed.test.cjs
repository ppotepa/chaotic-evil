'use strict';
// A person who owes the player a reply says nothing else before it (agenda line, row of the week, follow-up, trace of the day); the follow-up has its own rules
// (docs/game-model.md 14b items 9 and 17): last line seen and expecting an answer, 90 awake minutes, once a day, twice a week, not on the meeting day after 16:00.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const game = load({ suffix: '({get state(){return state}, BUS, TALK, TALK_ORDER, CLOCK, WORLD, PRESENCE, WEEK})' });
function fresh(seed = 'owed-test') {
  const g = game.run(sandbox());
  const st = g.state;
  st.started = true;
  g.WORLD.ensure(st).seed = seed;
  g.CLOCK.start(st);
  st.queue = []; st.weekLoaded = [0, 1, 2, 3, 4, 5, 6, 7];
  return g;
}
const npcLine = (g, chat, text, day, min, extra = {}) => { const { seenAt, ...rest } = extra; const m = g.TALK.add(g.state, { chat, who: 'npc', at: '15:00', day, min, text, source: 'agenda', ...rest }); if (seenAt !== undefined) m.seenAt = seenAt; return m; };
const itLine = (g, chat, text, day, min) => g.TALK.add(g.state, { chat, who: 'it', at: '15:00', day, min, text, source: 'player' });

test('agenda lines, rows of the week, follow-ups and traces wait for a reply that is owed; a reply stuck 90 minutes past its due holds nothing', () => {
  const g = fresh(), st = g.state;
  st.day = 2; st.minute = 17 * 60;
  const t = st.day * 1440 + st.minute;
  g.PRESENCE.ensure(st).queue.ania = { since: { day: 2, minute: 17 * 60 - 3 }, n: 1, claims: [], text: 'hej', due: t + 5 };
  const ask = line => g.TALK_ORDER.mayDeliver(st, { from: 'ania', id: 'x', ...line });
  assert.equal(ask({ channel: 'clock', source: 'agenda' }), 'reply');
  assert.equal(ask({ channel: 'clock', source: 'week' }), 'reply');
  assert.equal(ask({ channel: 'clock', source: 'week', offstage: true }), 'reply', 'in the night too');
  assert.equal(ask({ channel: 'say', source: 'trace' }), 'reply');
  assert.equal(ask({ channel: 'clock', source: 'week', due: t - 200 }), 'reply', 'a late scripted line does not pass an owed reply that is not stuck');
  assert.equal(ask({ channel: 'clock', source: 'reply.bank', reply: true }), true, 'the reply itself');
  st.presence.queue.ania.due = t - 100;
  assert.equal(ask({ channel: 'clock', source: 'week', due: t - 200 }), true, 'a reply stuck past HOLD_MAX holds nothing');
});

test('a follow-up for being ignored: only when the last line was seen and expects an answer, after 90 awake minutes', () => {
  const g = fresh(), st = g.state, W = g.WORLD;
  itLine(g, 'kasia', 'hej', 0, 15 * 60);
  const q = npcLine(g, 'kasia', 'Pokażesz mi jutro rozliczenie?', 0, 18 * 60 + 30);   // a question, unseen
  W.dayTick(st, 1);
  assert.equal(st.queue.some(e => /^ig/.test(e.id)), false, 'unseen: no follow-up');
  q.seenAt = { day: 0, minute: 18 * 60 + 40 };
  delete st.world.unanswered; W.dayTick(st, 1);
  const ev = st.queue.find(e => /^ig1_kasia/.test(e.id));
  assert.ok(ev, 'seen and a question: the follow-up is scheduled');
  assert.ok(ev.minute >= 16 * 60, 'not before 16:00');
});

test('a follow-up asks nothing of a line that asked nothing, and not after a line that came later (a trace)', () => {
  const g = fresh(), st = g.state, W = g.WORLD;
  itLine(g, 'tomek', 'hej', 0, 15 * 60);
  npcLine(g, 'tomek', 'nowy brygadzista na zmianie, ciezko.', 0, 18 * 60 + 30, { seenAt: { day: 0, minute: 18 * 60 + 40 } });
  W.dayTick(st, 1);
  assert.equal(st.queue.some(e => /^ig/.test(e.id)), false, 'nothing asked, nothing expected');
  assert.equal(W.expectsAnswer('co tam u ciebie?'), true);
  assert.equal(W.expectsAnswer('jakbys cos slyszal, daj znac'), true);
  assert.equal(W.expectsAnswer('jutro mam wolne po zmianie'), false);
  // the question was seen, a follow-up was scheduled, then a trace of the day became the last line: the follow-up is dropped when due
  const g2 = fresh(), s2 = g2.state;
  itLine(g2, 'jacek', 'hej', 0, 15 * 60);
  npcLine(g2, 'jacek', 'Co u ciebie?', 0, 18 * 60 + 30, { seenAt: { day: 0, minute: 18 * 60 + 40 } });
  g2.WORLD.dayTick(s2, 1);
  const ev = s2.queue.find(e => /^ig/.test(e.id));
  assert.ok(ev);
  s2.day = 1; s2.minute = ev.minute - 1;
  npcLine(g2, 'jacek', 'dzwonie do marka i nic', 1, 15 * 60, { source: 'trace', seenAt: { day: 1, minute: 15 * 60 } });
  g2.CLOCK.tick(s2);
  assert.equal(s2.chats.jacek.some(m => m.week === ev.id), false, 'no follow-up behind a line that expects nothing');
});

test('at most one follow-up a day and two a week for a person; none on the day of the meeting after 16:00', () => {
  const g = fresh(), st = g.state, W = g.WORLD;
  itLine(g, 'marta', 'hej', 0, 15 * 60);
  npcLine(g, 'marta', 'Wiesz coś o Marku?', 0, 18 * 60 + 30, { seenAt: { day: 0, minute: 18 * 60 + 40 } });
  for (let d = 1; d <= 3; d++) { W.dayTick(st, d); st.world.unanswered.marta.followed = false; }
  const ig = st.queue.filter(e => /^ig/.test(e.id) && e.from === 'marta');
  assert.equal(ig.length, 2, 'two in the week');
  assert.equal(new Set(ig.map(e => e.day)).size, 2, 'on different days');
  assert.notEqual(ig[0].pl, ig[1].pl, 'never the same text twice');
  // the meeting day
  const g2 = fresh(), s2 = g2.state;
  itLine(g2, 'ewa', 'hej', 6, 15 * 60);
  npcLine(g2, 'ewa', 'Czy będziesz jutro?', 6, 23 * 60, { seenAt: { day: 6, minute: 23 * 60 } });
  g2.WORLD.dayTick(s2, 7);
  assert.equal(s2.queue.some(e => /^ig/.test(e.id)), false, 'on day 7 only before 16:00, and 90 awake minutes did not pass by then');
});
