'use strict';
// What It promised (game/world/pledges.js): the rule table, one open pledge per person and kind, a `tell` kept by the news.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fresh } = require('./helpers.cjs');

test('each kind is read in Polish and in English; a plain line is no pledge', () => {
  const { W } = fresh(2);
  const cases = [['come', 'pewnie, wpadnę', 'sure, count me in'], ['word', 'mogę za tobą szepnąć słówko', "I'll put in a word for you"],
    ['tell', 'jak coś usłyszę, dam znać', "I'll ping you the name tomorrow"], ['fix', 'załatwię ci taniej', "I'll sort it, no worries"]];
  for (const [kind, pl, en] of cases) {
    assert.equal(W.pledgeIn(pl)?.kind, kind, pl);
    assert.equal(W.pledgeIn(en)?.kind, kind, en);
  }
  assert.equal(W.pledgeIn('fajnie, a co u ciebie?'), null);
  assert.equal(W.pledgeIn('nice photos, really'), null);
});

test('a pledge is noted once per person and kind while open; a tell is kept by later news', () => {
  const { W, s } = fresh(2);
  s.minute = 17 * 60;
  const p = W.notePledge(s, 'marta', 'jak coś usłyszę, dam znać');
  assert.equal(p.kind, 'tell'); assert.equal(p.to, 'marta'); assert.equal(p.en, p.pl);
  assert.equal(p.due, 3 * 1440 + 60);
  assert.equal(W.notePledge(s, 'marta', 'dobra, odezwę się'), null);
  assert.equal(W.pledgesOf(s).length, 1);
  W.notePledge(s, 'marta', 'ok');   // too short to be news
  assert.equal(W.pledgesOf(s)[0].state, 'open');
  W.notePledge(s, 'marta', 'słyszałem, że Ewa szuka kogoś do pomocy przy sali');
  assert.equal(W.pledgesOf(s)[0].state, 'kept');
  const c = W.notePledge(s, 'tomek', 'pewnie, wpadnę');
  assert.equal(c.due, 7 * 1440 + 18 * 60);
});
