'use strict';
// EGO answers every open line of a person (game-model 7.7): a question, an invitation without a question mark, and plain news (a short nod, at most
// three a game day); the oldest open line first; a line whose `until` passed is not answered.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loader } = require('../replies/helpers.cjs');
const { sandbox } = require('../helpers/game.cjs');
function game({ day = 3, minute = 20 * 60 } = {}) {
  const g = loader.run(sandbox()), s = g.state;
  s.started = true; s.region = 'PL'; g.WORLD.ensure(s).seed = 'answers-open'; g.CLOCK.start(s);
  s.day = day; s.minute = minute;
  for (const list of Object.values(s.chats)) for (const m of list) if (m.seenAt === null) m.seenAt = { day, minute };
  return { g, s };
}
const say = (s, npc, pl, x = {}) => s.chats[npc].push({ who: 'npc', at: '19:40', day: s.day, pl, us: pl, id: x.id || 'o' + s.chats[npc].length + npc, source: 'week', seenAt: { day: s.day, minute: s.minute }, ...x });
const answerOf = (g, s, npc) => g.EGO.O.answers(s).find(h => h.id.startsWith('okazja:answer:' + npc + ':'));

test('plain news gets a short nod of its own group', () => {
  const { g, s } = game();
  say(s, 'ewa', 'Tata chce przestawić kanapę w salonie, cały dzień przy tym zejdzie.', { id: 'kanapa' });
  const h = answerOf(g, s, 'ewa');
  assert.ok(h, 'news is answered');
  assert.equal(h.id, 'okazja:answer:ewa:kanapa');
  assert.equal(h.act.kind, 'news');
  assert.ok(g.EGO.T.NEWS.say.length >= 6 && g.EGO.T.NEWS.say.some(v => v[0] === h.act.pl));
  say(s, 'kasia', 'ok', { id: 'krotko' });
  assert.equal(answerOf(g, s, 'kasia'), undefined, 'a short line is not news');
});

test('an invitation without a question mark gets the invitation answer', () => {
  const { g, s } = game();
  say(s, 'robert', 'gram wieczorem w heroes III, jakby ktos chcial :P', { id: 'heroes' });
  const h = answerOf(g, s, 'robert');
  assert.equal(h.act.kind, 'invite');
  assert.ok(g.EGO.T.ANSWERS.invite.say.some(v => v[0] === h.act.pl));
});

test('the older of two open lines is answered first; asking lines before news', () => {
  const { g, s } = game();
  say(s, 'tomek', 'co tam u ciebie?', { id: 'first' });
  say(s, 'tomek', 'a wpadniesz w sobote?', { id: 'second' });
  assert.equal(answerOf(g, s, 'tomek').id, 'okazja:answer:tomek:first');
  say(s, 'marta', 'robilam zdjecia z ostatniego spotkania, wyszly calkiem ladnie', { id: 'news' });
  say(s, 'marta', 'wpadniesz?', { id: 'ask' });
  assert.equal(answerOf(g, s, 'marta').id, 'okazja:answer:marta:ask');
});

test('a lapsed line is not answered', () => {
  const { g, s } = game();
  say(s, 'ewa', 'wpadniesz dzisiaj o osiemnastej?', { id: 'late', until: s.day * 1440 + 18 * 60 });
  assert.equal(answerOf(g, s, 'ewa'), undefined);
  say(s, 'ewa', 'a jutro wpadniesz?', { id: 'later', until: (s.day + 1) * 1440 + 18 * 60 });
  assert.equal(answerOf(g, s, 'ewa').id, 'okazja:answer:ewa:later');
});

test('at most NEWS_CAP nods to news a game day (lowered from 3 to 2: the guided week must stay winnable)', () => {
  const { g, s } = game();
  const ids = g.EGO.F.club().filter(id => s.chats[id]);
  for (const id of ids) say(s, id, 'dzisiaj bylem na dlugim spacerze nad rzeka, pieknie bylo', { id: 'n_' + id });
  const nods = () => g.EGO.O.answers(s).filter(h => h.act && h.act.kind === 'news');
  const cap = g.EGO.O.NEWS_CAP; assert.ok(cap >= 1 && ids.length > cap); assert.equal(nods().length, cap);
  const sent = nods()[0];
  s.chats[sent.who].push({ who: 'it', at: '20:00', day: s.day, text: sent.act.pl });
  assert.equal(nods().length, cap - 1, 'a nod sent today counts');
});
