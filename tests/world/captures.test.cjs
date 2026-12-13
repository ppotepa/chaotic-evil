'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fresh, seed, J } = require('./helpers.cjs');
const { readFileSync } = require('node:fs');

const archive = (over = {}) => ({ id: 'a1', kind: 'snip', npc: 'adam', day: 9, messages: [{ i: 0 }, { i: 1 }, { i: 2 }], omitted: 0, partial: 0, ...over });

test('registerCapture records shown, omitted, partial and owners (the person in the frame and It)', () => {
  const { s, W } = fresh();
  assert.deepEqual(J(W.registerCapture(s, archive({ omitted: 4, appKey: 'win-chat' }))),
    { id: 'a1', day: 9, minute: 900, app: 'win_chat', npc: 'adam', shown: 3, omitted: 4, partial: 0, owners: ['adam', 'it'], lines: [0, 1, 2], why: 'player', whyText: '', means: null });
  assert.deepEqual(J(s.world.caps.a1.owners), ['adam', 'it']);
  const desk = W.registerCapture(s, archive({ id: 'a2', npc: null, messages: [] }));
  assert.deepEqual(J(desk.owners), ['it']);
  assert.equal(desk.app, 'desktop');
  const given = W.registerCapture(s, archive({ id: 'a3', owners: ['marta', 'adam', 'it'], shown: 7 }));
  assert.equal(given.shown, 7);
  assert.deepEqual(J(given.owners), ['marta', 'adam', 'it']);
  assert.equal(W.registerCapture(s, null), null);
});

test('capture.js writes owners, shown and registers the capture in the world', () => {
  const src = readFileSync(require('node:path').join(__dirname, '../../prototype/js/capture.js'), 'utf8');
  assert.match(src, /owners:npc\?\[npc,'it'\]:\['it'\],shown:messages\.length/);
  assert.match(src, /WORLD\.registerCapture\(state,a\)/);
});

test('a cropped capture is detected by an owner with Awareness 60 or more, and by nobody else', () => {
  const { s, W } = fresh();
  W.registerCapture(s, archive({ omitted: 4 }));
  W.registerCapture(s, archive({ id: 'a2', partial: 1 }));
  W.registerCapture(s, archive({ id: 'whole' }));
  assert.ok(s.contacts.adam.params[3] >= 60);
  assert.equal(W.canDetect(s, 'a1', 'adam'), true);
  assert.equal(W.canDetect(s, 'a1', 'tomek'), false, 'tomek does not own the original');
  assert.equal(W.canDetect(s, 'a1', 'ewa'), false, 'ewa has high Awareness but no original');
  assert.equal(W.canDetect(s, 'a1', 'it'), false);
  assert.equal(W.canDetect(s, 'whole', 'adam'), false, 'a whole capture is nothing to detect');
  assert.equal(W.detect(s, 'a1', 'tomek').reason, 'cannot_reach_original');
  assert.equal(W.detect(s, 'whole', 'adam').reason, 'capture_not_manipulated');
  assert.equal(W.detect(s, 'nope', 'adam').reason, 'no_such_capture');
  s.contacts.adam.params[3] = 59;
  assert.equal(W.detect(s, 'a1', 'adam').reason, 'awareness_too_low');
  s.contacts.adam.params[3] = 60;
  const r = W.detect(s, 'a1', 'adam');
  assert.deepEqual(J(r), { detected: true, reason: 'original' });
  assert.equal(W.detect(s, 'a2', 'adam').detected, true, 'a partial frame counts as cropped');
});

test('detection: an exposed event, a SUSPECT bump and an image penalty, once', () => {
  const { s, W } = fresh(20);
  s.world.strike = { day: 0, minute: 0, why: 'earlier' };   // the first exposure is only a strike; this test is about the one that counts
  W.registerCapture(s, archive({ omitted: 2 }));
  W.addBelief(s, { holder: 'adam', subject: 'adam', pred: 'gossip', c: 60, via: [], day: 20 });   // unrelated belief survives
  W.addBelief(s, { holder: 'kasia', subject: 'adam', pred: 'thief', c: 80, via: ['it'], ev: 'a1', day: 20 });
  W.addBelief(s, { holder: 'adam', subject: 'adam', pred: 'thief', c: 80, via: ['it'], ev: 'a1', day: 20 });
  const before = J(s.world.img);
  assert.equal(W.detect(s, 'a1', 'adam').detected, true);
  assert.equal(s.world.suspect.adam, 2);
  assert.equal(s.world.img.adam.trust, before.adam.trust - 10);
  assert.equal(s.world.img.adam.clean_hands, before.adam.clean_hands - 10);
  assert.equal(s.world.img.kasia.trust, before.kasia.trust, 'others are not told');
  assert.deepEqual(J(s.world.log.filter(e => e.type === 'exposed')), [{ type: 'exposed', day: 20, npc: 'adam', cap: 'a1', how: 'original' }]);
  assert.equal(s.world.beliefs.find(b => b.holder === 'adam' && b.pred === 'thief').c, 50, 'the holder doubts what rested on the cropped capture');
  assert.equal(s.world.beliefs.find(b => b.holder === 'kasia').c, 80);
  assert.deepEqual(J(W.buildCtx(s, 'reply', 'adam').detected), ['adam']);
  const again = W.detect(s, 'a1', 'adam');
  assert.equal(again.already, true);
  assert.equal(s.world.suspect.adam, 2, 'no second penalty');
  assert.equal(s.world.log.filter(e => e.type === 'exposed').length, 1);
});

