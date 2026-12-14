'use strict';
// Rows of the week that take something for granted (who told whom, what was agreed) carry a condition on the world's record, and a plain form or a skip
// when it does not hold (docs/game-model.md 14b item 9). The condition is asked again when the line is due.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const game = load({ suffix: '({get state(){return state}, BUS, TALK, TALK_ORDER, CLOCK, WORLD, WEEK})' });
function fresh() {
  const g = game.run(sandbox());
  const st = g.state;
  st.started = true; g.WORLD.ensure(st).seed = 'rows';
  g.CLOCK.start(st);
  st.queue = []; st.weekLoaded = [0, 1, 2, 3, 4, 5, 6, 7];
  return g;
}
const row = (g, id) => g.WEEK.events.find(e => e.id === id);
const believe = (g, holder, via, c = 60) => g.state.world.beliefs.push({ holder, subject: 'adam', pred: 'took_files', c, day: 0, via });

test('the covered form says "what you told me" only to a person Artur told himself', () => {
  const g = fresh(), r = row(g, 'w5_2225_tomek');
  assert.ok(r && r.forms && r.forms.covered, 'the row has a covered form');
  believe(g, 'tomek', ['marta', 'it']);   // the story reached him through someone
  assert.equal(g.TALK_ORDER.form(g.state, r).pl, r.pl, 'not told by Artur: the plain row');
  g.state.world.beliefs.length = 0;
  believe(g, 'tomek', ['it']);
  assert.equal(g.TALK_ORDER.form(g.state, r).pl, r.forms.covered.pl, 'told by Artur: the covered form');
});

test('Robert asks about the date only when the story reached him; Kasia quotes Halina only when Halina knows', () => {
  const g = fresh(), C = g.WEEK.conditions;
  assert.equal(row(g, 'w5_2010_robert').if, 'robert_heard');
  assert.equal(row(g, 'w5_1940_kasia').if, 'halina_knows');
  assert.equal(C.robert_heard(g.state), false);
  believe(g, 'robert', ['marta', 'it'], 45);
  assert.equal(C.robert_heard(g.state), true);
  assert.equal(C.halina_knows(g.state), false);
  believe(g, 'neighbour_halina', ['ania', 'it'], 53);
  assert.equal(C.halina_knows(g.state), true);
});

test('Robert reports Marek\'s call only when Artur sent Marek to the shop and Marek agreed', () => {
  const g = fresh(), st = g.state, C = g.WEEK.conditions;
  assert.equal(row(g, 'w5_2045_robert').if, 'robert_marek_called');
  assert.equal(C.robert_marek_called(st), false, 'nothing sent');
  st.chats.adam.push({ who: 'it', day: 4, min: 900, at: '15:00', text: 'Robert z warsztatu przy rynku szuka kogoś do napraw. napisz do niego jutro', source: 'ego' });
  assert.equal(C.robert_marek_called(st), false, 'sent, but Marek never agreed');
  st.world.log.push({ type: 'agree', npc: 'adam', day: 4, what: 'pisze do niego' });
  assert.equal(C.robert_marek_called(st), true);
  believe(g, 'robert', ['it'], 60);   // the smear reached Robert's circle: the honest row is not his
  assert.equal(C.robert_marek_called(st), false);
});

test('Kasia thanks for the nudge only when Artur wrote to her', () => {
  const g = fresh(), st = g.state, r = row(g, 'w4_1940_kasia');
  assert.ok(r.forms && r.forms.when === 'wrote_kasia' && r.forms.plain);
  assert.equal(g.TALK_ORDER.form(st, r).pl, r.forms.plain.pl, 'Artur never wrote to her');
  assert.equal(/wcześniejsze przypomnienie/.test(r.forms.plain.pl), false);
  st.chats.kasia.push({ who: 'it', day: 1, min: 900, at: '15:00', text: 'hej', source: 'ego' });
  assert.equal(g.TALK_ORDER.form(st, r).pl, r.pl);
});

test('a row with a condition is dropped at delivery when the condition no longer holds', () => {
  const g = fresh(), st = g.state;
  believe(g, 'robert', ['it'], 60);
  st.weekLoaded = [0, 1, 2, 3, 4];
  g.CLOCK.loadDay(st, 5);
  const q = st.queue.find(e => e.id === 'w5_2010_robert');
  assert.ok(q && q.cond === 'robert_heard', 'scheduled with its condition');
  st.world.beliefs.length = 0;   // the belief is gone before the line is due
  st.day = 5; st.minute = 20 * 60 + 9;
  g.CLOCK.tick(st); g.CLOCK.tick(st);
  assert.equal(st.chats.robert.some(m => m.week === 'w5_2010_robert'), false);
  assert.equal(st.queue.some(e => e.id === 'w5_2010_robert'), false, 'dropped, not held');
});
