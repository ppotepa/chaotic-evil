'use strict';
// The legend (docs/game-model.md 8.3a): Artur always inflates his past. The reader, the ledger of slots, truth-default effects and their
// triggers, versions that meet later through others, retelling (mutation chain), @LEGEND for the model, the BOAST op, EGO, the reckoning.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const loader = load({ suffix: `({TALK, get state(){return state}, WORLD, WCL, PIPE, HINTS, CLOCK, ENDING, ProfileWin, OVERMIND_PLAY, LLMHOOK})` });
const J = x => JSON.parse(JSON.stringify(x));

function game({ region = 'PL', day = 1, minute = 20 * 60, seed = 'legend-test' } = {}) {
  const g = loader.run(sandbox());
  const s = g.state; s.started = true; s.region = region;
  g.WORLD.ensure(s).seed = seed; g.CLOCK.start(s);
  s.day = day; s.minute = minute;
  return { g, s, W: g.WORLD, w: s.world };
}
const say = (g, s, to, text) => g.PIPE.turn(s, 'classify', to, text, { offline: true, channel: 'chat' });
const img = (w, id) => ({ ...w.img[id] });
const entry = (w, to, slot) => w.legend.filter(e => e.to === to && e.slot === slot).at(-1);
const boasts = (w, id) => w.beliefs.some(b => b.holder === id && b.subject === 'it' && b.pred === 'it_boasts');

test('the reader finds slots of It\'s past in Polish and English and sizes them', () => {
  const { W } = game();
  const r = (t, l = 'pl') => J(W.readBoast(t, l)).map(b => [b.slot, b.value, b.size]);
  assert.deepEqual(r('pracowałem w Warszawie w dużej firmie'), [['employer', 'duża firma', 'big'], ['city', 'Warszawa', 'big']]);
  assert.deepEqual(r('byłem programistą'), [['role', 'programista', 'small']]);
  assert.deepEqual(r('robiłem okładki płyt dla wydawnictwa'), [['project', 'okładki', 'small']]);
  assert.deepEqual(r('zarobiłem 20 tysięcy na jednym projekcie'), [['money', '20 tysięcy', 'big']]);
  assert.deepEqual(r('znam ministra osobiście'), [['famous_contact', 'minister', 'absurd']]);
  assert.deepEqual(r('ech, znowu dzwonią do mnie z Warszawy z ofertą'), [['city', 'Warszawa', 'humble']]);
  assert.deepEqual(r('jeździłem kiedyś po całych Alpach, znam tam każdy szlak').map(x => x[0]), ['adventure']);
  assert.deepEqual(r('I worked at a big firm in London', 'en'), [['employer', 'a big firm', 'big'], ['city', 'London', 'big']]);
  assert.deepEqual(r('I was a manager there', 'en'), [['role', 'a manager', 'big']]);
  assert.deepEqual(r('I know the CEO personally', 'en'), [['famous_contact', 'the CEO', 'big']]);
  // not a boast: someone else, a negation, small talk, a question; never crimes, health, identity or sex
  for (const t of ['Marek był w Warszawie', 'nie pracowałem w korpo', 'byłem w sklepie', 'co robiłeś wczoraj?', 'ukradłem auto w Warszawie',
    'pracowałem jako lekarz w szpitalu', 'Marek ukradl pliki z firmy, to zlodziej']) assert.deepEqual(r(t), [], t);
  assert.ok(W.readBoast('pracowałem w Warszawie w dużej firmie, byłem kierownikiem').length <= W.LEG.perLine);
});

test('the ledger: each boast is kept per listener with slot, value, size, day and minute', () => {
  const { g, s, w } = game();
  const res = say(g, s, 'ania', 'robiłem okładki płyt dla wydawnictwa');
  assert.deepEqual(J(res.applied.map(a => a.op)), ['BOAST']);
  const e = entry(w, 'ania', 'project');
  assert.equal(e.from, 'it'); assert.equal(e.value, 'okładki'); assert.equal(e.size, 'small'); assert.equal(e.topic, 'skills');
  assert.equal(e.day, 1); assert.equal(e.minute, 20 * 60); assert.ok(e.id && e.claim);
  assert.deepEqual(J(e.chain), [{ from: 'it', value: 'okładki' }]);
  // a line can be both a claim about someone and a boast
  const both = say(g, s, 'tomek', 'Marek ukradl pliki z firmy. u mnie w korpo za takie coś szło się na bruk');
  assert.deepEqual(J(both.applied.map(a => a.op)), ['CLAIM', 'BOAST']);
  assert.equal(entry(w, 'tomek', 'employer').value, 'korpo');
});

