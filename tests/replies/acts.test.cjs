'use strict';
// The acts of a line and what a person says to each (docs/game-model.md 14b item 15, stage 5 part Y): every outcome of every act is in the table of that act,
// a reply takes up the subject of a boast as a noun phrase and never the player's clause, the women's and the men's tables keep their grammatical gender.
const test = require('node:test');
const assert = require('node:assert/strict');
const { game } = require('./helpers.cjs');

const NINE = ['adam', 'marta', 'robert', 'ania', 'piotr', 'kasia', 'tomek', 'ewa', 'jacek'];
const WOMEN = ['marta', 'ania', 'kasia', 'ewa'];
const MEN = NINE.filter(id => !WOMEN.includes(id));
const ACTS = ['greeting', 'ask_self', 'ask_other', 'proposal', 'offer', 'answer', 'favour', 'boast', 'comfort', 'news', 'accusation', 'thanks', 'other'];
const OPEN_PLAN = { stance: 'open', concede: 'none', want: 'work', steps: 9, exit: 'none' };
const TOPIC = ['koncerty w dużych salach', 'gigs in big halls'];
const clsOf = (act, npc) => ({
  act, sub: act === 'ask_self' ? 'other' : act === 'thanks' ? 'thanks' : null,
  about: ['favour', 'news', 'ask_other', 'offer'].includes(act) ? (npc === 'piotr' ? 'kasia' : 'piotr') : null,
  value: null, topic: act === 'boast' ? TOPIC : null, via: 'text'
});
const TABLE = { ask_self: 'Q', ask_other: 'Q', proposal: 'P', favour: 'P' };
const expected = (act, outcome) => {
  const key = TABLE[act] || act;
  if (outcome === 'open') return new RegExp('^open:' + (act === 'favour' ? '(favour|ask_other)' : act === 'boast' ? 'boast\\.value' : act === 'thanks' ? 'thanks\\.thanks' : act));
  if (outcome === 'yes') return /^yes:(proposal|favour|offer)/;
  if (outcome === 'part') return new RegExp('^part:(' + (['Q', 'P', 'offer'].includes(key) ? key : 'react') + ')$');
  return new RegExp('^' + outcome + ':' + key + '$');
};

for (const lang of ['PL', 'EN']) {
  test(`every act, outcome and person: the reply is in the table of that act (${lang})`, () => {
    for (const npc of NINE) {
      for (const act of ACTS) {
        for (const outcome of ['open', 'yes', 'part', 'deflect', 'shut']) {
          if (outcome === 'yes' && !['proposal', 'favour', 'offer'].includes(act)) continue;
          if (outcome === 'part' && ['ask_other', 'favour', 'news'].includes(act)) continue;   // a named person is answered by their own table, whatever the plan gives away (REPLIES.line, 'answered')
          const { g, s } = game({ lang });
          g.WORLD.planOf = () => OPEN_PLAN;
          const cls = clsOf(act, npc), pair = g.REPLIES.line(s, npc, cls, outcome);
          assert.ok(pair, `${npc} ${act} ${outcome}`);
          assert.match(pair.kind, expected(act, outcome), `${npc} ${act} ${outcome}: ${pair.join(' | ')}`);
          if (pair.kind !== 'part:react') {
            const all = g.REPLIES.variants(s, npc, cls.about);
            const label = pair.kind.replace(/^(open|yes|part|deflect|shut):.*/, '$1');
            assert.ok(all.some(v => v.pair[0] === pair[0] && v.pair[1] === pair[1] && v.label.startsWith(label + ':')), `${npc} ${act} ${outcome}: not in a table: ${pair.join(' | ')}`);
          }
        }
      }
    }
  });
}

