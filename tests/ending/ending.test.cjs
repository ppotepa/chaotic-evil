'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const campaign = load({ suffix: '({state, initial, WORLD, ENDING, RECKONING, PEOPLE, MORNINGS})' });
function game(region = 'PL') {
  const g = campaign.run(sandbox());
  const s = g.initial(); s.started = true; s.day = 12; s.region = region;
  g.WORLD.ensure(s);
  return { g, s, w: s.world };
}
const CLUB = ['marta', 'robert', 'ania', 'piotr', 'kasia', 'tomek', 'ewa', 'jacek'];
// trusted, and each club member holds something It told them (a follower needs both)
const trustAll = (w, v = 80) => {
  for (const id of [...CLUB, 'adam']) w.img[id].trust = v;
  for (const id of CLUB) w.beliefs.push({ holder: id, subject: 'adam', pred: 'took_files', c: 70, via: ['it'], day: 2 });
};
const fall = w => { w.domains.adam.work = 3; w.domains.adam.friends = 2; };

test('liked is not a follower: nobody follows It before It told them anything', () => {
  const { g, s, w } = game();
  for (const id of [...CLUB, 'adam']) w.img[id].trust = 80;
  assert.equal(g.ENDING.outcome(s).followers.length, 0);
});

test('fresh game ends as the shadow', () => {
  const { g, s } = game();
  assert.equal(g.ENDING.outcome(s).id, 'cien');
  assert.equal(g.ENDING.outcome(g.initial()).id, 'cien');
});

test('prorok: Marek fell, club trusts, nobody suspects', () => {
  const { g, s, w } = game(); trustAll(w); fall(w);
  const o = g.ENDING.outcome(s);
  assert.equal(o.id, 'prorok'); assert.ok(o.marek.fell); assert.ok(o.followers.length >= 4);
  assert.ok(o.why.length >= 2 && o.why.length <= 4);
});

test('dobry_kolega: Marek fell and trusts It, the club does not follow', () => {
  const { g, s, w } = game(); trustAll(w, 45); w.img.adam.trust = 80; fall(w);
  assert.equal(g.ENDING.outcome(s).id, 'dobry_kolega');
});

test('dziel_i_rzadz: two sides, both trust It', () => {
  const { g, s, w } = game(); trustAll(w);
  g.WORLD.addBelief(s, { holder: 'marta', subject: 'robert', pred: 'shady', c: 80, via: [], day: 5 });
  g.WORLD.addBelief(s, { holder: 'ania', subject: 'robert', pred: 'shady', c: 80, via: [], day: 5 });
  g.WORLD.addBelief(s, { holder: 'piotr', subject: 'robert', pred: 'stingy', c: 80, via: [], day: 5 });
  g.WORLD.addBelief(s, { holder: 'kasia', subject: 'robert', pred: 'stingy', c: 80, via: [], day: 5 });
  const o = g.ENDING.outcome(s);
  assert.equal(o.id, 'dziel_i_rzadz');
});

test('zdemaskowany beats everything', () => {
  const { g, s, w } = game(); trustAll(w); fall(w);
  w.exposed.cap1 = ['marta'];
  const o = g.ENDING.outcome(s);
  assert.equal(o.id, 'zdemaskowany'); assert.ok(o.enemies.includes('marta'));
  const b = game(); b.w.suspect.marta = 6; b.w.suspect.ania = 7;
  assert.equal(b.g.ENDING.outcome(b.s).id, 'zdemaskowany');
});

test('departure counts as Marek falling', () => {
  const { g, s, w } = game(); trustAll(w); w.departed.adam = { day: 9 };
  const o = g.ENDING.outcome(s);
  assert.equal(o.id, 'prorok'); assert.ok(o.marek.departed);
});

test('finish is idempotent and sets over; outcome does not mutate', () => {
  const { g, s, w } = game(); trustAll(w); fall(w);
  const before = JSON.stringify(s);
  g.ENDING.outcome(s);
  assert.equal(JSON.stringify(s), before);
  const e = g.ENDING.finish(s);
  assert.equal(s.over, true); assert.equal(e.id, 'prorok');
  w.exposed.x = ['marta'];
  assert.equal(g.ENDING.finish(s).id, 'prorok');
});

test('every outcome has PL and EN title and text', () => {
  const { ENDING } = game().g;
  assert.deepEqual([...ENDING.OUTCOMES].sort(), Object.keys(ENDING.TEXT).sort());
  for (const id of ENDING.OUTCOMES) {
    const t = ENDING.TEXT[id];
    assert.ok(t.t[0] && t.t[1] && t.p[0] && t.p[1], id);
    assert.notEqual(t.t[0], t.t[1] + '!');
  }
  const { g, s } = game('US');
  const o = g.ENDING.outcome(s);
  assert.ok(o.why.every(x => x.pl && x.en) && o.traces.every(x => x.pl && x.en));
});

