'use strict';
const test = require('node:test');
const assert = require('node:assert');
const D = require('../../prototype/overmind-lab/director.js');
const C = require('../../prototype/overmind-lab/cast.js');
const T = require('../../prototype/overmind-lab/town.js');

const nine = C.testCast();
const none = () => [];
const SEEDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const casts = [['nine', nine], ['g1', C.makeCast('g1', { n: 8 })], ['g2', C.makeCast('g2', { n: 10 })], ['g3', C.makeCast('g3', { n: 6 })]];

test('the same seed gives the same turn', () => {
  const a = D.runTurn(nine, 'x', 60, T.strategies.charm()), b = D.runTurn(nine, 'x', 60, T.strategies.charm());
  assert.deepStrictEqual(a.directorLog, b.directorLog);
  assert.deepStrictEqual(a.series, b.series);
  assert.deepStrictEqual(D.summary(a), D.summary(b));
  const c = D.runTurn(nine, 'y', 60, T.strategies.charm());
  assert.notDeepStrictEqual(a.directorLog, c.directorLog);
});

test('the cast passed in is not changed by a turn', () => {
  const before = JSON.stringify(nine);
  D.runTurn(nine, 'z', 40, T.strategies.charm());
  assert.strictEqual(JSON.stringify(nine), before);
});

test('a 90-day turn without It moves: people act on their own, nobody leaves, the town never empties', () => {
  for (const [name, cast] of casts) {
    const town = D.runTurn(cast, 's-' + name, 90, none);
    const ids = Object.keys(cast.people);
    const weeks = (d) => Math.floor((d - 1) / 7);
    let active = 0;
    for (const id of ids) {
      const wk = new Set(town.directorLog.filter((l) => l.type === 'agenda' && l.person === id && l.act !== 'withdraw').map((l) => weeks(l.day)));
      if (wk.size >= 10) active++;
    }
    assert.ok(active >= Math.ceil(ids.length * 0.6), name + ': people active in most weeks: ' + active + '/' + ids.length);
    assert.ok(town.directorLog.some((l) => l.type === 'agenda'), name);
    assert.deepStrictEqual(Object.keys(town.people).filter((i) => town.people[i].left), [], name + ': nobody leaves');
    assert.ok(town.series.every((r) => r.present >= 3), name + ': never empty');
    assert.strictEqual(town.series.length, 90);
    assert.ok(town.series.every((r) => r.trueRep === 0), name + ': It does nothing, reputation stays 0');
  }
});

test('pressure: charm brings a resistance event on most seeds', () => {
  let hit = 0;
  for (const s of SEEDS) {
    const sum = D.summary(D.runTurn(nine, s, 90, T.strategies.charm()));
    if (sum.events.some((e) => e.kind === 'resistance')) hit++;
  }
  assert.ok(hit >= 6, 'resistance on ' + hit + '/8 seeds');
});

test('pressure: a no-op It meets opportunity events and no resistance from growth', () => {
  let hit = 0;
  for (const s of SEEDS) {
    const sum = D.summary(D.runTurn(nine, s, 90, none));
    if (sum.events.some((e) => e.kind === 'opportunity')) hit++;
    assert.ok(!sum.events.some((e) => e.id === 'nemesis_moves' || e.id === 'investigator' || e.id === 'too_good'), 'no resistance without anything to resist');
  }
  assert.ok(hit >= 7, 'opportunity on ' + hit + '/8 seeds');
});

test('the pool has about fifteen events with the named ones', () => {
  assert.ok(D.EVENTS.length >= 15);
  for (const id of ['rival', 'nemesis_moves', 'investigator', 'club_conflict', 'crisis', 'holiday', 'newcomer', 'departure_wave', 'forum_drama', 'election', 'flood', 'reconciliation']) assert.ok(D.EVENTS.some((e) => e.id === id), id);
  for (const e of D.EVENTS) { assert.ok(['resistance', 'opportunity', 'neutral'].includes(e.kind), e.id); assert.strictEqual(typeof e.when, 'function'); assert.strictEqual(typeof e.apply, 'function'); }
});

