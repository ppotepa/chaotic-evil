'use strict';
// A model reply to a late answer pays like the bank's (docs/game-model.md 7.9): positive image gains halved toward zero, a late boast after a deadline earns nothing.
const test = require('node:test');
const assert = require('node:assert/strict');
const { game } = require('../replies/helpers.cjs');

const TOMEK = ['przerwa na zmianie, nuda. co tam u ciebie?', 'break on shift, so bored. what are you up to?'];
const put = (s, day, min, extra = {}) => s.chats.tomek.push({ id: 't' + day + min, who: 'npc', source: 'week', day, at: '15:00', min, pl: TOMEK[0], us: TOMEK[1], seenAt: { day, minute: min }, ...extra });
const say = (g, s, text) => g.OFFLINE.sayOp(s, 'tomek', [text, text]);
// A model reply with the given IMG deltas to a line of It; late: the person's line is from the day before.
function run({ late, deltas = [4], until, boast }) {
  const { g, s } = game({ day: 2, minute: 1200 });
  put(s, late ? 1 : 2, 900, until ? { until: late ? 1440 + 1000 : 2 * 1440 + 1300 } : {});
  const text = boast || 'przykro mi, trzymaj sie';
  s.chats.tomek.push({ id: 'it-1', who: 'it', source: 'player', day: 2, at: '20:00', text });
  const stale = g.WORLD.lateOf(s, 'tomek').stale;
  const before = { ...s.world.img.tomek };
  if (boast) g.PIPE.turn(s, 'classify', 'tomek', text, { offline: true });
  const mid = { ...s.world.img.tomek };
  g.LLMHOOK.reply = () => ({ ops: [say(g, s, 'ok'), ...deltas.map((delta) => ({ kind: 'IMG', data: { npc: 'tomek', dim: 'trust', delta } }))] });
  const r = g.PIPE.turn(s, 'reply', 'tomek', text, { channel: 'chat', source: 'it-1' });
  return r.then((out) => ({ stale, via: out.via, trust: s.world.img.tomek.trust - mid.trust, use: s.world.img.tomek.usefulness - before.usefulness }));
}

test('a model reply to a late answer applies half the trust gain', async () => {
  const r = await run({ late: true });
  assert.equal(r.stale, true); assert.equal(r.via, 'model');
  assert.equal(r.trust, 2);
});
test('the same reply to a timely answer applies it in full', async () => {
  const r = await run({ late: false });
  assert.equal(r.stale, false);
  assert.equal(r.trust, 4);
});
test('a negative delta is not halved, an odd gain rounds toward zero', async () => {
  const r = await run({ late: true, deltas: [-4, 3] });
  assert.equal(r.trust, -4 + 1);
});
test('a boast after a passed deadline earns nothing on the model path either', async () => {
  const text = 'pracowalem w Londynie jako kierownik';
  const fresh = await run({ late: false, until: true, boast: text, deltas: [] });
  const late = await run({ late: true, until: true, boast: text, deltas: [] });
  assert.ok(fresh.use > 0, JSON.stringify(fresh));
  assert.ok(late.use <= 0, JSON.stringify(late));
});
