'use strict';
// An answer after the fact (docs/game-model.md 7.9, docs/time-model.md 7a): WORLD.lateOf, the person's remark once, halved gains, the lapse cost,
// @IGNORED naming the latest asking line, late:stale on @PLAN.
const test = require('node:test');
const assert = require('node:assert/strict');
const { game } = require('./helpers.cjs');

const ROBERT = ['gram wieczorem w heroes III, jakby ktos chcial :P', 'playing heroes III tonight, if anyone wants in :P'];
const TOMEK = ['przerwa na zmianie, nuda. co tam u ciebie?', 'break on shift, so bored. what are you up to?'];
const put = (s, npc, day, at, min, pair, extra = {}) => s.chats[npc].push({ id: npc + day + at, who: 'npc', source: 'week', day, at, min, pl: pair[0], us: pair[1], seenAt: { day, minute: min }, ...extra });
const fold = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const starts = (g, kind, reg, text) => g.REPLIES.LATE[kind][reg].some((p) => fold(text).startsWith(fold(p[0])) || fold(text).startsWith(fold(p[1])));

test('Robert: a line with until answered the next day gets a deadline remark once, never twice', () => {
  const { g, s, ask } = game({ day: 2, minute: 1200 });
  put(s, 'robert', 1, '15:45', 945, ROBERT, { until: 2 * 1440 });
  s.chats.robert.push({ id: 'it1', who: 'it', source: 'player', day: 2, at: '20:00', text: 'wygralem finaly LAN w Warszawie' });
  const r = g.WORLD.lateOf(s, 'robert');
  assert.equal(r.stale, true); assert.equal(r.kind, 'deadline');
  s.chats.robert.pop();
  const { line } = ask('robert', 'wygralem finaly LAN w Warszawie');
  assert.ok(starts(g, 'deadline', 'c', line.pl), line.pl);
  assert.equal(g.WORLD.lateOf(s, 'robert').stale, false);
  const { line: l2 } = ask('robert', 'no i jak tam?');
  assert.ok(!starts(g, 'deadline', 'c', l2.pl), l2.pl);
});

test('an ordinary line answered the next day gets an old remark; the same day gets none', () => {
  const a = game({ day: 1, minute: 1200 });
  put(a.s, 'tomek', 0, '23:10', 1390, TOMEK);
  assert.ok(starts(a.g, 'old', 'c', a.ask('tomek', 'u mnie spokojnie').line.pl));
  const b = game({ day: 1, minute: 1200 });
  put(b.s, 'tomek', 1, '15:10', 910, TOMEK);
  const l = b.ask('tomek', 'u mnie spokojnie').line.pl;
  assert.ok(!starts(b.g, 'old', 'c', l) && !starts(b.g, 'deadline', 'c', l), l);
  assert.equal(b.g.WORLD.lateOf(b.s, 'tomek').stale, false);
});

test('a proper register writes the remark as a sentence; English too', () => {
  const { g, s, ask } = game({ day: 3, minute: 1200, lang: 'EN' });
  put(s, 'marta', 1, '17:00', 1020, ['Czy pomożesz w klubie?', 'Will you help at the club?']);
  const { line } = ask('marta', 'sure, what do you need');
  assert.ok(g.REPLIES.LATE.old.p.some((p) => line.us.startsWith(p[1])), line.us);
});

test('Kasia does not repeat the same late opener later in the week (PL and EN)', () => {
  for (const lang of ['PL', 'EN']) {
    const { g, s } = game({ seed: 'wierzbin', day: 2, minute: 1200, lang });
    const first = g.REPLIES.late(s, 'kasia', 'old');
    s.chats.kasia.push({ who: 'npc', source: 'reply.bank', day: s.day, at: '20:00', pl: first[0], us: first[1] });
    s.day = 7;
    const later = g.REPLIES.late(s, 'kasia', 'old');
    assert.notDeepEqual(later, first, lang + ': ' + later[0]);
    assert.ok(starts(g, 'old', 'p', later[0]), lang + ': ' + later[0]);
  }
});

test('when stale, image gains of the reply are halved', () => {
  const run = (late) => {
    const { g, s, ask } = game({ day: 2, minute: 1200 });
    put(s, 'tomek', late ? 1 : 2, '15:00', 900, ['zle mi dzis, wszystko sie sypie', 'bad day, everything falls apart']);
    g.WORLD.ensure(s).marks.tomek = { day: 1 };
    const before = s.world.img.tomek.trust;
    ask('tomek', 'przykro mi, trzymaj sie');
    return s.world.img.tomek.trust - before;
  };
  const full = run(false), half = run(true);
  assert.ok(full > 0, 'a kind word earns trust');
  assert.equal(half, Math.trunc(full / 2));
});

