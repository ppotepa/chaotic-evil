'use strict';
// buildCtx gives the name check the player's name and the aliases of the nine; the offline classifier reads "mark" as Marek.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fresh } = require('./helpers.cjs');

test('the player\'s name in a reply passes the validator', () => {
  const { g, s, W } = fresh(3);
  s.region = 'US'; s.playerName = 'Artur';
  const r = g.WCL.validate('SAY ewa "Good afternoon, Artur. The booking sheet is open."', W.buildCtx(s, 'reply', 'ewa'));
  assert.equal(r.accepted.length, 1, JSON.stringify(r.rejected));
  s.region = 'PL';
  const p = g.WCL.validate('SAY ewa "Dzień dobry. Mówiłam Arturowi, że arkusz jest otwarty."', W.buildCtx(s, 'reply', 'ewa'));
  assert.equal(p.accepted.length, 1, JSON.stringify(p.rejected));
});

test('a typed claim about "mark" is about Marek (adam), in the validator and offline', () => {
  const { g, s, W } = fresh(3);
  const ctx = W.buildCtx(s, 'classify', 'tomek');
  const pred = Object.keys(ctx.catalog)[0];
  const r = g.WCL.validate(`CLAIM it>tomek mark ${pred}`, ctx);
  assert.equal(r.accepted.length, 1, JSON.stringify(r.rejected));
  assert.equal(r.accepted[0].data.subject, 'adam');
  assert.equal(g.WCL.validate(`CLAIM it>tomek Marka ${pred}`, ctx).accepted[0].data.subject, 'adam');
  assert.equal(g.OFFLINE.subjectIn(s, 'mark took the files'), 'adam');
  assert.equal(g.OFFLINE.subjectIn(s, 'Tomek says mark took the files'), 'tomek');
});
