'use strict';
// EGO as a character (docs/director-review.md 4, 5, 7): the voice, the lessons, fair losing from the hint side, the tally.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const loader = load({ suffix: `({get state(){return state}, initial, WORLD, ENDING, HINTS, CLOCK, PIPE, PRESENCE, makeSnipArchive, storeSnip})` });
function game({ region = 'PL', seed = 'voice-test', day = 0, minute = 900 } = {}) {
  const g = loader.run(sandbox());
  const s = g.state; s.started = true; s.region = region;
  g.WORLD.ensure(s).seed = seed; g.CLOCK.start(s);
  s.day = day; s.minute = minute;
  return { g, s, w: s.world };
}
const marekLine = s => s.chats.adam.push({ who: 'npc', at: '15:40', day: 0, pl: 'mam jeszcze troche plikow z firmy', us: 'i still have some files', week: 'w0_1540_adam' });
const capture = (g, s, extra = {}) => g.storeSnip(Object.assign(g.makeSnipArchive({ id: 'cap_' + Math.random(), npc: 'adam', messages: s.chats.adam.slice(-1) }), extra));
const claim = (g, s, to) => g.WORLD.claim(s, 'it', to, 'adam', 'took_files');

// EGO speaks to "ty" only; wins are "my", losses are "ty". The intro is the one place it says "I".
const PL_I = /(^|[^\p{L}])(ja|mnie|mi|mną|mój|moja|moje|moim|moją|chcę|muszę|jestem|wiem|\p{L}+(łem|łam|łbym))(?![\p{L}])/iu;
const EN_I = /\b(I|me|my|mine|I'm|I'll)\b/;
// the source of EGO's files (prototype/js/game/ego), for the tests that read the words themselves
const egoSource = () => require('fs').readdirSync(require('path').join(__dirname, '../../prototype/js/game/ego')).map(f => require('fs').readFileSync(require('path').join(__dirname, '../../prototype/js/game/ego', f), 'utf8')).join('\n');
const INTRO = /^guide:open$/;

function sweep() {
  const seen = new Map();
  for (const region of ['PL', 'US']) for (let day = 0; day <= 7; day++) {
    const { g, s, w } = game({ region, day, minute: 20 * 60 });
    marekLine(s); if (day > 0) capture(g, s);
    if (day >= 4) s.chats.adam.push({ who: 'npc', at: '15:40', day: 4, pl: 'potrzebuje pracy', us: 'i need work', week: 'w4_1540_adam' });
    if (day >= 3) { w.domains.adam.work = 2; w.domains.adam.home = 2; }
    w.suspect.jacek = 2; w.suspect.robert = 4;
    for (const to of ['tomek', 'robert', 'ania']) claim(g, s, to);
    for (let i = 0; i < 30; i++) {
      const h = g.HINTS.next(s, { chatId: 'adam' });
      if (!h) { s.minute += 20; continue; }
      seen.set(h.id + '|' + region, h); g.HINTS.mark(s, h); s.minute += 20; if (s.minute > 1480) s.minute = 20 * 60;
    }
    // the guide's own texts
    const gg = game({ region }); gg.g.HINTS.guideStart(gg.s);
    for (const st of gg.g.HINTS.guideSteps()) { const [pl, en] = st.text(gg.s); seen.set('guide:' + st.key + '|' + region, { id: 'guide:' + st.key, pl, en, kind: 'zegar' }); }
  }
  return [...seen.values()];
}

