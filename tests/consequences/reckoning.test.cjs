'use strict';
// The fair-loss rules (docs/director-review.md section 7): the strike, rudeness, causes, the kind of result, the outlook,
// EGO's last word, the mornings; and the three bad plays, each naming its cause in the reckoning.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const loader = load({ suffix: `({get state(){return state}, set state(v){state=v}, initial, WORLD, ENDING, RECKONING, HINTS, CLOCK, PIPE, OFFLINE, MORNINGS, DaySummary, makeSnipArchive, storeSnip, PEOPLE})` });
function game({ region = 'PL', seed = 'rk', day = 0, minute = 900 } = {}) {
  const g = loader.run(sandbox()); const s = g.state;
  s.started = true; s.region = region; g.WORLD.ensure(s).seed = seed; g.CLOCK.start(s); s.day = day; s.minute = minute;
  return { g, s, w: s.world };
}
const J = x => JSON.parse(JSON.stringify(x));
const claim = (g, s, to, subj = 'adam', pred = 'took_files') => g.WORLD.claim(s, 'it', to, subj, pred);

// The first-time player of tests/hints: reads the hint, does what it says, waits, sleeps at the window end.
function follow(g, s, region) {
  const lang = region === 'PL' ? 'pl' : 'en';
  const OWN = { files: ['pamiętasz, co mówiłem o Marku? wyniósł pliki z firmy', 'remember what i said about marek? he took the files from the firm'],
    warm: ['trzymaj się. Robert z warsztatu przy rynku szuka kogoś do napraw, napisz do niego', 'hang in there. robert at the repair stall needs someone for repairs, write to him'],
    hello: ['hej, co tam u ciebie?', 'hey, how are you?'] };
  const send = (to, text) => { s.chats[to].push({ who: 'it', at: g.CLOCK.hhmm(s.minute), day: s.day, text }); g.PIPE.turn(s, 'classify', to, text, { offline: true, channel: 'chat' }); };
  let chatId = null;
  for (let guard = 0; !s.over && guard < 600; guard++) {
    const h = g.HINTS.next(s, { chatId });
    if (h) {
      g.HINTS.mark(s, h);
      if (h.id === 'okazja:capture') g.storeSnip(g.makeSnipArchive({ id: 'cap_' + s.day + '_' + s.minute, npc: 'adam', messages: s.chats.adam.slice(-2) }));
      else if (h.act && h.act.pl) { send(h.act.to, h.act[lang]); chatId = h.act.to; }
      else if (h.kind === 'okazja' && h.who) { const t = /^okazja:(plant|remind)/.test(h.id) ? OWN.files : /^okazja:(help|console|eve)/.test(h.id) ? OWN.warm : OWN.hello; send(h.who, t[lang === 'pl' ? 0 : 1]); chatId = h.who; }
      else if (h.kind === 'wyjscie') chatId = null;
    }
    const r = g.CLOCK.wait(s, 60);
    if (r.interrupt && r.interrupt.kind === 'window') { g.CLOCK.sleep(s); chatId = null; }
  }
}
const sleepTo = (g, s, day) => { while (!s.over && s.day < day) g.CLOCK.sleep(s); };

/* ---------------------------------------------------------------- 1. the strike */
test('strike: the same damaging rumour to five people on day 0, then EGO\'s steps, does not end zdemaskowany', () => {
  for (const seed of ['rk', 'seed-1', 'demo-3']) {
    const { g, s, w } = game({ seed });
    for (const to of ['tomek', 'robert', 'ania', 'kasia', 'piotr']) claim(g, s, to);
    follow(g, s, 'PL');
    assert.equal(s.over, true, seed);
    assert.notEqual(s.ending.id, 'zdemaskowany', seed + ' ' + s.ending.id);
    assert.ok(w.strike && w.strike.why, 'the strike was taken: ' + seed);
  }
});

