// Overmind bridge: recogniser and observer (prototype/js/overmind-bridge.js), run with the lab scripts in one context.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const proto = path.join(__dirname, '../../prototype');
const ctx = vm.createContext({ console });
ctx.globalThis = ctx;
vm.runInContext(fs.readFileSync(path.join(proto, 'js/game/tactics.js'), 'utf8'), ctx, { filename: 'tactics' });
for (const f of ['vocab', 'features', 'rules', 'net', 'policy', 'weights'])
  vm.runInContext(fs.readFileSync(path.join(proto, 'overmind-lab', f + '.js'), 'utf8'), ctx, { filename: f });
const B = vm.runInContext(fs.readFileSync(path.join(proto, 'js/overmind-bridge.js'), 'utf8') + '\n;OVERMIND_BRIDGE', ctx);
const top = (r) => Object.entries(r.tacticProbs).sort((a, b) => b[1] - a[1])[0][0];

test('recogniser: PL with and without diacritics, EN', () => {
  assert.equal(top(B.recognise('co u twojej mamy, martwie sie', 'pl')), 'fake_concern');
  assert.equal(top(B.recognise('co u twojej mamy, martwię się', 'pl')), 'fake_concern');
  assert.equal(top(B.recognise('ile zarabiasz', 'pl')), 'fishing');
  assert.equal(top(B.recognise('how much do you earn?', 'en')), 'fishing');
  assert.equal(top(B.recognise('hej co tam', 'pl')), 'small_talk');
  assert.equal(top(B.recognise('asdf qwer', 'en')), 'small_talk');
  assert.equal(top(B.recognise('Przepraszam, moja wina', 'pl')), 'apology');
  const r = B.recognise('Marta mowila ze ty...', 'pl');
  assert.equal(top(r), 'triangulation');
  assert.ok(r.names.includes('marta'));
  assert.equal(top(B.recognise('Marta mówiła, że ty...', 'pl')), 'triangulation');
});

test('recogniser: never certain, at most three candidates', () => {
  for (const t of ['ile zarabiasz', 'hej', 'martwie sie o ciebie, ile zarabiasz?']) {
    const p = B.recognise(t, 'pl').tacticProbs, v = Object.values(p);
    assert.ok(v.length >= 1 && v.length <= 3);
    assert.ok(Math.max(...v) < 1);
    assert.ok(Math.abs(v.reduce((a, b) => a + b, 0) - 1) < 0.01);
  }
});

const mini = () => ({ day: 3, minute: 20 * 60, region: 'PL', chats: { ania: [{ who: 'it', day: 3, text: 'x' }] },
  contacts: { ania: { status: 'away' } },
  world: { img: { ania: { trust: 70, clean_hands: 80, usefulness: 40, closeness: 60 } }, suspect: { ania: 2 }, departed: {} } });

test('situationFor builds a valid situation and leaves the state alone', () => {
  const st = mini(), before = JSON.stringify(st);
  const s = B.situationFor(st, 'ania', 'co u twojej mamy, martwie sie');
  assert.equal(s.person, 'ania');
  assert.equal(s.topic, 'family');
  assert.equal(s.image.closeness, 60);
  assert.equal(s.suspicion, 2);
  assert.equal(s.status, 'away');
  assert.equal(s.msgsToday, 1);
  const r = vm.runInContext('POLICY_LAB', ctx).rules(s);
  assert.ok(r.plan && r.plan.reaction);
  assert.equal(JSON.stringify(st), before);
});

test('observe logs rules and net, and never throws', () => {
  const n = B.log.length;
  const o = B.observe(mini(), 'ania', 'ile zarabiasz');
  assert.ok(o && o.rules.plan && o.net);
  assert.equal(B.log.length, n + 1);
  for (const bad of [null, undefined, {}, { chats: 5, world: 'x', minute: 'q' }])
    for (const npc of ['ania', 'nobody', undefined]) assert.doesNotThrow(() => B.observe(bad, npc, 'hej'));
  assert.doesNotThrow(() => B.observe(mini(), 'ania', null));
  for (let i = 0; i < 40; i++) B.observe(mini(), 'adam', 'hej');
  assert.ok(B.log.length <= 30);
});