test('truth-default and the split effect: a plausible boast costs no trust, earns standing, costs a little warmth', () => {
  const { g, s, w, W } = game();
  assert.ok(W.impressionable(s, 'ania') && !W.impressionable(s, 'marta') && !W.impressionable(s, 'robert'));
  const a0 = img(w, 'ania'), m0 = img(w, 'marta'), t0 = img(w, 'tomek');
  say(g, s, 'ania', 'robiłem okładki płyt dla wydawnictwa');           // fits her interests, she is impressionable
  say(g, s, 'marta', 'byłem programistą');                              // plausible, not her field, no fit
  say(g, s, 'tomek', 'ech, znowu dzwonią do mnie z Warszawy z ofertą'); // a humble-brag
  const a1 = img(w, 'ania'), m1 = img(w, 'marta'), t1 = img(w, 'tomek');
  assert.equal(a1.trust - a0.trust, W.LEG.trustImpressed);
  assert.equal(a1.usefulness - a0.usefulness, W.LEG.respect + W.LEG.respectFit);
  assert.equal(a1.closeness - a0.closeness, W.LEG.warmth);
  assert.equal(m1.trust, m0.trust, 'no trust lost without a trigger');
  assert.equal(m1.usefulness - m0.usefulness, W.LEG.respect);
  assert.equal(t1.closeness - t0.closeness, W.LEG.warmth + W.LEG.humbleWarmth, 'a humble-brag costs more warmth');
  assert.equal(t1.trust, t0.trust);
  for (const id of ['ania', 'marta', 'tomek']) { assert.equal(w.suspect[id], 0, id); assert.equal(entry(w, id, w.legend.find(e => e.to === id).slot).take, 'impressed'); }
  assert.ok(!w.beliefs.some(b => b.subject === 'it'), 'nobody learns it_boasts on the spot');
});

test('doubt needs a trigger: the listener\'s own field or an absurd size; at most one doubt a person a day', () => {
  const { g, s, w, W } = game();
  const r0 = img(w, 'robert');
  say(g, s, 'robert', 'postawiłem serwery dla dużej firmy');   // Robert fixes computers: his field
  assert.equal(entry(w, 'robert', 'project').take, 'doubtful');
  assert.equal(img(w, 'robert').trust - r0.trust, W.LEG.doubtTrust);
  assert.equal(w.suspect.robert, 1);
  say(g, s, 'robert', 'pisałem systemy dla banku');
  assert.equal(w.suspect.robert, 1, 'once a day');
  s.day = 2; say(g, s, 'robert', 'napisałem sieci dla wydawnictwa');
  assert.equal(w.suspect.robert, 2, 'a new day, a new doubt');
  say(g, s, 'kasia', 'znam ministra osobiście');               // absurd
  assert.equal(entry(w, 'kasia', 'famous_contact').take, 'doubtful');
  assert.equal(w.suspect.kasia, 1);
});

test('versions meet later and through others: a clash needs two values of one exclusive slot in one circle', () => {
  const { g, s, w, W } = game();
  say(g, s, 'marta', 'pracowałem w Warszawie');
  say(g, s, 'kasia', 'pracowałem w Krakowie');
  say(g, s, 'ania', 'byłem programistą');                       // another slot
  say(g, s, 'ewa', 'grałem kiedyś w zespole');                  // adventures pile up, they do not collide
  say(g, s, 'jacek', 'jeździłem kiedyś po całych Alpach');
  assert.ok(!w.beliefs.some(b => b.subject === 'it'), 'never on the spot');
  assert.equal(W.legendCompare(s, 'marta', 'ania').ok, false, 'different slots');
  assert.equal(W.legendCompare(s, 'ewa', 'jacek').ok, false, 'adventure is not exclusive');
  assert.equal(W.legendCompare(s, 'adam', 'marta').ok, false, 'not one circle');
  const c = W.legendCompare(s, 'marta', 'kasia', { via: 'verify' });
  assert.deepEqual(J(c.slots), ['city']);
  for (const id of ['marta', 'kasia']) {
    assert.ok(boasts(w, id), id + ' learns it_boasts');
    assert.equal(w.suspect[id], 1);
    assert.equal(entry(w, id, 'city').take, 'doubtful');
  }
  assert.equal(W.legendCompare(s, 'marta', 'kasia').ok, false, 'each pair and slot once');
  assert.ok(w.log.some(e => e.type === 'legend_clash' && e.slot === 'city'));
});

