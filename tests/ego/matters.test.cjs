'use strict';
// EGO's list of matters (game/ego/matters.js): the lines of people that expect an answer, and what became of them.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loader } = require('../replies/helpers.cjs');
const { sandbox, newGame } = require('../helpers/game.cjs');

function game({ day = 1, minute = 16 * 60, lang = 'PL' } = {}) {
  const g = loader.run(sandbox()), s = g.state;
  s.started = true; s.region = lang === 'EN' ? 'US' : 'PL'; g.WORLD.ensure(s).seed = 'matters'; g.CLOCK.start(s);
  s.day = day; s.minute = minute;
  for (const id of Object.keys(s.chats)) s.chats[id].length = 0;   // the lines of the opening are not the subject here
  return { g, s };
}
let n = 0;
// A person's line at `min` (minutes of its day); seen unless x.seenAt says otherwise.
const line = (s, npc, pl, x = {}) => { const m = { who: 'npc', day: s.day, min: x.min ?? s.minute, at: '16:00', pl, us: x.us || pl, id: 'x' + (++n), source: 'week', seenAt: { day: s.day, minute: s.minute }, ...x }; s.chats[npc].push(m); return m; };
const it = (s, npc, text, extra = {}) => s.chats[npc].push({ who: 'it', day: s.day, min: s.minute, at: '16:00', text, id: 'it' + (++n), source: 'player', seenAt: { day: s.day, minute: s.minute }, ...extra });
// the game runs in its own realm: compare plain copies
const same = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);
const of = (g, s, npc) => g.EGO.matters.list(s).filter(m => m.who === npc);

test('a question, a plea without a question mark and a question in a reply are matters; plain news and a fallback are not', () => {
  const { g, s } = game();
  line(s, 'tomek', 'przerwa na zmianie, nuda. co tam u ciebie?');
  line(s, 'robert', 'gram wieczorem w heroes III, jakby ktos chcial :P');
  line(s, 'ania', 'robilam zdjecia, fajnie wyszly');
  line(s, 'piotr', 'a ktora to firma?', { source: 'reply.bank' });
  line(s, 'piotr', 'no dobra, daj znac', { source: 'reply.bank' });
  line(s, 'kasia', 'Co słychać?', { source: 'reply.fallback' });
  line(s, 'jacek', 'dawno temu: wpadniesz?', { source: 'past' });
  const ids = g.EGO.matters.list(s).map(m => m.who).sort();
  same(ids, ['piotr', 'robert', 'tomek']);
  const t = of(g, s, 'tomek')[0];
  assert.equal(t.state, 'open'); assert.match(t.id, /^m:tomek:x\d+$/);
  assert.equal(t.kind, 'smalltalk');
});

test('the states: unread, done, done_for_you, and the act of each', () => {
  const { g, s } = game();
  line(s, 'ania', 'wpadniesz jutro?', { seenAt: null });
  line(s, 'kasia', 'A ty co robisz?');
  it(s, 'kasia', 'nic ciekawego');
  const m = line(s, 'piotr', 'biore te karte?');
  s.hints = { log: [{ day: s.day, minute: s.minute + 1, kind: 'okazja', pl: 'a', en: 'a', done_for_you: true, act: { type: 'say', to: 'piotr', pl: 'tak', en: 'yes' } }] };
  it(s, 'piotr', 'tak', { source: 'ego', matterId: 'm:piotr:' + m.id });
  const u = of(g, s, 'ania')[0];
  assert.equal(u.state, 'unread'); same(u.act, { type: 'read', npc: 'ania' });
  assert.equal(of(g, s, 'kasia')[0].state, 'done'); assert.equal(of(g, s, 'kasia')[0].act, undefined);
  assert.equal(of(g, s, 'piotr')[0].state, 'done_for_you');
  m.min = s.minute + 5;   // actor attribution is carried by the outgoing line itself
  assert.equal(of(g, s, 'piotr')[0].state, 'done_for_you');
});

