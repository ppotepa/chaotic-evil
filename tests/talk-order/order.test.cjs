'use strict';
// TALK_ORDER (prototype/js/game/talk-order.js, docs/game-model.md 14b items 9 and 17): when a line may appear, and which form a scripted row takes.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const game = load({ suffix: '({get state(){return state}, BUS, TALK, TALK_ORDER, CLOCK, WORLD, WEEK, OVERMIND_PLAY, OS})' });
function fresh(seed = 'order-test') {
  const g = game.run(sandbox());
  const st = g.state;
  st.started = true;
  g.WORLD.ensure(st).seed = seed;
  g.CLOCK.start(st);
  st.queue = []; st.weekLoaded = [0, 1, 2, 3, 4, 5, 6, 7];
  st.held = [];
  g.BUS.on('line.held', e => st.held.push(e.data));
  return g;
}
const sched = (g, id, from, minute, extra = {}) => g.CLOCK.schedule(g.state, { id, day: 0, minute, kind: 'chat', from, pl: 'tekst ' + id, en: 'text ' + id, ...extra });
const at = (g, id) => { const m = g.state.chats.tomek.concat(g.state.chats.adam, g.state.chats.robert).find(x => x.week === id); return m && m.min; };
const tickTo = (g, minute) => { while (g.state.minute < minute) g.CLOCK.tick(g.state); };
const player = (g, chat, text, min) => g.TALK.add(g.state, { chat, who: 'it', at: '15:00', min, day: 0, text, awaitingReply: true, source: 'player' });
const npc = (g, chat, text, min, source = 'reply.bank') => g.TALK.add(g.state, { chat, who: 'npc', at: '15:00', min, day: 0, text, source });

test('a reply comes first: a scheduled line waits for the answer and then for the spacing', () => {
  const g = fresh(), st = g.state;
  player(g, 'tomek', 'hej', 900);
  sched(g, 'q1', 'tomek', 901);
  tickTo(g, 905);
  assert.equal(at(g, 'q1'), undefined, 'held while the answer is due');
  assert.deepEqual([...st.held.map(h => h.reason)], ['reply']);
  delete st.chats.tomek[0].awaitingReply;
  npc(g, 'tomek', 'no hej', 906);
  tickTo(g, 913);
  assert.equal(at(g, 'q1'), undefined, 'still inside the spacing after the reply');
  tickTo(g, 914);
  assert.equal(at(g, 'q1'), 914, 'delivered 8 game minutes after the reply, stamped with its own delivery time');
});

test('between two lines of one person there are at least 8 game minutes; other people are not held', () => {
  const g = fresh();
  sched(g, 'a', 'tomek', 901); sched(g, 'b', 'tomek', 903); sched(g, 'c', 'robert', 903);
  tickTo(g, 920);
  assert.equal(at(g, 'a'), 901);
  assert.equal(at(g, 'c'), 903, 'another person is not held');
  assert.equal(at(g, 'b'), 909, 'the second line of Tomek waits to 901 + 8');
  assert.ok(g.state.held.some(h => h.id === 'b' && h.reason === 'spacing'));
});

test('a held line keeps the queue order', () => {
  const g = fresh(), st = g.state;
  player(g, 'tomek', 'hej', 900);
  sched(g, 'first', 'tomek', 901); sched(g, 'second', 'tomek', 902);
  tickTo(g, 903);
  delete st.chats.tomek[0].awaitingReply;
  npc(g, 'tomek', 'odp', 903);
  tickTo(g, 940);
  const order = st.chats.tomek.filter(m => m.week).map(m => m.week);
  assert.deepEqual([...order], ['first', 'second']);
  assert.ok(at(g, 'second') - at(g, 'first') >= 8);
});

test('nothing from a person arrives while the player has a draft to that person, for up to 10 game minutes', () => {
  const g = fresh(), st = g.state;
  st.drafts = { tomek: 'zaczynam pisac' };
  sched(g, 'd', 'tomek', 901);
  tickTo(g, 910);
  assert.equal(at(g, 'd'), undefined, 'held while the draft stands');
  assert.equal(st.held.at(-1).reason, 'draft');
  tickTo(g, 911);
  assert.equal(at(g, 'd'), 911, 'after 10 minutes it comes anyway');
  const h = fresh(); h.state.drafts = { tomek: '   ' };
  sched(h, 'e', 'tomek', 901); tickTo(h, 901);
  assert.equal(at(h, 'e'), 901, 'an empty draft holds nothing');
});

