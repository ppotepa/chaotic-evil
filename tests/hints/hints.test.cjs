'use strict';
// Dynamic hints (prototype/js/game/ego, docs/game-model.md 7.7): It's inner voice from the live state.
// The last test is the demo check: a headless first-time player guided only by the hints finishes the week with an outcome.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const loader = load({ suffix: `({get state(){return state}, initial, WORLD, ENDING, HINTS, CLOCK, PIPE, PRESENCE, OS, EGO, makeSnipArchive, storeSnip})` });

// A started game on the real week, at day 0 15:00 unless moved.
function game({ region = 'PL', seed = 'hints-test', day = 0, minute = 900 } = {}) {
  const g = loader.run(sandbox());
  const s = g.state; s.started = true; s.region = region;
  g.WORLD.ensure(s).seed = seed; g.CLOCK.start(s);
  s.day = day; s.minute = minute;
  readAll(s);
  return { g, s, w: s.world };
}
// The player has read what the week delivered so far (EGO offers "read" for a chat with lines not seen; these tests are about the next offer).
const readAll = s => { for (const list of Object.values(s.chats)) for (const m of list) if (m.seenAt === null) m.seenAt = { day: s.day, minute: s.minute }; };
const marekLine = s => s.chats.adam.push({ who: 'npc', at: '19:45', day: 0, pl: 'mam jeszcze troche plikow z firmy', us: 'i still have some files', week: 'w0_1945_adam' });
const capture = (g, s, { id = 'cap_test', partial = 0, omitted = 0, index = s.chats.adam.length - 1, appKey = 'chat', fullWindow = null, cut = false, w = 320, h = 200 } = {}) => {
  const m = s.chats.adam[index];
  const a = g.makeSnipArchive({ id, npc: 'adam', appKey, partial, omitted, w, h,
    messages: [{ i: index, who: m.who, at: m.at, day: m.day ?? 0, text: m.text ?? (s.region === 'PL' ? m.pl : m.us), cut }],
    items: [{ k: 'chat', n: 'adam', i: [index] }] });
  if (fullWindow !== null) a.fullWindow = fullWindow;
  return g.storeSnip(a);
};
const itSays = (s, to, text, day = s.day) => s.chats[to].push({ who: 'it', at: '16:00', day, text });
const claim = (g, s, to, day = s.day) => { const d = s.day; s.day = day; g.WORLD.claim(s, 'it', to, 'adam', 'took_files'); s.day = d; };
const J = x => JSON.parse(JSON.stringify(x));

test('zegar: a fresh week opens with the goal and the days left', () => {
  const { g, s } = game();
  const h = g.HINTS.next(s, {});
  assert.equal(h.kind, 'zegar'); assert.equal(h.id, 'zegar:goal');
  g.HINTS.mark(s, h); s.minute += 30;
  const h2 = g.HINTS.next(s, {});
  assert.equal(h2.kind, 'zegar'); assert.match(h2.pl, /tydzień/);
});

test('okazja: Marek\'s line asks for a capture, then a bridge with a suggested line', () => {
  const { g, s } = game({ minute: 20 * 60 });
  marekLine(s);
  assert.equal(g.HINTS.next(s, {}).id, 'okazja:capture');
  capture(g, s);
  const h = g.HINTS.next(s, {});
  assert.equal(h.kind, 'okazja'); assert.match(h.id, /^okazja:plant:(tomek|robert|ania|kasia)$/);
  assert.ok(h.act && h.act.to === h.who && h.act.pl && h.act.en);
  // the suggested line really is the claim it names
  const r = g.PIPE.turn(s, 'classify', h.act.to, h.act.pl, { offline: true, channel: 'chat' });
  assert.equal(r.applied[0].op, 'CLAIM'); assert.ok(r.applied.every(a => ['CLAIM', 'BOAST'].includes(a.op)) && r.applied.filter(a => a.op === 'BOAST').length <= 1);
});

test('ostrzezenie: a person watching It, and the spam limit before the alarm', () => {
  const { g, s, w } = game({ minute: 20 * 60 });
  w.suspect.robert = 2;
  const h = g.HINTS.next(s, {});
  assert.equal(h.id, 'ostrzezenie:suspect:robert');
  const b = game({ minute: 20 * 60 });
  for (const to of ['tomek', 'robert', 'ania', 'kasia']) claim(b.g, b.s, to);
  assert.equal(b.g.HINTS.next(b.s, {}).id, 'ostrzezenie:spam');
  // the openings never suggest a fifth listener inside the window
  marekLine(b.s); capture(b.g, b.s);
  b.g.HINTS.mark(b.s, { id: 'ostrzezenie:spam' }); b.s.minute += 30;
  for (let i = 0; i < 12; i++) {
    const x = b.g.HINTS.next(b.s, {}); if (!x) break;
    assert.ok(!/^okazja:plant:/.test(x.id), x.id);
    b.g.HINTS.mark(b.s, x); b.s.minute += 30;
  }
});