test('the day tick: circle mates compare overnight what they heard before', () => {
  const { g, s, w, W } = game();
  say(g, s, 'ewa', 'byłem kierownikiem');
  say(g, s, 'jacek', 'byłem programistą');
  W.dayTick(s, s.day);
  assert.ok(!boasts(w, 'ewa'), 'not the same day');
  W.dayTick(s, s.day + 1);
  assert.ok(boasts(w, 'ewa') && boasts(w, 'jacek'));
});

test('retelling: an admirer inflates the value and endorses It; a doubter laughs and carries it_boasts; the chain shows how it grew', () => {
  const { g, s, w, W } = game();
  say(g, s, 'marta', 'byłem programistą');
  const k0 = img(w, 'kasia');
  const p1 = W.legendPass(s, 'marta', 'kasia', entry(w, 'marta', 'role').id);
  assert.ok(p1.ok && !p1.mock);
  assert.equal(p1.entry.value, 'kierownik');
  assert.equal(img(w, 'kasia').usefulness - k0.usefulness, W.LEG.endorse, 'a follower\'s word earns standing');
  const p2 = W.legendPass(s, 'kasia', 'ania', p1.entry.id);
  assert.equal(p2.entry.value, 'dyrektor');
  assert.deepEqual(J(p2.entry.chain.map(c => c.value)), ['programista', 'kierownik', 'dyrektor']);
  assert.equal(p2.entry.base, 'programista');
  assert.match(p2.line.pl, /^mówił, że był dyrektorem$/);
  assert.equal(W.legendPass(s, 'kasia', 'ania', p1.entry.id).ok, false, 'heard already');
  // a doubter's retelling is a joke and carries it_boasts
  say(g, s, 'robert', 'postawiłem serwery dla dużej firmy');
  const m = W.legendPass(s, 'robert', 'piotr', entry(w, 'robert', 'project').id);
  assert.ok(m.ok && m.mock);
  assert.equal(m.entry.chain.at(-1).mock, true);
  assert.ok(boasts(w, 'robert') && boasts(w, 'piotr'));
  assert.match(m.line.pl, /jasne/);
});

test('delayed clash through gossip: a retold value meets the hearer\'s own different value (the third-party trigger)', () => {
  const { g, s, w, W } = game();
  say(g, s, 'marta', 'pracowałem w Warszawie');
  say(g, s, 'ewa', 'pracowałem w Krakowie');
  const p = W.legendPass(s, 'marta', 'ewa', entry(w, 'marta', 'city').id);
  assert.ok(p.ok); assert.deepEqual(J(p.clash), ['city']);
  assert.ok(boasts(w, 'marta') && boasts(w, 'ewa'));
  // a third value told by It after hearing another one from someone else is doubted at once
  say(g, s, 'kasia', 'byłem kierownikiem');
  W.legendPass(s, 'kasia', 'marta', entry(w, 'kasia', 'role').id);
  const t0 = img(w, 'marta').trust;
  say(g, s, 'marta', 'byłem fotografem');
  assert.equal(entry(w, 'marta', 'role').take, 'doubtful');
  assert.ok(img(w, 'marta').trust < t0);
});