test('the new acts are found from the words and from the step EGO stored', () => {
  const { g, s } = game();
  const c = g.REPLY_ACTS.classify(s, 'adam', 'Robert z warsztatu przy rynku szuka kogoś do napraw. napisz do niego jutro, powołaj się na mnie');
  assert.deepEqual([c.act, c.about], ['offer', 'robert']);
  assert.equal(g.REPLY_ACTS.classify(s, 'tomek', 'mam dla ciebie trop: warsztat Roberta przy rynku').act, 'offer');
  s.chats.robert.push({ who: 'npc', at: '19:50', day: s.day, pl: 'a ty, skąd masz tę datę?', us: 'and where did you get that date?', id: 'q1', source: 'week', seenAt: { day: s.day, minute: 1190 } });
  s.chats.robert.push({ who: 'it', at: '20:00', day: s.day, text: 'słyszałem to na mieście, nie pamiętam od kogo', id: 'a1', source: 'player' });
  assert.equal(g.REPLY_ACTS.classify(s, 'robert', 'słyszałem to na mieście, nie pamiętam od kogo', { source: 'a1' }).act, 'answer', 'a line that follows a question and does not ask back answers it');
  s.chats.robert.push({ who: 'it', at: '20:01', day: s.day, text: 'hej', id: 'a2', source: 'ego' });
  s.hints = { lastAct: { id: 'okazja:answer:robert:q1', text: 'hej', act: 'answer', day: s.day, type: 'say', npc: 'robert' } };
  assert.equal(g.REPLY_ACTS.classify(s, 'robert', 'hej', { source: 'a2' }).act, 'answer', 'EGO stores the act of its step');
});

test('Marek is offered a contact at Robert: the reply takes it or turns it down and names the contact, never "not my place"', () => {
  for (const [name, plan, want] of [['open', {}, /open:offer/], ['yes', { concede: 'yes' }, /AGREE/], ['deflect', { stance: 'deflect' }, /deflect:offer/], ['shut', { stance: 'shut' }, /shut:offer/]]) {
    const { g, s } = game();
    g.WORLD.planOf = () => ({ ...OPEN_PLAN, ...plan });
    const text = 'Robert z warsztatu przy rynku szuka kogoś do napraw. napisz do niego jutro, powołaj się na mnie';
    const ops = g.OFFLINE.planned(s, 'adam', text, {});
    const say = ops[0].data.text || ops[0].data.pair[0];
    assert.doesNotMatch(say, /wtracac|wypada/, name + ': ' + say);
    assert.match(name === 'yes' ? ops.map(o => o.kind).join() : g.REPLIES.line(s, 'adam', g.REPLY_ACTS.classify(s, 'adam', text), name).kind, want);
  }
  const { g, s } = game();
  const yes = g.REPLIES.variants(s, 'adam', 'robert').filter(v => v.label === 'yes:offer').map(v => v.pair[0]);
  assert.ok(yes.length >= 3 && yes.filter(t => /robert/i.test(t)).length >= 3, 'the contact is named: ' + yes.join(' / '));
});

// The player's clause is never echoed: a reply takes up the subject (a noun phrase) of an EGO boast, never its verb in the first person.
test('a reply to a boast never repeats the first-person clause of the line', () => {
  for (const lang of ['PL', 'EN']) {
    for (const outcome of ['open', 'part', 'deflect', 'shut']) {
      const { g, s } = game({ lang });
      const PITCH = g.EGO.T.PITCH;
      for (const npc of Object.keys(PITCH)) for (const p of PITCH[npc]) {
        assert.ok(Array.isArray(p.topic) && p.topic[0] && p.topic[1], `${npc} ${p.slot} has a topic`);
        const text = lang === 'PL' ? p.act[0] : p.act[1], id = 'b' + npc + p.slot + outcome + lang;
        g.WORLD.planOf = () => OPEN_PLAN;
        s.chats[npc].push({ who: 'it', at: '20:00', day: s.day, text, id, source: 'ego' });
        s.hints = { lastAct: { id: 'okazja:boast:' + npc, text, act: 'boast', topic: p.topic, day: s.day, type: 'say', npc } };
        const cls = g.REPLY_ACTS.classify(s, npc, text, { source: id });
        assert.equal(cls.act, 'boast');
        assert.deepEqual(cls.topic, p.topic);
        const pair = g.REPLIES.line(s, npc, cls, outcome);
        const reply = (lang === 'PL' ? pair[0] : pair[1]).replace(new RegExp(p.topic[lang === 'PL' ? 0 : 1], 'i'), '').replace(/^[?,.! ]+/, '');   // the topic is allowed to share words with the line
        const words = text.toLowerCase().replace(/[^\p{L}\s]/gu, '').split(/\s+/);
        const verbs = words.filter(w => lang === 'PL' ? /(?:łem|lem|łam|lam)$/.test(w) && w.length > 4 : /^(played|went|travelled|raced|organised|lived|worked)$/.test(w));
        for (const v of verbs) assert.ok(!reply.toLowerCase().split(/[^\p{L}]+/u).includes(v), `${npc} ${p.slot} ${outcome}: "${reply}" repeats "${v}"`);
        for (let i = 0; i + 3 <= words.length; i++) assert.ok(!reply.toLowerCase().replace(/[^\p{L}\s]/gu, '').includes(words.slice(i, i + 3).join(' ')), `${npc} ${outcome}: "${reply}" repeats a clause`);
      }
    }
  }
});