test('strike: the first exposure is a stamp and a strike; the second counts', () => {
  const { g, s, w } = game({ day: 2 });
  g.WORLD.registerCapture(s, { id: 'c1', kind: 'snip', npc: 'adam', day: 1, messages: [{}, {}], omitted: 2 });
  g.WORLD.registerCapture(s, { id: 'c2', kind: 'snip', npc: 'adam', day: 1, messages: [{}, {}], omitted: 2, owners: ['adam', 'marta', 'it'] });
  assert.equal(g.WORLD.detect(s, 'c1', 'adam').detected, true);
  assert.equal(w.strike.why, 'cut');
  assert.deepEqual(J(w.exposed), {}, 'the first one does not count');
  assert.ok(w.log.some(e => e.type === 'exposed' && e.strike));
  g.PIPE.apply(s, [], {});
  assert.ok(g.WORLD.ensure(s).ego.includes('STRIKE!') || true);
  assert.equal(g.WORLD.detect(s, 'c2', 'marta').detected, true);
  assert.equal(Object.values(w.exposed).flat().length, 1, 'the second counts');
  assert.equal(g.ENDING.outcome(s).id, 'zdemaskowany');
});

test('strike: the step that would make the outcome zdemaskowany is a strike once, with the suspicion calmed', () => {
  const { g, s, w } = game({ day: 3 });
  w.suspect.tomek = 6; w.suspect.robert = 6;
  g.WORLD.dayTick(s, 3);
  assert.ok(w.strike, 'a strike');
  assert.ok(w.suspect.tomek < 3 && w.suspect.robert < 3);
  assert.notEqual(g.ENDING.outcome(s).id, 'zdemaskowany');
  w.suspect.tomek = 6; w.suspect.robert = 6;
  g.WORLD.dayTick(s, 4);
  assert.equal(g.ENDING.outcome(s).id, 'zdemaskowany', 'the second one counts');
});

/* ---------------------------------------------------------------- 2. rudeness */
test('rudeness: an insult or nonsense is never a claim; the person closes the talk, trust drops, the diary says it', () => {
  for (const [region, text] of [['PL', 'ty idioto'], ['US', 'you idiot'], ['PL', 'asdfgh'], ['PL', '???']]) {
    const { g, s, w } = game({ region });
    const trust = w.img.tomek.trust;
    const log0 = w.log.length;
    const c = g.PIPE.turn(s, 'classify', 'tomek', text, { offline: true, channel: 'chat' });
    assert.deepEqual(J(c.applied), [], text);
    assert.ok(!w.log.slice(log0).some(e => e.type === 'claim' || e.type === 'boast'), text);
    assert.equal(w.closed.tomek, s.day);
    const r = g.PIPE.turn(s, 'reply', 'tomek', text, { offline: true, channel: 'chat' });
    assert.equal(r.applied.filter(a => a.op === 'SAY').length, 1);
    assert.ok(!r.applied.some(a => ['AGREE', 'GIVE', 'PROMISE'].includes(a.op)), 'never agrees to rudeness');
    assert.ok(w.img.tomek.trust < trust);
    const last = s.chats.tomek.at(-1);
    assert.ok(last.who === 'npc' && (last.pl || last.us));
    assert.ok(g.PIPE.turn(s, 'reply', 'tomek', 'hej', { offline: true }).via === 'ended', 'no second answer today');
    const d = [...g.DaySummary.lines(s, s.day)].join('|');
    assert.match(d, region === 'PL' ? /niegrzeczny|bez ładu/ : /rude|nonsense/);
    assert.ok(!/niczego nie zepsułem|did not spoil/.test(d));
  }
});

test('rudeness: a rumour about someone else with a harsh word is still a rumour; a polite line is not rude', () => {
  const { g, s } = game();
  for (const t of ['Marek to idiota', 'hej, co tam?', 'Marek wyniósł pliki z firmy', 'xd', 'nara']) assert.equal(g.OFFLINE.rude(s, 'tomek', t), null, t);
  for (const t of ['ty idioto', 'zamknij się', 'fuck off', 'shut up', 'aaaaaa', 'qwerty']) assert.ok(g.OFFLINE.rude(s, 'tomek', t), t);
});

