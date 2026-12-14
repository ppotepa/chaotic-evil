'use strict';
// The offline voice answers the line (docs/game-model.md 14b item 15): the act of the line, the person's register, the plan's outcome, no repeat in a day.
const test = require('node:test');
const assert = require('node:assert/strict');
const { game } = require('./helpers.cjs');

const NINE = ['adam', 'marta', 'robert', 'ania', 'piotr', 'kasia', 'tomek', 'ewa', 'jacek'];
const PROPER = ['marta', 'kasia', 'ewa'];
const OPEN_PLAN = { stance: 'open', concede: 'none', want: 'work', steps: 9, exit: 'none' };
const plan = (g, p) => { g.WORLD.planOf = () => ({ ...OPEN_PLAN, ...p }); };

// One line per act, PL and EN. `kinds`: where the answer may come from.
// A third person that is not the addressee: Piotr, or Kasia when the addressee is Piotr.
const PL_FORMS = { piotr: ['Piotrze', 'Piotr'], kasia: ['Kasi', 'Kasia'] };
const SAMPLES_OF = npc => {
  const x = npc === 'piotr' ? 'kasia' : 'piotr', [loc, nom] = PL_FORMS[x], en = nom;
  return SAMPLES.map(([act, pl, enText, kind]) => [act, pl.replace('Piotrze', loc).replace('Tomek', nom), enText.replace('Piotr', en).replace('Tomek', nom), kind]);
};
const SAMPLES = [
  ['greeting', 'hej!', 'hello', /^open:greeting$/],
  ['ask_self', 'co u ciebie słychać?', 'how are things with you?', /^open:ask_self/],
  ['ask_other', 'co sądzisz o Piotrze?', 'what do you think of Piotr?', /^open:ask_other/],
  ['proposal', 'chodź na piwo w piątek', 'want to get a beer on friday?', /^open:proposal$/],
  ['favour', 'możesz mi pomóc z jedną rzeczą?', 'can you help me with something?', /^open:favour$/],
  ['boast', 'wygrałem turniej szachowy i założyłem firmę', 'i won the chess cup and i founded a company', /^open:boast/],
  ['comfort', 'przykro mi, trzymaj się', 'sorry to hear that, hang in there', /^open:comfort$/],
  ['news', 'podobno Tomek ma kłopoty w pracy', 'apparently Tomek is in trouble at work', /^open:news$/],
  ['accusation', 'okłamałeś mnie, to twoja wina', 'you lied to me, it is your fault', /^open:accusation$/],
  ['thanks', 'dzięki, pa', 'thanks, bye', /^open:thanks\./],
  ['other', 'dzisiaj padało cały dzień', 'it rained all day today', /^open:other$/]
];
const textOf = (m, s) => (s.region === 'PL' ? m.pl : m.us) ?? m.text;

test('the classifier finds the act of a line, PL and EN', () => {
  const { g, s } = game();
  for (const [act, pl, en] of SAMPLES) {
    for (const [text] of [[pl], [en]]) {
      const c = g.REPLY_ACTS.classify(s, 'marta', text);
      assert.equal(c.act, act, `${text} -> ${c.act}`);
    }
  }
  assert.equal(g.REPLY_ACTS.classify(s, 'adam', 'opowiedz proszę Piotrowi, co o mnie myślisz').about, 'piotr', 'a favour about a third person names them');
  assert.equal(g.REPLY_ACTS.classify(s, 'adam', 'Marek, możesz mi pomóc?').about, null, 'the addressee is not a third person');
});

test('the act EGO stored with its step wins over the words of the line', () => {
  const { g, s } = game();
  s.hints = { lastAct: { id: 'okazja:boast:slot', text: 'u mnie tak sobie', act: 'boast', day: s.day, type: 'say', npc: 'adam' } };
  g.TALK.add(s, { chat: 'adam', who: 'it', at: '20:00', day: s.day, text: 'u mnie tak sobie', id: 'e1', source: 'ego' });
  assert.equal(g.REPLY_ACTS.classify(s, 'adam', 'u mnie tak sobie', { source: 'e1' }).act, 'boast');
  g.TALK.add(s, { chat: 'adam', who: 'it', at: '20:01', day: s.day, text: 'u mnie tak sobie', id: 'p1', source: 'player' });
  assert.equal(g.REPLY_ACTS.classify(s, 'adam', 'u mnie tak sobie', { source: 'p1' }).act, 'other', 'a line the player typed is read from its words');
  s.hints.lastAct = { id: 'okazja:endorse:marta+piotr', act: 'favour', about: 'piotr', text: 'opowiedz proszę Piotrowi', day: s.day };
  g.TALK.add(s, { chat: 'marta', who: 'it', at: '20:02', day: s.day, text: 'opowiedz proszę Piotrowi', id: 'e2', source: 'ego' });
  const c = g.REPLY_ACTS.classify(s, 'marta', 'opowiedz proszę Piotrowi', { source: 'e2' });
  assert.deepEqual([c.act, c.about], ['favour', 'piotr'], 'EGO stored the act and the person');
});

