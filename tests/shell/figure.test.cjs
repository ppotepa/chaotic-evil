'use strict';
// The player's two faces (prototype/js/shell/figure.js): a devil or an angel at the corner of the window being typed in, none for neutral talk.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');
const { fakePage } = require('../helpers/fake-page.cjs');

const read = (d, f) => readFileSync(join(__dirname, '../../prototype/js', d, f + '.js'), 'utf8');
const loader = load({ suffix: `${read('shell', 'dialogs')}\n${read('shell', 'figure')}\n({OS, BUS, state})` });
function setup() {
  const page = fakePage();
  const g = loader.run({ ...sandbox(), document: page.document, setTimeout: page.setTimeout, clearTimeout: page.clearTimeout, window: {}, scaleFactor: 1, MutationObserver: class { observe() {} } });
  const win = page.document.createElement('section'); win.className = 'win'; page.frame.append(win);
  win.getBoundingClientRect = () => ({ left: 100, top: 50, right: 400, bottom: 300 });
  page.frame.getBoundingClientRect = () => ({ left: 0, top: 0 });
  const box = page.document.createElement('textarea'); box.closest = () => win; box.value = '';
  g.OS.input.field = n => (n === 'chat.box' ? box : null);
  const type = v => { box.value = v; g.OS.figure.check(box); };
  return { OS: g.OS, page, win, box, type };
}

test('a devil for working on a person, an angel for a kind act, one element switched', () => {
  const { OS, page, type } = setup();
  assert.equal(OS.figure.shown(), null);
  type('Pracowałem w banku');
  const el = page.document.querySelector('#egoFigure');
  assert.equal(el.dataset.side, 'devil'); assert.equal(OS.figure.shown(), 'devil');
  assert.equal(el.style.left, '354px'); assert.equal(el.style.top, '16px');
  type('Przepraszam, moja wina');
  assert.equal(OS.figure.shown(), 'angel'); assert.equal(el.dataset.side, 'angel');
  assert.equal(page.document.querySelectorAll('#egoFigure').length, 1);
});

test('neutral talk, an empty draft, a field that is not the chat box, a closing window hide it', () => {
  const { OS, page, type, box } = setup();
  type('Pracowałem w banku'); type('hej, co tam?');
  assert.equal(OS.figure.shown(), null);
  type('Pracowałem w banku'); type('');
  assert.equal(OS.figure.shown(), null);
  type('Pracowałem w banku');
  const other = page.document.createElement('textarea'); other.value = 'x'; OS.figure.check(other);
  assert.equal(OS.figure.shown(), 'devil', 'a stranger field changes nothing');
  page.document.querySelector('#egoFigure').classList.contains('hidden') && assert.fail('hidden');
  OS.figure.hide();
  assert.equal(OS.figure.shown(), null);
  assert.ok(page.document.querySelector('#egoFigure').classList.contains('hidden'));
});

test('the figure draws itself small for the balloon title', () => {
  const { OS } = setup();
  assert.match(OS.figure.svg('devil'), /width="20" height="20"/);
  assert.equal(OS.figure.svg('none'), '');
});
