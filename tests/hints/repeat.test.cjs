'use strict';
// Hints do not repeat themselves (stage 5 part Y): a text is shown at most twice a day, a line of the clock never two days in a row, and the sentence on how a
// line landed has at least four variants per outcome and names what landed.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');
const loader = load({ suffix: `({get state(){return state}, WORLD, HINTS, CLOCK, EGO})` });

function game({ day = 3, minute = 20 * 60 } = {}) {
  const g = loader.run(sandbox()), s = g.state;
  s.started = true; s.region = 'PL'; g.WORLD.ensure(s).seed = 'repeat'; g.CLOCK.start(s);
  s.day = day; s.minute = minute;
  for (const list of Object.values(s.chats)) for (const m of list) if (m.seenAt === null) m.seenAt = { day: s.day, minute: s.minute };
  s.hints = { once: { 'outlook:no_win': 1, 'outlook:lost': 1 } };
  return { g, s };
}

const OUTCOMES = {
  ended: s => s.world.log.push({ type: 'end', npc: 'robert', day: s.day }),
  suspicion: s => s.world.log.push({ type: 'alarm', npc: 'robert', day: s.day }),
  bought: s => s.world.log.push({ type: 'agree', npc: 'robert', day: s.day }),
  pushed: s => { s.world.img.robert.trust = 30; },
  nothing: () => {}
};

test('the sentence on how a line landed: at least four variants per outcome, each names what landed', () => {
  const WHAT = ['turnieje LAN', 'LAN tournaments'];
  for (const [name, set] of Object.entries(OUTCOMES)) {
    const texts = new Set();
    for (const id of ['robert', 'marta', 'ania', 'tomek', 'kasia', 'piotr', 'jacek']) for (let day = 0; day < 7; day++) {
      const { g, s } = game({ day });
      s.world.img ??= {}; s.world.img.robert ??= { trust: 50 }; s.world.img[id] ??= { trust: 50 };
      s.world.log = s.world.log || [];
      const w = { n: 1, log: 0, trust: 50, what: WHAT };
      const ev = { ended: 'end', suspicion: 'alarm', bought: 'agree' }[name];
      if (ev) s.world.log.push({ type: ev, npc: id, day });
      if (name === 'pushed') s.world.img[id].trust = 40;
      const h = g.EGO.O.judge(s, id, w);
      assert.ok(h.pl.toLowerCase().includes(WHAT[0].toLowerCase()), `${name}: names what landed: ${h.pl}`);
      assert.ok(h.en.toLowerCase().includes(WHAT[1].toLowerCase()), `${name}: ${h.en}`);
      texts.add(h.pl.replace(/Robert|Marta|Ania|Tomek|Kasia|Piotr|Jacek|Roberta|Marty|Ani|Tomka|Kasi|Piotra|Jacka|Robertem|Martą|Anią|Tomkiem|Kasią|Piotrem|Jackiem|Chłód od \S+/g, 'X').replace(/(?:ł|l)(?:a)?\b/g, ''));
    }
    assert.ok(texts.size >= 4, `${name}: ${texts.size} variants`);
  }
});

test('the day\'s advice is not the same sentence two days in a row (Marek is down all week)', () => {
  const { g, s } = game();
  s.world.departed = { adam: { day: 1 } };
  const seen = [];
  for (let d = 1; d <= 5; d++) { s.day = d; seen.push(g.EGO.O.adviceLine(s, d).pl); }
  for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i], seen[i - 1], 'day ' + (i + 1) + ' repeats day ' + i);
  assert.ok(new Set(seen).size >= 3, seen.join(' / '));
});

test('a text is shown at most twice a day, and a line of the clock never on two days in a row', () => {
  const { g, s } = game({ day: 6, minute: 21 * 60 });
  const h = g.HINTS.next(s, {});
  assert.ok(h, 'an offer');
  s.hints.log = [{ day: 6, minute: 1000, kind: h.kind, pl: h.pl, en: h.en }, { day: 6, minute: 1100, kind: h.kind, pl: h.pl, en: h.en }];
  const h2 = g.HINTS.next(s, {});
  assert.ok(!h2 || h2.pl !== h.pl, 'twice today is enough');
  s.hints.log = [];
  const c = g.EGO.rules.candidates(s, {}).find(x => x.kind === 'zegar');
  assert.ok(c, 'a line of the clock is on offer');
  { s.hints.log = [{ day: 5, minute: 1100, kind: 'zegar', pl: c.pl, en: c.en }]; const n = g.HINTS.next(s, {}); assert.ok(!n || n.pl !== c.pl, 'not the same clock line as yesterday'); }
});