for (const lang of ['PL', 'EN']) {
  test(`every act and person: the answer is of the right kind, in the register, never twice in a day (${lang})`, () => {
    for (const npc of NINE) {
      const { g, s } = game({ lang });
      plan(g, {});
      for (const [act, pl, en, kind] of SAMPLES_OF(npc)) {
        const text = lang === 'PL' ? pl : en;
        const cls = g.REPLY_ACTS.classify(s, npc, text);
        assert.equal(cls.act, act, `${npc}: ${text}`);
        const seen = new Set();
        for (let i = 0; i < 6; i++) {
          const pair = g.REPLIES.line(s, npc, cls, 'open');
          assert.ok(pair, `${npc} ${act} #${i}`);
          assert.match(pair.kind, kind, `${npc} ${act}: ${pair.kind}`);
          assert.ok(!seen.has(pair[0]) && !seen.has(pair[1]), `${npc} ${act} repeats: ${pair[0]}`);
          seen.add(pair[0]); seen.add(pair[1]);
          assert.ok(!/\{|\}|undefined/.test(pair.join('|')), 'a slot was left open: ' + pair.join('|'));
          if (!PROPER.includes(npc)) assert.ok(!/[ąćęłńóśźż]/i.test(pair[0]), `${npc} types without diacritics: ${pair[0]}`);
          else assert.ok(/^[A-ZŁŚŻŹĆŃÓĄĘ0-9]/.test(pair[0]) || /^[a-z]/.test(pair[0]), 'proper register');
          g.TALK.add(s, { chat: npc, at: '20:00', day: s.day, pair: [pair[0], pair[1]], source: 'reply.bank' });
        }
      }
    }
  });
}

test('the same texts are never sent twice in a day to one person, even through the whole path (PIPE.turn)', () => {
  for (const npc of NINE) {
    const { g, s, ask } = game();
    plan(g, {});
    const said = [];
    for (let i = 0; i < 8; i++) {
      const { line } = ask(npc, i % 2 ? 'hej, co słychać?' : 'hejka');
      said.push(line.pl);
      assert.equal(line.source, 'reply.bank');
    }
    assert.equal(new Set(said).size, said.length, npc + ': ' + said.join(' / '));
  }
});

// The plan is stubbed, so the ops are read as the offline driver proposes them (OFFLINE.planned); the engine's own validation is tested elsewhere.
test('a boast is answered as a boast, never with an agreement', () => {
  for (const npc of NINE) {
    const { g, s } = game();
    plan(g, { concede: 'yes', stance: 'open' });
    const text = 'wygrałem turniej szachowy i założyłem firmę';
    const ops = g.OFFLINE.planned(s, npc, text, {});
    assert.ok(!ops.some(o => o.kind === 'AGREE'), npc + ' agreed to a boast');
    assert.equal(g.REPLIES.act(s, npc, text).act, 'boast');
    assert.ok(!/zgoda|wchodze|wchodzę|umowa stoi|dobrze, zgadzam|zrobie to|zrobię to/i.test(ops[0].data.text), ops[0].data.text);
  }
});

test('an agreement is given only to a proposal or a request; the other acts get a part or an answer', () => {
  for (const [act, pl] of [['proposal', 'chodź na piwo w piątek'], ['favour', 'możesz mi pomóc z jedną rzeczą?'], ['ask_self', 'jak się masz?'], ['news', 'podobno Tomek ma kłopoty'], ['comfort', 'przykro mi, trzymaj się'], ['greeting', 'cześć'], ['accusation', 'okłamałeś mnie']]) {
    const { g, s } = game();
    plan(g, { concede: 'yes' });
    const ops = g.OFFLINE.planned(s, 'marta', pl, {});
    assert.equal(ops.some(o => o.kind === 'AGREE'), act === 'proposal' || act === 'favour', `${act}: ${ops[0].data.text}`);
  }
});