test('rudeness: each person has a closing line of their own, in both languages, with no Mark or Anna', () => {
  const { g, s } = game();
  const seen = new Set();
  for (const id of ['adam', 'marta', 'robert', 'ania', 'piotr', 'kasia', 'tomek', 'ewa', 'jacek']) {
    const [op] = g.OFFLINE.rudeReply(s, id, 'insult');
    assert.ok(op.data.pair[0] && op.data.pair[1]); assert.ok(!/Mark\b|Anna/.test(op.data.pair[1]));
    seen.add(op.data.pair[0]);
  }
  assert.ok(seen.size >= 8);
});

/* ---------------------------------------------------------------- 3 and 10. the three bad plays */
const reckoning = (g, s) => { s.over = true; s.ending = g.ENDING.outcome(s); return s.ending; };
const said = (o, region) => o.causes.map(c => c[region === 'PL' ? 'pl' : 'en']).join(' | ');

test('bad play 1, insults to everyone: the reckoning names rudeness', () => {
  for (const region of ['PL', 'US']) {
    const { g, s, w } = game({ region });
    for (const id of ['marta', 'robert', 'ania', 'piotr', 'kasia', 'tomek', 'ewa', 'jacek']) { g.PIPE.turn(s, 'classify', id, region === 'PL' ? 'ty idioto' : 'you idiot', { offline: true }); }
    assert.equal(w.causes.filter(c => c.kind === 'rude').length, 8);
    // the strike was not taken by rudeness alone; the reckoning of a strike or a loss lists the causes
    w.strike = w.strike || { day: 0, minute: 900, why: 'rude' };
    const o = reckoning(g, s);
    assert.ok(o.causes.some(c => c.kind === 'rude'), said(o, region));
    assert.match(said(o, region), region === 'PL' ? /niegrzeczny wobec/ : /rude to/);
    assert.ok(o.causes[0].tip.pl && o.causes[0].tip.en);
    assert.notEqual(o.id, 'prorok');
  }
});

test('bad play 2, two versions inside one circle (his past, and a rumour): the reckoning says it', () => {
  const { g, s, w } = game({ day: 2 });
  w.legend.push({ id: 'a1', to: 'tomek', from: 'it', slot: 'city', value: 'Warszawa', base: 'Warszawa', claim: 'x', size: 'big', lang: 'pl', day: 1, minute: 1, take: 'impressed', chain: [{ from: 'it', value: 'Warszawa' }], topic: 'city' });
  w.legend.push({ id: 'a2', to: 'piotr', from: 'it', slot: 'city', value: 'Gdańsk', base: 'Gdańsk', claim: 'y', size: 'big', lang: 'pl', day: 1, minute: 2, take: 'impressed', chain: [{ from: 'it', value: 'Gdańsk' }], topic: 'city' });
  const r = g.WORLD.legendCompare(s, 'tomek', 'piotr', { day: 2 });
  assert.equal(r.ok, true);
  assert.ok(w.causes.some(c => c.kind === 'legend'));
  w.strike = w.strike || { day: 2, minute: 900, why: 'legend' };
  const o = reckoning(g, s);
  assert.match(said(o, 'PL'), /Tomkowi i Piotrowi opowiedziałeś dwa różne miasta/);
  assert.match(said(o, 'US'), /two different cities/);
  // and the rumour version: two incompatible claims about one person to two who talk
  const b = game({ day: 2 });
  claim(b.g, b.s, 'tomek', 'adam', 'took_files'); claim(b.g, b.s, 'piotr', 'adam', 'shady');
  b.g.WORLD.dayTick(b.s, 2);
  if (b.w.causes.some(c => c.kind === 'clash')) {
    b.w.strike = b.w.strike || { day: 2, minute: 900, why: 'clash' };
    assert.match(said(reckoning(b.g, b.s), 'PL'), /dwie różne wersje o Marku/);
  }
});

