'use strict';
// The night with a model director (PIPE.dayAsync): a model answer that leaves the town still (no op, or none the engine kept)
// lets the rules director act that night; the model's answer is still reported to the model client.
const test = require('node:test');
const assert = require('node:assert/strict');
const { newGame } = require('../helpers/game.cjs');

function night(answer) {
  const { g } = newGame({ seed: 'director-fallback' });
  const st = g.state, reports = [];
  let rules = 0;
  const real = g.OFFLINE.director;
  g.OFFLINE.director = (...a) => { rules++; return [...real(...a), g.OFFLINE.sayOp(st, 'adam', 'hej')]; };
  g.LLMHOOK.director = async () => ({ ...answer, callId: 'c1' });
  g.LLMHOOK.done = (id, res) => reports.push({ id, res });
  return { run: () => g.PIPE.dayAsync(st), reports, rules: () => rules };
}

test('a model director with no ops: the rules director runs that night and the answer is reported', async () => {
  const n = night({ ops: [] });
  const r = await n.run();
  assert.equal(n.rules(), 1);
  assert.ok(r.applied.length > 0, 'the rules director acted');
  assert.equal(n.reports.length, 1);
  assert.equal(n.reports[0].id, 'c1');
  assert.equal(n.reports[0].res.via, 'model');
  assert.equal(n.reports[0].res.applied.length, 0);
});

test('a model director whose every op the engine drops: the rules director runs; the drops are reported', async () => {
  const n = night({ ops: [{ kind: 'SUSPECT', data: { npc: 'nobody', delta: 5 } }, { kind: 'LIFE', data: { npc: 'nobody', domain: 'work', stage: 9, why: 'x' } }] });
  const r = await n.run();
  assert.equal(n.rules(), 1);
  assert.equal(n.reports.length, 1);
  assert.equal(n.reports[0].res.applied.length, 0);
  assert.ok(n.reports[0].res.dropped.length >= 1, 'the drops reach the report');
  assert.ok(r.applied.length > 0, 'the rules director acted');
});

test('a model director with an applied op: the rules director stays out', async () => {
  const { g } = newGame({ seed: 'director-fallback' });
  const st = g.state;
  let rules = 0;
  const real = g.OFFLINE.director;
  g.OFFLINE.director = (...a) => { rules++; return real(...a); };
  g.LLMHOOK.director = async () => ({ ops: [g.OFFLINE.sayOp(st, 'adam', 'hej')], callId: 'c2' });
  const r = await g.PIPE.dayAsync(st);
  assert.ok(r.applied.length > 0);
  assert.equal(rules, 0);
});
