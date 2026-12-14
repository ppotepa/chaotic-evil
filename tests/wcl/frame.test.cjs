'use strict';
// The frame of a talk in WCL (docs/game-model.md 7.1): @WHO @NOW @CHAN @OPEN @GAP, day marks on @LAST,
// the input budget with its drop order, and the repeat check of SAY.
const test = require('node:test');
const assert = require('node:assert/strict');
const WCL = require('../../prototype/js/game/wcl/wcl.js');

const WHO = {
  pl: { name: 'Robert', age: 29, home: 'Wierzbin, osiedle przy rynku', work: 'Naprawa komputerów (stoisko przy rynku), techniczny admin forum', knowsIt: 'Zna go z forum, od zeszłego lata.' },
  en: { name: 'Robert', age: 29, home: 'Wierzbin, estate by the market square', work: 'PC repair (a stall on the market square), the forum’s technical admin', knowsIt: 'Knows it from the forum, since last summer.' }
};
const view = (lang = 'en', over = {}) => Object.assign({
  day: 3, date: '2006-09-04', weekday: 'mon', time: '18:17', lang,
  npc: { id: 'robert', params: [50, 48, 80, 83, 74, 45], mood: 'calm', style: 'casual' },
  neighbours: [], img: { trust: 48, clean_hands: 90, usefulness: 50, closeness: 45 },
  mem: '',
  who: WHO[lang],
  now: { at: 'home.pc', since: '18:15', until: '18:35', energy: 'high' },
  chan: { channel: 'chat', late: 2, unread: 1 },
  open: { by: 'robert', why: 'he fixes PCs all week and plays on Saturday', day: 3, time: '18:15' },
  gap: 71,
  last: [
    { who: 'npc', day: 0, time: '19:41', text: 'swapped the fan on my Radeon, finally quiet :D' },
    { who: 'npc', day: 3, time: '18:15', text: 'downloading drivers on DSL takes forever' },
    { who: 'it', day: 3, time: '18:15', text: 'hey thats great' }
  ]
}, over);
const lines = (text) => text.trimEnd().split('\n');
const line = (text, kind) => lines(text).find((l) => l.startsWith(kind + ' '));

test('frame records: one line each, in order, parsed back without errors', () => {
  const text = WCL.encode(view(), 'reply');
  assert.deepEqual(WCL.parse(text).errors, []);
  const kinds = lines(text).map((l) => l.split(' ', 1)[0]);
  assert.deepEqual(kinds, ['@WCL', '@D', '@TASK', '@NPC', '@WHO', '@NOW', '@IMG', '@MEM', '@CHAN', '@OPEN', '@GAP', '@LAST', '@LAST', '@LAST']);
  assert.equal(line(text, '@NOW'), '@NOW robert at:home.pc since:18:15 until:18:35 energy:high');
  assert.equal(line(text, '@CHAN'), '@CHAN chat late:2 unread:1');
  assert.equal(line(text, '@OPEN'), '@OPEN by:robert why:"he fixes PCs all week and plays on Saturday" day:3 18:15');
  assert.equal(line(text, '@GAP'), '@GAP 71');
  const who = WCL.parse(line(text, '@WHO')).records[0];
  assert.deepEqual(who.args, ['robert']);
  assert.equal(who.attrs.name, 'Robert'); assert.equal(who.attrs.age, '29');
  assert.equal(who.attrs.knows_it, 'Knows it from the forum, since last summer.');
});

test('@WHO follows the game language and stays within LIMITS.who', () => {
  for (const lang of ['pl', 'en']) {
    const w = line(WCL.encode(view(lang), 'reply'), '@WHO');
    assert.ok(w.length <= WCL.LIMITS.who, `${lang}: ${w.length}`);
    assert.ok(w.includes(lang === 'pl' ? 'osiedle przy rynku' : 'estate by the market square'), w);
  }
  const long = { name: 'Robert', age: 29, home: 'h'.repeat(150), work: 'w '.repeat(120), knowsIt: 'k'.repeat(140) };
  const w = line(WCL.encode(view('en', { who: long }), 'reply'), '@WHO');
  assert.ok(w.length <= WCL.LIMITS.who, String(w.length));
  const rec = WCL.parse(w).records[0];
  for (const k of ['home', 'work', 'knows_it']) assert.ok(rec.attrs[k].length >= 8, k);
  // missing facts leave their attribute out
  assert.equal(line(WCL.encode(view('en', { who: { name: 'Robert' } }), 'reply'), '@WHO'), '@WHO robert name:"Robert"');
});

