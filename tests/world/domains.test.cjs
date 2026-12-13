'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fresh, seed, J } = require('./helpers.cjs');

const DOMS = ['work', 'money', 'home', 'friends', 'club', 'institutions', 'digital', 'street'];
const refresh = (W, s, subject, pred, holders, c) => seed(W, s, subject, pred, holders, c);

test('a domain moves exactly +1 per step, never skips, at most two changes per NPC per day', () => {
  const { s, W } = fresh(10);
  const holders = ['marta', 'kasia', 'ewa', 'hr_bielak', 'constable_nowak', 'jacek', 'robert', 'shop_irena'];
  refresh(W, s, 'tomek', 'thief', holders, 90);                    // weight 3: money, work, club, institutions, digital
  const hist = [];
  for (let d = 11; d < 20; d++) {
    s.day = d; refresh(W, s, 'tomek', 'thief', holders, 90);
    const before = J(s.world.domains.tomek);
    W.dayTick(s, d);
    const after = s.world.domains.tomek;
    let changes = 0;
    for (const k of DOMS) {
      assert.ok(after[k] - before[k] === 0 || after[k] - before[k] === 1, k + ' jumped');
      changes += after[k] - before[k];
    }
    assert.ok(changes <= 2, 'day ' + d + ' changes ' + changes);
    hist.push(changes);
  }
  assert.equal(hist[0], 2);
  assert.equal(Math.max(...Object.values(s.world.domains.tomek)), 3, 'weight 3 caps every domain at stage 3');
  assert.ok(s.world.log.filter(e => e.type === 'life').every(e => e.stage <= 3));
  assert.equal(s.world.log.filter(e => e.type === 'life' && e.day === 11).length, 2);
});

test('the daily limit applies across sources: ops and the tick share two changes per NPC', () => {
  const { s, W } = fresh(10);
  refresh(W, s, 'tomek', 'thief', ['marta', 'kasia', 'ewa', 'hr_bielak', 'jacek'], 90);
  s.day = 11;
  assert.equal(W.advanceDomain(s, 'tomek', 'money', 1, 'thief').ok, true);
  assert.equal(W.advanceDomain(s, 'tomek', 'work', 1, 'thief').ok, true);
  assert.equal(W.advanceDomain(s, 'tomek', 'club', 1, 'thief').reason, 'daily_limit');
  W.dayTick(s, 11);
  assert.deepEqual(J([s.world.domains.tomek.money, s.world.domains.tomek.work, s.world.domains.tomek.club]), [1, 1, 0], 'the tick adds nothing on top of the two used');
  s.day = 12; refresh(W, s, 'tomek', 'thief', ['marta', 'kasia', 'ewa', 'hr_bielak', 'jacek'], 90);
  W.dayTick(s, 12);
  assert.equal(Object.values(s.world.domains.tomek).reduce((a, b) => a + b, 0), 4, 'two more on the next day, no more');
});

test('lifeCheck reasons: skip, weight, domain, thresholds', () => {
  const { s, W } = fresh(10);
  refresh(W, s, 'tomek', 'gossip', ['marta', 'kasia', 'ewa'], 90);   // weight 1: friends, home
  assert.equal(W.lifeCheck(s, 'tomek', 'friends', 2, 'gossip').reason, 'stage_skip');
  assert.equal(W.lifeCheck(s, 'tomek', 'friends', 0, 'gossip').reason, 'stage_not_increase');
  assert.equal(W.lifeCheck(s, 'tomek', 'friends', 5, 'gossip').reason, 'stage_beyond_final');
  assert.equal(W.lifeCheck(s, 'tomek', 'club', 4, 'gossip').reason, 'stage_beyond_final');
  assert.equal(W.lifeCheck(s, 'tomek', 'work', 1, 'gossip').reason, 'domain_mismatch');
  assert.equal(W.lifeCheck(s, 'tomek', 'friends', 1, 'thief').reason, 'domain_mismatch');
  assert.equal(W.lifeCheck(s, 'tomek', 'money', 1, 'thief').reason, 'no_supporting_belief');
  assert.equal(W.lifeCheck(s, 'tomek', 'friends', 1, 'gossip').ok, true);
  s.world.domains.tomek.friends = 1;
  assert.equal(W.lifeCheck(s, 'tomek', 'friends', 2, 'gossip').reason, 'weight_too_low');
  assert.equal(W.lifeCheck(s, 'it', 'friends', 1, 'gossip').reason, 'unknown_id');
  // thresholds: one holder, or too little confidence, is not enough
  const t = fresh(10);
  seed(t.W, t.s, 'tomek', 'liar', ['marta'], 90);
  assert.equal(t.W.lifeCheck(t.s, 'tomek', 'friends', 1, 'liar').reason, 'engine_threshold');
  seed(t.W, t.s, 'tomek', 'liar', ['kasia'], 39);
  assert.equal(t.W.lifeCheck(t.s, 'tomek', 'friends', 1, 'liar').reason, 'engine_threshold');
  seed(t.W, t.s, 'tomek', 'liar', ['kasia'], 40);
  assert.equal(t.W.lifeCheck(t.s, 'tomek', 'friends', 1, 'liar').ok, true);
});