test('a typed boast is not echoed either: a proper noun at most, else no subject', () => {
  const { g, s } = game();
  g.WORLD.planOf = () => OPEN_PLAN;
  for (const [text, ok] of [['grałem kiedyś koncerty w dużych salach, z orkiestrą', false], ['byłem w Warszawie, wygrałem turniej', true]]) {
    s.chats.ewa.push({ who: 'it', at: '20:00', day: s.day, text, id: 't' + text.length, source: 'player' });
    const cls = g.REPLY_ACTS.classify(s, 'ewa', text, { source: 't' + text.length });
    const S = g.REPLIES.slotsOf(s, 'ewa', cls);
    assert.ok(!S.v || /^[A-ZŁŚŻŹĆ]\p{L}+$/u.test(S.v[0]), 'only a proper noun: ' + (S.v && S.v[0]));
    const r = g.REPLIES.line(s, 'ewa', cls, 'open');
    assert.ok(!/łem|grałem|byłem|wygrałem/.test(r[0]), r[0]);
    assert.equal(!!ok, ok);
  }
});

const MASC1 = /\b\p{L}+(?:łem|lem|łbym|lbym)\b/u, FEM1 = /\b\p{L}+(?:łam|lam|łabym|labym)\b/u, FEM2 = /\b\p{L}+(?:łaś|ilas|alas|elas|ulas|olas|łabyś|labys)\b/u;
const OK_WORDS = new Set(['problem', 'problemem', 'model', 'modelem']);
const bad = (re, t) => { const m = re.exec(t); return m && !OK_WORDS.has(m[0].toLowerCase()) ? m[0] : null; };

test('the women never speak of themselves in the masculine, the men never in the feminine, nobody calls Artur by a feminine form', () => {
  const { g, s } = game();
  for (const id of NINE) {
    for (const v of g.REPLIES.variants(s, id)) {
      const t = v.pair[0];
      if (WOMEN.includes(id)) assert.equal(bad(MASC1, t), null, `${id} ${v.label}: ${t}`);
      if (MEN.includes(id)) assert.equal(bad(FEM1, t), null, `${id} ${v.label}: ${t}`);
      assert.equal(bad(FEM2, t), null, `${id} ${v.label} calls Artur "she": ${t}`);
    }
  }
  const T = g.EGO.T;
  const lines = [...Object.values(T.ASKS).flat(), ...T.COMFORTS, ...T.EVES, ...T.HELPS, ...T.EXITS, ...T.HEARDS, ...T.CHECKS, ...T.REMINDS, ...T.BRIDGES.flatMap(b => [b.say, ...b.alts]),
    ...Object.values(T.PITCH).flat().map(p => p.act), ...Object.values(T.ANSWERS).flatMap(a => a.say), ...T.endorseLines('Piotrowi', 'Piotr')];
  for (const [pl] of lines) {
    assert.equal(bad(FEM1, pl), null, 'Artur is a man: ' + pl);
    assert.equal(bad(/\b\p{L}+(?:łabym)\b/u, pl), null, 'Artur is a man: ' + pl);
  }
});