test('the smear ends exposed or pretender, and every ending is one of the five', () => {
  for (const s of ['a', 'b', 'c']) {
    const town = D.runTurn(nine, s, 90, T.strategies.smear('marta'));
    assert.ok(['exposed', 'pretender'].includes(D.summary(town).ending), s);
  }
  for (const [name, cast] of casts) for (const strat of [none, T.strategies.charm(), T.strategies.smear(Object.keys(cast.people).sort()[0])]) {
    const sum = D.summary(D.runTurn(cast, 'e-' + name, 60, strat));
    assert.ok(D.ENDINGS.includes(sum.ending), sum.ending);
  }
});

test('a newcomer inherits the town truth and a rival is marked', () => {
  const town = D.runTurn(nine, 'q', 5, none);
  T.itMove(town, { to: 'marta', tactic: 'claim', topic: 'club', claim: 'x', about: 'tomek', truth: false, evidence: 'hearsay' });
  const cid = T.claimId('tomek', 'x');
  town.claims[cid].townTruth = true;
  const nc = D.EVENTS.find((e) => e.id === 'newcomer'), rv = D.EVENTS.find((e) => e.id === 'rival');
  const r = nc.apply(town, () => 0.3);
  assert.ok(town.beliefs.some((b) => b.holder === r.person && b.claim === cid && b.via === 'town'));
  const rr = rv.apply(town, () => 0.3);
  assert.ok(town.people[rr.person].rival);
});

test('departure wave never empties the town', () => {
  const town = D.runTurn(nine, 'w', 3, none);
  for (const id of Object.keys(town.people)) town.people[id].grudge = 9;
  const dw = D.EVENTS.find((e) => e.id === 'departure_wave');
  for (let i = 0; i < 20; i++) { if (dw.when(town, D.stats(town)) > 0) dw.apply(town, () => 0.1); }
  assert.ok(Object.keys(town.people).filter((i) => !town.people[i].left).length >= 3);
});

test('agenda rules: truth need and doubted belief, grudge and smears, find_source', () => {
  const town = T.createTown(nine, 'r');
  D.stats(town);
  const p = town.people.ania;
  p.needs.truth = 1;
  T.itMove(town, { to: 'marta', tactic: 'claim', topic: 'club', claim: 'took the money', about: 'ania', truth: false, evidence: 'hearsay' });
  T.giveBelief(town, 'ania', T.claimId('ania', 'took the money'), 0.6, 'it', 'it');
  let confronts = 0;
  for (let d = 1; d <= 30; d++) { const a = D.agenda(town, 'ania', d); if (a.act === 'confront') confronts++; }
  assert.ok(confronts >= 8, 'ania confronts what she knows is false: ' + confronts);
  const before = p.suspicion;
  D.applyAgenda(town, 'ania', { act: 'confront', person: 'ania', claim: T.claimId('ania', 'took the money'), target: 'it' }, 1);
  assert.ok(p.suspicion > before);
  const rob = town.people.robert; rob.goals = ['find_source'];
  const acts = new Set();
  for (let d = 1; d <= 30; d++) acts.add(D.agenda(town, 'robert', d).act);
  assert.ok(acts.has('gossip'));
  const j = town.people.jacek; j.grudge = 9;
  T.giveBelief(town, 'marta', T.claimId('jacek', 'lies'), 0.9, 'it', 'it');
  town.claims[T.claimId('jacek', 'lies')] = { id: T.claimId('jacek', 'lies'), about: 'jacek', text: 'lies', truth: false, origin: 'it' };
  const left = new Set();
  for (let d = 1; d <= 60; d++) left.add(D.agenda(town, 'jacek', d).act);
  assert.ok(left.has('leave_town'));
});
