'use strict';
// EGO's lines for the player do not repeat: the choice among a group's variants avoids what the person was told and what anyone was told today;
// every group has at least six variants in both languages, none longer than 120 characters.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');
const loader = load({ suffix: `({get state(){return state}, WORLD, CLOCK, EGO})` });

function game() {
  const g = loader.run(sandbox()), s = g.state;
  s.started = true; s.region = 'PL'; g.WORLD.ensure(s).seed = 'variety'; g.CLOCK.start(s);
  return { g, s };
}
const GROUPS = ['smalltalk', 'invite', 'opinion', 'marek', 'talk', 'other'];

test('every say group has at least six variants in both languages, none over 120 characters', () => {
  const { g } = game();
  for (const k of GROUPS) {
    const vs = g.EGO.T.ANSWERS[k].say;
    assert.ok(vs.length >= 6, `${k}: ${vs.length} variants`);
    for (const [pl, en] of vs) {
      assert.ok(pl && en, `${k}: both languages`);
      assert.ok(pl.length <= 120 && en.length <= 120, `${k}: too long: ${pl}`);
    }
    assert.equal(new Set(vs.map(v => v[0])).size, vs.length, `${k}: duplicates`);
  }
});

test('six uses of one group to two people: no repeat to a person, none repeated on one day', () => {
  for (const k of GROUPS) {
    const { g, s } = game();
    const vs = g.EGO.T.ANSWERS[k].say, sent = { ewa: [], marta: [] };
    for (let n = 0; n < 6; n++) {
      s.day = 1 + Math.floor(n / 2);
      for (const to of ['ewa', 'marta']) {
        const c = { id: 'okazja:answer:' + to + ':q' + n, who: to, act: { to, pl: vs[0][0], en: vs[0][1], alts: vs, subject: 'answer:q' + n, kind: k } };
        const a = g.EGO.rules.fresh(s, g.EGO.S.defaultAct(c, s));
        assert.ok(a, `${k}: a line for ${to} at use ${n}`);
        (s.chats[to] ??= []).push({ who: 'it', text: a.pl, day: s.day, minute: 900 });
        sent[to].push(a.pl);
        const today = (s.chats.ewa || []).concat(s.chats.marta || []).filter(m => m.day === s.day && m.text === a.pl);
        assert.equal(today.length, 1, `${k}: day ${s.day} repeats "${a.pl}"`);
      }
    }
    for (const to of Object.keys(sent)) assert.equal(new Set(sent[to]).size, 6, `${k}: ${to} was told a line twice`);
  }
});
