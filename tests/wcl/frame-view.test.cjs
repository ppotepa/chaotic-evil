'use strict';
// WORLD.buildView builds the frame of a reply from the live state: data-people (@WHO), the presence routine (@NOW),
// the chat (@CHAN @OPEN @GAP, day marks) and the week events of data-week.js (the opener's motive).
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');

const campaign = load({ suffix: 'refreshAll=save; renderApp=refreshIcons=()=>{}; ({initial, WORLD, WCL, WEEK})' });
function game(day, minute) {
  const g = campaign.run({ localStorage: { getItem: () => null, setItem() {} }, tutorialDid() {} });
  const s = g.initial();
  s.started = true; s.day = day; s.minute = minute;
  g.WORLD.ensure(s);
  return { g, s, W: g.WORLD };
}
const M = (h, m = 0) => h * 60 + m;
const rec = (text, kind) => text.split('\n').find((l) => l.startsWith(kind + ' '));
const enc = (g, s, id, task = 'reply') => g.WCL.encode(g.WORLD.buildView(s, id, task), task === 'reply' ? { kind: 'reply', npc: id } : task);

// Dialogue review case 2: Robert wrote on day 0, writes again on day 1 from a week event; It misreads him.
function robertCase(withWeekId = true) {
  const { g, s, W } = game(1, M(15, 47));
  const ev = g.WEEK.events.find((e) => e.id === 'w1_1545_robert');
  s.chats.robert.push({ who: 'npc', at: '19:41', day: 0, pl: 'wymienilem wiatrak w radeonie, w koncu cicho :D', us: 'swapped the fan on my Radeon, finally quiet :D' });
  s.chats.robert.push(Object.assign({ who: 'npc', at: ev.at, day: 1, pl: ev.pl, us: ev.en }, withWeekId ? { min: M(15, 45), week: ev.id } : {}));
  s.chats.robert.push({ who: 'it', at: '15:46', day: 1, text: 'hey thats great' });
  return { g, s, W, ev };
}

test('@OPEN: an NPC opener from a week event carries its motive (by message id, or by day, sender and text)', () => {
  for (const withId of [true, false]) {
    const { g, s, ev } = robertCase(withId);
    s.region = 'EN';
    const text = enc(g, s, 'robert');
    assert.equal(rec(text, '@OPEN'), `@OPEN by:robert why:"${ev.motive}" day:1 15:45`, String(withId));
    assert.equal(rec(text, '@GAP'), '@GAP 20');
    assert.match(text, /@LAST <robert d0 19:41 "swapped the fan[^\n]*\n@LAST <robert d1 15:45 "[^\n]*\n@LAST >it d1 15:46 "hey thats great"\n$/);
  }
});

test('@OPEN by:it why:none when It started the talk; no @GAP for one talk', () => {
  const { g, s } = game(3, M(19));
  s.chats.kasia.push({ who: 'it', at: '18:50', day: 3, text: 'hej, jak skladki?' });
  s.chats.kasia.push({ who: 'npc', at: '18:52', day: 3, pl: 'brakuje 120 zl', us: '$40 missing' });
  s.chats.kasia.push({ who: 'it', at: '18:58', day: 3, text: 'od kogo?' });
  const text = enc(g, s, 'kasia');
  assert.equal(rec(text, '@OPEN'), '@OPEN by:it why:none day:3 18:50');
  assert.equal(rec(text, '@GAP'), undefined);
  assert.equal(rec(text, '@CHAN'), '@CHAN chat late:2 unread:1');
});

test('@GAP threshold: more than three hours of silence on the same day starts a new talk', () => {
  for (const [gapMin, expect] of [[180, undefined], [181, '@GAP 3'], [300, '@GAP 5']]) {
    const { g, s } = game(3, M(15) + gapMin + 5);
    s.chats.piotr.push({ who: 'npc', at: '15:00', day: 3, min: M(15), pl: 'czesc', us: 'hi' });
    const at = M(15) + gapMin;
    s.chats.piotr.push({ who: 'it', at: `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`, day: 3, text: 'hej' });
    const text = enc(g, s, 'piotr');
    assert.equal(rec(text, '@GAP'), expect, String(gapMin));
    assert.match(rec(text, '@OPEN'), expect ? /^@OPEN by:it why:none day:3 / : /^@OPEN by:piotr why:none day:3 15:00$/);
  }
});

