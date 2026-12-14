'use strict';
// The pace of EGO's own steps: boasts, endorsements, plants and reminders to different people are spaced; answers never wait.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loader } = require('../replies/helpers.cjs');
const { sandbox } = require('../helpers/game.cjs');
function game(minute = 900) {
  const g = loader.run(sandbox()), s = g.state;
  s.started = true; s.region = 'PL'; g.WORLD.ensure(s).seed = 'pace'; g.CLOCK.start(s);
  s.day = 0; s.minute = minute;
  return { g, s };
}
const step = (fam, who) => ({ id: 'okazja:' + fam + ':' + who, who, kind: 'okazja', act: { to: who } });
const take = (g, s, fam, who) => g.EGO.rules.spend(s, step(fam, who));

test('two boasts to two people in the same minute are not both offered; the second comes after the gap', () => {
  const { g, s } = game();
  const R = g.EGO.rules;
  assert.equal(R.paced(s, step('boast', 'tomek')), false);
  take(g, s, 'boast', 'tomek');
  assert.equal(R.paced(s, step('boast', 'marta')), true);
  s.minute += 19; assert.equal(R.paced(s, step('boast', 'marta')), true);
  s.minute += 1; assert.equal(R.paced(s, step('boast', 'marta')), false);
});

test('an answer, another family and the same person are not held back', () => {
  const { g, s } = game();
  const R = g.EGO.rules;
  take(g, s, 'boast', 'tomek');
  assert.equal(R.paced(s, step('answer', 'marta')), false);
  assert.equal(R.paced(s, step('plant', 'marta')), false);
  assert.equal(R.paced(s, step('boast', 'tomek')), false);
});

test('at most three of a family in one game hour', () => {
  const { g, s } = game();
  const R = g.EGO.rules;
  for (const [w, d] of [['a', 0], ['b', 20], ['c', 20]]) { s.minute += d; take(g, s, 'remind', w); }
  s.minute += 19; assert.equal(R.paced(s, step('remind', 'd')), true, 'the fourth within the hour waits');
  s.minute += 1; assert.equal(R.paced(s, step('remind', 'd')), false, 'the first fell out of the hour');
});