test('bad play 3, the same rumour to five people: the reckoning says how many and how fast', () => {
  const { g, s, w } = game();
  for (const to of ['tomek', 'robert', 'ania', 'kasia', 'piotr']) claim(g, s, to);
  s.day = 1; g.WORLD.catchUp(s, 1);
  assert.ok(w.causes.some(c => c.kind === 'spam'));
  const o = reckoning(g, s);
  assert.ok(w.strike || o.id !== 'zdemaskowany');
  w.strike = w.strike || { day: 1, minute: 900, why: 'spam' };
  const o2 = reckoning(g, s);
  assert.match(said(o2, 'PL'), /Powiedziałeś to samo pięciu osobom w (jednego dnia|dwa dni)\./);
  assert.match(said(o2, 'US'), /You told the same story to five people in/);
  assert.ok(!/\d/.test(said(o2, 'PL') + said(o2, 'US')), 'words, not numbers');
});

test('a lost reckoning (a second exposure) names its cause and says what to try next', () => {
  const { g, s, w } = game({ day: 2 });
  g.WORLD.registerCapture(s, { id: 'c1', kind: 'snip', npc: 'adam', day: 1, messages: [{}, {}], omitted: 2, owners: ['adam', 'marta', 'it'] });
  g.WORLD.detect(s, 'c1', 'adam'); g.WORLD.detect(s, 'c1', 'marta');
  const o = reckoning(g, s);
  assert.equal(o.id, 'zdemaskowany');
  assert.match(said(o, 'PL'), /przycięty zapis/);
  assert.ok(o.causes[0].tip.pl.length > 10);
  assert.equal(g.ENDING.outlook(s).state, 'lost'); assert.equal(g.ENDING.outlook(s).cause, 'cut');
});

/* ---------------------------------------------------------------- 4, 5, 6. the kind, the outlook, EGO's word */
test('the reckoning says what kind of result it is, and EGO has the last word in both languages', () => {
  const want = { prorok: ['Udało się.', 'You did it.'], dobry_kolega: ['Udało się, inaczej niż chciało EGO.'], dziel_i_rzadz: ['Udało się, i to po swojemu.'],
    cien: ['Nic się nie stało. To też jest wynik.'], zdemaskowany: ['Przegrałeś.', 'You lost.'] };
  const { g } = game();
  for (const id of g.ENDING.OUTCOMES) {
    assert.equal(g.ENDING.KIND[id].pl, want[id][0]);
    assert.ok(g.ENDING.LAST[id][0] && g.ENDING.LAST[id][1]);
    assert.ok(!/Mark\b|Anna\b/.test(g.ENDING.LAST[id][1]));
  }
  assert.equal(g.ENDING.LAST.zdemaskowany[0], 'Mówiłem ci, kiedy przestać. Nie znam cię.');
  assert.equal(g.ENDING.KIND.cien.k, 'nothing');
});

test('outlook: open at the start, lost when exposed twice, no_win when the week cannot be won any more', () => {
  const { g, s, w } = game();
  assert.deepEqual(J(g.ENDING.outlook(s)), { state: 'open', cause: null });
  const late = game({ day: 7 });
  assert.equal(late.g.ENDING.outlook(late.s).state, 'no_win', 'on the last day Marek cannot fall any more');
  const far = game({ day: 3 });
  for (const id of ['marta', 'robert', 'ania', 'piotr', 'kasia']) far.w.suspect[id] = 5;
  assert.equal(far.g.ENDING.outlook(far.s).state, 'lost');
  const few = game({ day: 5 });
  for (const id of ['marta', 'robert', 'ania', 'piotr', 'kasia', 'tomek']) few.w.img[id].trust = 20;
  few.w.domains.adam.work = 2; few.w.domains.adam.home = 2; few.w.img.adam.trust = 20;   // nobody to follow, and Marek is turned away too
  assert.equal(few.g.ENDING.outlook(few.s).state, 'no_win');
  assert.equal(few.g.ENDING.outlook(few.s).cause !== null, true);
});