test('a deadline answered late: a boast earns no standing', () => {
  const run = (late) => {
    const { g, s, ask } = game({ day: 2, minute: 1200 });
    put(s, 'tomek', late ? 1 : 2, '15:00', 900, TOMEK, { until: late ? 1440 + 1000 : 2 * 1440 + 1300 });
    const text = 'pracowalem w Londynie jako kierownik';
    s.chats.tomek.push({ id: 'it-b', who: 'it', source: 'player', day: 2, at: '20:00', text });
    const before = { ...s.world.img.tomek };
    g.PIPE.turn(s, 'classify', 'tomek', text, { offline: true });
    s.chats.tomek.pop();
    ask('tomek', text);
    return { use: s.world.img.tomek.usefulness - before.usefulness, legend: s.world.legend.filter((e) => e.to === 'tomek').length };
  };
  const fresh = run(false), late = run(true);
  assert.ok(fresh.legend > 0 && fresh.use > 0, JSON.stringify(fresh));
  assert.ok(late.use <= 0, JSON.stringify(late));
});

test('a deadline that lapses unanswered costs closeness once, with a log entry', () => {
  const { g, s } = game({ day: 1, minute: 1200 });
  put(s, 'piotr', 1, '19:10', 1150, ['wpadnij do garazu', 'drop by the garage'], { until: 1440 + 1470 });
  put(s, 'robert', 1, '15:45', 945, ROBERT, { until: 2 * 1440 });
  s.chats.robert.push({ id: 'ok', who: 'it', source: 'player', day: 1, at: '20:00', text: 'wchodze' });
  const c0 = g.WORLD.ensure(s).img.piotr.closeness, r0 = s.world.img.robert.closeness;
  s.day = 2; s.minute = 900;
  g.WORLD.dayTick(s, 2);
  assert.equal(s.world.img.piotr.closeness, c0 - 2);
  assert.equal(s.world.img.robert.closeness, r0);
  g.WORLD.dayTick(s, 3);
  assert.equal(s.world.img.piotr.closeness, c0 - 2);
  assert.equal(JSON.stringify(s.world.log.filter((e) => e.type === 'lapsed').map((e) => [e.npc, e.day])), '[["piotr",2]]');
});

test('@IGNORED names the latest line of the run that asks, up to 120 characters', () => {
  const { g, s } = game({ day: 5, minute: 1020 });
  put(s, 'robert', 5, '17:00', 1020, ['Hej, wrocilem z serwisu.', 'Hey, back from the shop.']);
  const ask = 'A powiesz mi wreszcie, czy wpadasz w sobote na turniej, bo musze zapisac skład i dac znac reszcie ekipy jeszcze dzisiaj wieczorem?';
  put(s, 'robert', 5, '17:05', 1025, [ask, ask]);
  g.WORLD.dayTick(s, 6);
  const u = s.world.unanswered.robert;
  assert.equal(u.what, ask.slice(0, 120).trim());
  s.day = 6;
  const f = g.WORLD.frameOf(s, 'robert', 'calm');
  const text = g.WCL.encode({ day: 6, date: '2006-09-08', weekday: 'fri', time: '17:00', lang: 'pl', npc: { id: 'robert', params: [50, 48, 80, 83, 74, 45], mood: 'calm', style: 'casual' },
    neighbours: [], mem: '', img: { trust: 48, clean_hands: 90, usefulness: 50, closeness: 45 }, ignored: f.ignored, last: [{ who: 'npc', day: 5, time: '17:00', text: 'x' }] }, 'reply');
  const rec = g.WCL.parse(text).records.find((r) => r.kind === '@IGNORED');
  assert.equal(rec.attrs.what, ask.slice(0, 120).trim());
});

test('@PLAN carries late:stale when It answers after the fact, and the parser reads it', () => {
  const { g, s } = game({ day: 2, minute: 1200 });
  put(s, 'robert', 1, '15:45', 945, ROBERT, { until: 2 * 1440 });
  s.chats.robert.push({ id: 'it1', who: 'it', source: 'player', day: 2, at: '20:00', text: 'jestem' });
  const plan = g.WORLD.planOf(s, 'robert');
  assert.equal(plan.late, 'stale');
  const text = g.WCL.encode({ day: 2, date: '2006-09-05', weekday: 'tue', time: '20:00', lang: 'pl', npc: { id: 'robert', params: [50, 48, 80, 83, 74, 45], mood: 'calm', style: 'casual' },
    neighbours: [], mem: '', img: { trust: 48, clean_hands: 90, usefulness: 50, closeness: 45 }, plan, last: [{ who: 'npc', day: 1, time: '15:45', text: 'x' }] }, 'reply');
  const line = text.split('\n').find((l) => l.startsWith('@PLAN'));
  assert.match(line, /exit:\w+ late:stale$/);
  const p = g.WCL.parse(text);
  assert.equal(p.errors.length, 0);
  assert.equal(p.records.find((r) => r.kind === '@PLAN').attrs.late, 'stale');
  // a model reply that is added marks it said
  g.TALK.add(s, { chat: 'robert', who: 'npc', source: 'reply.model', text: 'za pozno, ale ok', day: 2, at: '20:05' });
  s.chats.robert.push({ id: 'it2', who: 'it', source: 'player', day: 2, at: '20:06', text: 'no to jutro' });
  assert.equal(g.WORLD.planOf(s, 'robert').late, undefined);
});
