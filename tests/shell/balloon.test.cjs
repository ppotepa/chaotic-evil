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

test('the history draws the matters above the days, one row per state, text escaped', () => {
  const { OS, page, s } = setup();
  const groups = [{ label: 'Dzien 1', items: [{ minute: 900, side: 'devil', pl: 'wpis', en: 'entry' }] }];
  const m = (id, state, extra = {}) => ({ id, who: 'x', name: 'Ola', time: 'Dzien 1 09:00', text: 'tekst ' + id, state, can: false, left: null, offer: 'offer-' + id, act: state === 'unread' ? { type: 'read', npc: 'x' } : { type: 'open', app: 'chat', npc: 'x' }, ...extra });
  s.archives.push({ id: 'cap-1', filename: 'capture_001.png' });
  OS.balloon.history(groups, { lang: 'pl', matters: [m('a', 'open', { can: true, left: 30, act: { type: 'say', to: 'x', pl: 'pelna odpowiedz bez skrotu', en: 'the complete answer without a shortcut' } }), m('b', 'unread', { can: true }), m('c', 'done'), m('d', 'done_for_you'), m('e', 'lapsed', { text: '<i>x</i>' }), m('f', 'open', { left: 180 }), m('g', 'unread', { can: true, more: 2 }), m('h', 'open', { can: true, left: 20 }), m('i', 'open', { can: true, act: { type: 'send_capture', to: 'x', pl: 'wiadomosc z zalacznikiem', en: 'message with attachment', attachment: 'cap-1' } })] });
  const h = page.document.querySelector('#egoLog').innerHTML;
  assert.ok(h.indexOf('Sprawy') > -1 && h.indexOf('Sprawy') < h.indexOf('Historia</button>') && h.indexOf('Historia</button>') < h.indexOf('wpis'));
  assert.ok(h.includes('data-list="active">') && h.includes('data-list="later" hidden') && h.includes('data-list="history" hidden'));
  for (const s of ['open', 'unread', 'done', 'done_for_you', 'lapsed']) assert.ok(h.includes('data-state="' + s + '"'), s);
  assert.ok(h.includes('data-matter="a"'));
  assert.ok(h.includes('data-arg="a" data-offer="offer-a"'));
  assert.ok(h.includes('>Wyślij wiadomość</button>'));
  assert.ok(h.includes('pelna odpowiedz bez skrotu'));
  assert.ok(h.includes('capture_001.png') && h.includes('wiadomosc z zalacznikiem'));
  assert.ok(h.includes('data-arg="b" data-offer="offer-b"') && h.includes('>Przeczytaj</button>'));
  assert.ok(h.includes('<span class="ego-matter-more">+2</span>') && (h.match(/ego-matter-more/g) || []).length === 1, 'more only above 0');
  assert.ok(h.includes('<small class="urgent">jeszcze 20 min') && !h.includes('<small class="urgent">jeszcze 30 min') && !h.includes('<small class="urgent">jeszcze 3 h'), 'red note only under 30 min');
  assert.equal((h.match(/ego-matter-do/g) || []).length, 5, 'open without can has no button');
  for (const t of ['jeszcze 30 min', 'jeszcze 3 h', 'zrobione<', 'zrobione za ciebie', 'przepadło']) assert.ok(h.includes(t), t);
  assert.ok(!h.includes('<i>x</i>') && h.includes('&lt;i&gt;x&lt;/i&gt;'));
  OS.balloon.history.close();
  OS.balloon.history([], { lang: 'en', matters: [m('a', 'open', { can: true })] });
  const e = page.document.querySelector('#egoLog').innerHTML;
  assert.ok(e.includes('Matters') && e.includes('Write a reply') && e.includes('data-list="history" hidden'));
});

test('without matters (missing or empty) the history is drawn as before', () => {
  const { OS, page } = setup();
  const groups = [{ label: 'Dzien 1', items: [{ minute: 900, side: 'devil', pl: 'wpis', en: 'entry' }] }];
  OS.balloon.history(groups);
  const a = page.document.querySelector('#egoLog').innerHTML;
  OS.balloon.history.close();
  OS.balloon.history(groups, { matters: [] });
  assert.equal(page.document.querySelector('#egoLog').innerHTML, a);
  assert.ok(!a.includes('Sprawy') && !a.includes('ego-matter'));
  OS.balloon.history.close();
  OS.balloon.history([], { matters: [] });
  assert.match(page.document.querySelector('#egoLog').innerHTML, /Silence|Cisza/);
});

test('history refresh presents feedback and a review action without losing the target', () => {
  const { OS, page } = setup();
  const m = { id: 'reply-1', who: 'piotr', name: 'Piotr', time: 'Day 1 19:08', text: 'question', state: 'open', can: true, left: 10, offer: 'review-2', review: true, act: { type: 'say', to: 'piotr', pl: 'pelna odpowiedz', en: 'the complete answer' } };
  OS.balloon.history([], { lang: 'en', matters: [m], feedback: 'This item changed. Review the current action.', refresh: true });
  const h = page.document.querySelector('#egoLog').innerHTML;
  assert.ok(h.includes('role="status"') && h.includes('This item changed'));
  assert.ok(h.includes('data-matter="reply-1"') && h.includes('data-offer="review-2"'));
  assert.ok(h.includes('>Review</button>') && h.includes('the complete answer'));
});

test('the balloon previews a complete outgoing line and binds its offer token', () => {
  const { OS, page } = setup();
  OS.balloon.show({ ...offer, id: 'matter:1', offer: 'offer-9', matterId: 'm:piotr:q1', act: { type: 'say', to: 'piotr', pl: 'pełne słowa do wysłania', en: 'the exact words to send' } });
  const h = page.document.querySelector('#egoHint').innerHTML;
  assert.match(h, />Wyślij/);
  assert.ok(h.includes('data-offer="offer-9"') && h.includes('data-matter="m:piotr:q1"'));
  assert.ok(h.includes('pełne słowa do wysłania'));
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