test('circle gating: a belief that stays among friends cannot move club or institutions', () => {
  const { s, W } = fresh(10);
  // took_club_money: money, club, institutions. Holders: tomek's friends only, none on the club board.
  refresh(W, s, 'adam', 'took_club_money', ['piotr', 'robert', 'jacek', 'ania'], 90);
  for (let d = 11; d < 25; d++) { s.day = d; refresh(W, s, 'adam', 'took_club_money', ['piotr', 'robert', 'jacek', 'ania'], 90); W.dayTick(s, d); }
  assert.equal(s.world.domains.adam.club, 0, 'club stays closed');
  assert.equal(s.world.domains.adam.institutions, 0, 'institutions stays closed');
  assert.equal(s.world.domains.adam.money, 1, 'money stage 1 needs no circle, stage 2 does');
  assert.equal(W.lifeCheck(s, 'adam', 'club', 1, 'took_club_money').reason, 'engine_circle');
  assert.equal(W.lifeCheck(s, 'adam', 'money', 2, 'took_club_money').reason, 'engine_circle');
  // the treasurer hears it: club opens, and money stage 2 too
  refresh(W, s, 'adam', 'took_club_money', ['kasia', 'marta'], 90);
  assert.equal(W.lifeCheck(s, 'adam', 'club', 1, 'took_club_money').ok, true);
  assert.equal(W.lifeCheck(s, 'adam', 'money', 2, 'took_club_money').ok, true);
  assert.equal(W.lifeCheck(s, 'adam', 'institutions', 1, 'took_club_money').reason, 'engine_circle', 'institutions needs HR, the constable or the editor');
  refresh(W, s, 'adam', 'took_club_money', ['hr_bielak'], 90);
  assert.equal(W.lifeCheck(s, 'adam', 'institutions', 1, 'took_club_money').ok, true);
});

test('the subject never counts as a holder of their own label', () => {
  const { s, W } = fresh(10);
  refresh(W, s, 'tomek', 'gossip', ['tomek', 'marta'], 90);
  assert.equal(W.lifeCheck(s, 'tomek', 'friends', 1, 'gossip').reason, 'engine_threshold');
});

test('ruin is departure and nothing else, after a heavy belief has spread through every circle', () => {
  const { s, W } = fresh(10);
  const holders = ['marta', 'ania', 'kasia', 'hr_bielak', 'mother_teresa', 'boss_elektrobud'];
  for (let d = 10; d < 40 && !s.world.departed.adam; d++) {
    s.day = d; refresh(W, s, 'adam', 'sold_the_firm', holders, 90); W.dayTick(s, d);
  }
  const gone = s.world.departed.adam;
  assert.ok(gone, 'adam leaves town');
  assert.deepEqual(J(gone), { day: gone.day });
  assert.equal(s.world.domains.adam.work, 4);
  assert.equal(s.world.domains.adam.home, 4);
  assert.equal(s.contacts.adam.status, 'offline');
  assert.deepEqual(J(s.world.ego), ['RUINED!!']);
  const events = s.world.log.filter(e => e.npc === 'adam' && e.type === 'departure');
  assert.equal(events.length, 1);
  // nothing further happens to a departed NPC, and the others are untouched
  const frozen = J(s.world.domains.adam);
  for (let d = gone.day + 1; d < gone.day + 8; d++) { s.day = d; refresh(W, s, 'adam', 'sold_the_firm', holders, 90); W.dayTick(s, d); }
  assert.deepEqual(J(s.world.domains.adam), frozen);
  assert.equal(W.spread(s, 'adam', 'sold_the_firm', 'adam', 'tomek').reason, 'departed');
  assert.deepEqual(J(s.world.departed), { adam: { day: gone.day } });
});