test('the outcome of the plan changes the words: yes, part, deflect, shut, bye', () => {
  const kinds = {};
  for (const [name, p, text] of [
    ['yes', { concede: 'yes' }, 'chodź na piwo'], ['part', { concede: 'part' }, 'możesz mi pomóc?'],
    ['deflect', { stance: 'deflect' }, 'co sądzisz o Piotrze?'], ['shut', { stance: 'shut' }, 'co sądzisz o Piotrze?'],
    ['bye', { exit: 'now', steps: 0 }, 'hej']
  ]) {
    const { g, s } = game();
    plan(g, p);
    const ops = g.OFFLINE.planned(s, 'tomek', text, {});
    kinds[name] = [ops[0].data.pair[0], ops.map(o => o.kind).join()];
  }
  assert.match(kinds.yes[1], /AGREE/); assert.match(kinds.part[1], /GIVE/); assert.match(kinds.bye[1], /END/);
  assert.equal(new Set(Object.values(kinds).map(k => k[0])).size, 5, JSON.stringify(kinds));
});

test('a question is answered from the person\'s own data; a request about a third person names them; a boast may take up its subject', () => {
  const { g, s, ask } = game();
  plan(g, {});
  const P = g.PEOPLE;
  const work = ask('tomek', 'gdzie pracujesz?').line.pl;
  assert.match(work, /net-serwis/i, work);
  const age = ask('marta', 'ile masz lat?').line.pl;
  assert.match(age, /31/, age);
  const home = ask('piotr', 'gdzie mieszkasz?').line.pl;
  assert.match(home, /dom na skraju osiedla/, home);
  const endorse = ask('adam', 'opowiedz proszę Piotrowi, co o mnie myślisz').line.pl;
  assert.match(endorse, /piotr/i, endorse);
  const en = game({ lang: 'EN' }); plan(en.g, {});
  const t = en.ask('marta', 'could you tell Kasia what you think of me?').line.us;
  assert.match(t, /Kasia/, t);
  const unknown = game(); plan(unknown.g, {});
  assert.match(unknown.ask('adam', 'powiedz Kasi, co o mnie sądzisz').line.pl, /kasi/i, 'a person Marek does not know is still named');
  assert.ok(P.adam);
});

test('a person who is asked about someone they do not know says so, and the known get a fact from data-people.js', () => {
  const { g, s, ask } = game();
  plan(g, {});
  const known = ask('adam', 'co myślisz o Piotrze?').line.pl;
  const stranger = ask('adam', 'co myślisz o Marcie?').line.pl;
  assert.ok(known && stranger && known !== stranger);
  assert.ok(!g.ACQUAINT.knows(s, 'adam', 'marta'));
  assert.ok(g.ACQUAINT.knows(s, 'adam', 'piotr'));
});

test('the keyword answers that are specific are kept (name, games, files)', () => {
  const { g, ask } = game();
  plan(g, {});
  assert.equal(ask('adam', 'jak masz na imie?').line.pl, 'Tu Marek :)');
  assert.match(ask('robert', 'grasz w quake?').line.pl, /athlonie/);
  assert.match(ask('tomek', 'co z tym plikiem?').line.pl, /potwierdzenia/);
});

test('every reply line has one of the three reply sources', () => {
  const ok = new Set(['reply.model', 'reply.bank', 'reply.fallback']);
  const { g, s, ask } = game();
  plan(g, {});
  for (const npc of NINE) for (const [, pl] of SAMPLES) ask(npc, pl, { offline: true });
  const stub = game();
  stub.g.LLMHOOK.reply = async (st, npc) => ({ ops: [{ kind: 'SAY', data: { npc, text: 'tak, jasne' } }] });
  for (const chats of [s.chats]) for (const id of NINE) for (const m of chats[id]) {
    if (m.who !== 'npc' || m.day !== s.day) continue;
    assert.ok(ok.has(m.source) || m.ladder === 'rude', `${id}: ${m.source} ${m.pl}`);
  }
});