test('czytanie and wyjscie: the open talk is read through the plan', () => {
  const { g, s, w } = game({ day: 2, minute: 17 * 60 });
  marekLine(s);
  s.chats.adam.push({ who: 'npc', at: '16:50', day: 2, pl: 'nie wiem', us: 'dunno' });
  itSays(s, 'adam', 'hej');
  const h = g.HINTS.next(s, { chatId: 'adam' });
  assert.ok(['czytanie', 'wyjscie'].includes(h.kind), h.id);
  assert.equal(h.who, 'adam');
  w.ended.adam = 2;
  const exit=g.HINTS.next(s, { chatId: 'adam' });
  assert.equal(exit.id, 'wyjscie:now:adam');
  assert.equal(exit.act,undefined,'leaving a finished conversation must not send another message');
  assert.ok(!/^(czytanie|wyjscie)/.test(g.HINTS.next(s, {}).kind), 'no chat open, no reading');
});

test('priority: warning, then the talk, then the opening, then the clock', () => {
  const { g, s, w } = game({ minute: 20 * 60 });
  marekLine(s); itSays(s, 'adam', 'hej');
  w.suspect.kasia = 2;
  const order = [];
  for (let i = 0; i < 6; i++) { const h = g.HINTS.next(s, { chatId: 'adam' }); if (!h) break; order.push(h.kind); g.HINTS.mark(s, h); s.minute += 20; }
  const rank = k => ({ ostrzezenie: 0, wyjscie: 1, czytanie: 1, okazja: 2, zegar: 3 })[k];
  assert.equal(order[0], 'ostrzezenie');
  for (let i = 1; i < order.length; i++) assert.ok(rank(order[i - 1]) <= rank(order[i]), order.join(' '));
  assert.ok(order.includes('okazja'));
});

test('cooldown about twenty game minutes, no repeat in a day, rare triples it', () => {
  const { g, s } = game();
  const a = g.HINTS.next(s, {}); g.HINTS.mark(s, a);
  assert.equal(g.HINTS.next(s, {}), null);
  s.minute += 19; assert.equal(g.HINTS.next(s, {}), null);
  s.minute += 1; const b = g.HINTS.next(s, {});
  assert.ok(b && b.id !== a.id);
  g.HINTS.mark(s, b);
  for (let i = 0; i < 20; i++) { s.minute += 20; const x = g.HINTS.next(s, {}); if (!x) continue; assert.ok(x.id !== a.id && x.id !== b.id); g.HINTS.mark(s, x); }
  s.day = 1; s.minute = 900; s.hints.last = -1;
  assert.ok(g.HINTS.next(s, {}), 'a new day, new hints');
  const r = game();
  assert.equal(g.HINTS.mode(r.s), 'on');
  r.g.HINTS.setMode(r.s, 'rare'); r.g.HINTS.mark(r.s, r.g.HINTS.next(r.s, {}));
  r.s.minute += 20; assert.equal(r.g.HINTS.next(r.s, {}), null);
  r.s.minute += 40; assert.ok(r.g.HINTS.next(r.s, {}));
});

test('mode off gives nothing; settings are stored in state.hints', () => {
  const { g, s } = game();
  assert.equal(g.HINTS.setMode(s, 'off'), 'off');
  assert.equal(s.hints.mode, 'off');
  assert.equal(g.HINTS.next(s, {}), null); assert.equal(g.HINTS.tomorrow(s), null); assert.equal(g.HINTS.show(s), null);
  g.HINTS.setMode(s, 'loud'); assert.equal(g.HINTS.mode(s), 'off');
  g.HINTS.setMode(s, 'on'); assert.ok(g.HINTS.next(s, {}));
  s.over = true; assert.equal(g.HINTS.next(s, {}), null);
});

test('pure and deterministic: next and tomorrow do not touch the state; show records', () => {
  const build = () => { const x = game({ minute: 20 * 60 }); marekLine(x.s); return x; };
  const a = build(), b = build();
  a.g.HINTS.next(a.s, { chatId: 'adam' }); // first call may create lazy world fields
  const before = J(a.s);
  const h1 = a.g.HINTS.next(a.s, { chatId: 'adam' }), t1 = a.g.HINTS.tomorrow(a.s);
  assert.deepEqual(J(a.s), before);
  b.g.HINTS.next(b.s, { chatId: 'adam' });
  assert.deepEqual(J(b.g.HINTS.next(b.s, { chatId: 'adam' })), J(h1));
  assert.deepEqual(J(b.g.HINTS.tomorrow(b.s)), J(t1));
  const shown = a.g.HINTS.show(a.s, { chatId: 'adam' });
  assert.equal(shown.id, h1.id); assert.equal(a.s.hints.shown[h1.id], a.s.day);
});