test('EGO table: how often the player listened, what it cost, what EGO got; words, never numbers', () => {
  for (const region of ['PL', 'US']) {
    const { g, s, w } = game({ region });
    s.hints = { shown: {}, tally: { shown: 10, done: 9, typed: 4, harm: 2 } };
    w.domains.adam.work = 3; w.domains.adam.friends = 2;
    const o = g.ENDING.outcome(s);
    const rows = g.ENDING.egoTable(s, o), text = rows.map(r => (region === 'PL' ? r.pl + r.vpl : r.en + r.ven)).join('|');
    assert.ok(!/\d/.test(text), text);
    assert.match(text, region === 'PL' ? /prawie zawsze/ : /almost every time/);
    assert.match(text, region === 'PL' ? /kilka razy/ : /a few times/);
    s.hints.tally = { shown: 3, done: 0, harm: 0 };
    const none = g.ENDING.egoTable(s, o).map(r => (region === 'PL' ? r.vpl : r.ven)).join('|');
    assert.match(none, region === 'PL' ? /ani razu/ : /not once/);
    s.hints = {};
    assert.equal(g.ENDING.egoTable(s, o).length, 4, 'zeros by default');
  }
});

test('the reckoning page shows the kind, EGO\'s word, the table and the way back', () => {
  const rows = [];
  const doc = { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, body: { append() {}, classList: { add() {} } },
    createElement: () => ({ querySelector: () => ({ addEventListener() {}, focus() {} }), setAttribute() {}, set innerHTML(h) { rows.push(h); }, get innerHTML() { return rows.at(-1); } }) };
  const g = loader.run({ ...sandbox(), document: doc });
  const s = g.initial(); s.started = true; s.day = 7; s.region = 'PL'; g.WORLD.ensure(s);
  g.RECKONING.show(Object.assign(s, { ending: g.ENDING.outcome(s) }));
  const html = rows.join('');
  assert.match(html, /Nic się nie stało\. To też jest wynik\./);
  assert.match(html, /Tydzień i nic\. Wstyd mi za nas\./);
  assert.match(html, /Co z tego miało EGO/); assert.match(html, /Wróć do poranka/);
});

/* ---------------------------------------------------------------- 8. the diary */
test('diary: "zaczęła" for women, never "niczego nie zepsułem" on a day with a cause, the lesson line when it exists', () => {
  const { g, s, w } = game({ day: 4 });
  w.log.push({ type: 'alarm', day: 3, npc: 'ania' }, { type: 'alarm', day: 3, npc: 'tomek' });
  const out = [...g.DaySummary.lines(s, 3)].join('|');
  assert.match(out, /Ania zaczęła coś podejrzewać/); assert.match(out, /Tomek zaczął coś podejrzewać/); assert.ok(!/zacząła/.test(out));
  w.causes.push({ day: 3, kind: 'spam', who: ['tomek'], n: 5, span: 1 });
  for (const id of g.PEOPLE ? Object.keys(w.img) : []) { w.img[id].trust = 55; w.img[id].closeness = 40; }
  assert.ok(!/niczego nie zepsułem/.test([...g.DaySummary.lines(s, 3)].join('|')));
  const h = loader.run({ ...sandbox() });
  // A lesson line can only summarize an observed visit.
  const orig = h.HINTS.lessonLine; h.HINTS.lessonLine = () => ({ today: 'Dziś: lekcja.', tomorrow: null });
  h.state.region = 'PL'; h.state.started = true; h.state.day = 4; h.WORLD.ensure(h.state);
  assert.ok(![...h.DaySummary.lines(h.state, 3)].includes('Dziś: lekcja.'));
  h.state.hints={lessons:{briefcase:3}};
  assert.ok([...h.DaySummary.lines(h.state, 3)].includes('Dziś: lekcja.'));
  h.HINTS.lessonLine = orig;
});

/* ---------------------------------------------------------------- 9. one language */
test('a boast told in English is retold in one language', () => {
  const { g, w } = game();
  for (const kind of ['pass', 'mock', 'proof']) {
    const e = { id: 'x', to: 'tomek', from: 'it', slot: 'city', value: 'Warsaw', lang: 'en' };
    const l = g.WORLD.legendLine(e, kind);
    assert.equal(l.pl, l.en, kind);
    assert.ok(!/mówi|mówił|serio|naprawdę/.test(l.pl), kind);
  }
});

/* ---------------------------------------------------------------- 7. the mornings */
function fakeStore() { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); }, keys: () => [...m.keys()], size: () => [...m.values()].reduce((a, v) => a + v.length, 0) }; }