const ALL = ['adam', ...CLUB];
test('reckoning: each person is in exactly one category; summaries agree with followers', () => {
  const { g, s, w } = game(); trustAll(w, 80);
  w.beliefs.push({ holder: 'ania', subject: 'it', pred: 'it_boasts', c: 60, via: [], day: 3 });
  w.suspect.robert = 3; w.img.kasia.trust = 20; w.departed.jacek = { day: 8 };
  const o = g.ENDING.outcome(s), gr = o.people.groups;
  const all = Object.values(gr).flat();
  assert.deepEqual([...all].sort(), [...ALL].sort());
  assert.equal(new Set(all).size, ALL.length);
  assert.deepEqual(gr.follower, o.followers);
  assert.ok(gr.laughs.includes('ania') && !gr.follower.includes('ania'));
  assert.ok(gr.wary.includes('robert') && gr.against.includes('kasia') && gr.gone.includes('jacek'));
  assert.ok(gr.likes.includes('adam'), 'Marek likes It but never follows');
});

test('reckoning: nobody both laughs and trusts; likes is not on your side', () => {
  const { g, s, w } = game();
  for (const id of ALL) w.img[id].trust = 80;
  for (const id of ['marta', 'ania']) w.beliefs.push({ holder: id, subject: 'it', pred: 'it_boasts', c: 60, via: [], day: 3 });
  const o = g.ENDING.outcome(s);
  assert.equal(o.followers.length, 0);
  assert.ok(o.people.groups.likes.includes('piotr') && o.people.groups.laughs.includes('marta'));
  assert.ok(!o.people.groups.likes.includes('marta') && !o.followers.includes('marta'));
});

for (const region of ['PL', 'US']) {
  test(`reckoning (${region}): rendered rows never show the placeholder and match the category`, () => {
    const rows = [], actions = {};
    const doc = { addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, body: { append() {}, classList: { add() {}, remove() {} } },
      createElement: () => ({ querySelector: selector => ({ addEventListener(_type,fn) { actions[selector]=fn; }, focus() {} }), setAttribute() {}, set innerHTML(h) { rows.push(h); }, get innerHTML() { return rows.at(-1); } }) };
    const g = campaign.run(sandbox({ document: doc }));
    g.state.region = region;
    const s = g.initial(); s.started = true; s.day = 12; s.region = region; g.WORLD.ensure(s);
    const w = s.world;
    w.log.push({ type: 'claim', day: 3, from: 'it', to: 'marta', subject: 'robert', pred: 'shady', ev: null });
    w.caps.c1 = { id: 'c1', day: 3, app: 'chat', npc: 'ania', shown: 2, omitted: 1, partial: 0, owners: ['ania', 'it'] };
    w.beliefs.push({ holder: 'ania', subject: 'it', pred: 'it_boasts', c: 60, via: [], day: 3 });
    w.legend.push({ id: 'lg1', from: 'it', to: 'ania', slot: 'job', value: 'pilot', take: 'impressed' });
    let returned = 0;
    g.MORNINGS.open = () => { returned++; };
    g.RECKONING.show(Object.assign(s, { ending: g.ENDING.outcome(s) }));
    const html = rows.join('');
    const resultTable = html.indexOf('<table class="end-table">');
    const returnButton = html.indexOf('data-end="mornings-top"');
    assert.ok(returnButton >= 0 && returnButton < resultTable, 'a route back to a morning appears before the detailed report');
    assert.equal(typeof actions['[data-end="mornings-top"]'], 'function', 'the early route is wired');
    actions['[data-end="mornings-top"]']({ stopPropagation() {} });
    assert.equal(returned, 1, 'the early route returns to saved mornings');
    assert.ok(!/nietknięt|untouched/.test(html));
    const row = id =>  new RegExp(`<tr><td>${g.PEOPLE[id][region === 'PL' ? 'name' : 'en']}</td><td>([^<]*)</td><td>([^<]*)</td>`).exec(html);
    if (region === 'PL') {
      assert.match(row("marta")[1], /okłamałem ją/i);
      assert.match(row("robert")[1], /kłamałem o nim/i);
      assert.match(row('ania')[1], /zapis jej rozmowy/);
      assert.match(row('ania')[2], /śmieje się ze mnie/);
      assert.match(row('piotr')[1], /Nic mu nie zrobiłem/i);
    } else {
      assert.match(row('marta')[1], /I lied to her/);
      assert.match(row('ania')[2], /laughs at me/);
      assert.match(row('piotr')[1], /I did nothing to him/);
    }
    assert.ok(!/trusts me|ufa mi/.test(row('ania')[2]));
  });
}