test('@CHAN: late counts from It\'s last line, unread from the presence queue or the trailing lines of It', () => {
  const { g, s } = game(3, M(20, 10));
  s.chats.adam.push({ who: 'it', at: '19:55', day: 3, text: 'jestes?' });
  s.chats.adam.push({ who: 'it', at: '20:00', day: 3, text: 'halo' });
  assert.equal(rec(enc(g, s, 'adam'), '@CHAN'), '@CHAN chat late:10 unread:2');
  s.presence = { v: 1, queue: { adam: { since: { day: 3, minute: M(19, 55) }, n: 3, claims: [] } } };
  assert.equal(rec(enc(g, s, 'adam'), '@CHAN'), '@CHAN chat late:10 unread:3');
});

test('@NOW from the presence routine: place, since, until and energy', () => {
  // Ewa, Monday: at the hall (offline) until about 21:00, online, offline after about 22:30.
  let { g, s } = game(3, M(18));
  assert.match(rec(enc(g, s, 'ewa'), '@NOW'), /^@NOW ewa at:work since:15:00 until:2[01]:\d\d energy:high$/);
  ({ g, s } = game(3, M(23, 30)));
  assert.match(rec(enc(g, s, 'ewa'), '@NOW'), /^@NOW ewa at:bed since:22:\d\d until:01:00 energy:low$/);
  // Robert, Monday 15:47: away by routine; after his own line he counts as online for a while.
  const r = robertCase();
  r.s.day = 3; r.s.minute = M(16);
  assert.match(rec(enc(r.g, r.s, 'robert'), '@NOW'), /^@NOW robert at:home\.away since:15:00 until:(19:5\d|20:\d\d) energy:high$/);
  r.s.chats.robert.push({ who: 'npc', at: '15:58', day: 3, min: M(15, 58), pl: 'no', us: 'yeah' });
  assert.equal(rec(enc(r.g, r.s, 'robert'), '@NOW'), '@NOW robert at:home.pc since:15:58 until:16:18 energy:high');
});

test('@WHO comes from data-people in the game language; frame records only in reply views', () => {
  const { g, s } = game(3, M(19));
  const pl = rec(enc(g, s, 'robert'), '@WHO');
  s.region = 'EN';
  const en = rec(enc(g, s, 'robert'), '@WHO');
  assert.match(pl, /^@WHO robert name:"Robert" age:29 home:"Wierzbin, osiedle przy rynku" work:"Naprawa komputerów \(stoisko przy rynku\)/);
  assert.match(en, /^@WHO robert name:"Robert" age:29 home:"Wierzbin, estate by the market square" work:"PC repair \(a stall on the market square\)/);
  for (const w of [pl, en]) assert.ok(w.length <= g.WCL.LIMITS.who, w);
  assert.match(rec(enc(g, s, 'adam'), '@WHO'), /name:"Marek" age:22 .*knows_it:"/);
  for (const task of ['classify', 'memory']) {
    const text = enc(g, s, 'robert', task);
    for (const k of ['@WHO', '@NOW', '@CHAN', '@OPEN', '@GAP']) assert.equal(rec(text, k), undefined, `${task} ${k}`);
  }
});

test('buildCtx: the addressed person\'s own lines feed the repeat check, and the @WHO places are allowed names', () => {
  const { g, s, W } = robertCase();
  const ctx = W.buildCtx(s, 'reply', 'robert');
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.said)), ['wymienilem wiatrak w radeonie, w koncu cicho :D', s.chats.robert[1].pl]);
  const again = g.WCL.validate(`SAY robert "${s.chats.robert[1].pl}"`, ctx);
  assert.equal(again.rejected[0].reason, 'repeated_line');
  assert.ok(W.buildCtx(s, 'reply', 'adam').names.includes('Net-SERWIS'));
});

test('@NEWS: the day\'s real headlines (max 2, short) reach a reply and are dropped first over budget', () => {
  const { g, s } = game(3, M(15, 47));
  const text = enc(g, s, 'robert');
  const news = text.split('\n').filter((l) => l.startsWith('@NEWS '));
  assert.ok(news.length >= 1 && news.length <= 2);
  assert.ok(news.every((l) => l.length <= 100));
  const full = g.WCL.encode(g.WORLD.buildView(s, 'robert', 'reply'), { kind: 'reply', npc: 'robert' });
  const tight = g.WCL.encode(g.WORLD.buildView(s, 'robert', 'reply'), { kind: 'reply', npc: 'robert' }, { budget: full.length - 1 });
  assert.ok(!/@NEWS /.test(tight) || tight.split('\n').filter((l) => l.startsWith('@NEWS ')).length < news.length);
  const tiny = g.WCL.encode(g.WORLD.buildView(s, 'robert', 'reply'), { kind: 'reply', npc: 'robert' }, { budget: full.length - news.join('\n').length - 1 });
  assert.ok(!/@NEWS /.test(tiny));
  assert.equal(tiny, full.split('\n').filter((l) => !l.startsWith('@NEWS ')).join('\n'));
});