test('the draft is read from the shell box of the open chat too', () => {
  const g = fresh(), st = g.state;
  st.activeNpc = 'tomek';
  g.OS.input.field = id => id === 'chat.box' ? { value: 'cos pisze' } : null;
  assert.equal(g.TALK_ORDER.draftOf(st, 'tomek'), 'cos pisze');
  assert.equal(g.TALK_ORDER.mayDeliver(st, { from: 'tomek', id: 'x', channel: 'clock' }), 'draft');
});

test('a follow-up for being ignored is dropped once the player has written', () => {
  const g = fresh(), st = g.state;
  npc(g, 'robert', 'napisz do mnie', 900, 'week');
  const w = g.WORLD.ensure(st); w.unanswered = { robert: { n: 1, since: { day: 0, minute: 900, i: 0 }, what: 'x', snub: 0, followed: true } };
  sched(g, 'ig0_robert', 'robert', 940);
  st.minute = 930; player(g, 'robert', 'jestem', 930); delete st.chats.robert.at(-1).awaitingReply;
  tickTo(g, 945);
  assert.ok(!st.chats.robert.some(m => m.week === 'ig0_robert'), 'dropped, not delivered');
  assert.ok(!st.queue.some(e => e.id === 'ig0_robert'), 'and gone from the queue');
});

test('lines of the engine (pushSay) are held the same way: spacing, draft, and the morning', () => {
  const g = fresh(), st = g.state;
  npc(g, 'tomek', 'pierwsza', 900, 'week');
  st.minute = 902;
  g.TALK_ORDER.say(st, { npc: 'tomek', pair: ['linia', 'line'], tag: 'rift', day: 0 });
  assert.equal(g.TALK_ORDER.pending(st).length, 1, 'inside the spacing it waits');
  assert.equal(st.held.at(-1).reason, 'spacing');
  tickTo(g, 908);
  assert.equal(st.chats.tomek.filter(m => m.source === 'trace').length, 1, 'put after 8 minutes, in order');
  // a draft
  st.drafts = { robert: 'piszę' };
  g.TALK_ORDER.say(st, { npc: 'robert', pair: ['x', 'y'], tag: 'rift', day: 0 });
  assert.equal(g.TALK_ORDER.pending(st).length, 1);
  assert.equal(st.held.at(-1).reason, 'draft');
  delete st.drafts;
  tickTo(g, st.minute + 1);
  assert.equal(g.TALK_ORDER.pending(st).length, 0);
  // the day close: nothing lands before the morning
  g.BUS.emit(st, 'day.closing', { day: 0 }, 'test');
  g.TALK_ORDER.say(st, { npc: 'ewa', pair: ['x', 'y'], tag: 'rift', day: 0 });
  assert.equal(st.chats.ewa.length, 0);
  assert.equal(st.held.at(-1).reason, 'closing');
  g.BUS.emit(st, 'morning.reached', { day: 1 }, 'test');
  assert.equal(st.chats.ewa.length, 1, 'it lands with the morning');
});

test('the answer to the player is never held: a say while the player waits is the reply', () => {
  const g = fresh(), st = g.state;
  npc(g, 'tomek', 'pierwsza', 900, 'week'); st.minute = 901;
  player(g, 'tomek', 'hej', 901);
  g.TALK_ORDER.say(st, { npc: 'tomek', text: 'odpowiedz', day: 0, sayAs: 'reply.bank' });
  assert.equal(st.chats.tomek.at(-1).text, 'odpowiedz');
  assert.equal(st.chats.tomek.at(-1).source, 'reply.bank');
});

test('line.held is announced once for a reason, not every minute', () => {
  const g = fresh();
  sched(g, 'a', 'tomek', 901); sched(g, 'b', 'tomek', 902);
  tickTo(g, 908);
  assert.equal(g.state.held.filter(h => h.id === 'b').length, 1);
});