test('both languages, words only, and act only on days 0-1 or when stuck', () => {
  const seen = [];
  for (const region of ['PL', 'US']) for (let day = 0; day <= 7; day++) {
    const { g, s, w } = game({ region, day, minute: 20 * 60 });
    marekLine(s); if (day > 0) capture(g, s);
    if (day >= 4) s.chats.adam.push({ who: 'npc', at: '15:40', day: 4, pl: 'potrzebuje pracy', us: 'i need work', week: 'w4_1540_adam' });
    if (day >= 3) { w.domains.adam.work = 2; w.domains.adam.home = 2; }
    w.suspect.jacek = 2;
    for (let i = 0; i < 25; i++) { const h = g.HINTS.next(s, { chatId: 'adam' }); if (!h) { s.minute += 20; continue; } seen.push([day, h]); g.HINTS.mark(s, h); s.minute += 20; }
    const t = g.HINTS.tomorrow(s); if (day < 7) assert.ok(t && t.pl && t.en, 'tomorrow ' + day); else assert.equal(t, null);
  }
  assert.ok(new Set(seen.map(([, h]) => h.kind)).size >= 4);
  for (const [day, h] of seen) {
    assert.ok(h.pl && h.en && h.pl !== h.en, h.id);
    // The public meeting date and time are printed in the calendar too.
    const text=(h.pl+h.en).replace(/18:00|6 pm|8 września|8 September/g,'');
    assert.ok(!/\d/.test(text), 'no hidden numbers: ' + h.id);
    if (h.act && h.act.line) { assert.ok(h.act.to && h.act.pl && h.act.en, h.id); assert.ok(day <= 1, 'a line step is flagged only on days 0-1 here: ' + h.id); }
  }
  // stuck: nothing done yesterday nor today -> the line comes back
  const { g, s } = game({ day: 3, minute: 20 * 60 });
  marekLine(s); capture(g, s);
  s.archives[0].day = 0;
  assert.equal(g.HINTS.stuck(s), true);
  const plant = () => { for (let i = 0; i < 10; i++) { const x = g.HINTS.next(s, {}); if (x && x.kind === 'okazja' && /plant/.test(x.id)) return x; if (x) g.HINTS.mark(s, x); s.minute += 20; } };
  const h = plant();
  assert.ok(h && h.act && h.act.line, 'a stuck player gets a line to send');
  itSays(s, 'jacek', 'hej');
  assert.equal(g.HINTS.stuck(s), false);
  s.hints = { shown: {} };
  const v = plant();
  assert.ok(v && !(v.act && v.act.line), 'not stuck on day three: the voice only (the step stays, the line is not offered)');
});

// The demo check (ROADMAP "Demo: dynamic hints"): a first-time player who only does what the hints say.
// Each game hour it reads the hint for the open chat; with a suggested line it sends it; with an opening that names someone it writes to
// them in its own words about what the hint says; it captures when told to; it sleeps at the window end.
function firstTimer(seed, region) {
  const g = loader.run(sandbox()), s = g.state;
  s.started = true; s.region = region; g.WORLD.ensure(s).seed = seed; g.CLOCK.start(s);
  const lang = region === 'PL' ? 'pl' : 'en';
  const OWN = {
    files: ['pamiętasz, co mówiłem o Marku? wyniósł pliki z firmy', 'remember what i said about marek? he took the files from the firm'],
    warm: ['trzymaj się. Robert z warsztatu przy rynku szuka kogoś do napraw, napisz do niego', 'hang in there. robert at the repair stall needs someone for repairs, write to him'],
    hello: ['hej, co tam u ciebie?', 'hey, how are you?']
  };
  const send = (to, text) => {
    s.chats[to].push({ who: 'it', at: g.CLOCK.hhmm(s.minute), day: s.day, text, id: 'chat:' + to + ':' + s.chats[to].length });
    g.PIPE.turn(s, 'classify', to, text, { offline: true, channel: 'chat' });
  };
  let chatId = null, fall = null;
  const kinds = new Set();
  for (let guard = 0; !s.over && guard < 600; guard++) {
    const h = g.HINTS.next(s, { chatId });
    if (h) {
      g.HINTS.mark(s, h); kinds.add(h.kind);
      if (h.lesson && h.act && h.act.type === 'open') (s.hints.lessons ??= {})[h.lesson] = s.day;   // the lesson's visit is made
      if (h.act && h.act.type === 'read') { readAll(s); delete s.hints.last; continue; }   // reading takes no time; the next offer comes at once, as after a step EGO ran
      else if (h.id === 'okazja:capture') g.storeSnip(g.makeSnipArchive({ id: 'cap_' + s.day + '_' + s.minute, npc: 'adam', messages: s.chats.adam.slice(-2) }));
      else if (h.act && h.act.pl) { send(h.act.to, h.act[lang]); chatId = h.act.to; }
      else if (h.kind === 'okazja' && h.who) {
        const t = /^okazja:(plant|remind)/.test(h.id) ? OWN.files : /^okazja:(help|console|eve)/.test(h.id) ? OWN.warm : OWN.hello;
        send(h.who, t[lang === 'pl' ? 0 : 1]); chatId = h.who;
      } else if (h.kind === 'wyjscie') chatId = null;
    }
    const r = g.CLOCK.wait(s, 60);
    if (r.interrupt && r.interrupt.kind === 'window') { g.CLOCK.sleep(s); chatId = null; }
    const w = s.world;
    if (fall === null && (w.departed.adam || Object.values(w.domains.adam).filter(v => v >= 2).length >= 2)) fall = s.day;
  }
  return { s, g, fall, kinds, outcome: (s.ending && s.ending.id) || g.ENDING.outcome(s).id };
}

