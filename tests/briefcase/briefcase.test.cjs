'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { J } = require('../world/helpers.cjs');

const campaign = load({ suffix: `
  refreshAll=save; renderApp=refreshIcons=()=>{};
  ({state, initial, WORLD, Briefcase, CATALOG_DATA, PEOPLE, seedPast})
` });
const game = () => campaign.run({ localStorage: { getItem: () => null, setItem() {} }, tutorialDid() {} });

function fresh(day = 10) {
  const g = game(), s = g.initial();
  s.started = true; s.day = day; g.WORLD.ensure(s);
  return { g, s, W: g.WORLD, B: g.Briefcase };
}
const edge = (m, from, to) => m.edges.find(e => e.from === from && e.to === to);

test('a belief between two people It never heard about is absent; one It heard is present', () => {
  const { s, W, B } = fresh();
  W.addBelief(s, { holder: 'marta', subject: 'kasia', pred: 'liar', c: 80, via: [], day: s.day });
  assert.equal(edge(B.model(s), 'marta', 'kasia'), undefined);
  assert.equal(B.model(s).items.filter(i => i.kind === 'fact').length, 0);
  B.learn(s, { holder: 'marta', subject: 'kasia', pred: 'liar', c: 75, src: 'heard', day: s.day });
  const e = edge(B.model(s), 'marta', 'kasia');
  assert.ok(e); assert.equal(e.word, 'sure');
});

test('what It told someone is known to It; the true confidence is not used', () => {
  const { s, W, B } = fresh();
  W.claim(s, 'it', 'piotr', 'tomek', 'idiot');
  const m = B.model(s), e = edge(m, 'piotr', 'tomek');
  assert.ok(e); assert.equal(e.preds[0].src, 'told'); assert.equal(e.word, 'likely');
  assert.equal(m.truth, undefined);
});

test('states: current, needs updating (age, second-hand, contradicted), orphan', () => {
  const { s, W, B } = fresh(20);
  const st = (h, sub, p) => B.model(s).items.find(i => i.id === `f:${h}|${sub}|${p}`).state;
  B.learn(s, { holder: 'ania', subject: 'adam', pred: 'liar', src: 'seen', day: 19 });
  assert.equal(st('ania', 'adam', 'liar'), 'current');
  B.learn(s, { holder: 'ewa', subject: 'adam', pred: 'liar', src: 'heard', day: 10 });
  assert.equal(st('ewa', 'adam', 'liar'), 'stale');
  B.learn(s, { holder: 'kasia', subject: 'adam', pred: 'liar', src: 'heard', hops: 2, day: 19 });
  assert.equal(st('kasia', 'adam', 'liar'), 'stale');
  B.learn(s, { holder: 'jacek', subject: 'adam', pred: 'evasive', src: 'heard', day: 18 });
  B.learn(s, { holder: 'jacek', subject: 'adam', pred: 'liar', src: 'heard', day: 19 });
  assert.equal(st('jacek', 'adam', 'evasive'), 'stale');
  assert.equal(st('jacek', 'adam', 'liar'), 'current');
  B.learn(s, { holder: 'robert', subject: 'adam', pred: 'thief', src: 'heard', day: 19, denied: true });
  assert.equal(st('robert', 'adam', 'thief'), 'stale');
  s.world.departed.ania = { day: 20 };
  assert.equal(st('ania', 'adam', 'liar'), 'orphan');
  assert.equal(B.model(s).items.find(i => i.id === 'p:ania').state, 'orphan');
});

test('hints come from It\'s copy: weak link, gossip path, untouched', () => {
  const { s, B } = fresh();
  B.learn(s, { holder: 'marta', subject: 'kasia', pred: 'took_club_money', c: 70, src: 'heard', day: s.day });
  const h = B.model(s).hints;
  assert.ok(h.some(x => x.kind === 'weak' && x.ids.join() === 'marta,kasia'));
  assert.ok(h.some(x => x.kind === 'gossip' && x.ids[0] === 'marta'));
  assert.ok(!h.some(x => x.kind === 'untouched'), 'nothing to act on is not a hint');
});

test('truth is only returned on request and marks wrong copies', () => {
  const { s, W, B } = fresh();
  W.addBelief(s, { holder: 'marta', subject: 'kasia', pred: 'liar', c: 35, via: [], day: s.day });
  B.learn(s, { holder: 'marta', subject: 'kasia', pred: 'liar', c: 85, src: 'heard', day: s.day });
  W.addBelief(s, { holder: 'ewa', subject: 'jacek', pred: 'thief', c: 80, via: [], day: s.day });
  assert.equal(B.model(s).truth, undefined);
  const t = B.model(s, { truth: true }).truth;
  assert.deepEqual(J(t.wrong), ['marta|kasia|liar']);
  assert.ok(t.edges.some(e => e.from === 'ewa' && e.to === 'jacek'));
});

test('model is deterministic and does not change the state', () => {
  const { s, W, B } = fresh();
  W.claim(s, 'it', 'piotr', 'tomek', 'idiot');
  B.learn(s, { holder: 'ewa', subject: 'jacek', pred: 'gossip', src: 'stalk', day: 9 });
  const before = JSON.stringify(s);
  const a = J(B.model(s)), b = J(B.model(s));
  assert.deepEqual(a, b);
  assert.equal(JSON.stringify(s), before);
  assert.ok(a.nodes.some(n => n.id === 'it') && a.relations.length > 0);
});

