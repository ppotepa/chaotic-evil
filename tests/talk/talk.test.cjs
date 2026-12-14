'use strict';
// TALK (prototype/js/game/talk.js): every chat line has one shape and one source, and the events of an exchange come in order.
const test = require('node:test');
const assert = require('node:assert/strict');
const { newGame } = require('../helpers/game.cjs');

const SOURCES = ['player', 'ego', 'week', 'agenda', 'followup', 'reply.model', 'reply.bank', 'reply.fallback', 'trace', 'past'];

// EGO's "Zrób to" plays the whole week offline (the same loop as tests/golden/weeks.test.cjs).
async function playWeek(seed, lang) {
  const t = newGame({ seed, lang });
  const { g, s } = t;
  for (let guard = 0; !s.over && guard < 900; guard++) {
    const h = g.HINTS.next(s, {});
    let did = false;
    if (h) { g.HINTS.mark(s, h); if (h.act && h.act.type) did = await g.HINTS.perform(s, h); }
    if (!did) {
      if (s.minute >= 25 * 60 - 1) g.CLOCK.sleep(s);
      else { const r = g.CLOCK.wait(s, 60); if (r.interrupt && r.interrupt.kind === 'window') g.CLOCK.sleep(s); }
    }
  }
  return t;
}

test('every line of a played week has a source from the fixed set, and passed through TALK.add', async () => {
  for (const [seed, lang] of [['seed-1', 'PL'], ['demo-3', 'EN']]) {
    const { g, s } = await playWeek(seed, lang);
    const seen = new Set();
    let n = 0;
    for (const [chat, list] of Object.entries(s.chats)) for (const m of list) {
      n++;
      assert.ok(SOURCES.includes(m.source), `${seed} ${chat} d${m.day} ${m.at}: source ${m.source}`);
      assert.ok(g.TALK.passed(m), `${seed} ${chat} d${m.day} ${m.at}: the line did not pass through TALK.add`);
      assert.equal(typeof m.id, 'string');
      assert.ok(m.at && m.day !== undefined && m.who);
      assert.equal(m.who === 'it', m.source === 'player' || m.source === 'ego');
      seen.add(m.source);
    }
    assert.ok(n > 30, 'a week has lines');
    for (const k of ['week', 'agenda', 'ego']) assert.ok(seen.has(k), `${seed}: no ${k} line in the week`);
  }
});

test('a line written by hand is not a line that passed through TALK.add', () => {
  const { g, s } = newGame();
  s.chats.adam.push({ who: 'npc', at: '15:00', day: 0, text: 'by hand' });
  assert.equal(g.TALK.passed(s.chats.adam[0]), false);
  const m = g.TALK.add(s, { chat: 'adam', who: 'npc', at: '15:01', text: 'by talk', source: 'week' });
  assert.equal(g.TALK.passed(m), true);
  assert.throws(() => g.TALK.add(s, { chat: 'adam', at: '15:02', text: 'x', source: 'stray' }), /unknown source/);
});

test('add files the one record, counts it unread and emits line.added; seen stamps it and zeroes the count', () => {
  const { g, s } = newGame();
  const events = [];
  g.BUS.on('line.added', e => events.push(['added', e.data.chat, e.source]));
  g.BUS.on('line.seen', e => events.push(['seen', e.data.chat, e.data.n]));
  const m = g.TALK.add(s, { chat: 'ania', who: 'npc', at: '15:05', day: 0, pair: ['hej', 'hey'], source: 'agenda' });
  assert.deepEqual(Object.keys(m).sort(), ['at', 'day', 'id', 'pl', 'seenAt', 'source', 'us', 'who']);
  assert.equal(m.seenAt, null);
  assert.equal(s.unread.ania, 1);
  assert.equal(g.TALK.unseen(s, 'ania').length, 1);
  assert.equal(g.TALK.unseen(s, 'ania')[0], m);
  assert.equal(g.TALK.last(s, 'ania'), m);
  const mine = g.TALK.add(s, { chat: 'ania', who: 'it', at: '15:06', text: 'czesc', source: 'player' });
  assert.ok(mine.seenAt, "the player's own line is seen when it is written");
  assert.equal(s.unread.ania, 1, "the player's line is not unread");
  assert.equal(g.TALK.last(s, 'ania', 'npc'), m);
  s.day = 0; s.minute = 910;
  assert.equal(g.TALK.seen(s, 'ania'), 1);
  assert.deepEqual(JSON.parse(JSON.stringify(m.seenAt)), { day: 0, minute: 910 });
  assert.equal(s.unread.ania, 0);
  assert.equal(g.TALK.unseen(s, 'ania').length, 0);
  assert.equal(g.TALK.seen(s, 'ania'), 0, 'nothing left to see: no second event');
  assert.deepEqual(events, [['added', 'ania', 'agenda'], ['added', 'ania', 'player'], ['seen', 'ania', 1]]);
});

test('one exchange emits player.sent, line.added, reply.queued, reply.typing, reply.delivered, line.added', async () => {
  const { g, s } = newGame({ seed: 'exchange' });
  const want = ['player.sent', 'line.added', 'reply.queued', 'reply.typing', 'reply.delivered', 'line.added'];
  const got = [];
  g.BUS.on('*', e => { if (want.includes(e.kind)) got.push(e.kind + ':' + (e.data.chat || '') + ':' + (e.source || '')); });
  g.PRESENCE.hold(s, 'adam', 'online', 60);
  await g.HINTS.perform(s, { id: 'say-test', act: { type: 'say', npc: 'adam', pl: 'czesc, co slychac?', en: 'hi, how are you?' } });
  // the real-time loop of the page (render-chat.js presenceLoop), driven by a fake clock: the reply is written as presenceReply does
  const replies = [];
  const hooks = { typing() {}, reply: (id, e, result, opts) => { replies.push(g.PIPE.turn(s, 'reply', id, e.text, { ...opts, answer: result })); } };
  for (let ms = 0, answered = []; !answered.length && ms < 120000; ms += 500) {
    answered = g.PRESENCE.pump(s, ms, hooks);
    await Promise.resolve();
  }
  await Promise.all(replies);
  assert.equal(replies.length, 1, 'the person answered');
  assert.deepEqual(got.map(x => x.split(':')[0]), want);
  assert.deepEqual(got.map(x => x.split(':')[2]), ['ego', 'ego', 'presence', 'presence', 'presence', 'reply.bank']);
  const last = s.chats.adam.at(-1);
  assert.equal(last.source, 'reply.bank');
  assert.equal(s.chats.adam.at(-2).source, 'ego');
});