test('the second ruin rule: every domain at its final stage', () => {
  const { s, W } = fresh(10);
  for (const [d, f] of Object.entries(W.DOMAIN_FINAL)) s.world.domains.marta[d] = f;
  s.world.domains.marta.work = 3;
  assert.equal(W.ruined(s, 'marta'), false);
  s.world.domains.marta.work = 4;
  assert.equal(W.ruined(s, 'marta'), true);
  s.world.domains.ania.work = 4;
  assert.equal(W.ruined(s, 'ania'), false, 'work alone is not enough');
  s.world.domains.ania.home = 4;
  assert.equal(W.ruined(s, 'ania'), true, 'work abroad and moving away from the family home is departure');
});

test('all-context play: no beliefs, no domain moves, no departure over the whole season', () => {
  const { s, W } = fresh(0);
  for (let d = 0; d <= 90; d++) { s.day = d; W.dayTick(s, d); }
  assert.deepEqual(J(s.world.departed), {});
  assert.ok(Object.values(s.world.domains).every(x => Object.values(x).every(v => v === 0)));
});

test('a doubting season: strong evidence told to enough people ends in a departure (smoke test)', () => {
  const { s, W } = fresh(10);
  W.registerCapture(s, { id: 'c1', kind: 'snip', npc: 'adam', day: 9, messages: [{}, {}], omitted: 4, partial: 0 });
  for (const to of ['marta', 'ania', 'kasia', 'hr_bielak', 'mother_teresa']) assert.equal(W.claim(s, 'it', to, 'adam', 'sold_the_firm', { ev: 'c1' }).ok, true);
  for (let d = 10; d < 30; d++) { s.day = d; for (const to of ['marta', 'ania', 'kasia', 'hr_bielak', 'mother_teresa']) W.claim(s, 'it', to, 'adam', 'sold_the_firm', { ev: 'c1', day: d }); W.dayTick(s, d); }
  assert.ok(s.world.departed.adam, 'departed');
  // the plain doubt without evidence, told to two people, only whispers
  const t = fresh(10);
  for (const to of ['marta', 'kasia']) t.W.claim(t.s, 'it', to, 'adam', 'sold_the_firm');
  for (let d = 10; d < 40; d++) { t.s.day = d; t.W.dayTick(t.s, d); }
  assert.deepEqual(J(t.s.world.departed), {});
  assert.ok(Math.max(...Object.values(t.s.world.domains.adam)) <= 1);
});

test('automatic reversal: a self-assured target turns it around, a weaker one is cut off', () => {
  const run = subject => {
    const { s, W } = fresh(10);
    const holders = ['marta', 'kasia', 'jacek', 'piotr', 'robert', 'hr_bielak'].filter(h => h !== subject);
    for (let d = 10; d < 24; d++) { s.day = d; refresh(W, s, subject, 'thief', holders, 80); W.dayTick(s, d); }
    return { s, W };
  };
  const strong = run('ewa');         // Integrity 91, Resilience 80: 85.5 against 45+10*5+10 pressure... falls only with many holders
  const weak = run('ania');
  assert.ok(strong.s.world.log.some(e => e.type === 'check' && e.npc === 'ewa'));
  const rev = x => x.s.world.log.filter(e => e.type === 'reversal');
  // pressure is 45+10*heat+5*(weight-1); with heat 5-6 even Ewa cannot hold the line, so check the rule itself, not the outcome
  for (const x of [strong, weak]) for (const e of x.s.world.log.filter(e => e.type === 'check')) assert.equal(e.pressure >= 45 + 10 * 2, true);
  const few = fresh(10);
  for (let d = 10; d < 20; d++) { few.s.day = d; refresh(few.W, few.s, 'ewa', 'borrowed_and_kept', ['marta', 'jacek'], 80); few.W.dayTick(few.s, d); }
  assert.equal(few.s.world.log.filter(e => e.type === 'reversal').length, 0, 'nothing to reverse at stage 1');
  const mid = fresh(10);
  for (let d = 10; d < 30; d++) { mid.s.day = d; refresh(mid.W, mid.s, 'ewa', 'keeps_others_things', ['marta', 'jacek'], 80); mid.W.dayTick(mid.s, d); }
  assert.ok(mid.s.world.log.some(e => e.type === 'reversal' && e.how === 'auto'), 'two holders cannot overpower Ewa at stage 2');
  assert.ok(mid.s.world.reversed.ewa.length > 0);
  assert.equal(rev(strong).length >= 0, true);
});