// ---- the file card (Teczka) and the English game ----
function started(region, name) {
  const g = game();
  Object.assign(g.state, g.initial(), { started: true, day: 0, region });
  if (name) g.state.playerName = name;
  const s = g.state;
  g.WORLD.ensure(s); g.seedPast(s);
  return { g, s, B: g.Briefcase };
}
const POLISH_UI = /Aktualizuj|Gdzie uderzyć|Mapa|Lista|Teczk|Kim jest|Skąd się|Czego chce|Z kim trzyma|Kiedy bywa|Jak pisze|Co na |Co o tobie|Wybierz|Najedź|Powiedziane|Zrzut|Sierota|Aktualny|Wymaga|Osoby|nie znasz/;
test('every person has a file with at least five filled fields at minute zero', () => {
  const { g, s, B } = started('PL');
  for (const id of Object.keys(g.PEOPLE)) {
    const f = B.fileFields(s, id);
    assert.ok(f.length >= 5, id + ' has ' + f.length + ' fields');
    for (const k of ['who', 'knows', 'want', 'circle', 'when', 'style', 'holds', 'image']) assert.ok(f.some(x => x.k === k && x.lines.join('').trim()), id + ' lacks ' + k);
    const text = f.map(x => x.lines.join(' ')).join(' ');
    assert.doesNotMatch(text.replace(/\d{1,2}:\d{2}/g, '').replace(/\d+ lat|age \d+/g, ''), /\d{2,3}/, id + ' shows a raw number');
  }
  assert.match(B.fileFields(s, 'adam').find(x => x.k === 'holds').lines.join(' '), /Na razie nic/);
});

test('captures and planted beliefs fill "co na niego masz"; the count and its label are true', () => {
  const { g, s, B } = started('PL');
  g.WORLD.claim(s, 'it', 'piotr', 'tomek', 'idiot');
  s.world.caps.c1 = { id: 'c1', day: 0, npc: 'tomek', owners: ['it', 'tomek'], shown: 2, omitted: 0 };
  const holds = B.fileFields(s, 'tomek').find(x => x.k === 'holds').lines.join(' ');
  assert.match(holds, /Zrzuty rozmów: 1/); assert.match(holds, /niezbyt lotny \(Piotr\)/);
  assert.match(B.countText(B.model(s)), /^Teczki: 9 · zrzuty: 1$/);
});

test('the player is shown by name and his file is the legend, starting from the boast', () => {
  const { g, s, B } = started('PL', 'Wojtek');
  const f = B.fileFields(s, 'it');
  assert.equal(f.find(x => x.k === 'who').lines[0], 'Wojtek');
  assert.match(f.find(x => x.k === 'legend').lines[0], /korpo IT/);
  
  const html = B.html();
  assert.match(html, />Wojtek</); assert.doesNotMatch(html, />It</);
});

test('the English game is fully English and shows the Polish names', () => {
  const { g, s, B } = started('US');
  g.WORLD.claim(s, 'it', 'piotr', 'tomek', 'idiot');
  B.ui.view = 'map'; B.ui.sel = 'ewa';
  for (const view of ['map', 'list']) {
    B.ui.view = view;
    const text = B.html().replace(/<[^>]+>/g, ' ');
    assert.doesNotMatch(text, POLISH_UI, view + ': ' + (POLISH_UI.exec(text) || [])[0]);
    assert.doesNotMatch(text, /\b(Eve|Kate|Mark|Martha|Peter|Tom|Anna|Jack)\b/);
  }
  assert.match(B.html(), /Ewa/); assert.match(B.html(), /Where they are|File: Ewa|File/);
  for (const id of Object.keys(g.PEOPLE)) {
    const text = B.fileFields(s, id).map(x => x.label + ' ' + x.lines.join(' ')).join(' ');
    assert.doesNotMatch(text, /Skąd|Czego|Kim jest|Kiedy|Jak pisze|\bz tobą\b|\bnie chce\b|Na razie nic/, id);
    assert.doesNotMatch(text.replace(/“[^”]*”/g, ''), /\bit\b/, id + ' still says "it" for the player: ' + text);
  }
});

test('"Gdzie uderzyć" appears only when there is something to act on; no "Aktualizuj wszystko"', () => {
  const { s, B } = started('PL');
  B.ui.sel = null; B.ui.view = 'map';
  const empty = B.html();
  assert.doesNotMatch(empty, /Gdzie uderzyć/); assert.doesNotMatch(empty, /Aktualizuj/); assert.doesNotMatch(empty, /nie znasz/);
  B.learn(s, { holder: 'marta', subject: 'kasia', pred: 'took_club_money', c: 70, src: 'heard', day: 0 });
  assert.match(B.html(), /Gdzie uderzyć/);
});

test('the window html renders map and list with words, not numbers', () => {
  const g = game();
  g.state.started = true; g.state.day = 12;
  g.WORLD.claim(g.state, 'it', 'piotr', 'tomek', 'idiot');
  const map = g.Briefcase.html();
  assert.match(map, /<svg/); assert.match(map, /niezbyt lotny/); assert.doesNotMatch(map, /Aktualizuj wszystko/); assert.doesNotMatch(map, /nie znasz/);
  assert.doesNotMatch(map, /Pokaż prawdę/);
  g.Briefcase.ui.view = 'list';
  const list = g.Briefcase.html();
  assert.match(list, /<th>Stan<\/th>/); assert.match(list, /Powiedziane przez ciebie/); assert.doesNotMatch(list, /\b55\b/);
});
