'use strict';
// A reply has a due game minute (presence.js dueFor) and every way of moving time delivers it there: tick, "Czekaj", the day's close, the night.
// A person who owes the player a reply says nothing else before it (docs/game-model.md 14b items 9 and 17).
const test = require('node:test');
const assert = require('node:assert/strict');
const { newGame } = require('../helpers/game.cjs');

// The player wrote to `id` just now (the line and its place in the presence queue, as sendChat leaves them).
function wrote(t, id, text = 'cześć, co słychać?') {
  const { g, s } = t;
  s.chats[id].push({ who: 'it', at: g.CLOCK.hhmm(s.minute), day: s.day, min: s.minute, text, id: 'chat:' + id + ':' + s.chats[id].length, awaitingReply: true, source: 'ego', seenAt: { day: s.day, minute: s.minute } });
  return g.PRESENCE.enqueue(s, id, { text, topic: 'matter', source: 'x', claims: [] });
}
const abs = s => s.day * 1440 + s.minute;
// A game at that day and minute with no week rows waiting (the earlier days' rows are not the subject here).
const game = o => { const t = newGame(o); t.s.queue = []; t.s.weekLoaded = [0, 1, 2, 3, 4, 5, 6, 7]; return t; };
const replies = (s, id) => s.chats[id].filter(m => m.who === 'npc' && /^reply/.test(m.source || ''));

test('the due minute: online soon, away later but not past the next online window, offline at the next online window', () => {
  const t = game({ seed: 'due', day: 3, minute: 19 * 60 });   // Monday 19:00
  const { g, s } = t, P = g.PRESENCE;
  const day = Object.fromEntries(['adam', 'kasia', 'ewa'].map(id => [id, P.status(s, id)]));
  assert.deepEqual(day, { adam: 'online', kasia: 'away', ewa: 'offline' });
  const due = {};
  for (const id of ['adam', 'kasia', 'ewa']) due[id] = wrote(t, id).due - abs(s);
  assert.ok(due.adam >= 2 && due.adam <= 14, 'online: minutes, got ' + due.adam);
  assert.ok(due.kasia >= 15, 'away: later, got ' + due.kasia);
  for (const id of ['kasia', 'ewa']) {
    const back = P.onlineFrom(s, id, abs(s));
    assert.ok(back != null, id + ' has an online window');
    assert.ok(s.presence.queue[id].due <= back + 20, id + ': never later than the next online window (+ notice and typing)');
  }
  assert.ok(due.ewa > 90, 'offline until the evening: ' + due.ewa);
});

test('"Czekaj" delivers the reply at its due minute and stops there; the person\'s scripted line comes after it, not before', () => {
  const t = game({ seed: 'wait', day: 3, minute: 19 * 60 });
  const { g, s } = t;
  g.CLOCK.schedule(s, { id: 'wk_x', day: 3, minute: 19 * 60 + 1, kind: 'chat', from: 'adam', pl: 'a przy okazji', en: 'by the way' });
  const e = wrote(t, 'adam');
  const r = g.SESSION.wait(s, 120);
  assert.equal(r.interrupt.kind, 'chat', 'the wait stopped on the reply');
  assert.equal(abs(s), e.due, 'at the due minute');
  const mine = s.chats.adam.findIndex(m => m.who === 'it'), after = s.chats.adam.slice(mine + 1);
  assert.equal(after.length, 1, 'only the reply so far');
  assert.ok(/^reply/.test(after[0].source));
  assert.equal(after[0].min, e.due % 1440, 'stamped at its due minute');
  assert.equal(after[0].awaitingReply, undefined);
  assert.equal(s.presence.queue.adam, undefined);
  g.SESSION.wait(s, 30);
  const later = s.chats.adam.slice(mine + 1).map(m => m.week || 'reply');
  assert.deepEqual([...later], ['reply', 'wk_x'], 'the scripted line follows the reply');
});

test('beats and waiting give the same reply minute', () => {
  const run = how => {
    const t = game({ seed: 'same', day: 3, minute: 19 * 60 });
    const e = wrote(t, 'adam');
    if (how === 'beats') t.advance(40); else t.g.SESSION.wait(t.s, 40);
    const m = replies(t.s, 'adam')[0];
    return m && m.min;
  };
  assert.equal(run('wait'), run('beats'));
});

test('a reply still open at the close is delivered in the night at its due time, before that person\'s scripted line', () => {
  const t = game({ seed: 'close', day: 3, minute: 23 * 60 + 40 });   // Marek went offline at 23:30; he is back at midnight
  const { g, s } = t;
  assert.equal(g.PRESENCE.status(s, 'adam'), 'offline');
  g.CLOCK.schedule(s, { id: 'wk_n', day: 3, minute: 24 * 60 + 5, kind: 'chat', from: 'adam', pl: 'jeszcze jedno', en: 'one more thing' });
  const e = wrote(t, 'adam');
  const rel = e.due - s.day * 1440;
  assert.ok(rel >= 24 * 60 && rel < 24 * 60 + 20, 'due right after midnight, got ' + rel);
  const closed = g.SESSION.closeDay(s);
  const mine = s.chats.adam.findIndex(m => m.who === 'it'), after = s.chats.adam.slice(mine + 1);
  assert.deepEqual([...after.map(m => m.week || 'reply')], ['reply', 'wk_n']);
  assert.equal(after[0].min, e.due - s.day * 1440, 'stamped at its due time');
  assert.ok(closed.delivered.some(x => x.reply && x.from === 'adam'));
  assert.ok(after[1].min >= after[0].min + 8, 'the scripted line keeps the spacing behind it');
});

test('a reply for a person who is offline until tomorrow evening comes then, and holds their other lines until then', () => {
  const t = game({ seed: 'late', day: 3, minute: 23 * 60 });   // Ewa: offline, back at 21:00 on the next day
  const { g, s } = t;
  g.CLOCK.schedule(s, { id: 'wk_e', day: 4, minute: 16 * 60, kind: 'chat', from: 'ewa', pl: 'Sala jest wolna.', en: 'The room is free.' });
  const e = wrote(t, 'ewa');
  assert.ok(e.due > 4 * 1440 + 20 * 60, 'tomorrow evening');
  g.SESSION.closeDay(s); g.SESSION.night(s); g.SESSION.morning(s, { mode: 'sync' });
  g.SESSION.advance(s, { minutes: 6 * 60 });   // to 21:00 on day 4
  const mine = s.chats.ewa.findIndex(m => m.who === 'it');
  assert.equal(s.chats.ewa.slice(mine + 1).length, 0, 'nothing from her before the reply');
  g.SESSION.wait(s, 180);
  assert.equal(s.chats.ewa.slice(mine + 1).length, 1, 'her reply first');
  g.SESSION.wait(s, 30);
  assert.deepEqual([...s.chats.ewa.slice(mine + 1).map(m => m.week || 'reply')], ['reply', 'wk_e']);
});