test('an open matter carries EGO\'s answer, also for an invitation without a question mark', () => {
  const { g, s } = game();
  line(s, 'tomek', 'przerwa na zmianie, nuda. co tam u ciebie?');
  line(s, 'robert', 'gram wieczorem w heroes III, jakby ktos chcial :P');
  const t = of(g, s, 'tomek')[0], r = of(g, s, 'robert')[0];
  assert.equal(t.act.type, 'say'); assert.equal(t.act.to, 'tomek'); assert.equal(t.act.says, 'answer');
  assert.equal(r.act.type, 'say'); assert.equal(r.act.to, 'robert');   // an invitation without a question mark is answered too
  const v = g.EGO.matters.view(s, 'en').find(x => x.who === 'tomek');
  same(Object.keys(v).sort(), ['can', 'id', 'left', 'more', 'name', 'state', 'text', 'time', 'who']);
  assert.equal(v.can, true); assert.equal(v.left, null); assert.equal(v.name, 'Tomek'); assert.match(v.time, /^Sat 2\.09 \d\d:\d\d$/);
});

test('a matter lapses at its until, or at 01:00 at the end of the next day', () => {
  const { g, s } = game({ day: 1, minute: 15 * 60 + 45 });
  line(s, 'robert', 'gram wieczorem w heroes III, jakby ktos chcial :P', { until: 2 * 1440 });
  line(s, 'tomek', 'co tam u ciebie?');
  let r = of(g, s, 'robert')[0];
  assert.equal(r.state, 'open'); assert.equal(r.until, 2880);
  assert.equal(g.EGO.matters.view(s, 'pl').find(x => x.who === 'robert').left, 2880 - (1440 + 945));
  s.minute = 1441;
  assert.equal(of(g, s, 'robert')[0].state, 'lapsed');
  assert.equal(of(g, s, 'tomek')[0].state, 'open');
  s.day = 2; s.minute = 1500;
  assert.equal(of(g, s, 'tomek')[0].state, 'open', 'at 01:00 of the next day still open');
  s.minute = 1501;
  assert.equal(of(g, s, 'tomek')[0].state, 'lapsed');
});

test('the order: open and unread by deadline, then done newest first, then lapsed; the badge counts open and unread', () => {
  const { g, s } = game({ day: 2, minute: 16 * 60 });
  s.day = 1; line(s, 'jacek', 'odpiszesz kiedys?', { min: 15 * 60 }); s.day = 2;          // open, deadline end of day 2
  line(s, 'robert', 'wpadniesz?', { until: 2 * 1440 + 20 * 60 });                         // open, deadline 20:00 today
  line(s, 'ania', 'co robisz?', { seenAt: null, until: 2 * 1440 + 22 * 60 });             // unread, 22:00
  line(s, 'kasia', 'A ty?', { min: 15 * 60 + 10 }); it(s, 'kasia', 'ja nic');              // done, older
  line(s, 'piotr', 'biore?', { min: 15 * 60 + 30 }); it(s, 'piotr', 'bierz');               // done, newer
  s.day = 0; line(s, 'tomek', 'co tam?', { min: 23 * 60 }); line(s, 'marta', 'wpadniesz?', { min: 16 * 60 + 40 }); s.day = 2;   // lapsed
  const L = g.EGO.matters.list(s).map(m => m.who + ':' + m.state);
  same(L, ['robert:open', 'ania:unread', 'jacek:open', 'piotr:done', 'kasia:done', 'tomek:lapsed', 'marta:lapsed']);
  assert.equal(g.EGO.matters.openCount(s), 3);
  assert.equal(g.EGO.rules.egoTray(s).badge, 3);
  for (const id of Object.keys(s.chats)) s.chats[id].length = 0;
  assert.equal(g.EGO.rules.egoTray(s).badge, 0);
});

test('a gone person\'s matters lapse; the week row\'s until reaches the line', () => {
  const { g, s } = game();
  line(s, 'piotr', 'wpadnij do garazu');
  g.WORLD.ensure(s).departed = { piotr: { day: 1 } };
  assert.equal(of(g, s, 'piotr')[0].state, 'lapsed');
  const t = newGame({ day: 1, minute: 19 * 60 + 5 });
  t.g.CLOCK.loadDay(t.s, 1);
  t.advance(10);
  const r = t.s.chats.robert.find(m => m.week === 'w1_1910_robert');
  assert.ok(r, 'robert wrote');
  assert.equal(r.until, 2 * 1440);
});

