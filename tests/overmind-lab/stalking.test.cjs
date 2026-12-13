// Overmind lab: stalking and informants (docs/stalking.md).
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../../prototype/overmind-lab/town.js');
const C = require('../../prototype/overmind-lab/cast.js');
const P = require('../../prototype/overmind-lab/policy.js');
const V = require('../../prototype/overmind-lab/vocab.js');

const cast = C.testCast();

test('the new tactics and the watch act are in the vocabulary', () => {
  assert.equal(V.TACTIC.recruit.family, 'control');
  assert.equal(V.TACTIC.ask_watch.goal, 'learn');
  assert.ok(V.AGENDA.includes('watch'));
  assert.ok(P.FEATURE_NAMES.includes('too_much'));
});

test('stalking fills the file with uncertain observations and costs time', () => {
  const t = T.createTown(cast, 'st1');
  for (const source of ['profile', 'status_history', 'presence', 'forum', 'mutual']) T.itStalk(t, { target: 'adam', source });
  const file = t.itFile.adam;
  assert.ok(file.length >= 5);
  for (const o of file) { assert.ok(o.confidence > 0 && o.confidence < 1, JSON.stringify(o)); assert.ok(['fact', 'pattern'].includes(o.kind)); }
  assert.ok(file.some((o) => o.source === 'status_history' && o.topic === 'work'));
  assert.equal(t.itTime, 5 + 10 + 15 + 20 + 15);
});

test('using a stalked topic the person never told It raises suspicion; a told topic does not', () => {
  const t = T.createTown(cast, 'st2');
  T.itStalk(t, { target: 'adam', source: 'status_history' });
  const before = t.people.adam.suspicion;
  const r = T.itMove(t, { to: 'adam', tactic: 'fake_concern', topic: 'money' });
  assert.ok(['ask_proof', 'confront'].includes(r.plan.reaction), r.plan.reaction);
  assert.ok(t.people.adam.suspicion > before);
  assert.ok(t.people.adam.grudge >= 1);
  assert.ok(t.log.some((l) => l.type === 'too_much'));
  const u = T.createTown(cast, 'st2');
  const r2 = T.itMove(u, { to: 'adam', tactic: 'fake_concern', topic: 'money' });
  assert.ok(!u.log.some((l) => l.type === 'too_much'));
  assert.notEqual(r2.plan.reaction, 'ask_proof');
});

test('recruiting neighbour_halina for adam works and her reports reach the file within 7 days', () => {
  const t = T.createTown(cast, 'c');
  assert.ok(t.map.byPerson.neighbour_halina);
  T.itMove(t, { to: 'neighbour_halina', tactic: 'recruit', topic: 'person' });
  assert.ok(t.informants.neighbour_halina, 'recruited');
  T.itMove(t, { to: 'neighbour_halina', tactic: 'ask_watch', topic: 'person', about: 'adam' });
  assert.equal(t.watch.neighbour_halina, 'adam');
  for (let d = 0; d < 7; d++) { for (let h = 0; h < 24; h++) T.hourTick(t); T.dayTick(t); }
  const reports = (t.itFile.adam || []).filter((o) => o.sources.includes('informant'));
  assert.ok(reports.length >= 1);
  for (const o of reports) assert.ok(o.confidence < 1);
});

test('asking an ordinary person to watch is not answered openly', () => {
  const t = T.createTown(cast, 'st3');
  const r = T.itMove(t, { to: 'neighbour_halina', tactic: 'ask_watch', topic: 'person', about: 'adam' });
  assert.notEqual(r.plan.reaction, 'open');
  assert.ok(!t.watch.neighbour_halina);
});

test('a weakly controlled informant can be noticed and turn on It', () => {
  const t = T.simulate(cast, 'b', T.strategies.stalk('adam'), 14);
  assert.ok(t.log.some((l) => l.type === 'being_watched'));
  const turned = t.log.find((l) => l.type === 'informant_turned');
  assert.ok(turned, 'informant_turned for seed b');
  assert.ok(t.informants.neighbour_halina.turned);
  assert.ok(t.people.adam.suspicion >= 2 && t.people.adam.grudge >= 2);
});

test('the stalk strategy is deterministic and ends with a move that carries too much', () => {
  const a = T.simulate(cast, 'c', T.strategies.stalk('adam'), 8), b = T.simulate(cast, 'c', T.strategies.stalk('adam'), 8);
  assert.deepEqual(a.log, b.log);
  assert.deepEqual(a.itFile, b.itFile);
  assert.equal(a.itTime, b.itTime);
  assert.ok(a.log.some((l) => l.type === 'too_much'));
});

test('recruit sets the informant plan field and effect only when the person opens', () => {
  const a = P.rules({ person: 'ania', tactic: 'recruit', topic: 'person', needs: { belonging: 0.8 } }).plan;
  assert.equal(a.informant, 'yes'); assert.ok(a.effects.includes('informant'));
  const b = P.rules({ person: 'kasia', tactic: 'recruit', topic: 'person', image: { closeness: 40 } }).plan;
  assert.equal(b.informant, 'no'); assert.ok(!b.effects.includes('informant'));
});
