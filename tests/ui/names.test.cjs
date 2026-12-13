// One name per thing (docs/director-review.md 8.1): dates as dates, a capture's visible file name, what the demo hides.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function load(region) {
  const ctx = vm.createContext({ BASE: Date.UTC(2006, 8, 1), DAY: 86400000, state: { region, day: 0 }, L: (a, b) => (region === 'PL' ? a : b), pl: () => region === 'PL', profile: () => '', esc: s => s });
  const src = fs.readFileSync(path.join(__dirname, '../../prototype/js/ui-config.js'), 'utf8');
  vm.runInContext(src + '\nthis.api = { shortDate, captureFileName, demoOff, DEMO_HIDE, configs };', ctx);
  return ctx.api;
}

test('dates read as dates, never as a time', () => {
  assert.equal(load('PL').shortDate(7), '8 września');
  assert.equal(load('US').shortDate(7), '8 Sep');
});

test('a capture is named by what it shows and when, never capture_NNNN.png', () => {
  const a = { displayName: 'Marek', day: 0, minute: 19 * 60 + 45 };
  assert.equal(load('PL').captureFileName(a), 'zrzut Marek 1.09 19-45');
  assert.equal(load('US').captureFileName(a), 'capture Marek 1 Sep 19-45');
});

test('the demo hides the phone and the profile window, and no title is a stray name', () => {
  const u = load('PL');
  assert.equal(u.DEMO_HIDE, true);
  assert.equal(u.demoOff('phone'), true);
  assert.equal(u.demoOff('profile'), true);
  assert.equal(u.demoOff('mail'), false);
  assert.equal(u.configs.archive.title(), 'Moje dokumenty');
  assert.equal(load('US').configs.archive.title(), 'My Documents');
});

test('the demo keeps the two strangers out of the contact list (in the code, not by css)', () => {
  const { load: loadGame } = require('../helpers/load-game.cjs');
  const g = loadGame({ suffix: '({state, ensureStranger, addMessage, DEMO_HIDE})' }).run({ localStorage: { getItem: () => null, setItem() {} }, tutorialDid() {} });
  assert.equal(g.DEMO_HIDE, true);
  for (const id of ['stranger_1', 'stranger_2']) {
    assert.equal(g.state.contacts[id], undefined);
    assert.equal(g.ensureStranger(id), false);
    g.addMessage(id, ['hej', 'hi']);
    assert.equal(g.state.contacts[id], undefined);
    assert.equal(g.state.chats[id], undefined);
  }
});