test('@NOW: place id, optional since/until, energy checked', () => {
  assert.equal(line(WCL.encode(view('en', { now: { energy: 'low' } }), 'reply'), '@NOW'), '@NOW robert at:home energy:low');
  assert.throws(() => WCL.encode(view('en', { now: { at: 'home', energy: 'tired' } }), 'reply'), /energy/);
  assert.throws(() => WCL.encode(view('en', { now: { at: 'home', since: '7pm', energy: 'mid' } }), 'reply'), /since/);
  assert.throws(() => WCL.encode(view('en', { now: { at: 'Home PC', energy: 'mid' } }), 'reply'), /now.at/);
});

test('@CHAN: chat or mail, late and unread never negative, optional', () => {
  assert.equal(line(WCL.encode(view('en', { chan: { channel: 'mail', late: -5, unread: 0 } }), 'reply'), '@CHAN'), '@CHAN mail late:0 unread:0');
  assert.equal(line(WCL.encode(view('en', { chan: { channel: 'chat' } }), 'reply'), '@CHAN'), '@CHAN chat');
  assert.throws(() => WCL.encode(view('en', { chan: { channel: 'phone' } }), 'reply'), /channel/);
});

test('@OPEN: by It without a reason says why:none; a long reason is cut to LIMITS.why', () => {
  assert.equal(line(WCL.encode(view('en', { open: { by: 'it', why: null, day: 3, time: '18:10' } }), 'reply'), '@OPEN'), '@OPEN by:it why:none day:3 18:10');
  const o = line(WCL.encode(view('en', { open: { by: 'robert', why: 'x'.repeat(300), day: 3, time: '18:10' } }), 'reply'), '@OPEN');
  assert.equal(WCL.parse(o).records[0].attrs.why.length, WCL.LIMITS.why);
  assert.throws(() => WCL.encode(view('en', { open: { by: 'robert', day: 3, time: '6pm' } }), 'reply'), /open.time/);
});

test('@GAP only when given; @LAST lines carry day marks (default: the view day)', () => {
  const text = WCL.encode(view('en', { gap: undefined }), 'reply');
  assert.equal(line(text, '@GAP'), undefined);
  assert.deepEqual(lines(text).filter((l) => l.startsWith('@LAST')), [
    '@LAST <robert d0 19:41 "swapped the fan on my Radeon, finally quiet :D"',
    '@LAST <robert d3 18:15 "downloading drivers on DSL takes forever"',
    '@LAST >it d3 18:15 "hey thats great"'
  ]);
  const noDay = WCL.encode(view('en', { last: [{ who: 'it', time: '18:16', text: 'hi' }] }), 'reply');
  assert.equal(line(noDay, '@LAST'), '@LAST >it d3 18:16 "hi"');
});