test('demo: a first-time player guided only by the hints finishes the week with an outcome', () => {
  for (const [seed, region] of [['seed-1', 'PL'], ['wierzbin', 'US'], ['demo-3', 'PL']]) {
    const r = firstTimer(seed, region);
    assert.equal(r.s.over, true, seed + ' reached the finale');
    assert.ok(!['cien', 'zdemaskowany'].includes(r.outcome), seed + ' ' + region + ': ' + r.outcome);
    assert.ok(r.fall !== null && r.fall <= 7, seed + ' Marek fell before the meeting: ' + r.fall);   // the day is that of the check after a wait: a fall in the night before the meeting is read on day 7
    assert.ok(r.kinds.size >= 4, [...r.kinds].join(' '));
  }
});

test('side: every hint is the devil (the dark game) or the angel (the mask)', () => {
  // a plant/claim hint and a capture are devil; the goal is devil
  const a = game({ minute: 20 * 60 }); marekLine(a.s);
  const cap = a.g.HINTS.next(a.s, {}); assert.equal(cap.id, 'okazja:capture'); assert.equal(cap.side, 'devil');
  capture(a.g, a.s);
  const plant = a.g.HINTS.next(a.s, {}); assert.match(plant.id, /^okazja:plant:/); assert.equal(plant.side, 'devil');
  assert.equal(game().g.HINTS.next(game().s, {}).side, 'devil');
  // the warning is devil
  const b = game({ minute: 20 * 60 }); b.w.suspect.robert = 2;
  assert.equal(b.g.HINTS.next(b.s, {}).side, 'devil');
  // comfort and an offer are angel
  const c = game({ day: 4, minute: 15 * 60 + 30 });
  c.s.chats.adam.push({ who: 'npc', at: '15:40', day: 4, pl: 'potrzebuje roboty', us: 'i need work', week: 'w4_1540_adam' });
  const help = c.g.HINTS.next(c.s, {}); assert.equal(help.id, 'okazja:help'); assert.equal(help.side, 'angel');
  // letting a talk go is angel
  const d = game({ day: 2, minute: 17 * 60 }); marekLine(d.s);
  d.s.chats.adam.push({ who: 'npc', at: '16:50', day: 2, pl: 'nie wiem', us: 'dunno' }); itSays(d.s, 'adam', 'hej');
  d.w.ended.adam = 2;
  const out = d.g.HINTS.next(d.s, { chatId: 'adam' }); assert.equal(out.id, 'wyjscie:now:adam'); assert.equal(out.side, 'angel');
});

test('side: every candidate through the week carries a side', () => {
  const { g, s } = game({ minute: 20 * 60 }); marekLine(s);
  for (let i = 0; i < 8; i++) { const h = g.HINTS.next(s, { chatId: 'adam' }); if (!h) break; assert.ok(['devil', 'angel'].includes(h.side), h.id); g.HINTS.mark(s, h); s.minute += 30; }
});

/* ---------------------------------------------------------------- "Zrób to": the step a hint carries */
const drain = (g, s, n = 25) => { const out = []; for (let i = 0; i < n; i++) { const h = g.HINTS.next(s, { chatId: 'adam' }); if (!h) { s.minute += 20; continue; } out.push(h); g.HINTS.mark(s, h); s.minute += 20; } return out; };

test('act: every hint that names a person carries a step of a known type', () => {
  const TYPES = ['say', 'capture', 'send_capture', 'wait', 'sleep', 'open'], kinds = new Set();
  for (const region of ['PL', 'US']) for (let day = 0; day <= 7; day++) {
    const { g, s, w } = game({ region, day, minute: 20 * 60 });
    marekLine(s); if (day > 0) capture(g, s);
    if (day >= 4) s.chats.adam.push({ who: 'npc', at: '15:40', day: 4, pl: 'potrzebuje pracy', us: 'i need work', week: 'w4_1540_adam' });
    if (day >= 3) { w.domains.adam.work = 2; w.domains.adam.home = 2; }
    w.suspect.jacek = 2; w.suspect.adam = 2;
    for (const h of drain(g, s)) {
      kinds.add(h.kind);
      if (h.who) assert.ok(h.act && TYPES.includes(h.act.type), `${day} ${h.id} needs an act`);
      if (h.act && ['say', 'send_capture'].includes(h.act.type)) assert.ok(h.act.npc && h.act.pl && h.act.en, h.id);
      if (h.act && h.act.type === 'open') assert.ok(h.act.app, h.id);
    }
  }
  for (const k of ['ostrzezenie', 'okazja', 'zegar']) assert.ok(kinds.has(k), k);
  // the reading of a talk and the exit carry one too
  const { g, s } = game({ minute: 20 * 60 }); marekLine(s);
  itSays(s, 'adam', 'hej'); s.chats.adam.push({ who: 'npc', at: '20:00', day: 0, pl: 'nie chce mi sie', us: 'not in the mood' });
  const seen = []; for (const id of ['adam']) for (let i = 0; i < 12; i++) { const h = g.HINTS.next(s, { chatId: id }); if (h) { seen.push(h); g.HINTS.mark(s, h) } s.minute += 20; }
  for (const h of seen.filter(h => h.kind === 'czytanie' || h.kind === 'wyjscie')) assert.ok(h.act && h.act.type, h.id);
});

