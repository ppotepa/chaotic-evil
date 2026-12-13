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

test('every day has life: 6 to 12 events (forum threads apart), a mail, Marek, no strangers', () => {
  for (let d = 0; d <= 7; d++) {
    const day = WEEK.events.filter(e => e.day === d), plain = day.filter(e => !e.thread);
    assert.ok(plain.length >= 6 && plain.length <= 12, 'day ' + d + ' has ' + plain.length);
    assert.ok(day.some(e => e.kind === 'mail'), 'day ' + d + ' has no mail');
    assert.ok(new Set(day.map(e => e.from)).size >= 5, 'day ' + d + ' too few voices');
    assert.ok(day.some(e => e.from === 'adam'), 'Marek is missing on day ' + d);
  }
  for (const s of strangers) assert.ok(!WEEK.events.some(e => e.from === s), s + ' is gone from the week');
});

test('day 0: Marek opens at 15:01 with a question; the files line moved to 15:40 with its old id', () => {
  const hi = WEEK.events.find(e => e.id === 'd0_adam_hi'), files = WEEK.events.find(e => e.id === 'w0_1945_adam');
  assert.ok(hi && hi.kind === 'chat' && hi.from === 'adam' && hi.day === 0 && hi.at === '15:01');
  assert.match(hi.pl, /\?/); assert.match(hi.en, /\?/);
  assert.ok(files && files.at === '15:40' && /plikow z firmy/.test(files.pl));
  assert.ok(!WEEK.events.some(e => e.day === 0 && e.from === 'adam' && e.at === '19:45'));
  for (const d of [1, 2, 5, 7]) assert.ok(WEEK.events.some(e => e.day === d && e.from === 'adam'), 'Marek beat on day ' + d);
});

const DIA = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;
const FOLDED = /\b(zl|wrocila|zamknela|jesien|piatek|skladk\w*|slyszal\w*|kosciele|szkola|ciesze|odebralam|salke|salle|krzesla|wlasnych|prosze|zeby|kupilam|wrocil|moze)\b/i;
test('diacritics: Marta, Kasia and Ewa and every institution write correct Polish; the others stay casual', () => {
  const casual = ['adam', 'tomek', 'piotr', 'robert', 'ania', 'jacek'], proper = ['marta', 'kasia', 'ewa', 'firm', 'club', 'hall', 'police', 'elektrobud'];
  for (const e of WEEK.events) {
    const lines = [e.pl, e.subject_pl].filter(Boolean);
    if (casual.includes(e.from)) for (const l of [e.pl]) assert.doesNotMatch(l, DIA, e.id + ' casual speaker with diacritics: ' + l);
    if (proper.includes(e.from)) for (const l of lines) assert.doesNotMatch(l, FOLDED, e.id + ' folded Polish: ' + l);
    if (['marta', 'kasia', 'ewa'].includes(e.from) && e.kind === 'chat') assert.match(e.pl, /^[A-ZĄĆĘŁŃÓŚŹŻ]/, e.id + ' should start with a capital');
    if (orgs.includes(e.from)) { assert.match(e.pl, /[.!]$/, e.id); assert.match(e.pl, /^[A-ZĄĆĘŁŃÓŚŹŻ]/, e.id); }
  }
  assert.ok(WEEK.events.some(e => e.from === 'elektrobud' && e.kind === 'mail'));
  assert.ok(WEEK.events.filter(e => proper.includes(e.from) && e.kind === 'mail').every(e => DIA.test(e.pl) || DIA.test(e.subject_pl) || /^[A-Z]/.test(e.pl)));
});

test('English lines use the Polish first names', () => {
  for (const e of WEEK.events) assert.doesNotMatch(e.en + ' ' + (e.subject_en || ''), /\b(Mark|Martha|Kate|Eve|Peter|Anna|Jack|Tom)\b/, e.id);
});

test('day 2 forum thread shows the talk moving, planted or not; day 7 meeting thread runs 17:30 to 17:58', () => {
  const planted = { world: { beliefs: [{ subject: 'adam', pred: 'x', holder: 'tomek', c: 60 }], domains: {}, departed: {} }, chats: {}, archives: [] }, clean = { world: { beliefs: [], domains: {}, departed: {} }, chats: {}, archives: [] };
  const run = (s, thread, day) => WEEK.events.filter(e => e.thread === thread && e.day === day && (!e.if || WEEK.conditions[e.if](s)));
  for (const s of [planted, clean]) {
    const t2 = run(s, 'd2_talk', 2);
    assert.ok(t2.length >= 4 && t2.every(e => e.kind === 'post' && e.subject_pl && e.subject_en), 'day 2 thread');
    assert.ok(new Set(t2.map(e => e.subject_pl)).size === 1 && new Set(t2.map(e => e.from)).size >= 3);
    const t7 = run(s, 'd7_live', 7);
    assert.ok(t7.length >= 4 && t7.length <= 5, 'day 7 thread has ' + t7.length);
    assert.ok(t7.every(e => e.kind === 'post' && mins(e.at) >= 17 * 60 + 30 && mins(e.at) <= 17 * 60 + 58 && e.subject_pl === 'Zebranie klubu, na żywo'));
  }
  assert.notEqual(run(planted, 'd2_talk', 2)[0].subject_pl, run(clean, 'd2_talk', 2)[0].subject_pl);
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
  for (let d = 0; d <= 7; d++) assert.ok(has(d, 'adam'), 'Marek on day ' + d);
});