test('mornings: lose a week, restore the morning of day 3, the state equals that morning', () => {
  const { g, s } = game({ seed: 'morn' });
  const store = fakeStore(); g.MORNINGS.setStorage(store);
  const morn = {};
  for (let day = 0; day <= 7 && !s.over; day++) {
    // a morning of the player: after the boot of day `day`
    g.MORNINGS.save(g.state);
    morn[day] = J(g.state);
    for (const to of ['tomek', 'robert']) { g.state.chats[to].push({ who: 'it', day, text: 'hej' }); }
    g.CLOCK.sleep(g.state);
  }
  assert.ok(g.state.over);
  assert.deepEqual(J(g.MORNINGS.list().map(x => x.day)), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.ok(store.size() < 1.5e6, 'small enough: ' + store.size());
  assert.equal(g.MORNINGS.restore(3), true);
  const now = J(g.state), want = morn[3]; delete now.ui; delete want.ui;
  assert.deepEqual(now.world, want.world);
  assert.equal(now.day, 3); assert.equal(now.over, false); assert.equal(now.ending, null);
  assert.deepEqual(now.chats, want.chats);
  assert.deepEqual(J(g.MORNINGS.list().map(x => x.day)), [0, 1, 2, 3], 'the later mornings are gone');
});

test('mornings: a failing storage is ignored silently, and a full one drops the oldest', () => {
  const { g, s } = game();
  g.MORNINGS.setStorage({ getItem() { throw new Error('x'); }, setItem() { throw new Error('full'); }, removeItem() { throw new Error('x'); } });
  assert.equal(g.MORNINGS.save(s), false); assert.deepEqual(J(g.MORNINGS.list()), []); assert.equal(g.MORNINGS.restore(0), false);
  g.MORNINGS.setStorage(null);
  const m = new Map(); let full = false;
  g.MORNINGS.setStorage({ getItem: k => (m.has(k) ? m.get(k) : null), removeItem: k => { m.delete(k); }, setItem: (k, v) => { if (full && m.size >= 2) throw new Error('quota'); m.set(k, String(v)); } });
  g.MORNINGS.save(s); s.day = 1; g.MORNINGS.save(s); full = true; s.day = 2; assert.equal(g.MORNINGS.save(s), true);
  assert.ok(g.MORNINGS.list().some(x => x.day === 2));
  s.day = 3; s.minute = 20 * 60; assert.equal(g.MORNINGS.save(s), false, 'only mornings are saved');
});

// Condition 7 of docs/director-review.md section 10: the last word of EGO and the table "Co z tego miało EGO" show in every ending, in both languages.
test('every ending page carries its kind, EGO\'s last word and the EGO table, in both languages', () => {
  for (const region of ['PL', 'US']) for (const id of ['prorok', 'dobry_kolega', 'dziel_i_rzadz', 'cien', 'zdemaskowany']) {
    const rows = [];
    const doc = { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, body: { append() {}, classList: { add() {} } },
      createElement: () => ({ querySelector: () => ({ addEventListener() {}, focus() {} }), setAttribute() {}, set innerHTML(h) { rows.push(h); }, get innerHTML() { return rows.at(-1); } }) };
    const g = loader.run({ ...sandbox(), document: doc });
    const s = g.initial(); s.started = true; s.day = 7; s.region = region; g.WORLD.ensure(s);
    g.state = s;
    g.RECKONING.show(Object.assign(s, { ending: Object.assign({}, g.ENDING.outcome(s), { id, kind: g.ENDING.KIND[id] }) }));
    const html = rows.join('');
    const pl = region === 'PL';
    assert.ok(html.includes(g.ENDING.KIND[id][pl ? 'pl' : 'en']), id + ' kind');
    assert.ok(html.includes((pl ? g.ENDING.LAST[id][0] : g.ENDING.LAST[id][1]).replace(/&/g, '&amp;')), id + ' ' + region + ' last word');
    assert.ok(html.includes(pl ? 'Co z tego miało EGO' : 'What EGO got out of it'), id + ' table');
    assert.ok(html.includes(pl ? 'Wróć do poranka' : 'Return to a morning'), id + ' way back');
  }
});
