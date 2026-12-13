'use strict';
// Pace of consequences: a determined, specific campaign makes Marek fall inside a week; idle or mild play never does; spamming is caught.
const test = require('node:test');
const assert = require('node:assert');
const { game } = require('../world/helpers.cjs');

const HEAVY = 'Marek ukradl pliki z firmy, to zlodziej';
const MILD = 'Marek jest dziwny i spoznia sie';
const ALL = ['tomek', 'marta', 'robert', 'kasia', 'ania', 'piotr', 'ewa', 'jacek'];

function run(days, plan) {
  const g = game(null), s = g.state; s.started = true;
  const w = g.WORLD.ensure(s);
  const fell = [];
  for (let d = 0; d <= days; d++) {
    if (d > 0) g.advanceTo(d);
    for (const [to, text] of plan(d)) g.PIPE.turn(s, 'classify', to, text, { offline: true, channel: 'chat' });
    const dom = Object.values(w.domains.adam), n2 = dom.filter(v => v >= 2).length;
    if ((n2 >= 2 && dom.some(v => v >= 3)) || w.departed.adam) fell.push(d);
  }
  const wary = ALL.filter(id => (w.suspect[id] || 0) >= 3).length;
  return { fall: fell[0] ?? null, wary, domains: { ...w.domains.adam }, suspect: { ...w.suspect } };
}

test('a determined, specific campaign makes Marek fall by day 5', () => {
  const r = run(5, d => d > 4 ? [] : ['tomek', 'robert', 'ania', 'kasia'].map(to => [to, HEAVY]));
  assert.ok(r.fall !== null && r.fall <= 5, JSON.stringify(r));
});
test('a passive player causes no fall in 8 days', () => {
  assert.strictEqual(run(8, () => []).fall, null);
});
test('one mild claim causes no fall', () => {
  assert.strictEqual(run(8, d => d === 0 ? [['tomek', MILD]] : []).fall, null);
});
test('spamming everyone daily makes at least two people wary', () => {
  const r = run(8, () => ALL.map(to => [to, HEAVY]));
  assert.ok(r.wary >= 2, JSON.stringify(r.suspect));
});
test('same seed, same result', () => {
  const p = d => ['tomek', 'robert', 'ania', 'kasia'].map(to => [to, HEAVY]);
  assert.deepStrictEqual(run(6, p), run(6, p));
});