test('forms: the row, the open-talk form and the covered form are picked by the chat state', () => {
  const g = fresh(), st = g.state;
  const files = g.WEEK.events.find(e => e.id === 'w0_1945_adam'), ask = g.WEEK.events.find(e => e.id === 'w4_1540_adam');
  assert.ok(files.forms && ask.forms);
  assert.equal(g.TALK_ORDER.form(st, files).pl, files.pl, 'no talk yet: the row itself');
  assert.doesNotMatch(files.pl, /^(czesc|hey)/i); assert.doesNotMatch(files.en, /^(czesc|hey|hi)\b/i);
  assert.match(files.pl, /plikow z firmy/);
  npc(g, 'adam', 'czesc!', 901, 'week'); player(g, 'adam', 'hej', 902);
  assert.equal(g.TALK_ORDER.form(st, files).pl, files.forms.open.pl, 'both wrote today: the open form');
  assert.doesNotMatch(files.forms.open.pl, /^(czesc|hej|hey)\b/i);
  assert.match(files.forms.open.pl, /plikow z firmy/);
  const tomek = g.WEEK.events.find(e => e.id === 'w5_2225_tomek');
  assert.equal(g.TALK_ORDER.form(st, tomek).pl, tomek.pl, 'the player did not tell Tomek anything');
  g.WORLD.ensure(st).beliefs.push({ holder: 'tomek', subject: 'adam', pred: 'took_files', c: 70, via: ['it'] });
  assert.equal(g.TALK_ORDER.form(st, tomek).pl, tomek.forms.covered.pl, 'the player told him: the covered form');
  assert.doesNotMatch(tomek.forms.covered.pl, /slyszales o Marku/);
});

test('week rows: a form of a speaker keeps the speaker\'s register', () => {
  const g = fresh(), DIA = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/, casual = ['adam', 'tomek', 'piotr', 'robert', 'ania', 'jacek'];
  for (const e of g.WEEK.events.filter(x => x.forms)) for (const f of ['open', 'covered'].map(k => e.forms[k]).filter(Boolean)) {
    if (casual.includes(e.from)) assert.doesNotMatch(f.pl, DIA, e.id);
    else assert.match(f.pl, /^[A-ZĄĆĘŁŃÓŚŹŻ]/, e.id);
    assert.ok(f.en, e.id);
  }
});

// The agenda: no two people send the same words on one day.
for (const seed of ['order-a', 'order-b']) test('agenda lines: no two people send the same words on one day (' + seed + ')', () => {
  const g = fresh(seed), st = g.state;
  // everyone has written once so that third persons are known; a damaged and a trusting town so that every kind of line is used
  for (const id of Object.keys(st.chats)) npc(g, id, 'czesc', 900, 'week');
  for (const id of Object.keys(st.contacts)) { const im = g.WORLD.ensure(st).img[id] = { trust: 90, closeness: 60 }; }
  const seen = new Map();
  for (let guard = 0; !st.over && guard < 9; guard++) {
    g.CLOCK.sleep(st);
    for (const [id, list] of Object.entries(st.chats)) for (const m of list) {
      if (m.who !== 'npc' || !/^ag\d/.test(m.week || '')) continue;
      const k = m.day + '|' + (m.pl || m.text);
      if (seen.has(k) && seen.get(k) !== id) assert.fail('day ' + m.day + ': ' + seen.get(k) + ' and ' + id + ' both say "' + (m.pl || m.text) + '"');
      seen.set(k, id);
    }
  }
  assert.ok(seen.size > 3, 'the agenda wrote some lines: ' + seen.size);
});

test('an unread earlier line holds nothing: week and agenda lines arrive on time (reading is the player\'s pace, and stepping must equal sleeping)', () => {
  const g = fresh(), st = g.state;
  npc(g, 'robert', 'napisz do mnie', 900, 'week');
  assert.equal(g.TALK.unseen(st, 'robert').length, 1, 'the earlier line is unread');
  st.minute = 960;
  for (const [id, source] of [['w1', 'week'], ['ag0_930_robert', 'agenda']]) {
    assert.equal(g.TALK_ORDER.mayDeliver(st, { from: 'robert', id, source, channel: 'clock', due: 960 }), true, source + ' is not held for an unread line');
  }
  npc(g, 'robert', 'jeszcze jedno', 958, 'week');
  assert.equal(g.TALK_ORDER.mayDeliver(st, { from: 'robert', id: 'x', source: 'week', channel: 'clock', due: 960 }), 'spacing', 'the spacing still applies: it is the only gap rule');
});
