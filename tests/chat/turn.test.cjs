'use strict';
// One move each (docs/game-model.md 14a): It may not write to a person again until that person has answered.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

// Compiles the same script with a fake $ and a stub classifier, to call the real sendChat.
const harness = () => {
  const g = load({ suffix: `PIPE.turn=async()=>({applied:[]}); ({state, initial, WORLD, OS, chatLocked, sendChat})` })
    .run(sandbox());
  const s = g.initial(); g.state.started = true;
  Object.assign(g.state, s); g.WORLD.ensure(g.state);
  g.OS.open('chat');
  return { g, box: { get value() { return g.OS.input.value('chat.box'); } } };
};
const say = async (h, id, text) => { h.g.state.activeNpc = id; await h.g.OS.input.type('chat.box', text, { pace: 0 }); return h.g.sendChat(); };

test('a second message before the answer is refused, the first answer releases', async () => {
  const h = harness(), st = h.g.state, id = Object.keys(st.contacts)[0];
  assert.equal(await say(h, id, 'hej'), 'sent');
  assert.equal(h.g.chatLocked(id), true);
  assert.equal(await say(h, id, 'jeszcze raz'), 'waiting');
  assert.equal(st.chats[id].filter(m => m.who === 'it').length, 1);
  assert.equal(h.box.value, 'jeszcze raz', 'the draft stays in the box');
  for (const m of st.chats[id]) delete m.awaitingReply;                 // what presenceReply does
  assert.equal(h.g.chatLocked(id), false);
  assert.equal(await say(h, id, 'dobra'), 'sent');
});

test('another person can be written to meanwhile', async () => {
  const h = harness(), ids = Object.keys(h.g.state.contacts);
  await say(h, ids[0], 'hej');
  assert.equal(h.g.chatLocked(ids[1]), false);
  assert.equal(await say(h, ids[1], 'hej'), 'sent');
});

test('END releases the lock', async () => {
  const h = harness(), st = h.g.state, id = Object.keys(st.contacts)[0];
  await say(h, id, 'hej');
  assert.equal(h.g.chatLocked(id), true);
  h.g.WORLD.ensure(st).ended[id] = st.day;
  assert.equal(h.g.chatLocked(id), false);
});

test('the end of the day (sleep) releases the lock', async () => {
  const h = harness(), st = h.g.state, id = Object.keys(st.contacts)[0];
  await say(h, id, 'hej');
  assert.equal(h.g.chatLocked(id), true);
  st.day++;
  assert.equal(h.g.chatLocked(id), false);
});