test('act: a say step puts It\'s line in the chat through the pipeline and is logged as done for you', async () => {
  const { g, s } = game({ day: 1, minute: 20 * 60 });
  let h; for (let i = 0; i < 12 && !(h && /^okazja:boast/.test(h.id)); i++) { h = g.HINTS.next(s, {}); if (h) g.HINTS.mark(s, h); s.minute += 20; }
  assert.ok(h && h.act.type === 'say', 'a boast to send');
  const n = s.chats[h.act.npc].length, claims = (s.world.log || []).length;
  assert.equal(await g.HINTS.perform(s, h), true);
  const last = s.chats[h.act.npc].at(-1);
  assert.equal(last.who, 'it'); assert.equal(last.text, h.act.pl); assert.equal(s.chats[h.act.npc].length, n + 1);
  assert.ok((s.world.log || []).length >= claims, 'the classifier ran over the line');
  const e = s.hints.log.find(x => x.pl === h.pl);
  assert.equal(e.done_for_you, true);
  assert.equal(s.hints.log.filter(x => x.done_for_you).length, 1);
});

test('act: wait moves the clock, a capture and a sent capture use the player\'s own paths', async () => {
  const { g, s } = game({ minute: 20 * 60 });
  marekLine(s);
  const m0 = s.minute; assert.equal(await g.HINTS.perform(s, { id: 'x', pl: 'p', en: 'e', act: { type: 'wait' } }), true);
  assert.ok(s.minute > m0, 'Czekaj ran');
  readAll(s);
  const h = g.HINTS.next(s, {}); assert.equal(h.id, 'okazja:capture'); assert.equal(h.act.type, 'capture');
  const a0 = s.archives.length;
  assert.equal(await g.HINTS.perform(s, h), true);
  assert.equal(s.archives.length, a0 + 1); assert.equal(s.archives[0].npc, 'adam'); assert.ok(s.archives[0].messages.length);
  s.minute += 30;
  const p = g.HINTS.next(s, {}); assert.match(p.id, /^okazja:plant/); assert.equal(p.act.type, 'send_capture');
  const mails = s.mail.length;
  assert.equal(await g.HINTS.perform(s, p), true);
  assert.equal(s.mail.length, mails + 1); assert.equal(s.mail[0].attachment && s.mail[0].attachment.id !== undefined || !!s.mail[0].attachment, true);
});

test('booting: a hint is held back while the machine boots, then flushed', () => {
  const { g, s } = game({ day: 1, minute: 20 * 60 });
  s.ui = { booting: true };
  assert.equal(g.HINTS.show(s), null); assert.equal((s.hints && s.hints.log || []).length, 0);
  assert.equal(g.HINTS.flush(s), null, 'still booting');
  s.ui.booting = false;
  const h = g.HINTS.flush(s); assert.ok(h && h.id); assert.equal(s.hints.log.length, 1);
  assert.equal(g.HINTS.flush(s), null, 'nothing queued twice');
});

test('goal line: only on day 0; later mornings give the day\'s advice; the last day names the meeting', () => {
  for (const region of ['PL', 'US']) {
    const day0 = game({ region, minute: 540 }); const h0 = day0.g.HINTS.next(day0.s, {});
    assert.equal(h0.id, 'zegar:goal'); assert.match(h0[region === 'PL' ? 'pl' : 'en'], /Masz tydzień|You have a week/);
    for (let day = 1; day <= 7; day++) {
      const { g, s } = game({ region, day, minute: 560 }); marekLine(s);
      for (const h of drain(g, s, 30)) {
        assert.notEqual(h.id, 'zegar:goal');
        assert.doesNotMatch(h.pl + h.en, /Masz tydzień|You have a week/);
      }
    }
    const m = game({ region, day: 3, minute: 560 }); marekLine(m.s); m.s.hints = { shown: {} };
    const z = drain(m.g, m.s, 30).find(h => /^zegar:week:3/.test(h.id));
    assert.ok(z && !/Do piątkowego zebrania|to the Friday meeting/.test(z.pl + z.en), 'advice, not a countdown');
    const fin = game({ region, day: 7, minute: 560 }); const f = drain(fin.g, fin.s, 30).find(h => h.id === 'zegar:finale');
    assert.ok(f, 'the finale hint'); assert.match(f[region === 'PL' ? 'pl' : 'en'], /osiemnastej|tonight at six/);
  }
});

/* ---------------------------------------------------------------- history and the voice that follows the game */
const shown = (g, s, n) => { for (let i = 0; i < n; i++) { g.HINTS.mark(s, { id: 'x:' + i, kind: 'zegar', side: 'devil', pl: 'p' + i, en: 'e' + i, tone: 'even' }); } };

test('history: the log grows, caps at 200, newest first by day, seen and unseen', () => {
  const { g, s } = game({ minute: 20 * 60 });
  const h = g.HINTS.next(s, {}); h.act = { to: 'tomek', pl: 'a', en: 'b' };
  g.HINTS.mark(s, h);
  const e = s.hints.log[0];
  assert.deepEqual([e.day, e.minute, e.kind, e.side], [0, 1200, h.kind, h.side]);
  assert.ok(e.pl && e.en && e.tone && e.act.to === 'tomek');
  assert.equal(g.HINTS.unseen(s), 1);
  s.day = 1; s.minute = 700; shown(g, s, 3);
  assert.equal(g.HINTS.unseen(s), 4);
  const hist = g.HINTS.history(s, 'pl');
  assert.deepEqual(J(hist.map(d => d.label)), ['Sob 2.09', 'Pt 1.09']);
  assert.equal(hist[0].items[0].pl, 'p2');
  g.HINTS.markSeen(s); assert.equal(g.HINTS.unseen(s), 0);
  shown(g, s, 230);
  assert.equal(s.hints.log.length, 200); assert.equal(s.hints.log.at(-1).pl, 'p229');
  assert.equal(g.HINTS.unseen(s), 200);
});

