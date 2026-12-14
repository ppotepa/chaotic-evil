'use strict';
// OS.dialog (prototype/js/shell/dialogs.js) on a fake page: the hold on SESSION, nesting, top(), events, the screen on #overlay.
const test = require('node:test');
const assert = require('node:assert/strict');
const { shellGame } = require('../helpers/fake-page.cjs');

const J = x => JSON.parse(JSON.stringify(x));
function setup() {
  const t = shellGame();
  const seen = [];
  t.g.BUS.on('dialog.opened', e => seen.push('opened ' + e.data.id + ':' + e.data.kind));
  t.g.BUS.on('dialog.closed', e => seen.push('closed ' + e.data.id + ':' + e.data.kind));
  t.seen = seen; t.held = () => J(t.g.SESSION.held(t.s));
  return t;
}
const card = (t, id = 'goalCard') => t.OS.dialog.open('card', { id, className: 'goal-card', content: '<p>x</p>' });

test('open sets one hold under the dialog id, close releases it', () => {
  const t = setup();
  assert.equal(t.OS.dialog.isOpen(), false);
  const el = card(t);
  assert.equal(el.id, 'goalCard');
  assert.equal(el.attrs.role, 'dialog');
  assert.ok(el.isConnected, 'the card is in the page');
  assert.equal(t.OS.dialog.isOpen(), true);
  assert.equal(t.OS.dialog.isOpen('goalCard'), true);
  assert.equal(t.OS.dialog.isOpen('card'), true, 'a kind can be asked as well');
  assert.deepEqual(t.held(), ['goalCard']);
  assert.equal(t.OS.dialog.close('goalCard'), true);
  assert.equal(el.isConnected, false);
  assert.deepEqual(t.held(), []);
  assert.equal(t.OS.dialog.isOpen(), false);
  assert.equal(t.OS.dialog.close('goalCard'), false, 'closing twice is harmless');
});

test('dialogs nest: top() is the last opened, each holds on its own, events come in order', () => {
  const t = setup();
  card(t, 'goalCard');
  t.OS.dialog.open('diary', { id: 'daySummary', tag: 'section', className: 'ds-win', content: '' });
  assert.deepEqual(J(t.OS.dialog.top()), { id: 'daySummary', kind: 'diary' });
  assert.deepEqual(t.held(), ['goalCard', 'daySummary']);
  t.OS.dialog.close('daySummary');
  assert.deepEqual(J(t.OS.dialog.top()), { id: 'goalCard', kind: 'card' });
  assert.deepEqual(t.held(), ['goalCard']);
  t.OS.dialog.close('goalCard');
  assert.equal(t.OS.dialog.top(), null);
  assert.deepEqual(t.seen, ['opened goalCard:card', 'opened daySummary:diary', 'closed daySummary:diary', 'closed goalCard:card']);
});

test('a screen on #overlay shows it, makes the frame inert, and replaces the screen before it', () => {
  const t = setup();
  assert.equal(t.page.overlay.classList.contains('hidden'), true);
  t.OS.dialog.open('screen', { id: 'menu', content: '<b>menu</b>' });
  assert.equal(t.page.overlay.classList.contains('hidden'), false);
  assert.equal(t.page.overlay.innerHTML, '<b>menu</b>');
  assert.equal(t.page.frame.inert, true);
  assert.equal(t.OS.dialog.onOverlay(), true);
  t.OS.dialog.open('screen', { id: 'settings', draw: host => { host.innerHTML = 'set'; } });
  assert.deepEqual(t.held(), ['settings'], 'one screen at a time: the menu hold is gone');
  assert.equal(t.page.overlay.innerHTML, 'set');
  t.OS.dialog.open('screen', { id: 'settings', content: 'again' });
  assert.equal(t.page.overlay.innerHTML, 'again', 'the same screen drawn again');
  assert.deepEqual(t.seen, ['opened menu:screen', 'closed menu:screen', 'opened settings:screen'], 'drawing again raises no events');
  t.OS.dialog.close('settings');
  assert.equal(t.page.overlay.classList.contains('hidden'), true);
  assert.equal(t.page.overlay.innerHTML, '');
  assert.equal(t.page.frame.inert, false);
});

test('screens are idle for the time buttons, cards and diaries are not', () => {
  const t = setup();
  t.OS.dialog.open('screen', { id: 'menu', content: '' });
  card(t);
  assert.equal(t.OS.dialog.idle('menu'), true);
  assert.equal(t.OS.dialog.idle('goalCard'), false);
  assert.equal(t.OS.dialog.idle('night'), false);
});

test('a popup holds nothing unless asked; onClose runs after the closed event', () => {
  const t = setup();
  const order = [];
  t.g.BUS.on('dialog.closed', () => order.push('event'));
  t.OS.dialog.open('popup', { id: 'egoLog', content: '', onClose: () => order.push('onClose') });
  assert.deepEqual(t.held(), []);
  t.OS.dialog.open('popup', { id: 'tip', content: '', hold: true });
  assert.deepEqual(t.held(), ['tip']);
  t.OS.dialog.close('egoLog'); t.OS.dialog.close('tip');
  assert.deepEqual(order, ['event', 'onClose', 'event']);
});

test('a dialog removed by someone else is dropped by sync() and its hold released; holds follow a new game', () => {
  const t = setup();
  const el = card(t);
  el.remove();
  assert.equal(t.OS.dialog.isOpen(), false, 'the page lost it');
  assert.deepEqual(t.held(), []);
  assert.equal(t.seen.at(-1), 'closed goalCard:card');
  card(t);
  t.g.state = { ...t.g.initial?.() };   // a game replaces the state while the card is open
  t.OS.dialog.sync();
  assert.deepEqual(J(t.g.SESSION.held(t.g.state)).filter(r => r === 'goalCard'), ['goalCard'], 'the hold is on the game that runs now');
});

test('closeOverlay clears what a power screen drew there; unknown kinds and missing ids are refused', () => {
  const t = setup();
  t.page.overlay.classList.remove('hidden'); t.page.overlay.innerHTML = 'power';
  t.OS.dialog.closeOverlay();
  assert.equal(t.page.overlay.classList.contains('hidden'), true);
  assert.equal(t.page.overlay.innerHTML, '');
  assert.throws(() => t.OS.dialog.open('window', { id: 'x' }), /unknown kind/);
  assert.throws(() => t.OS.dialog.open('card', {}), /id is required/);
});
