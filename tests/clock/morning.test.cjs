'use strict';
// The morning (docs/time-model.md): overnight deliveries are marked offline and told in one line, chats and mail stay in time order.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');

const campaign = load({ suffix: '({get state(){return state}, CLOCK, DaySummary, addMessage, addMail, WORLD, clock})' });
function play(region = 'PL') {
  const g = campaign.run({ localStorage: { getItem: () => null, setItem() {} }, tutorialDid() {} });
  g.state.region = region; g.state.started = true;
  g.WORLD.ensure(g.state); g.CLOCK.start(g.state);
  return g;
}

test('sleeping early: the night is one notice, the lines are offline and keep their times', () => {
  const g = play('US'), s = g.state;
  const out = g.CLOCK.sleep(s);
  const shown = out.filter(e => (e.kind === 'chat' || e.kind === 'mail') && e.shown);
  assert.ok(shown.length > 1, 'the evening delivers several things');
  const lines = Object.values(s.chats).flat().filter(m => m.week);
  assert.ok(lines.length && lines.every(m => m.offline && /^\d\d:\d\d$/.test(m.at)));
  const t = g.DaySummary.away(out);
  assert.match(t, /^While you were away: \d+ messages? from \d+ (people|person)/);
  assert.equal(t.split('\n').length, 1);
  g.state.region = 'PL';
  assert.match(g.DaySummary.away(out), /^Gdy cię nie było: \d+ wiadomo/);
  assert.equal(g.DaySummary.away([]), null);
});

test('an older scheduled line arriving late is inserted in order; an answer is never put before It', () => {
  const g = play(), s = g.state, id = Object.keys(s.chats)[0];
  s.day = 1; s.minute = 1000; s.chats[id] = [];
  g.addMessage(id, ['a', 'a'], 'npc', '16:40', { day: 1, min: 1000, week: 'w1' });
  s.chats[id].push({ who: 'it', at: '16:41', day: 1, min: 1001, text: 'hej' });
  g.addMessage(id, ['late', 'late'], 'npc', '16:00', { day: 1, min: 960, week: 'w2' });
  assert.deepEqual(s.chats[id].map(m => m.pl || m.text), ['late', 'a', 'hej']);
  g.addMessage(id, ['reply', 'reply'], 'npc', '16:30', { day: 1, min: 990 });
  assert.equal(s.chats[id].at(-1).pl, 'reply');
});

test('the mail list is newest first by day and time', () => {
  const g = play(), s = g.state;
  s.mail = []; s.day = 2; s.minute = 900;
  g.addMail('adam', ['b', 'b'], ['x', 'x'], { date: '20:00', day: 2, min: 1200 });
  g.addMail('adam', ['a', 'a'], ['x', 'x'], { date: '10:00', day: 2, min: 600 });
  g.addMail('adam', ['c', 'c'], ['x', 'x'], { date: '22:00', day: 2, min: 1320 });
  assert.deepEqual(s.mail.map(m => m.subjectPL), ['c', 'b', 'a']);
});

test('wait is refused while the day transition (shutdown, boot, diary) is running', () => {
  const g = play(), s = g.state;
  s.ui = { booting: true };
  const before = s.minute;
  const r = g.CLOCK.wait(s, 120);
  assert.equal(r.minutes, 0);
  assert.equal(r.interrupt.kind, 'busy');
  assert.equal(s.minute, before);
  s.ui.booting = false;
  assert.ok(g.CLOCK.wait(s, 5).minutes > 0);
});

test('the window end puts It to sleep once: the day moves by one and a further tick does not move it again', () => {
  const g = play(), s = g.state, d0 = s.day;
  s.minute = g.CLOCK.END;
  g.CLOCK.tick(s);
  assert.equal(s.day, d0 + 1);
  assert.ok(s.minute < g.CLOCK.END);
  const m = s.minute;
  g.CLOCK.tick(s);
  assert.equal(s.day, d0 + 1);
  assert.equal(s.minute, m + 1);
});