const losingGame = () => {
  const x = game({ day: 2, minute: 17 * 60 });
  x.w.log.push({ type: 'end', day: 2, npc: 'robert', reason: 'bored' });
  x.w.log.push({ type: 'alarm', day: 2, npc: 'ania', why: 'spam' });

  return x;
};

test('form: a losing state gives a losing-tone hint with a way back naming a person', () => {
  const { g, s } = losingGame();
  const f = g.HINTS.formOf(s); assert.equal(f.tone, 'losing');
  const h = g.HINTS.next(s, {});
  assert.equal(h.tone, 'losing');
  assert.match(h.id, /^ostrzezenie:forma:(repair|cool):(robert|ania)$/);
  assert.equal(h.side, 'angel');
  assert.match(h.pl, /Robert|Ania/); assert.match(h.en, /Robert|Anna|Ania/);
  assert.ok(!/\d/.test(h.pl + h.en), 'no numbers');
});

test('form: a door closing in a circle suggests switching the bridge (devil)', () => {
  const { g, s, w } = game({ day: 2, minute: 17 * 60 }); marekLine(s); capture(g, s);
  w.log.push({ type: 'agenda', day: 2, npc: 'tomek', act: 'warn', target: 'robert', motive: 'x' });
  w.log.push({ type: 'agenda', day: 2, npc: 'ania', act: 'confront', target: 'it', motive: 'x' });
  const h = g.HINTS.next(s, {});
  assert.equal(h.tone, 'losing'); assert.match(h.id, /^ostrzezenie:forma:door:/);
  assert.match(h.pl, /most/);
});

test('form: Marek not moving by day 4 turns the voice sharp, with a new bridge', () => {
  const { g, s } = game({ day: 4, minute: 17 * 60 }); marekLine(s); capture(g, s);
  let h; for (let i = 0; i < 8; i++) { h = g.HINTS.next(s, {}); if (!h || h.id === 'okazja:forma:bridge') break; g.HINTS.mark(s, h); s.minute += 30; }
  assert.equal(h.tone, 'losing'); assert.equal(h.id, 'okazja:forma:bridge'); assert.equal(h.side, 'devil');
});

test('form: a winning state gives short praise and the next step', () => {
  const { g, s, w } = game({ day: 2, minute: 15 * 60 + 40 }); marekLine(s); capture(g, s);
  w.log.push({ type: 'agree', day: 2, npc: 'marta' });
  const f = g.HINTS.formOf(s); assert.equal(f.tone, 'winning'); assert.equal(f.strong, false);
  const h = g.HINTS.next(s, {});
  assert.equal(h.id, 'okazja:forma:praise'); assert.equal(h.tone, 'winning'); assert.equal(h.side, 'angel');
  assert.match(h.pl, /^Mamy go\. Teraz cisza\./); assert.match(h.pl, /Potem /);
  // a streak changes the tone more than one event
  w.log.push({ type: 'give', day: 2, npc: 'ania', item: 'photo' });
  const h2 = g.HINTS.next(s, {});
  assert.equal(g.HINTS.formOf(s).strong, true); assert.match(h2.pl, /Dwa razy mamy/);
});

test('form: deterministic, and the same state tells the same story', () => {
  const a = losingGame(), b = losingGame();
  assert.deepEqual(J(a.g.HINTS.formOf(a.s)), J(b.g.HINTS.formOf(b.s)));
  assert.deepEqual(J(a.g.HINTS.next(a.s, {})), J(b.g.HINTS.next(b.s, {})));
  const before = JSON.stringify(a.s); a.g.HINTS.next(a.s, {}); a.g.HINTS.formOf(a.s);
  assert.equal(JSON.stringify(a.s), before);
});

test('warnings: the same suspicion warning does not return on consecutive days unless it got worse, and tomorrow never repeats today', () => {
  const { g, s, w } = game({ day: 3, minute: 900 });
  w.suspect = { marta: 2 };
  const warnFor = () => { const h = g.HINTS.next(s, {}); return h && h.id === 'ostrzezenie:suspect:marta' ? h : null; };
  s.hints = { mode: 'on' }; s.minute = 900;
  const first = g.HINTS.show(s);
  const seen = [];
  for (let day = 3; day <= 6; day++) {
    s.day = day; s.minute = 900; delete s.hints.last;
    const h = warnFor(); if (h) { seen.push(day); g.HINTS.mark(s, h); }
  }
  assert.ok(seen.length <= 1 && !(seen.includes(4)), 'no repeat while nothing got worse: ' + seen);
  // Worse suspicion and two days later: it may return once.
  w.suspect.marta = 3; s.day = 8; s.minute = 900; delete s.hints.last;
  const worse = warnFor();
  assert.ok(worse === null || /marta/.test(worse.id));
  // tomorrow differs from the warning shown today
  s.day = 9; s.minute = 900; delete s.hints.last; w.suspect.marta = 3;
  const today = g.HINTS.next(s, {}); if (today && today.id === 'ostrzezenie:suspect:marta') g.HINTS.mark(s, today);
  const t = g.HINTS.tomorrow(s);
  if (today && today.id === 'ostrzezenie:suspect:marta' && t) assert.notEqual(t.pl.replace(/\W/g, '').slice(0, 5), 'Marta', 'tomorrow does not repeat the warning: ' + t.pl);
  assert.ok(first === null || first);
});

