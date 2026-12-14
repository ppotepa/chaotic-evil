'use strict';
// A reply comes before anything else (docs/game-model.md 14b.9): the owner's case, Ania's follow-up landing in place of her reply.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

// A plain way to get the real offline reply without the page: the same call presenceReply makes.
function setup() {
  const g = load({ suffix: `({state, initial, WORLD, CLOCK, PRESENCE, PIPE, OS, TALK_ORDER, sendChat, chatLocked})` })
    .run(sandbox());
  const s = g.initial(); g.state.started = true; Object.assign(g.state, s); g.WORLD.ensure(g.state);
  const st = g.state; st.day = 1; st.minute = 15 * 60 + 30;
  st.chats.ania.push({ who: 'npc', at: '19:00', day: 0, min: 19 * 60, pl: 'Co u ciebie? Pokażesz mi, jak kadrować zdjęcia?', us: 'How are you? Will you show me how to frame a shot?' });
  g.OS.open('chat');   // the messenger is open: its box is where the line is typed
  g.WORLD.dayTick(st, 1);   // the follow-up is scheduled for today, 16:xx
  g.PRESENCE.reset();
  return { g, st };
}
const at = (st) => st.day * 1440 + st.minute;
// Answers the way presenceReply does (PRESENCE.pump -> hooks.reply), in game minutes: the person is online and types for a while.
async function answer(g, st, id) {
  const e = g.PRESENCE.ensure(st).queue[id];
  delete g.PRESENCE.ensure(st).queue[id];
  await g.PIPE.turn(st, 'reply', id, e.text, { channel: 'chat', source: e.source, topic: e.topic, claims: e.claims });
  for (const m of st.chats[id]) delete m.awaitingReply;
}

test('the owner case: the player writes at 16:06, the follow-up due 16:08 never lands before the reply, and is dropped', async () => {
  const { g, st } = setup();
  const ig = st.queue.find(e => /^ig/.test(e.id) && e.from === 'ania');
  assert.ok(ig, 'the follow-up is scheduled');
  st.minute = ig.minute - 2;
  st.chats.ania.length;
  g.state.activeNpc = 'ania'; await g.OS.input.type('chat.box', 'i did record covers for a publisher once, i can show you how to frame a shot', { pace: 0 });
  assert.equal(await g.sendChat(), 'sent');
  assert.equal(st.queue.some(e => e.id === ig.id), false, 'her follow-up is dropped when the player writes');
  while (st.minute < ig.minute + 3) g.CLOCK.tick(st);
  const mine = st.chats.ania.findIndex(m => m.who === 'it');
  assert.equal(st.chats.ania.slice(mine + 1).some(m => m.who === 'npc' && /halo|hey, still/.test(m.pl + m.us)), false);
  await answer(g, st, 'ania');
  const reply = st.chats.ania.slice(mine + 1).find(m => m.who === 'npc');
  assert.ok(reply && (reply.pl || reply.us).length > 1, 'a real offline reply arrives: ' + JSON.stringify(st.chats.ania.slice(mine)));
  assert.equal(st.world.unanswered.ania.settled, true, 'the unanswered record is closed');
});

test('a follow-up that was already in the queue is skipped at delivery when the player has written since', () => {
  const { g, st } = setup();
  const ig = st.queue.find(e => /^ig/.test(e.id) && e.from === 'ania');
  st.chats.ania.push({ who: 'it', at: '16:00', day: 1, text: 'hej' });   // written without going through sendChat
  st.minute = ig.minute - 1;
  while (st.minute < ig.minute + 2) assert.equal(g.CLOCK.tick(st).some(r => r.id === ig.id), false);
  assert.equal(st.chats.ania.some(m => m.week === ig.id), false);
});

test('an unanswered question the player never answers still gets its follow-up', () => {
  const { g, st } = setup();
  const ig = st.queue.find(e => /^ig/.test(e.id) && e.from === 'ania');
  st.minute = ig.minute - 1;
  while (st.minute < ig.minute + 1) g.CLOCK.tick(st);
  assert.equal(st.chats.ania.some(m => m.week === ig.id), true);
});

test('any scheduled line for that person waits for the reply and a few minutes after it, in its own order', async () => {
  const { g, st } = setup();
  st.queue = st.queue.filter(e => !/^ig/.test(e.id));
  const t = 16 * 60;
  st.minute = t;
  g.CLOCK.schedule(st, { id: 'wk_a', day: 1, minute: t + 2, kind: 'chat', from: 'ania', pl: 'pierwsza', en: 'first' });
  g.CLOCK.schedule(st, { id: 'wk_b', day: 1, minute: t + 3, kind: 'chat', from: 'ania', pl: 'druga', en: 'second' });
  g.CLOCK.schedule(st, { id: 'wk_s', day: 1, minute: t + 3, kind: 'status', from: 'ania', status: 'away' });
  g.state.activeNpc = 'ania'; await g.OS.input.type('chat.box', 'hej', { pace: 0 }); await g.sendChat();
  while (st.minute < t + 6) g.CLOCK.tick(st);
  const mine = st.chats.ania.findIndex(m => m.who === 'it');
  assert.equal(st.chats.ania.slice(mine + 1).length, 0, 'nothing from her before the reply');
  assert.equal(st.events.some(e => e.id === 'wk_s'), true, 'a status event is not held');
  await answer(g, st, 'ania');
  while (st.minute < t + 6 + 2 * g.TALK_ORDER.SPACING + 2) g.CLOCK.tick(st);   // each of her lines comes SPACING game minutes after the one before
  const after = st.chats.ania.slice(mine + 1).map(m => m.week || 'reply');
  assert.deepEqual([...after], ['reply', 'wk_a', 'wk_b']);
});
