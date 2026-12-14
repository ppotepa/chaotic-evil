'use strict';
// TACTICS (prototype/js/game/tactics.js): the side of a draft, and the bridge reading the same rule table.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const proto = path.join(__dirname, '../../prototype');
const ctx = vm.createContext({ console });
ctx.globalThis = ctx;
const T = vm.runInContext(fs.readFileSync(path.join(proto, 'js/game/tactics.js'), 'utf8') + '\n;TACTICS', ctx);
const side = s => T.read(s).side;

test('devil: a boast, a denial, a relay request, pressure, a threat', () => {
  assert.equal(side('Pracowałem w Londynie'), 'devil');
  assert.equal(side('i used to play in a band'), 'devil');
  assert.equal(side('nic nie wiem o tym'), 'devil');
  assert.equal(side('powtórz mu, że jestem zajęty'), 'devil');
  assert.equal(side('tell him that i was there'), 'devil');
  assert.equal(side('no powiedz wreszcie'), 'devil');
  assert.equal(side('Pożałujesz tego'), 'devil');
  assert.equal(T.read('i know nothing').tactic, 'deny');
});

test('angel: an apology and an offer of help', () => {
  assert.equal(side('Przepraszam, moja wina'), 'angel');
  assert.equal(side('Mogę ci pomóc?'), 'angel');
});

test('nothing: small talk, a weak match, an empty draft', () => {
  assert.equal(side('hej, co tam?'), null);
  assert.equal(side('co ty na to?'), null);
  assert.deepEqual({ ...T.read('') }, { tactic: null, score: 0, side: null });
  assert.deepEqual({ ...T.read('   ') }, { tactic: null, score: 0, side: null });
});

test('the bridge reads the same table and still recognises', () => {
  for (const f of ['vocab', 'features', 'rules', 'net', 'policy', 'weights']) vm.runInContext(fs.readFileSync(path.join(proto, 'overmind-lab', f + '.js'), 'utf8'), ctx, { filename: f });
  const B = vm.runInContext(fs.readFileSync(path.join(proto, 'js/overmind-bridge.js'), 'utf8') + '\n;OVERMIND_BRIDGE', ctx);
  const r = B.recognise('Przepraszam, moja wina', 'pl');
  assert.equal(Object.entries(r.tacticProbs).sort((a, b) => b[1] - a[1])[0][0], 'apology');
});