const letter = (s, x = {}) => { const m = { id: 'm' + (++n), fromId: 'kasia', from: 'Kasia', subjectPL: 'Czy wpłaciłeś składkę?', subjectUS: 'Did you pay the dues?', pl: 'Daj znać.', us: 'Let me know.', date: '16:00', day: s.day, min: s.minute, read: false, folder: 'inbox', ...x }; s.mail.unshift(m); return m; };

test('a letter that expects an answer is unread, then open, then done; a notice is not a matter; the count includes mail', () => {
  const { g, s } = game();
  s.mail.length = 0;
  const l = letter(s);
  letter(s, { id: 'notice', fromId: 'bank', from: 'Bank', subjectPL: 'Wyciąg', subjectUS: 'Statement', pl: 'Saldo bez zmian.', us: 'Balance unchanged.' });
  const get = () => g.EGO.matters.list(s).filter(m => m.kind === 'mail');
  assert.equal(get().length, 1);
  assert.equal(get()[0].id, 'm:mail:' + l.id); assert.equal(get()[0].who, 'kasia'); assert.equal(get()[0].state, 'unread');
  same(get()[0].act, { type: 'open', app: 'mail', id: l.id });
  assert.equal(g.EGO.matters.openCount(s), 1);
  l.read = true;
  assert.equal(get()[0].state, 'open');
  assert.equal(g.EGO.matters.view(s, 'pl').find(v => v.id === 'm:mail:' + l.id).name.length > 0, true);
  s.mail.unshift({ id: 'sent1', toId: 'kasia', from: 'It → Kasia', subjectPL: 'Re', subjectUS: 'Re', text: 'tak', day: s.day, min: s.minute + 5, read: true, folder: 'sent' });
  assert.equal(get()[0].state, 'done'); assert.equal(get()[0].act, undefined);
  assert.equal(g.EGO.matters.openCount(s), 0);
});

test('a letter from an organisation names its sender and lapses after the day after it came', () => {
  const { g, s } = game();
  s.mail.length = 0;
  letter(s, { fromId: 'bank', from: 'Bank', read: true });
  assert.equal(g.EGO.matters.list(s)[0].who, 'Bank'); assert.equal(g.EGO.matters.list(s)[0].state, 'open');
  s.day += 3;
  assert.equal(g.EGO.matters.list(s)[0].state, 'lapsed');
});

test('unread lines of one person use the earliest deadline row, with child ids retained', () => {
  const { g, s } = game();
  line(s, 'ania', 'co robisz?', { seenAt: null, min: 15 * 60 });
  line(s, 'ania', 'wpadniesz jutro?', { seenAt: null, min: 15 * 60 + 30 });
  line(s, 'ania', 'halo?', { seenAt: null, min: 15 * 60 + 50 });
  line(s, 'tomek', 'co tam?', { seenAt: null });
  const a = of(g, s, 'ania'); assert.equal(a.length, 1); assert.equal(a[0].pl, 'co robisz?'); assert.equal(a[0].more, 2); assert.equal(a[0].children.length, 3);
  assert.equal(of(g, s, 'tomek')[0].more, 0);
  assert.equal(g.EGO.matters.view(s, 'pl').find(x => x.who === 'ania').more, 2);
});

test('what It promised is a matter of kind promise: open before its due, lapsed after', () => {
  const { g, s } = game();
  g.WORLD.notePledge(s, 'marta', 'jak coś usłyszę, dam znać');
  let r = of(g, s, 'marta').find(x => x.kind === 'promise');
  assert.equal(r.state, 'open'); assert.equal(r.pl, 'jak coś usłyszę, dam znać'); assert.equal(r.until, 2 * 1440 + 60);
  same(r.act, { type: 'open', app: 'chat', who: 'marta' });
  assert.ok(r.id.startsWith('m:pledge:'));
  const before = g.EGO.matters.openCount(s);
  s.day = 2; s.minute = 2 * 60;
  r = of(g, s, 'marta').find(x => x.kind === 'promise');
  assert.equal(r.state, 'lapsed'); assert.equal(r.act, undefined);
  assert.equal(g.EGO.matters.openCount(s), before - 1);
});