test('budget: whole lines are dropped in DROP_ORDER, @LAST keeps the newest lines, the core is never dropped', () => {
  assert.deepEqual(WCL.DROP_ORDER, ['@NEWS', '@LEGEND', '@THREAD', '@BEL2', '@KNOWS', '@CAP', '@PEOPLE', '@BEL', '@IGNORED', '@LAST', '@CHAN', '@NOW', '@WHO']);
  const ids = ['adam', 'tomek', 'piotr'];
  const big = view('en', {
    npc: { id: 'adam', params: [76, 66, 79, 63, 67, 65], mood: 'tense', style: 'casual' }, neighbours: ['tomek', 'piotr'],
    open: { by: 'adam', why: 'wants to talk', day: 3, time: '18:00' },
    life: { work: 2 },
    knows: [{ topic: 'files', src: 'it', day: 1 }],
    beliefs: ids.map((h, i) => ({ holder: h, subject: 'adam', predicate: 'took_files', conf: 50 + i, via: [] })),
    beliefs2: [{ holder: 'adam', other: 'tomek', subject: 'adam', predicate: 'took_files', conf: 50 }],
    caps: [{ id: 'cap_1', day: 1, app: 'chat', npc: 'adam', shown: 1, omitted: 0, partial: 0, owners: ['adam', 'it'] }],
    threads: [{ subject: 'adam', predicate: 'took_files', kn: ['tomek'], heat: 2 }],
    last: Array.from({ length: 6 }, (_, i) => ({ who: i % 2 ? 'it' : 'npc', day: 3, time: `18:0${i}`, text: `line ${i} ` + 'x'.repeat(300) }))
  });
  const full = WCL.encode(big, 'reply');
  const kindsOf = (t) => lines(t).map((l) => l.split(' ', 1)[0]);
  assert.equal(WCL.encode(big, 'reply', { budget: full.length }), full, 'fits: nothing dropped');
  // just over: only the @THREAD line goes (@CAP is kept longer than @THREAD, @NEWS and @LEGEND)
  const thLen = line(full, '@THREAD').length + 1;
  const t1 = WCL.encode(big, 'reply', { budget: full.length - 1 });
  assert.equal(t1.length, full.length - thLen);
  assert.ok(!kindsOf(t1).includes('@THREAD') && kindsOf(t1).includes('@CAP'));
  // tighter: CAP, THREAD, BEL2, KNOWS, then BEL lines one by one, before any @LAST
  const noCtx = full.length - ['@CAP', '@THREAD', '@BEL2', '@KNOWS', '@BEL'].reduce((n, k) => n + lines(full).filter((l) => l.startsWith(k + ' ')).reduce((m, l) => m + l.length + 1, 0), 0);
  const t2 = WCL.encode(big, 'reply', { budget: noCtx });
  for (const k of ['@CAP', '@THREAD', '@BEL2', '@KNOWS', '@BEL']) assert.ok(!kindsOf(t2).includes(k), k);
  assert.equal(kindsOf(t2).filter((k) => k === '@LAST').length, 6);
  // far too small: the newest two @LAST lines and the core stay
  const t3 = WCL.encode(big, 'reply', { budget: 100 });
  const k3 = kindsOf(t3);
  assert.deepEqual(lines(t3).filter((l) => l.startsWith('@LAST')).map((l) => l.split(' ')[4]), ['"line', '"line']);
  assert.match(t3, /@LAST <adam d3 18:04 "line 4 /); assert.match(t3, /@LAST >it d3 18:05 "line 5 /);
  for (const k of ['@WCL', '@D', '@TASK', '@NPC', '@LIFE', '@IMG', '@MEM', '@OPEN', '@GAP']) assert.ok(k3.includes(k), k);
  for (const k of ['@CHAN', '@NOW', '@WHO']) assert.ok(!k3.includes(k), k);
  assert.ok(full.length < WCL.LIMITS.budget, 'a normal reply view is far under the default budget');
});

test('validator: a SAY that repeats the person\'s own @LAST line (normalised) is rejected as repeated_line', () => {
  assert.ok(WCL.REASONS.includes('repeated_line'));
  const ctx = { lang: 'en', task: 'reply', addressed: 'robert', ids: ['robert', 'it'], said: ['downloading drivers on DSL takes forever', 'ok'] };
  const say = (t) => WCL.validate(`SAY robert "${t}" mood:calm`, ctx);
  const r = say('Downloading drivers on DSL... takes forever!!');
  assert.equal(r.accepted.length, 0);
  assert.equal(r.rejected[0].reason, 'repeated_line');
  assert.equal(say('great? it has been two hours lol').accepted.length, 1);
  assert.equal(say('ok').accepted.length, 1, 'short lines may repeat');
  // the other lines of the reply survive, and without ctx.said nothing is checked
  const mixed = WCL.validate('SAY robert "downloading drivers on DSL takes forever"\nMEM robert "It misread the drivers line"', ctx);
  assert.deepEqual(mixed.accepted.map((o) => o.kind), ['MEM']);
  assert.equal(WCL.validate('SAY robert "downloading drivers on DSL takes forever"', { ...ctx, said: undefined }).accepted.length, 1);
  // Polish diacritics fold
  const pl = WCL.validate('SAY robert "Ściągam sterowniki, trwa wieki."', { ...ctx, lang: 'pl', said: ['sciagam sterowniki trwa wieki'] });
  assert.equal(pl.rejected[0].reason, 'repeated_line');
});