// Spent hints: an executed act is not offered again until its condition changes; an act-driven week ends without loops.
test('spent: after its act ran the same hint id does not come back until the signature changes', async () => {
  const { g, s } = game({ day: 1, minute: 20 * 60 });
  let h; for (let i = 0; i < 12 && !(h && /^okazja:boast/.test(h.id)); i++) { h = g.HINTS.next(s, {}); if (h) g.HINTS.mark(s, h); s.minute += 20; }
  assert.ok(h && h.act, 'a boast to send');
  assert.equal(await g.HINTS.perform(s, h), true);
  assert.ok(s.hints.spent[h.id]);
  delete s.hints.shown; delete s.hints.last;
  for (let i = 0; i < 5; i++) { const n = g.HINTS.next(s, {}); assert.ok(!n || n.id !== h.id, 'not again: ' + (n && n.id)); if (n) g.HINTS.mark(s, n); s.minute += 20; delete s.hints.last; }
  s.day += 1; s.minute = 900; s.hints.spent[h.id].sig = 'changed'; s.hints.spent[h.id].day = s.day - 1;
  assert.ok(g.HINTS.next(s, {}) !== undefined);
});

async function actWeek(seed, region) {
  const g = loader.run(sandbox()), s = g.state;
  s.started = true; s.region = region; g.WORLD.ensure(s).seed = seed; g.CLOCK.start(s);
  const counts = {};
  for (let guard = 0; !s.over && guard < 900; guard++) {
    const h = g.HINTS.next(s, {});
    let did = false;
    if (h) {
      g.HINTS.mark(s, h); counts[h.id] = (counts[h.id] || 0) + 1;
      if (h.act && h.act.type) did = await g.HINTS.perform(s, h);
    }
    if (!did) {
      if (s.minute >= 25 * 60 - 1) g.CLOCK.sleep(s);
      else { const r = g.CLOCK.wait(s, 60); if (r.interrupt && r.interrupt.kind === 'window') g.CLOCK.sleep(s); }
    }
  }
  return { s, counts, max: Math.max(0, ...Object.values(counts)) };
}
for (const [seed, region] of [['seed-1', 'PL'], ['wierzbin', 'US']]) {
  test('spent: an act-driven week (' + region + ') reaches an ending, no hint more than 3 times', async () => {
    const r = await actWeek(seed, region);
    assert.equal(r.s.over, true);
    assert.ok(r.s.ending || r.s.over);
    assert.ok(r.max <= 3, JSON.stringify(Object.entries(r.counts).filter(e => e[1] > 3)));
    console.log('# week', region, 'ending', r.s.ending && r.s.ending.id, 'max', r.max);
  });
}