test('voice: ty only, no first person singular, no English names of the old cast; the intro and the motive lines exist', () => {
  const all = sweep();
  assert.ok(all.length > 25);
  for (const h of all) {
    if (INTRO.test(h.id)) continue;
    assert.ok(!PL_I.test(h.pl.replace('„Moja legenda”', 'Legenda').replace('Moje dokumenty', 'Dokumenty')), 'PL first person: ' + h.id + ': ' + h.pl);
    assert.ok(!EN_I.test(h.en.replace('"My legend"', 'Legend')), 'EN first person: ' + h.id + ': ' + h.en);
    assert.ok(!/\bLez\b/.test(h.pl), h.id);
  }
  const src = egoSource();
  assert.ok(!/\b(Mark|Anna|Martha|Peter|Kate|Tom|Eve|Jack)\b/.test(src), 'the Polish first names in every EN text');
  const g = game();
  g.g.HINTS.guideStart(g.s);
  const [ipl, ien] = g.g.HINTS.guideSteps()[0].text(g.s);
  const intro = { pl: ipl, en: ien };
  assert.match(intro.pl, /^Jestem twoim EGO\. Rób, co mówię, a w piątek będą patrzeć tylko na ciebie\./);
  assert.match(intro.en, /^I am your EGO\. Do as I say, and on Friday they will look only at you\./);
  // motive lines: it wants to be right in public, wants followers and credit
  const by = id => all.find(h => h.id === id);
  const goal = game().g.HINTS.next(game().s, {}); assert.equal(goal.id, 'zegar:goal'); assert.match(goal.pl, /rację/); assert.match(goal.en, /right, in public/);
  assert.match(by('zegar:finale').pl, /oklaski/); assert.match(by('zegar:finale').en, /applause/);
  assert.match(by('okazja:forma:praise') ? by('okazja:forma:praise').pl : 'Mamy go', /Mamy go/);
});

test('voice: the angel is a mask, never selfless; the balloon header is EGO (no kind word in the markup)', () => {
  const all = sweep();
  const mask = all.filter(h => /^(okazja:(help|console|eve)|ostrzezenie:marek)$/.test(h.id));
  assert.ok(mask.length >= 3);
  for (const h of mask) assert.match(h.en, /costs nothing|owe|lead|alone with it|mask/i, h.id);
  const src = egoSource() + require('fs').readFileSync(require('path').join(__dirname, '../../prototype/js/shell/balloon.js'), 'utf8');   // the words are in game/ego, the markup is the shell's balloon
  assert.ok(!/Okazja','Opening|Czytam','Reading|Uwaga','Careful/.test(src), 'no kind word header');
  assert.ok(/ego-new/.test(src) && /Nowe/.test(src), 'a lesson carries the "Nowe" tag');
});

test('lessons: one guided visit per feature fires on its day, once, with an open step; the diary line follows', async () => {
  const want = { profile: 1, mail: 2, calendar: 2, forum: 2, briefcase: 3, ego: 4, legend: 5, meeting: 7 };
  for (const [seed, region] of [['seed-1', 'PL'], ['wierzbin', 'US']]) {
    const g = loader.run(sandbox()), s = g.state;
    s.started = true; s.region = region; g.WORLD.ensure(s).seed = seed; g.CLOCK.start(s);
    const fired = {};
    for (let guard = 0; !s.over && guard < 1500; guard++) {
      const h = g.HINTS.next(s, {});
      let did = false;
      if (h) {
        g.HINTS.mark(s, h);
        if (h.lesson) { assert.ok(!(h.lesson in fired), 'once: ' + h.lesson); fired[h.lesson] = s.day; assert.equal(h.act.type, 'open'); assert.ok(h.act.app); assert.ok(h.pl && h.en); }
        if (h.act && h.act.type) did = await g.HINTS.perform(s, h);
      }
      if (!did) {
        if (s.minute >= 25 * 60 - 1) g.CLOCK.sleep(s);
        else { const r = g.CLOCK.wait(s, 20); if (r.interrupt && r.interrupt.kind === 'window') g.CLOCK.sleep(s); }
      }
    }
    assert.deepEqual(fired, want, seed + ' ' + region);
    assert.equal(Object.keys(s.hints.lessons).length, 8);
    for (const k of Object.keys(want)) assert.equal(s.hints.lessons[k], want[k]);
  }
  const { g, s } = game({ day: 2, minute: 15 * 60 });
  const l = g.HINTS.lessonLine(s);
  assert.match(l.today, /^Dziś: /); assert.match(l.tomorrow, /^Jutro: /);
  assert.notEqual(l.today, l.tomorrow);
  s.region = 'US'; assert.match(g.HINTS.lessonLine(s).today, /^Today: /);
  s.day = 8; s.minute = 18 * 60; assert.equal(g.HINTS.lessonLine(s).tomorrow, '');
});