test('the person in the frame loses closeness when a capture of them is exposed to someone else', () => {
  const { s, W } = fresh(20);
  s.world.strike = { day: 0, minute: 0, why: 'earlier' };   // the first exposure is only a strike; this test is about the one that counts
  W.registerCapture(s, archive({ id: 'a1', omitted: 2, owners: ['adam', 'marta', 'it'] }));
  const before = s.world.img.adam.closeness;
  assert.equal(W.detect(s, 'a1', 'marta').detected, true);
  assert.equal(s.world.img.adam.closeness, before - 10);
});

test('two captures with inconsistent days expose each other when shown to one NPC', () => {
  const { s, W } = fresh(20);
  s.world.strike = { day: 0, minute: 0, why: 'earlier' };   // the first exposure is only a strike; this test is about the one that counts
  W.registerCapture(s, archive({ id: 'x1', day: 5, omitted: 0, owners: ['adam', 'it'] }));
  W.registerCapture(s, archive({ id: 'x2', day: 12, omitted: 0, owners: ['adam', 'it'] }));
  W.registerCapture(s, archive({ id: 'x3', day: 12, omitted: 0, owners: ['adam', 'it'] }));
  W.claim(s, 'it', 'kasia', 'adam', 'thief', { ev: 'x1' });
  W.claim(s, 'it', 'marta', 'adam', 'borrowed_and_kept', { ev: 'x2' });   // same category (theft), other day
  W.claim(s, 'it', 'piotr', 'adam', 'liar', { ev: 'x3' });                // character: a different family
  assert.equal(W.showCapture(s, 'x1', 'ewa').detected, false, 'nothing to compare yet');
  const r = W.showCapture(s, 'x2', 'ewa');
  assert.equal(r.detected, true);
  assert.deepEqual(J(r.caps.sort()), ['x1', 'x2']);
  assert.deepEqual(J(s.world.compared.ewa.sort()), ['x1', 'x2']);
  assert.equal(s.world.suspect.ewa, 4, 'each exposed capture bumps once');
  const other = fresh(20);
  other.W.registerCapture(other.s, archive({ id: 'x1', day: 5, owners: ['adam', 'it'] }));
  other.W.registerCapture(other.s, archive({ id: 'x3', day: 12, owners: ['adam', 'it'] }));
  other.W.claim(other.s, 'it', 'kasia', 'adam', 'thief', { ev: 'x1' });
  other.W.claim(other.s, 'it', 'piotr', 'adam', 'liar', { ev: 'x3' });
  other.W.showCapture(other.s, 'x1', 'ewa');
  assert.equal(other.W.showCapture(other.s, 'x3', 'ewa').detected, false, 'different families are two honest captures');
  const same = fresh(20);
  same.W.registerCapture(same.s, archive({ id: 'y1', day: 12, owners: ['adam', 'it'] }));
  same.W.registerCapture(same.s, archive({ id: 'y2', day: 12, owners: ['adam', 'it'] }));
  same.W.claim(same.s, 'it', 'kasia', 'adam', 'thief', { ev: 'y1' });
  same.W.claim(same.s, 'it', 'marta', 'adam', 'thief', { ev: 'y2' });
  same.W.showCapture(same.s, 'y1', 'ewa');
  assert.equal(same.W.showCapture(same.s, 'y2', 'ewa').detected, false, 'same day: consistent');
});

test('showCapture to the original owner runs detection and comparison together', () => {
  const { s, W } = fresh(20);
  W.registerCapture(s, archive({ id: 'a1', omitted: 3 }));
  const r = W.showCapture(s, 'a1', 'adam');
  assert.equal(r.detected, true);
  assert.deepEqual(J(r.caps), ['a1']);
  assert.deepEqual(J(s.world.seen.adam), ['a1']);
  assert.equal(W.showCapture(s, 'a1', 'tomek').detected, false);
});

test('evidence from an exposed capture no longer adds confidence for that listener', () => {
  const { s, W } = fresh(20);
  s.world.strike = { day: 0, minute: 0, why: 'earlier' };   // the first exposure is only a strike; this test is about the one that counts
  W.registerCapture(s, archive({ id: 'a1', omitted: 3, owners: ['adam', 'kasia', 'it'] }));
  const trust = s.world.img.kasia.trust;
  assert.equal(W.claimConf(s, 'it', 'kasia', 'adam', 'thief', 'a1'), W.claimConf(s, 'it', 'kasia', 'adam', 'thief', null) + 20);
  W.detect(s, 'a1', 'kasia');
  s.world.img.kasia.trust = trust;   // isolate the evidence term from the image penalty
  assert.equal(W.claimConf(s, 'it', 'kasia', 'adam', 'thief', 'a1'), W.claimConf(s, 'it', 'kasia', 'adam', 'thief', null));
  assert.equal(W.claimConf(s, 'it', 'piotr', 'adam', 'thief', 'a1'), W.claimConf(s, 'it', 'piotr', 'adam', 'thief', null) + 20, 'others still take it at face value');
});