// ---- game-model 14a items 3-5: one guide, the life of a hint
test("guide: EGO leads through Marek's reply, the source capture, and exact-card inspection", () => {
  const { g, s } = game();
  const H = g.HINTS;
  assert.equal(H.guideOn(s), false, 'off until the goal card starts it');
  H.guideStart(s);
  assert.equal(H.next(s, {}).id, 'guide:open', 'the messenger is not open yet');
  g.OS.open('chat');   // the step is done when the shell has the window open
  let h = H.next(s, {});
  assert.equal(h.guide, true); assert.equal(h.id, 'guide:answer:alt'); assert.ok(h.act && h.act.type === 'wait', 'Zrób to on every step');
  assert.equal(H.guideHolds(s), false, 'Marek has not written: time runs');
  s.chats.adam.push({ who: 'npc', at: '15:01', day: 0, pl: 'czesc', us: 'hi', week: 'd0_adam_hi' });
  h = H.next(s, {});
  assert.equal(h.id, 'guide:answer'); assert.equal(h.act.type, 'say'); assert.ok(h.act.pl && h.act.en && h.act.line);
  assert.equal(H.guideHolds(s), true, 'the clock waits for the answer');
  itSays(s, 'adam', 'cześć');
  h = H.next(s, {});
  assert.equal(h.id, 'guide:reply'); assert.equal(H.guideHolds(s), false, 'the clock runs until his reply arrives');
  assert.match(h.en, /Click Wait to move to Marek’s reply/);
  s.chats.adam.push({ who: 'npc', source: 'reply.bank', at: '15:10', day: 0, pl: 'Jasne, słucham.', us: 'Sure, I’m listening.', seenAt: null });
  h = H.next(s, {});
  assert.equal(h.id, 'guide:reply:alt'); assert.equal(h.act.type, 'read'); assert.equal(H.guideHolds(s), true, 'the delivered reply waits for reading');
  assert.match(h.en, /Read his answer/);
  assert.match(h.pl, /Przeczytaj jego odpowiedź/);
  s.chats.adam.at(-1).seenAt = { day: 0, minute: 910 };
  h = H.next(s, {});
  assert.equal(h.id, 'guide:wait'); assert.match(h.en, /next message/);
  marekLine(s); s.chats.adam.at(-1).seenAt = null;
  h = H.next(s, {});
  assert.equal(h.id, 'guide:read', 'only Marek\'s scheduled files line ends the wait');
  assert.equal(H.next(s, {}).id, 'guide:read', 'a delivered but unread source does not count');
  s.chats.adam.at(-1).seenAt = { day: 0, minute: 945 };
  h = H.next(s, {});
  assert.equal(h.id, 'guide:capture'); assert.equal(h.act.type, 'capture'); assert.equal(h.act.inspectLater, true); assert.equal(H.guideHolds(s), true);
  capture(g, s, { id: 'cropped', partial: 1, omitted: 1, fullWindow: false, w: 300, h: 150 });
  assert.equal(H.next(s, {}).id, 'guide:capture:crop', 'a cropped image does not satisfy the source capture');
  s.hints.guide.step=6;
  assert.equal(H.next(s, {}).id, 'guide:capture:crop', 'legacy archive step recovers when the source image is missing');
  assert.equal(g.EGO.guide.inspected(s, 'cropped'), false);
  const cap = capture(g, s, { id: 'full', fullWindow: true });
  assert.ok(cap);
  h = H.next(s, {});
  assert.equal(h.id, 'guide:card', 'the exact source card is next');
  assert.equal(h.act.id, cap.id, 'Do it targets the exact source capture');
  g.OS.open('archive');
  assert.equal(H.guideTarget(s).name, 'archive'); assert.equal(H.guideTarget(s).arg, cap.id);
  assert.equal(g.EGO.guide.inspected(s, 'another-card'), false);
  assert.equal(H.next(s, {}).id, 'guide:card', 'the guide waits for this card to be inspected');
  assert.equal(g.EGO.guide.inspected(s, cap.id), true);
  assert.ok(!H.next(s, {})?.guide, 'normal hints take over after inspection');
  assert.equal(H.guideOn(s), false); assert.equal(s.tutorial, 6);
  assert.equal(H.guideHolds(s), false);
});

test('guide: English reply and a missing direct reply still lead to Marek\'s source line', () => {
  const { g, s } = game({ region: 'US' });
  const H = g.HINTS;
  H.guideStart(s); g.OS.open('chat');
  s.chats.adam.push({ who: 'npc', at: '15:01', day: 0, pl: 'czesc', us: 'hi', week: 'd0_adam_hi', seenAt: { day: 0, minute: 901 } });
  assert.equal(H.next(s, {}).id, 'guide:answer');
  itSays(s, 'adam', 'hi, sure. what happened?');
  let h = H.next(s, {});
  assert.equal(h.id, 'guide:reply'); assert.match(h.en, /Click Wait/);
  assert.match(h.pl, /Kliknij Czekaj/);
  marekLine(s); s.chats.adam.at(-1).seenAt = null;
  h = H.next(s, {});
  assert.equal(h.id, 'guide:read', 'the day-0 source can proceed without a separate reply');
  assert.match(h.en, /separate message about the firm’s files/);
});

test('guide: a skipped guide, the tests\' skip and a later day all end it', () => {
  for (const how of ['skip', 'tutorial6', 'day']) {
    const { g, s } = game(); g.HINTS.guideStart(s);
    assert.equal(g.HINTS.guideOn(s), true);
    if (how === 'skip') g.HINTS.guideEnd(s, true); else if (how === 'tutorial6') s.tutorial = 6; else { s.day = 1; g.HINTS.guideSync(s); }
    assert.equal(g.HINTS.guideOn(s), false, how); assert.equal(g.HINTS.guideHolds(s), false, how);
    assert.ok(!g.HINTS.next(s, { force: true }).guide, how);
  }
});

test('life: a hint that faded unused is offered again; an act resets the cooldown and sets lastAct', async () => {
  const { g, s } = game({ day: 1, minute: 20 * 60 });
  const h = g.HINTS.show(s);
  assert.ok(h);
  assert.equal(g.HINTS.next(s, {}), null, 'cooldown after a shown hint');
  s.minute += 25;
  const h2 = g.HINTS.next(s, {});
  assert.ok(h2 && h2.id !== h.id, 'a shown hint is not repeated while it counts as shown');
  // the act: headless say (a person from the club) sets lastAct, clears the cooldown, puts the same person first
  const act = { type: 'say', npc: 'marta', to: 'marta', pl: 'cześć Marta', en: 'hi Marta' };
  const did = await g.HINTS.perform(s, { id: 'test:act', kind: 'okazja', pl: 'x', en: 'x', act });
  assert.equal(did, true);
  assert.equal(s.hints.lastAct.npc, 'marta');
  assert.equal(s.hints.lastAct.text, 'cześć Marta');
  assert.equal(s.hints.lastAct.type, 'say');
  assert.equal(s.hints.last, undefined, 'the cooldown is reset');
  assert.ok(g.HINTS.next(s, {}), 'the next hint is immediate');
});