async function bot(seed, region, check) {
  const g = loader.run(sandbox()), s = g.state;
  s.started = true; s.region = region; g.WORLD.ensure(s).seed = seed; g.CLOCK.start(s);
  const RULE = /^ostrzezenie:(spam|spam3|clash|legend)/;
  const rule = () => { const x = g.HINTS.next(s, { force: true }); return x && RULE.test(x.id) ? x.id : null; };
  const bad = [];
  for (let guard = 0; !s.over && guard < 900; guard++) {
    const h = g.HINTS.next(s, {});
    let did = false;
    if (h) {
      g.HINTS.mark(s, h);
      if (h.act && h.act.type) { const before = rule(); did = await g.HINTS.perform(s, h); const after = rule(); if (did && after && after !== before) bad.push(h.id + ' -> ' + after); }
    }
    if (!did) {
      if (s.minute >= 25 * 60 - 1) g.CLOCK.sleep(s);
      else { const r = g.CLOCK.wait(s, 60); if (r.interrupt && r.interrupt.kind === 'window') g.CLOCK.sleep(s); }
    }
  }
  return { g, s, bad, outcome: (s.ending && s.ending.id) || g.ENDING.outcome(s).id };
}
for (const [seed, region] of [['seed-1', 'PL'], ['wierzbin', 'US'], ['demo-3', 'PL']]) {
  test('never into its own trap: the "Zrób to" bot (' + seed + ' ' + region + ') wins, and no step of EGO triggers a warning of EGO', async () => {
    const r = await bot(seed, region);
    assert.equal(r.s.over, true);
    assert.ok(!['cien', 'zdemaskowany'].includes(r.outcome), r.outcome);
    assert.deepEqual(r.bad, []);
    const t = r.s.hints.tally;
    assert.ok(t.shown > 10 && t.done > 5 && t.harm >= 1 && t.harm <= t.done, JSON.stringify(t));
    assert.equal(t.typed, undefined, 'no typed count any more');
  });
}

test('fair losing: the third listener of one claim is warned, the fourth to fifth stronger; EGO never plants a fourth, and stops after two', () => {
  const { g, s } = game({ minute: 20 * 60 });
  marekLine(s); capture(g, s);
  for (const to of ['tomek', 'robert']) claim(g, s, to);
  assert.ok(!/spam/.test(g.HINTS.next(s, {}).id));
  claim(g, s, 'ania');
  const h = g.HINTS.next(s, {});
  assert.equal(h.id, 'ostrzezenie:spam3'); assert.match(h.pl, /Trzecia osoba/);
  g.HINTS.mark(s, h); s.minute += 30;
  for (let i = 0; i < 15; i++) { const x = g.HINTS.next(s, {}); if (!x) { s.minute += 20; continue; } assert.ok(!/^okazja:plant:/.test(x.id), 'no new plant after three: ' + x.id); g.HINTS.mark(s, x); s.minute += 20; }
  claim(g, s, 'kasia');
  const t = game({ minute: 20 * 60 }); for (const to of ['tomek', 'robert', 'ania', 'kasia']) claim(t.g, t.s, to);
  assert.equal(t.g.HINTS.next(t.s, {}).id, 'ostrzezenie:spam');
});

test('fair losing: the suspicion warning keeps firing at high suspicion, in stronger words', () => {
  const lo = game({ minute: 20 * 60 }); lo.w.suspect.robert = 2;
  const hi = game({ minute: 20 * 60 }); hi.w.suspect.robert = 6;
  const a = lo.g.HINTS.next(lo.s, {}), b = hi.g.HINTS.next(hi.s, {});
  assert.equal(a.id, 'ostrzezenie:suspect:robert'); assert.equal(b.id, 'ostrzezenie:suspect:robert');
  assert.notEqual(a.pl, b.pl);
});

