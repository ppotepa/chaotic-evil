'use strict';
// @PEOPLE (docs/game-model.md 14b item 16): the model knows the first names of the people this person knows, and how; for a favour about a third
// person, one fact about them. The names are on the validator's whitelist.
const test = require('node:test');
const assert = require('node:assert/strict');
const { game } = require('./helpers.cjs');

const NINE = ['adam', 'marta', 'robert', 'ania', 'piotr', 'kasia', 'tomek', 'ewa', 'jacek'];
const HOW = new Set(['coworker', 'club', 'neighbour', 'family', 'forum', 'shop', 'parish', 'friend']);
const peopleLine = text => text.split('\n').find(l => l.startsWith('@PEOPLE ')) || null;
const namesOf = line => [...line.matchAll(/ ([\p{L}-]+):([a-z]+)/gu)].filter(m => m[1] !== 'about').map(m => [m[1], m[2]]);
const view = (t, id) => t.g.WCL.encode(t.g.WORLD.buildView(t.s, id, 'reply'), { kind: 'reply', npc: id });

test('@PEOPLE lists only the people this person knows, with how', () => {
  for (const lang of ['PL', 'EN']) {
    const t = game({ lang }), { g, s } = t;
    for (const id of NINE) {
      const line = peopleLine(view(t, id));
      assert.ok(line, id + ' has a @PEOPLE record');
      assert.ok(line.startsWith('@PEOPLE ' + id + ' '));
      const listed = namesOf(line), known = g.ACQUAINT.of(s, id);
      assert.deepEqual(listed.map(x => x[0]), [...known.map(x => x.name)], id);
      for (const [name, how] of listed) assert.ok(HOW.has(how), `${id}: ${name}:${how}`);
      // the nine in the list are neighbours in the town graph; nobody else of the nine is named
      const graph = g.CATALOG_DATA.TOWN_GRAPH[id];
      for (const o of NINE.filter(x => x !== id)) {
        const name = g.PEOPLE[o].name;
        assert.equal(listed.some(x => x[0] === name), graph.includes(o), `${id} knows ${o}?`);
      }
      assert.ok(!listed.some(x => x[0] === g.PEOPLE[id].name), 'not themselves');
    }
  }
  const t = game(), line = peopleLine(view(t, 'adam'));
  assert.match(line, /Tomek:coworker/); assert.match(line, /Halina:neighbour/); assert.match(line, /Teresa:family/);
});

test('a favour about a third person adds one fact about them; other lines add none', () => {
  const t = game(), { g, s } = t;
  g.TALK.add(s, { chat: 'adam', who: 'it', at: '20:00', day: s.day, text: 'opowiedz proszę Piotrowi, co o mnie myślisz', id: 'f1', source: 'ego' });
  s.hints = { lastAct: { id: 'okazja:endorse:adam+piotr', act: 'favour', about: 'piotr', text: 'opowiedz proszę Piotrowi, co o mnie myślisz', day: s.day } };
  const line = peopleLine(view(t, 'adam'));
  assert.match(line, /about:"Piotr: Pożycza sprzęt, zbiera części\."/);
  const en = game({ lang: 'EN' });
  en.g.TALK.add(en.s, { chat: 'adam', who: 'it', at: '20:00', day: en.s.day, text: 'could you tell Piotr what you think of me?', id: 'f2', source: 'player' });
  assert.match(peopleLine(view(en, 'adam')), /about:"Piotr: Lends equipment, collects parts\."/);
  const plain = game();
  plain.g.TALK.add(plain.s, { chat: 'adam', who: 'it', at: '20:00', day: plain.s.day, text: 'dzisiaj padało', id: 'f3', source: 'player' });
  assert.ok(!/about:/.test(peopleLine(view(plain, 'adam'))));
  // a person the addressee does not know gets no fact (they do not know them)
  const far = game();
  far.g.TALK.add(far.s, { chat: 'adam', who: 'it', at: '20:00', day: far.s.day, text: 'powiedz Marcie, co o mnie myślisz', id: 'f4', source: 'player' });
  assert.ok(!/about:/.test(peopleLine(view(far, 'adam'))));
});

test('the opener frame carries @PEOPLE too', () => {
  const t = game(), { g, s } = t;
  s.opening = { npc: 'ewa', why: 'wants the hall list' };
  assert.ok(peopleLine(view(t, 'ewa')));
});

test('the names are on the validator whitelist', () => {
  const t = game(), { g, s } = t;
  for (const id of NINE) {
    const ctx = g.WORLD.buildCtx(s, 'reply', id);
    for (const x of g.ACQUAINT.of(s, id)) assert.ok(ctx.names.includes(x.name), `${id}: ${x.name}`);
  }
  const ok = g.WCL.validate('SAY adam "Tomek zajrzy do Halina w sobotę" mood:calm', g.WORLD.buildCtx(s, 'reply', 'adam'));
  assert.equal(ok.rejected.filter(r => /name/.test(r.reason)).length, 0);
});

test('@PEOPLE is dropped by the budget before @LAST, and the system prompt lets the model name them', async () => {
  const t = game(), { g } = t;
  const full = view(t, 'adam');
  assert.ok(g.WCL.DROP_ORDER.indexOf('@PEOPLE') > 0 && g.WCL.DROP_ORDER.indexOf('@PEOPLE') < g.WCL.DROP_ORDER.indexOf('@LAST'));
  const v = g.WORLD.buildView(t.s, 'adam', 'reply');
  const cut = g.WCL.encode(v, { kind: 'reply', npc: 'adam' }, { budget: full.length - 1 });
  assert.ok(cut.length < full.length);
  const { systemPrompt } = await import('../../ruin/prompts/system.mjs');
  for (const lang of ['pl', 'en']) assert.match(systemPrompt('reply', lang), /names in @PEOPLE are input/);
});
