'use strict';
// @NOW carries the person's usual hours today and the minutes left in the current range (under 45).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const campaign = load({ suffix: '({initial, WORLD, WCL, SCHEDULE})' });
function frame(id, day, minute) {
  const g = campaign.run(sandbox());
  const s = g.initial();
  s.started = true; s.day = day; s.minute = minute;
  g.WORLD.ensure(s);
  const text = g.WCL.encode(g.WORLD.buildView(s, id, 'reply'), { kind: 'reply', npc: id });
  return { g, s, now: text.split('\n').find((l) => l.startsWith('@NOW ')) };
}

test('a night owl has his hours on @NOW', () => {
  const { now } = frame('jacek', 1, 22 * 60 + 30);
  assert.match(now, / hours:22:00-01:00/);
});

test('twenty minutes before the end of a range: left:20', () => {
  const { g, s } = frame('jacek', 1, 22 * 60);
  const r = g.SCHEDULE.today('jacek', s)[0];
  const { now } = frame('jacek', 1, r.to - 20);
  assert.match(now, / left:20\b/);
  assert.doesNotMatch(frame('jacek', 1, 22 * 60 + 5).now, / left:/);
});

test('a frame without ranges omits both', () => {
  const g = campaign.run(sandbox());
  const view = { now: { at: 'home', since: '10:00', until: '10:20', energy: 'mid' } };
  const s = g.initial();
  const t = g.WCL.encode(Object.assign(g.WORLD.buildView(s, 'jacek', 'reply'), view), { kind: 'reply', npc: 'jacek' });
  const now = t.split('\n').find((l) => l.startsWith('@NOW '));
  assert.doesNotMatch(now, /hours:|left:/);
});