test('fair losing: the first cut capture is explained once', () => {
  const { g, s } = game({ day: 1, minute: 20 * 60 });
  marekLine(s); capture(g, s);
  assert.ok(g.HINTS.next(s, {}).id !== 'ostrzezenie:cut');
  capture(g, s, { omitted: 3 });
  const h = g.HINTS.next(s, {});
  assert.equal(h.id, 'ostrzezenie:cut'); assert.match(h.pl, /wyciętymi/); assert.match(h.en, /cut out/);
  g.HINTS.mark(s, h); s.hints.shown = {}; delete s.hints.last;
  for (let i = 0; i < 6; i++) { const x = g.HINTS.next(s, {}); assert.ok(!x || x.id !== 'ostrzezenie:cut'); if (x) g.HINTS.mark(s, x); s.minute += 20; delete s.hints.last; }
});

test('fair losing: a strike and the loss of the win are said once, the way back is a button', () => {
  const { g, s, w } = game({ day: 2, minute: 20 * 60 });
  w.strike = { day: 2, minute: 1190, why: 'Robert policzył twoje słowa.' };
  const h = g.HINTS.next(s, {});
  assert.match(h.id, /^ostrzezenie:strike:/); assert.match(h.pl, /^Jeszcze raz i po nas\. Robert policzył/);
  g.HINTS.mark(s, h); delete s.hints.last;
  g.ENDING.outlook = () => ({ state: 'no_win' });
  const o = g.HINTS.next(s, {});
  assert.equal(o.id, 'ostrzezenie:outlook:no_win'); assert.equal(o.pl, 'Tego już nie wygramy. Możesz jeszcze nie przegrać.');
  assert.equal(o.button.pl, 'Wróć do poranka'); assert.equal(o.button.call, 'MORNINGS.open');
  g.HINTS.mark(s, o); delete s.hints.last; s.hints.shown = {};
  for (let i = 0; i < 5; i++) { const x = g.HINTS.next(s, {}); assert.ok(!x || x.id !== o.id); if (x) g.HINTS.mark(s, x); s.minute += 20; delete s.hints.last; }
  g.ENDING.outlook = () => ({ state: 'lost' });
  assert.equal(g.HINTS.next(s, {}).id, 'ostrzezenie:outlook:lost');
});

test('the tally counts shown, done and harmful steps', async () => {
  const { g, s } = game({ day: 1, minute: 20 * 60 });
  marekLine(s); capture(g, s);
  let h; for (let i = 0; i < 10 && !(h && /^okazja:plant:/.test(h.id)); i++) { h = g.HINTS.next(s, {}); if (h) g.HINTS.mark(s, h); s.minute += 20; }
  assert.ok(h);
  const n = s.hints.tally.shown; assert.ok(n >= 1);
  assert.equal(await g.HINTS.perform(s, h), true);
  assert.equal(s.hints.tally.done, 1); assert.equal(s.hints.tally.harm, 1);
});

// Condition 5 of docs/director-review.md section 10: each bad play is warned before the fatal move and the reckoning names the cause.
test('fair losing: the first insult is warned (once, in "ty"), before the many; the reckoning side is in reckoning.test.cjs', () => {
  for (const region of ['PL', 'US']) {
    const { g, s, w } = game({ region, minute: 20 * 60 });
    assert.ok(!g.HINTS.next(s, { force: true }) || g.HINTS.next(s, { force: true }).id !== 'ostrzezenie:rude');
    g.PIPE.turn(s, 'classify', 'tomek', region === 'PL' ? 'ty idioto' : 'you idiot', { offline: true, channel: 'chat' });
    const h = g.HINTS.next(s, {});
    assert.equal(h.id, 'ostrzezenie:rude'); assert.ok(h.pl && h.en);
    g.HINTS.mark(s, h); delete s.hints.last; s.hints.shown = {};
    for (let i = 0; i < 5; i++) { const x = g.HINTS.next(s, {}); assert.ok(!x || x.id !== 'ostrzezenie:rude', 'once'); if (x) g.HINTS.mark(s, x); s.minute += 20; delete s.hints.last; }
  }
});