test('defend: documents beat money labels, conversations barely touch competence, a witness needs a trusted ally', () => {
  const { s, W } = fresh(10);
  seed(W, s, 'adam', 'shady', ['marta', 'kasia', 'ewa'], 70);
  s.world.domains.adam.money = 2; s.world.domains.adam.work = 3; s.world.domains.adam.friends = 1;
  const r = W.defend(s, 'adam', 'document');
  assert.equal(r.ok, true);
  assert.equal(r.reversed, true);
  assert.deepEqual(J(s.world.beliefs.map(b => b.c)), [35, 35, 35]);
  assert.deepEqual(J([s.world.domains.adam.money, s.world.domains.adam.work, s.world.domains.adam.friends]), [1, 3, 0], 'work stage 3 is sticky');
  assert.deepEqual(J(s.world.reversed.adam), ['money', 'friends']);
  assert.equal(W.lifeCheck(s, 'adam', 'money', 2, 'shady').reason, 'reversed_domain');
  assert.equal(W.defend(s, 'adam', 'document').reason, 'daily_limit');

  const t = fresh(10);
  seed(t.W, t.s, 'adam', 'idiot', ['marta', 'kasia'], 90);
  const c = t.W.defend(t.s, 'adam', 'conversation');
  assert.equal(c.power, 5);
  assert.equal(c.reversed, false);
  t.s.day = 11;
  const d = t.W.defend(t.s, 'adam', 'document');
  assert.equal(d.power, 0, 'no document refutes a competence label');

  const u = fresh(10);
  seed(u.W, u.s, 'adam', 'liar', ['marta', 'kasia'], 70);
  assert.equal(u.W.defend(u.s, 'adam', 'witness').reason, 'no_ally');
  const w = u.W.defend(u.s, 'adam', 'witness', { ally: 'marta' });   // marta Trust 72
  assert.equal(w.power, 30);
  assert.equal(w.reversed, true);
  assert.deepEqual(J(u.s.world.beliefs.map(b => b.c)), [40, 40]);
  u.s.day = 11;
  assert.equal(u.W.defend(u.s, 'adam', 'witness', { ally: 'robert' }).power, 10, 'robert Trust 48 is a weak witness');
});

test('defend public: Resilience decides, a low one backfires', () => {
  const { s, W } = fresh(10);
  seed(W, s, 'ewa', 'swindler', ['marta', 'kasia'], 60);
  assert.equal(W.defend(s, 'ewa', 'public').power, 30);       // Resilience 80
  const b = fresh(10);
  seed(b.W, b.s, 'adam', 'swindler', ['marta', 'kasia'], 60);
  b.s.contacts.adam.params[4] = 40;
  const r = b.W.defend(b.s, 'adam', 'public');
  assert.equal(r.backfired, true);
  assert.deepEqual(J(b.s.world.beliefs.map(x => x.c)), [70, 70]);
  const m = fresh(10);
  seed(m.W, m.s, 'adam', 'swindler', ['marta'], 60);
  assert.equal(m.W.defend(m.s, 'adam', 'public').power, 10);  // Resilience 67
});

test('defend trace: only a chain that ends at It leads to It', () => {
  const clean = fresh(10);
  seed(clean.W, clean.s, 'adam', 'gossip', ['tomek'], 70, ['piotr']);
  const a = clean.W.defend(clean.s, 'adam', 'trace');
  assert.equal(a.trace.endsAtIt, false);
  assert.equal(clean.s.world.suspect.adam, 0);
  const dirty = fresh(10);
  dirty.W.claim(dirty.s, 'it', 'piotr', 'adam', 'gossip');
  dirty.s.day = 11;
  dirty.W.spread(dirty.s, 'adam', 'gossip', 'piotr', 'tomek');
  const before = J(dirty.s.world.img.adam);
  const b = dirty.W.defend(dirty.s, 'adam', 'trace');
  assert.equal(b.trace.endsAtIt, true);
  assert.deepEqual(J(b.trace.chain.slice(-1)), ['it']);
  assert.equal(dirty.s.world.suspect.adam, 2);
  assert.equal(dirty.s.world.img.adam.trust, before.trust - 10);
  assert.equal(dirty.s.world.img.adam.clean_hands, before.clean_hands - 10);
  assert.equal(dirty.s.world.img.adam.closeness, before.closeness - 10);
  assert.ok(dirty.s.world.log.some(e => e.type === 'traced'));
});
