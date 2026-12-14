'use strict';
// EGO's balloon (prototype/js/shell/balloon.js) on a fake page: show and hide with their events, the buttons as named controls, the
// history through OS.dialog, and OS.notify placing its column above the balloon.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');
const { fakePage } = require('../helpers/fake-page.cjs');

const read = f => readFileSync(join(__dirname, '../../prototype/js/shell', f + '.js'), 'utf8');
const loader = load({ suffix: `${['dialogs', 'notices', 'power', 'balloon'].map(read).join('\n')}
  ({get state(){return state}, OS, BUS, SESSION})` });
function setup() {
  const page = fakePage();
  const g = loader.run({ ...sandbox(), document: page.document, setTimeout: page.setTimeout, clearTimeout: page.clearTimeout, window: {}, scaleFactor: 1, MutationObserver: class { observe() {} } });
  g.state.started = true; g.state.region = 'PL';
  const seen = [];
  g.BUS.on('*', e => { if (/^(balloon|control|dialog)\./.test(e.kind)) seen.push(e.kind + (e.data.id ? ':' + e.data.id : '') + (e.data.name ? ':' + e.data.name : '')); });
  return { g, OS: g.OS, page, seen, s: g.state };
}
const offer = { id: 'zegar:goal', kind: 'zegar', side: 'devil', pl: 'Cel na dzis', en: 'Goal for today', act: { type: 'wait' } };

test('show draws the balloon with its buttons as named controls and announces it; hide takes it away', () => {
  const { OS, page, seen } = setup();
  assert.equal(OS.balloon.shown(), false);
  OS.balloon.show(offer);
  assert.equal(OS.balloon.shown(), true);
  const el = page.document.querySelector('#egoHint');
  assert.ok(el && !el.classList.contains('hidden'));
  assert.match(el.innerHTML, /Cel na dzis/);
  for (const a of ['ego.close', 'ego.do']) assert.ok(el.innerHTML.includes('data-act="' + a + '"'), a);
  OS.balloon.hide();
  assert.equal(OS.balloon.shown(), false);
  OS.balloon.hide();   // a second hide says nothing
  assert.deepEqual(seen.filter(x => /^balloon/.test(x)), ['balloon.shown:zegar:goal', 'balloon.hidden:zegar:goal']);
});

test('a press on a button comes back as control.activated with the name of the control', () => {
  const { OS, seen } = setup();
  let got = 0;
  OS.control('ego.do', () => { got++; });
  OS.input.activate('ego.do');
  assert.equal(got, 1);
  assert.ok(seen.includes('control.activated:ego.do'));
});

test('the history is a popup of OS.dialog (id egoLog) that holds nothing and closes through its control', () => {
  const { g, OS, s, page, seen } = setup();
  OS.balloon.history([{ label: 'Dzien 1', items: [{ minute: 900, side: 'devil', pl: 'wpis', en: 'entry' }] }]);
  assert.equal(OS.dialog.isOpen('egoLog'), true);
  assert.deepEqual(JSON.parse(JSON.stringify(g.SESSION.held(s))), [], 'a popup holds nothing: the game goes on behind the history');
  assert.match(page.document.querySelector('#egoLog').innerHTML, /wpis/);
  OS.input.activate('ego.logclose');
  assert.equal(OS.dialog.isOpen('egoLog'), false);
  assert.deepEqual(seen.filter(x => /^dialog/.test(x)), ['dialog.opened:egoLog', 'dialog.closed:egoLog']);
});

test('the balloon reports its height (0 while hidden) and "working" disables its Zrob to button', () => {
  const { OS, page } = setup();
  assert.equal(OS.balloon.height(), 0);
  OS.balloon.show(offer);
  page.document.querySelector('#egoHint').offsetHeight = 80;
  assert.equal(OS.balloon.height(), 80);
  OS.balloon.working(true);
  assert.ok(page.document.querySelector('#egoHint').classList.contains('working'));
  OS.balloon.hide();
  assert.equal(OS.balloon.height(), 0);
});

test('OS.notify.place asks the balloon for its height, so the notices stand above it', () => {
  const { OS, page } = setup();
  const col = page.document.createElement('div'); col.id = 'presenceToasts'; page.frame.append(col);
  const calls = [];
  const real = OS.balloon.height;
  OS.balloon.height = () => { calls.push(1); return real(); };
  OS.notify.place();
  assert.ok(calls.length >= 1, 'the column of notices read the balloon');
  OS.balloon.show(offer); page.document.querySelector('#egoHint').offsetHeight = 100;
  OS.notify.place();
  assert.equal(col.style.bottom, 'calc(var(--task,34px) + ' + (8 + 110) + 'px)', 'the column stands above the balloon (the balloon height plus a gap of 10, over the same base as the balloon)');
});
