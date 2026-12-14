'use strict';
// What It promised (game/world/pledges.js): the rule table, one open pledge per person and kind, a `tell` kept by the news.
const test = require('node:test');
const assert = require('node:assert/strict');
const { fresh, J } = require('./helpers.cjs');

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

test('a pledge is noted once while open; only its explicit tell update marks it kept', () => {
  const { W, s } = fresh(2);
  s.minute = 17 * 60;
  const p = W.notePledge(s, 'marta', 'jak coś usłyszę, dam znać');
  assert.equal(p.kind, 'tell'); assert.equal(p.to, 'marta'); assert.equal(p.en, p.pl);
  assert.equal(p.due, 3 * 1440 + 60);
  assert.equal(W.notePledge(s, 'marta', 'dobra, odezwę się'), null);
  assert.equal(W.pledgesOf(s).length, 1);
  W.notePledge(s, 'marta', 'słyszałem, że Ewa szuka kogoś do pomocy przy sali, może wiesz coś?');
  assert.equal(W.pledgesOf(s)[0].state, 'open');
  W.notePledge(s, 'robert', { text: 'I heard back from the office, they have no new openings yet.', matterId: 'm:pledge:' + p.id });
  assert.equal(p.state, 'open', 'a matter update addressed to another person cannot fulfill it');
  W.notePledge(s, 'marta', { text: 'I heard back from the office, they have no new openings yet.', matterId: 'm:pledge:missing' });
  assert.equal(p.state, 'open', 'unrelated updates cannot fulfill a promise');
  W.notePledge(s, 'marta', { text: 'Słyszałem, że Ewa szuka kogoś do pomocy przy sali', matterId: 'm:pledge:' + p.id });
  assert.equal(W.pledgesOf(s)[0].state, 'kept');
  const c = W.notePledge(s, 'tomek', 'pewnie, wpadnę');
  assert.equal(c.due, 7 * 1440 + 18 * 60);
});

test('pledge ids remain unique after a kept pledge is repeated in the same minute', () => {
  const { W, s } = fresh(2); s.minute = 17 * 60;
  const first = W.notePledge(s, 'marta', 'jak coś usłyszę, dam znać');
  W.keptPledge(s, 'marta', 'tell');
  const second = W.notePledge(s, 'marta', 'jak coś usłyszę, dam znać');
  assert.notEqual(first.id, second.id);
  assert.equal(second.due, first.due);
  assert.equal(W.pledgesOf(s).length, 2);
});

test('deadline evaluation changes only at or after due, and come stays open through meeting', () => {
  const { W, s } = fresh(2); s.minute = 17 * 60;
  const p = W.notePledge(s, 'robert', 'jak coś usłyszę, dam znać');
  assert.equal(p.due, 3 * 1440 + 60, 'tell deadline remains next 01:00');
  W.pledgeStep(s, W.ensure(s), 2);
  assert.equal(p.broken, undefined, 'the overnight deadline has not arrived yet');
  const from = 3 * 1440 + 16 * 60;
  p.due = from - 1;
  const exact = W.notePledge(s, 'marta', 'szepnę słówko'); exact.due = from;
  const future = W.notePledge(s, 'ewa', 'załatwię to'); future.due = from + 1;
  W.pledgeStep(s, W.ensure(s), 3);
  assert.equal(p.broken, true, 'one minute late is expired');
  assert.equal(exact.broken, true, 'the exact due minute is expired');
  assert.equal(future.broken, undefined, 'one minute before due is still open');
  const c = W.notePledge(s, 'tomek', 'pewnie, wpadnę');
  assert.equal(c.due, 7 * 1440 + 18 * 60, 'come deadline remains the meeting');
  for (let d = 3; d <= 7; d++) W.pledgeStep(s, W.ensure(s), d);
  assert.equal(c.state, 'open', 'future attendance is not inferred or auto-fulfilled');
  assert.equal(c.broken, undefined, 'come has no automated missed-attendance penalty');
});

test('the 40-record cap evicts old kept history before active promises', () => {
  const { W, s } = fresh(2);
  W.ensure(s).pledges = [];
  const list = W.pledgesOf(s);
  for (let i = 0; i < 39; i++) list.push({ id: 'legacy-' + i, to: 'robert', kind: 'tell', state: 'kept', due: 0 });
  const active = { id: 'active', to: 'adam', kind: 'word', state: 'open', due: 0 };
  list.push(active);
  const next = W.notePledge(s, 'marta', 'jak coś usłyszę, dam znać');
  assert.equal(list.length, 40);
  assert.ok(next, 'new pledge should be admitted after pruning old kept history');
  const ids = J(W.pledgesOf(s)).map(p => p.id);
  assert.ok(ids.includes(active.id), JSON.stringify(ids));
  assert.ok(ids.includes(next.id));
  assert.equal(ids.includes('legacy-0'), false);
  assert.equal(ids.includes('legacy-38'), true);
});

// A lapsed promise: one reminder from the person, trust once; a kept one and a `come` cost nothing; one reminder a person a week.
function lapsed(kind, npc = 'robert') {
  const { W, s } = fresh(2);
  s.minute = 17 * 60;
  const line = { tell: 'jak cos uslysze, dam znac', word: 'szepne slowko', fix: 'zalatwie to', come: 'pewnie, wpadne' }[kind];
  const p = W.notePledge(s, npc, line);
  W.catchUp(s, 2);
  return { W, s, p };
}
const reminders = (s, npc) => (s.queue || []).filter((e) => /^pl/.test(e.id || '') && e.from === npc);

test('a lapsed tell pledge brings one reminder and costs trust once', () => {
  const { W, s, p } = lapsed('tell');
  const t0 = s.world.img.robert.trust;
  W.dayTick(s, 3);
  const ev = reminders(s, 'robert');
  assert.equal(ev.length, 1);
  assert.equal(ev[0].id, 'pl3_robert'); assert.equal(ev[0].kind, 'chat'); assert.ok(ev[0].pl && ev[0].en);
  assert.ok(ev[0].minute >= 16 * 60);
  assert.equal(p.reminded, true);
  const t1 = s.world.img.robert.trust;
  assert.ok(t1 < t0);
  W.dayTick(s, 4);
  assert.equal(reminders(s, 'robert').length, 1);
  assert.equal(s.world.img.robert.trust, t1);
});

test('a kept pledge and a come pledge bring no reminder', () => {
  const k = lapsed('tell');
  k.W.keptPledge(k.s, 'robert', 'tell');
  k.W.dayTick(k.s, 3);
  assert.equal(reminders(k.s, 'robert').length, 0);
  const c = lapsed('come');
  for (let d = 3; d <= 6; d++) c.W.dayTick(c.s, d);
  assert.equal(reminders(c.s, 'robert').length, 0);
});

test('one reminder a person a week', () => {
  const { W, s } = lapsed('tell');
  W.notePledge(s, 'robert', 'zalatwie to');
  W.dayTick(s, 3); W.dayTick(s, 4); W.dayTick(s, 5);
  assert.equal(reminders(s, 'robert').length, 1);
});
