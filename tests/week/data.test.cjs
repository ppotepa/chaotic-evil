'use strict';
// The week's scheduled content (prototype/js/data-week.js): shape, ids, languages, conditions.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { WEEK } = require('../../prototype/js/data-week.js');

const game = load({ suffix: `refreshAll=save; renderApp=refreshIcons=()=>{}; ({initial, WEEK, PEOPLE, ORGS})` });
const g = game.run({ localStorage: { getItem: () => null, setItem() {} }, tutorialDid() {} });
const people = Object.keys(g.PEOPLE);
const orgs = [...Object.keys(g.ORGS), 'elektrobud'];
const strangers = ['stranger_1', 'stranger_2'];
const KINDS = ['chat', 'mail', 'status', 'post', 'online', 'offline'];
const STATUS = ['online', 'away', 'offline'];
const mins = at => { const m = /^(\d\d):(\d\d)$/.exec(at); assert.ok(m, 'bad time ' + at); return +m[1] * 60 + +m[2]; };

test('header and shape', () => {
  assert.equal(WEEK.days, 8);
  assert.deepEqual(WEEK.start, { day: 0, minute: 900 });
  assert.deepEqual(WEEK.finale, { day: 7, minute: 1080 });
  assert.ok(WEEK.events.length >= 48);
});

test('every event is well formed', () => {
  const ids = new Set();
  for (const e of WEEK.events) {
    assert.ok(e.id && !ids.has(e.id), 'duplicate or missing id ' + e.id); ids.add(e.id);
    assert.ok(KINDS.includes(e.kind), e.id + ' kind');
    assert.ok([...people, ...orgs, ...strangers].includes(e.from), e.id + ' from ' + e.from);
    if (e.kind === 'mail') assert.ok(orgs.includes(e.from) || people.includes(e.from));
    assert.equal(e.to, 'it');
    assert.ok(Number.isInteger(e.day) && e.day >= 0 && e.day <= 7, e.id + ' day');
    const m = mins(e.at); assert.ok(m >= 0 && m < 1440);
    assert.ok(e.pl && e.pl.trim() && e.en && e.en.trim(), e.id + ' languages');
    assert.ok(e.motive && e.motive.trim(), e.id + ' motive');
    if (e.kind === 'mail') assert.ok(e.subject_pl && e.subject_en, e.id + ' subjects');
    if (['status', 'online', 'offline'].includes(e.kind)) assert.ok(STATUS.includes(e.status), e.id + ' status');
    if (e.if !== undefined) assert.ok(WEEK.conditions[e.if], e.id + ' unknown condition ' + e.if);
  }
});

test('live window and finale', () => {
  for (const e of WEEK.events) {
    const m = mins(e.at);
    assert.ok(m >= 900 || m <= 60, e.id + ' outside the live window 15:00-01:00');
    if (e.day === 7) assert.ok(m < 1080, e.id + ' at or after the finale');
  }
});

test('every day has life: 6 to 10 events, a mail, and two strangers in the week', () => {
  for (let d = 0; d <= 7; d++) {
    const day = WEEK.events.filter(e => e.day === d);
    assert.ok(day.length >= 6 && day.length <= 10, 'day ' + d + ' has ' + day.length);
    assert.ok(day.some(e => e.kind === 'mail'), 'day ' + d + ' has no mail');
    assert.ok(new Set(day.map(e => e.from)).size >= 5, 'day ' + d + ' too few voices');
  }
  for (const s of strangers) assert.ok(WEEK.events.some(e => e.from === s), s);
});

test('conditions return booleans on empty, fresh and populated states', () => {
  const fresh = g.initial();
  const populated = { world: { beliefs: [{ subject: 'adam', pred: 'x', holder: 'tomek', c: 60 }], domains: {}, departed: {} }, chats: {}, archives: [{ npc: 'adam', owners: ['adam', 'it'] }] };
  for (const [id, f] of Object.entries(WEEK.conditions)) for (const s of [{}, fresh, populated, undefined, null]) assert.equal(typeof f(s), 'boolean', id);
  const c = WEEK.conditions;
  assert.equal(c.marek_smeared_work(populated), true);
  assert.equal(c.marek_not_smeared(populated), false);
  assert.equal(c.marek_captured(populated), true);
  assert.equal(c.marek_smeared_work({}), false);
  assert.equal(c.marek_not_smeared({}), true);
});

test('the Marek spine is present, with a gated alternative', () => {
  const has = (day, from, cond) => WEEK.events.some(e => e.day === day && e.from === from && (cond === undefined || e.if === cond));
  assert.ok(has(0, 'adam')); assert.ok(has(3, 'elektrobud', 'marek_smeared_work')); assert.ok(has(3, 'elektrobud', 'marek_not_smeared'));
  assert.ok(has(3, 'firm', 'marek_smeared_work')); assert.ok(has(3, 'firm', 'marek_not_smeared'));
  assert.ok(WEEK.events.some(e => e.day === 3 && e.kind === 'status' && e.from === 'adam' && /szukam pracy/.test(e.pl)));
  assert.ok(has(4, 'adam')); assert.ok(has(5, 'robert')); assert.ok(WEEK.events.some(e => e.day === 7 && e.kind === 'mail' && e.from === 'club'));
});