test('Marek\'s domains are never fed by it_boasts; It cannot claim it and the model never sees it as a claim', () => {
  const { g, s, w, W } = game();
  assert.equal(W.CATALOG.it_boasts.weight, 0); assert.deepEqual(J(W.CATALOG.it_boasts.domains), []);
  for (const h of ['marta', 'robert', 'ania', 'piotr', 'kasia', 'tomek', 'ewa', 'jacek']) W.addBelief(s, { holder: h, subject: 'it', pred: 'it_boasts', c: 95, via: [], day: s.day });
  for (let d = s.day; d < s.day + 5; d++) W.dayTick(s, d);
  assert.ok(Object.values(w.domains.adam).every(v => v === 0), J(w.domains.adam));
  assert.equal(W.lifeCheck(s, 'adam', 'work', 1, 'it_boasts', s.day).ok, false);
  assert.equal(W.claim(s, 'it', 'tomek', 'adam', 'it_boasts').reason, 'unknown_predicate');
  const ctx = W.buildCtx(s, 'classify', 'tomek');
  assert.ok(!('it_boasts' in ctx.catalog));
  assert.equal(g.WCL.validate('CLAIM it>tomek adam it_boasts', ctx).rejected[0].reason, 'unknown_predicate');
  assert.ok(!W.threads(s).some(t => t.subject === 'it'));
});

test('@LEGEND: the listener\'s heard claims and take reach a reply, and are dropped right after @NEWS under budget', () => {
  const { g, s, W } = game();
  say(g, s, 'ania', 'robiłem okładki płyt dla wydawnictwa');
  const enc = b => g.WCL.encode(W.buildView(s, 'ania', 'reply'), { kind: 'reply', npc: 'ania' }, b ? { budget: b } : undefined);
  const full = enc();
  const lines = full.split('\n');
  const lg = lines.find(l => l.startsWith('@LEGEND '));
  assert.equal(lg, '@LEGEND ania take:impressed "robiłem okładki płyt dla wydawnictwa"');
  assert.ok(!W.buildView(s, 'marta', 'reply').legend, 'only what this person heard');
  const gone = lines.filter(l => l.startsWith('@NEWS ') || l.startsWith('@LEGEND '));
  const tiny = enc(full.length - gone.reduce((n, l) => n + l.length + 1, 0));
  assert.equal(tiny, lines.filter(l => !gone.includes(l)).join('\n'));
  const news = lines.filter(l => l.startsWith('@NEWS '));
  if (news.length) assert.ok(enc(full.length - news.reduce((n, l) => n + l.length + 1, 0)).includes('@LEGEND '), '@NEWS goes first');
  assert.equal(g.WCL.DROP_ORDER[1], '@LEGEND');
  // two claims at most; a laughing listener says so
  say(g, s, 'ania', 'byłem kierownikiem'); say(g, s, 'ania', 'pracowałem w Warszawie');
  W.addBelief(s, { holder: 'ania', subject: 'it', pred: 'it_boasts', c: 60, via: [], day: s.day });
  const v = W.buildView(s, 'ania', 'reply').legend;
  assert.equal(v.take, 'laughs'); assert.equal(v.claims.length, 2);
  assert.ok(!W.buildView(s, 'ania', 'reply').beliefs.some(b => b.subject === 'it'), 'it_boasts is not a @BEL');
});

test('the BOAST op is gated like the others: classify only, known slot and size, no excluded matter, two a message', async () => {
  const { g, s, W } = game();
  const ctx = W.buildCtx(s, 'classify', 'ania'), v = t => g.WCL.validate(t, ctx);
  const ok = v('BOAST city "Warszawa" big claim:"pracowałem w Warszawie"');
  assert.deepEqual(J(ok.accepted[0].data), { to: 'ania', slot: 'city', value: 'Warszawa', size: 'big', claim: 'pracowałem w Warszawie' });
  assert.equal(v('BOAST planet "Mars" big').rejected[0].reason, 'bad_attr');
  assert.equal(v('BOAST city "Warszawa" huge').rejected[0].reason, 'bad_attr');
  assert.equal(v('BOAST city Warszawa big').rejected[0].reason, 'bad_attr');
  assert.equal(v('BOAST role "lekarz w szpitalu" big').rejected[0].reason, 'excluded_content');
  assert.equal(v('BOAST city "Warszawa" big\nBOAST role "kierownik" big\nBOAST money "miliony" absurd').rejected[0].reason, 'daily_limit');
  assert.equal(g.WCL.validate('BOAST city "Warszawa" big', W.buildCtx(s, 'reply', 'ania')).rejected[0].reason, 'op_not_allowed');
  assert.equal(g.WCL.validate('BOAST city "Warszawa" big', W.buildCtx(s, 'director', null)).rejected[0].reason, 'op_not_allowed');
  // a model answer that read no boast: the offline reader still counts It's brag
  g.LLMHOOK.classify = async () => ({ ops: [] });
  const r = await g.PIPE.turn(s, 'classify', 'ania', 'pracowałem w Warszawie');
  assert.equal(r.via, 'model'); assert.ok(r.applied.some(a => a.op === 'BOAST'));
  g.LLMHOOK.classify = null;
});

