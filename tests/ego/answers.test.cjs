'use strict';
// EGO answers the questions people leave hanging (stage 5 part Y, docs/game-model.md 14b item 11): the kind of the question comes from the row's `asks`
// field or a small reading of the line; the offer comes before a new boast; the step's act is `answer`.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loader } = require('../replies/helpers.cjs');
const { sandbox } = require('../helpers/game.cjs');
// A started game on the live state (the steps of EGO go through the shell, which reads the global state), the clock running.
function game({ day = 0, minute = 900, lang = 'PL' } = {}) {
  const g = loader.run(sandbox()), s = g.state;
  s.started = true; s.region = lang === 'EN' ? 'US' : 'PL'; g.WORLD.ensure(s).seed = 'answers'; g.CLOCK.start(s);
  s.day = day; s.minute = minute;
  return { g, s };
}
const seen = (s, d = s.day) => ({ day: d, minute: s.minute });
const ask = (s, npc, pl, x = {}) => s.chats[npc].push({ who: 'npc', at: '19:40', day: s.day, pl, us: x.us || pl, id: x.id || 'qq' + s.chats[npc].length + npc, source: 'week', seenAt: seen(s), ...x });
const readAll = s => { for (const list of Object.values(s.chats)) for (const m of list) if (m.seenAt === null) m.seenAt = seen(s); };
const answerOf = (g, s, npc) => g.EGO.rules.candidates(s, {}).find(h => h.id.startsWith('okazja:answer:' + npc + ':'));

test('the kind of a question: the row\'s own asks field, else the line', () => {
  const { g } = game();
  const K = (id, pl, x) => g.EGO.F.askKind(id, { pl, ...x });
  for (const [id, pl, kind] of [['tomek', 'przerwa na zmianie, nuda. co tam u ciebie?', 'smalltalk'], ['marta', 'rezerwacja potwierdzona. W piątek o 18:00 spotkanie, wpadniesz?', 'invite'],
    ['piotr', 'znalazlem karte dzwiekowa, 15 zl. biore? :P', 'opinion'], ['adam', 'nie wiem co robic. co o tym myslisz?', 'opinion'], ['jacek', 'wiesz cos o Marku? chce sprawdzic', 'marek'],
    ['robert', 'jedna rzecz mi nie pasuje w tej historii o Marku: skad ta data z plikami? mozesz mi to wyjasnic?', 'check'], ['jacek', 'odpiszesz kiedys?', 'talk'], ['adam', 'halo? zyjesz?', 'talk'],
    ['kasia', 'a ty co robisz?', 'smalltalk'], ['ewa', 'czy to prawda, ze cos sie zmienilo?', 'other']]) assert.equal(K(id, pl), kind, pl);
  assert.equal(K('tomek', 'cokolwiek?', { asks: 'invite' }), 'invite', 'the row says what it asks');
  assert.equal(K('adam', 'wiesz cos o Marku?'), 'other', 'Marek does not ask about himself');
  assert.equal(K('marta', 'do you know anything about Marek?', { us: 'do you know anything about Marek?' }), 'marek');
});

test('every kind has at least three lines for the player and three sentences of EGO; Marek has two voices', () => {
  const { g } = game();
  const A = g.EGO.T.ANSWERS;
  for (const k of ['smalltalk', 'invite', 'opinion', 'marek', 'talk', 'other']) {
    assert.ok(A[k].say.length >= 3 && A[k].hint.length >= 3, k);
    for (const h of A[k].hint) { const [pl, en] = h('Marta', 'Marta', 'Marty', 'marta'); assert.ok(pl.length > 20 && en.length > 20); }
  }
  assert.ok(A.marek.story.length >= 3 && g.EGO.T.CHECKS.length >= 3);
});

test('a question left hanging is answered: a say step with the act answer, a line of the kind, before a new boast', async () => {
  const { g, s } = game({ day: 6, minute: 20 * 60 });
  s.hints = { once: { 'outlook:no_win': 6, 'outlook:lost': 6 } };
  readAll(s);
  ask(s, 'marta', 'rezerwacja sali potwierdzona. w piątek o 18:00 spotkanie, wpadniesz?');
  ask(s, 'tomek', 'przerwa na zmianie, nuda. co tam u ciebie?');
  const cs = g.EGO.rules.candidates(s, {});
  const first = cs.findIndex(h => /^okazja:answer:/.test(h.id)), boast = cs.findIndex(h => /^okazja:boast:/.test(h.id));
  assert.ok(first >= 0, 'an answer is offered');
  assert.ok(boast < 0 || first < boast, 'before the boasts');
  const h = g.HINTS.next(s, {});
  assert.match(h.id, /^okazja:answer:(marta|tomek):/);
  assert.equal(h.act.type, 'say'); assert.equal(h.act.says, 'answer');
  const K = h.id.includes('marta') ? 'invite' : 'smalltalk';
  assert.ok(g.EGO.T.ANSWERS[K].say.some(v => v[0] === h.act.pl), h.act.pl);
  assert.equal(await g.HINTS.perform(s, h), true);
  const to = h.act.to, line = s.chats[to].filter(m => m.who === 'it').at(-1);
  assert.equal(line.source, 'ego');
  assert.equal(s.hints.lastAct.act, 'answer');
  const reply = s.chats[to].filter(m => m.who === 'npc').at(-1);
  if (reply && /^reply/.test(reply.source || '')) {
    const all = g.REPLIES.variants(s, to).filter(v => /^(open|deflect|shut):answer$|^react:answer$/.test(v.label)).map(v => v.pair[0]);
    assert.ok(all.includes(reply.pl) || g.REPLY_BANK.REACT.answer[g.REPLY_BANK.reg(to)].some(r => reply.pl.startsWith(r[0])), 'a reaction to the answer: ' + reply.pl);
  }
  assert.equal(answerOf(g, s, to), undefined, 'answered once, not again');
});

