'use strict';
// The traces of the day (the ladder's chat lines, data-ladder-content.js) are lines of the person who speaks: first person, their register, and a story
// going round is told only when the world recorded that it spread (pipeline.js fillLine passes the record to ladderPick).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const game = load({ suffix: '({get state(){return state}, WORLD, CLOCK, PIPE, LADDER_LINES, LADDER_CASUAL, ladderPick, ladderFill})' });
const g = game.run(sandbox());

test('the lines about someone who cannot be reached are in the first person of the speaker, not a report', () => {
  for (const e of g.LADDER_LINES.cutoff) {
    for (const t of [e.c[0], e.p[0], e.c[1], e.p[1]]) assert.match(t.toLowerCase(), /(nie mog|dzwoni|dzwoń|pisz|jestem|i haven't|i keep|i write|i'm|i am)/, t);
    assert.doesNotMatch(e.c[0], /[ąćęłńóśźż]/i, 'the casual voice has no diacritics: ' + e.c[0]);
    assert.doesNotMatch(e.c[0], /^\{n\}/, 'does not open as a report about the person');
  }
});

test('Ania writes like the casual five: no diacritics in what she says', () => {
  assert.equal(g.LADDER_CASUAL.has('ania'), true);
  assert.equal(g.LADDER_CASUAL.has('marta'), false);
});

test('"someone spread it" is said only when the world recorded a spread; with none another line is picked', () => {
  const th = { subject: 'adam', stage: 2, key: 'files' };
  const needing = g.LADDER_LINES.confront.filter(e => e.needs === 'spread');
  assert.ok(needing.length >= 1, 'the spread lines are marked');
  for (let stage = 0; stage < 8; stage++) {
    const without = g.ladderPick(g.LADDER_LINES.confront, { ...th, stage }, 'adam', { spread: false });
    assert.equal(/rozpus|rozni|spread/.test(without[0] + without[1]), false, 'no spread told without the record: ' + without[0]);
    const reversal = g.ladderPick(g.LADDER_LINES.reversal, { ...th, stage }, 'marta', { spread: false });
    assert.equal(/ktoś|ktos|someone/.test(reversal[0] + ' ' + reversal[1]) && /rozn|rozp|spread|puścił|puscil/.test(reversal[0] + ' ' + reversal[1]), false, reversal[0]);
  }
  const seen = new Set();
  for (let stage = 0; stage < 12; stage++) seen.add(g.ladderPick(g.LADDER_LINES.confront, { ...th, stage }, 'adam', { spread: true })[0]);
  assert.ok([...seen].some(t => /rozni|rozpus/.test(t)), 'with the record the line can be picked');
});

test('no trace says "half the town knows"', () => {
  for (const [kind, list] of Object.entries(g.LADDER_LINES)) for (const e of list) for (const t of [e.c[0], e.p[0], e.c[1], e.p[1]])
    assert.doesNotMatch(t, /pol miasta|pół miasta|half the town/i, kind + ': ' + t);
});