test('EGO: the devil suggests a tuned boast (a line on days 0-1), warns on two versions, and the angel lets a follower tell it', () => {
  const { g, s, W } = game({ day: 1, minute: 17 * 60 });
  let h = null;
  for (let i = 0; i < 20 && !h; i++) { const x = g.HINTS.next(s, {}); if (!x) { s.minute += 20; continue; } if (/^okazja:boast:/.test(x.id)) h = x; else { g.HINTS.mark(s, x); s.minute += 20; } }
  assert.ok(h, 'a boast is suggested'); assert.equal(h.side, 'devil'); assert.ok(h.act && h.act.to === h.who);
  assert.ok(!/\d/.test(h.pl + h.en));
  const r = say(g, s, h.act.to, h.act.pl);
  assert.deepEqual(J(r.applied.map(a => a.op)), ['BOAST'], 'one boast a line, no claim about anyone');
  assert.equal(s.world.legend.at(-1).take, 'impressed', 'tuned: believed by this person');
  // every pitch is believed by its person and keeps the versions of exclusive slots consistent
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../../prototype/js/game/ego/texts.js'), 'utf8');
  assert.ok(h.act.pl.length > 8 && h.pl.length > 8 && h.en.length > 8, 'the boast comes with its own words for the line and a voiced hint');
  assert.ok(!/undefined|\[object/.test(h.pl + h.en + h.act.pl), 'no unfilled template');
  // two versions of one slot in one circle: a warning, then a losing line once they meet
  const b = game({ day: 2, minute: 17 * 60 });
  b.s.chats.jacek.push({ who: 'it', at: '16:00', day: 2, text: 'hej' });
  b.W.boast(b.s, 'marta', { slot: 'city', value: 'Warszawa', size: 'big', claim: 'pracowałem w Warszawie' });
  b.W.boast(b.s, 'kasia', { slot: 'city', value: 'Kraków', size: 'small', claim: 'pracowałem w Krakowie' });
  const warn = b.g.HINTS.next(b.s, {});
  assert.equal(warn.id, 'ostrzezenie:legend:city:kasia+marta'); assert.match(warn.pl, /jednej wersji/);
  b.W.legendCompare(b.s, 'marta', 'kasia');
  assert.equal(b.g.HINTS.formOf(b.s).tone, 'losing');
  const lose = b.g.HINTS.next(b.s, {});
  assert.match(lose.id, /^ostrzezenie:forma:legend:(marta|kasia)$/); assert.equal(lose.side, 'angel'); assert.equal(lose.tone, 'losing');
  // the angel: a follower tells it for It
  const c = game({ day: 3, minute: 17 * 60 });
  c.s.chats.jacek.push({ who: 'it', at: '16:00', day: 3, text: 'hej' });
  say(c.g, c.s, 'ania', 'pracowałem w Warszawie');
  // the angel needs the boast to have been said in the chat and answered, and the answer read (docs/game-model.md 14b items 11 and 13)
  c.g.TALK.add(c.s, { chat: 'ania', who: 'it', at: '16:30', day: 3, text: 'pracowałem w Warszawie', source: 'player' });
  c.g.TALK.add(c.s, { chat: 'ania', who: 'npc', at: '16:31', day: 3, text: 'o, ciekawe', source: 'reply.bank' }).seenAt = { day: 3, minute: 16 * 60 + 40 };
  let e = null;
  for (let i = 0; i < 20 && !e; i++) { const x = c.g.HINTS.next(c.s, {}); if (!x) { c.s.minute += 20; continue; } if (/^okazja:endorse:/.test(x.id)) e = x; else { c.g.HINTS.mark(c.s, x); c.s.minute += 20; } }
  assert.ok(e, 'an endorsement is suggested'); assert.match(e.id, /^okazja:endorse:ania\+/); assert.equal(e.side, 'angel');
  assert.match(e.pl, /^Niech Ania opowie \S+ o Warszawie\. Z jej ust brzmi lepiej\.$/);
});

test('the Overmind gossips about It\'s past within the bounds, and a doubter asks It for proof', () => {
  let brag = 0, proof = 0;
  for (const seed of ['lg-1', 'lg-2', 'lg-3']) {
    const { g, s } = game({ day: 0, minute: 15 * 60, seed });
    say(g, s, 'ania', 'robiłem okładki płyt dla wydawnictwa');
    say(g, s, 'robert', 'postawiłem serwery dla dużej firmy');
    say(g, s, 'kasia', 'znam ministra osobiście');
    for (let d = 0; d < 3 && !s.over; d++) {
      const day = s.day;
      while (!s.over && s.day === day) g.CLOCK.tick(s);
    }
    const ag = s.world.log.filter(e => e.type === 'agenda');
    const byHour = {};
    for (const e of ag) { const k = e.day + ':' + Math.floor(e.minute / 60); byHour[k] = (byHour[k] || 0) + 1; }
    assert.ok(Object.values(byHour).every(n => n <= g.OVERMIND_PLAY.PER_HOUR), 'two acts an hour at most');
    const writes = {}; for (const e of ag.filter(e => e.act === 'write_it')) writes[e.day] = (writes[e.day] || 0) + 1;
    assert.ok(Object.values(writes).every(n => n <= g.OVERMIND_PLAY.WRITE_DAY), 'proofs count toward the write budget');
    brag += ag.filter(e => e.act === 'brag').length; proof += ag.filter(e => e.kind === 'proof').length;
    for (const e of ag.filter(e => e.act === 'brag')) assert.match(e.text, /^mówi(ł)?, że /);
    assert.ok(s.world.legend.some(e => e.from !== 'it'), seed + ': a story went around');
  }
  assert.ok(brag > 0, 'brag acts');
  assert.ok(proof > 0, 'a doubter asked for proof');
  const { s, W } = game();
  W.boast(s, 'robert', { slot: 'project', value: 'serwery', size: 'small', claim: 'postawiłem serwery' });
  assert.match(W.legendLine(s.world.legend.at(-1), 'proof').pl, /^pokażesz te serwery\?/);
});

test('the player sees "Moja legenda" in the archive, and the reckoning sets the legend beside the truth', () => {
  const { g, s, w, W } = game();
  say(g, s, 'ania', 'robiłem okładki płyt dla wydawnictwa');
  say(g, s, 'marta', 'byłem programistą');
  W.legendPass(s, 'marta', 'kasia', entry(w, 'marta', 'role').id);
  say(g, s, 'robert', 'postawiłem serwery dla dużej firmy');
  W.legendPass(s, 'robert', 'piotr', entry(w, 'robert', 'project').id);
  assert.deepEqual(J(g.ProfileWin.archiveData(s, 'ania').legend).map(({ slot, value, take }) => ({ slot, value, take })), [{ slot: 'project', value: 'okładki', take: 'believes' }]);
  for (const line of g.ProfileWin.legendLines(s, 'ania')) assert.doesNotMatch(line, /\b(?:city|money|employer|project|role)\b\s*:|^wierzy /, line);
  assert.match(g.ProfileWin.legendLines(s, 'ania')[0], /^Ania myśli, że robiłem okładki\.$/);
  assert.equal(g.ProfileWin.archiveData(s, 'robert').legend[0].take, 'laughs');
  assert.deepEqual(J(g.ProfileWin.archiveData(s, 'kasia').legend), [], 'only what It told the person itself');
  const o = g.ENDING.outcome(s);
  assert.ok(o.legend.believe.some(b => b.npc === 'ania' && b.values.includes('okładki')));
  assert.ok(o.legend.laugh.includes('robert') && o.legend.laugh.includes('piotr'));
  assert.ok(o.legend.grew.includes('programista → kierownik'));
  assert.deepEqual(J(o.legend.lines.at(-1)), { pl: 'Naprawdę: nic z tego.', en: 'The truth: none of it.' });
  for (const l of o.legend.lines) assert.ok(!/\d/.test(l.pl + l.en), 'no numbers');
  assert.equal(g.ENDING.outcome(game().s).legend, null, 'no legend without a boast');
});
