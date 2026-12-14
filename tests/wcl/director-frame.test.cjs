'use strict';
// The director's frame carries what the rules director reads: the beliefs of a rumour, the open @THREAD, every NPC's real
// @LIFE stages, the image of It, @TOWN counts and today's world log as @NEWS, inside the frame budget.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fresh, seed } = require('../world/helpers.cjs');
const { LIM } = require('../../prototype/js/game/wcl/base.js');

function playedDay() {
  const { g, s, W } = fresh(3);
  seed(W, s, 'adam', 'was_let_go', ['tomek', 'piotr'], 80);
  g.PIPE.applyDay(s);
  return { g, s, W };
}
const frame = (g, s) => g.WCL.encode(g.WORLD.buildView(s, null, 'director'), 'director');
const lines = (t, kind) => t.split('\n').filter((l) => l.startsWith(kind + ' '));

test('director frame: @BEL of the rumour, the open @THREAD, @LIFE equal to the world, real @TOWN, under the cap', () => {
  const { g, s, W } = playedDay();
  const t = frame(g, s), w = W.ensure(s);
  const bel = lines(t, '@BEL').filter((l) => / was_let_go /.test(l) && />adam /.test(l));
  const holders = w.beliefs.filter((b) => b.subject === 'adam' && b.pred === 'was_let_go').length;
  assert.ok(holders >= 2 && bel.length === holders, t);
  const th = W.threads(s);
  assert.ok(th.length >= 1, 'a thread is open');
  assert.equal(lines(t, '@THREAD').length, th.length);
  assert.ok(lines(t, '@THREAD').some((l) => l.startsWith('@THREAD adam was_let_go ')), t);
  for (const id of g.CATALOG_DATA.NPC_IDS.filter((n) => !w.departed[n])) {
    const l = lines(t, '@LIFE').find((x) => x.startsWith(`@LIFE ${id} `));
    assert.ok(l, `@LIFE ${id}`);
    for (const [d, v] of Object.entries(w.domains[id])) assert.ok(l.includes(` ${d}:${v}`), `${l} ${d}:${v}`);
    assert.ok(lines(t, '@IMG').some((x) => x.startsWith(`@IMG ${id}>it `)), `@IMG ${id}`);
  }
  assert.match(lines(t, '@TOWN')[0], new RegExp(` threads:${th.length}`));
  assert.ok(t.length <= LIM.budget, `${t.length} chars`);
  assert.equal(frame(g, s), t, 'deterministic');
});

test('director frame: today\'s life steps of the world log come as @NEWS, at most two lines of 90', () => {
  const { g, s, W } = fresh(4);
  const w = W.ensure(s);
  w.log.push({ type: 'life', day: 4, npc: 'adam', domain: 'work', stage: 2, why: 'was_let_go' }, { type: 'life', day: 3, npc: 'ewa', domain: 'home', stage: 2 });
  const news = lines(frame(g, s), '@NEWS');
  assert.equal(news.length, 1);
  assert.equal(news[0], '@NEWS "adam work:2 why:was_let_go"');
});