test('no answer when the player wrote since, when the line is a reply of the offline voice, or when the question is old', () => {
  const { g, s } = game({ day: 3, minute: 20 * 60 });
  readAll(s);
  ask(s, 'marta', 'wpadniesz?');
  assert.ok(answerOf(g, s, 'marta'));
  s.chats.marta.push({ who: 'it', at: '20:00', day: 3, text: 'tak' });
  assert.equal(answerOf(g, s, 'marta'), undefined, 'the player wrote since');
  ask(s, 'piotr', 'a co u ciebie? opowiedz wiecej, to ciekawe', { source: 'reply.bank' });
  assert.equal(answerOf(g, s, 'piotr'), undefined, 'a reply asks back; a talk of questions would never end');
  ask(s, 'tomek', 'co tam?', { day: 0 });
  assert.equal(answerOf(g, s, 'tomek'), undefined, 'older than yesterday');
  s.chats.kasia.push({ who: 'npc', at: '19:50', day: 3, pl: 'co u ciebie?', us: 'how are you?', id: 'unread', source: 'week', seenAt: null });
  assert.equal(answerOf(g, s, 'kasia'), undefined, 'a line not read is not a question the player knows');
});

test('a question about Marek: nothing binding, or the story of the files when the person is the next bridge', () => {
  const { g, s } = game({ day: 2, minute: 20 * 60 });
  s.chats.adam.push({ who: 'npc', at: '19:45', day: 0, pl: 'mam jeszcze troche plikow z firmy', us: 'i still have some files', week: 'w0_1945_adam', seenAt: seen(s, 0) });
  readAll(s);
  ask(s, 'marta', 'wiesz coś o Marku? różne rzeczy do mnie dochodzą');
  ask(s, 'tomek', 'wiesz cos o Marku?');
  const m = answerOf(g, s, 'marta'), t = answerOf(g, s, 'tomek');
  assert.ok(g.EGO.T.ANSWERS.marek.say.some(v => v[0] === m.act.pl), 'Marta: nothing binding: ' + m.act.pl);
  assert.notEqual(m.act.subject, 'files');
  assert.equal(t.act.subject, 'files', 'Tomek is a bridge: the story');
  assert.ok(g.EGO.T.BRIDGES.find(b => b.id === 'tomek').say[0] === t.act.pl || g.EGO.T.BRIDGES.find(b => b.id === 'tomek').alts.some(a => a[0] === t.act.pl), t.act.pl);
});

test('a check of the player\'s story keeps the warning step; another check is answered with the vague line', () => {
  const { g, s } = game({ day: 5, minute: 20 * 60 });
  readAll(s);
  s.chats.robert.push({ who: 'npc', at: '17:10', day: 5, pl: 'skad ta data z plikami? mozesz mi to wyjasnic?', us: 'where does the date come from?', week: 'w5_2010_robert', id: 'chk', source: 'week', seenAt: seen(s) });
  assert.equal(answerOf(g, s, 'robert'), undefined, 'the warning step answers Robert on day 5');
  assert.ok(g.EGO.rules.candidates(s, {}).some(h => h.id === 'ostrzezenie:check:robert'));
  ask(s, 'ewa', 'od kogo to slyszales?');
  const h = answerOf(g, s, 'ewa');
  assert.ok(g.EGO.T.CHECKS.some(c => c[0] === h.act.pl), h.act.pl);
});

test('the answer of a person to a question the player answered is not asked twice (rule 12) and waits for the reply (rule 14)', async () => {
  const { g, s } = game({ day: 6, minute: 20 * 60 });
  s.hints = { once: { 'outlook:no_win': 6, 'outlook:lost': 6 } };
  readAll(s);
  ask(s, 'tomek', 'co tam u ciebie?');
  const h = g.HINTS.next(s, {});
  assert.match(h.id, /okazja:answer:tomek/);
  g.HINTS.mark(s, h);
  assert.equal(await g.HINTS.perform(s, h), true);
  assert.ok(!(g.HINTS.next(s, {}) || { act: {} }).id?.startsWith('okazja:answer:tomek'));
  ask(s, 'tomek', 'a ty dalej w tej pracy?');
  const sent = new Set(s.chats.tomek.filter(m => m.who === 'it').map(m => m.text));
  const h2 = answerOf(g, s, 'tomek');
  assert.ok(!h2 || !sent.has(h2.act.pl), 'a text is not sent to one person twice');
});
