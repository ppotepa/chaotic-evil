'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const WCL = require('../../prototype/js/game/wcl/wcl.js');
const DATA = require('../../prototype/js/data-catalog.js');
const { game, J } = require('./helpers.cjs');

const { CATALOG, DOMAINS, DOMAIN_FINAL, ACCUMULATION, TOWN_GRAPH, SIDE } = DATA;
const ids = Object.keys(CATALOG).filter(id => !CATALOG[id].aboutIt);   // beliefs about It (it_boasts) are checked below

test('the catalog has about forty predicates with valid ids and fields', () => {
  assert.ok(ids.length >= 40 && ids.length <= 50, 'size ' + ids.length);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) {
    const p = CATALOG[id];
    assert.match(id, /^[a-z][a-z0-9_.]*$/);
    assert.equal(p.id, id);
    assert.ok([1, 2, 3, 4].includes(p.weight), id + ' weight');
    assert.ok(p.speed in DATA.SPEED, id + ' speed');
    assert.ok(p.durability in DATA.DURABILITY, id + ' durability');
    assert.ok(p.checker && p.category, id);
    assert.ok(p.domains.length && p.domains.every(d => d in DOMAINS), id + ' domains');
    assert.equal(new Set(p.domains).size, p.domains.length);
  }
});

test('it_boasts is about It only: weight 0, no domains, never a claim a model may cite', () => {
  const p = CATALOG.it_boasts;
  assert.ok(p && p.aboutIt); assert.equal(p.weight, 0); assert.deepEqual(p.domains, []); assert.equal(p.next, null);
  assert.ok(p.durability in DATA.DURABILITY && p.speed in DATA.SPEED);
  assert.deepEqual(Object.keys(CATALOG).filter(id => CATALOG[id].aboutIt), ['it_boasts']);
});

test('mutation paths are acyclic, stay in their category and never lose weight', () => {
  for (const id of ids) {
    const seen = new Set([id]);
    let cur = CATALOG[id];
    while (cur.next) {
      const n = CATALOG[cur.next];
      assert.ok(n, id + ' -> ' + cur.next + ' must exist');
      assert.ok(!seen.has(n.id), 'cycle at ' + id);
      assert.equal(n.category, cur.category);
      assert.ok(n.weight >= cur.weight, id + ' path loses weight');
      seen.add(n.id); cur = n;
    }
    assert.ok(seen.size <= 6);
  }
  assert.equal(CATALOG.lustration_name.next, null);
  assert.equal(CATALOG.slow_on_the_uptake.next, 'idiot');
});

test('the doc paths are present: nine categories plus the accumulation products', () => {
  const cats = new Set(ids.map(i => CATALOG[i].category));
  for (const c of ['competence', 'character', 'money', 'theft', 'work', 'substances', 'relationships', 'violence', 'loyalty', 'combined']) assert.ok(cats.has(c), c);
  assert.equal(CATALOG['fired.for_cause'].weight, 3);
  assert.equal(CATALOG.sold_the_firm.weight, 4);
  for (const r of ACCUMULATION) for (const k of [r.a, r.b, r.into]) assert.ok(CATALOG[k], k);
  assert.equal(CATALOG.derelict.domains.includes('home'), false);
  assert.equal(CATALOG.lustration_name.domains.length, 8);
});

test('the eight domains agree with WCL.DOMAIN_FINAL', () => {
  assert.deepEqual(Object.keys(DOMAINS), Object.keys(WCL.DOMAIN_FINAL));
  assert.deepEqual(DOMAIN_FINAL, WCL.DOMAIN_FINAL);
  for (const [d, def] of Object.entries(DOMAINS)) assert.equal(def.stages.length, def.final + 1, d);
  assert.equal(DATA.STAGE_RULES.length, 5);
  for (let s = 2; s <= 4; s++) assert.ok(DATA.STAGE_RULES[s].minConf >= DATA.STAGE_RULES[s - 1].minConf);
});

test('nothing excluded is in the catalog: every id and label passes WCL.excludedContent', () => {
  for (const id of ids) {
    for (const text of [id, id.replace(/[_.]/g, ' ')]) assert.equal(WCL.excludedContent(text, 'en'), null, id);
  }
  const strings = [];
  (function walk(x) { if (typeof x === 'string') strings.push(x); else if (x && typeof x === 'object') for (const v of Object.values(x)) walk(v); })({ ...DATA, EXCLUDED_NOTE: '' }); // the note names the excluded classes on purpose
  for (const s of strings) assert.equal(WCL.excludedContent(s.replace(/[_.]/g, ' '), 'en'), null, 'excluded term in data: ' + s);
  // sanity: the net is live
  assert.ok(WCL.excludedContent('a rapist', 'en'));
});

test('no self-harm or other excluded text in the new data nor in the existing ladder content', () => {
  const g = game();
  const strings = [];
  (function walk(x) { if (typeof x === 'string') strings.push(x); else if (x && typeof x === 'object') for (const v of Object.values(x)) walk(v); })(
    J([g.LADDER_LINES, g.LADDER_MAIL, g.LADDER_STREET, g.LADDER_DESC, g.LADDER_EPILOGUE, g.LADDER_TOPIC]));
  assert.ok(strings.length > 100);
  for (const s of strings) {
    const hit = g.WCL.excludedContent(s.replace(/\{[^}]*\}/g, 'x'), null);
    assert.equal(hit && (hit.category + ': ' + s), null);
  }
});

test('the town graph is symmetric, connected, includes the Overmind links and the ten side characters', () => {
  assert.equal(SIDE.length, 10);
  const all = DATA.NPC_IDS.concat(DATA.SIDE_IDS);
  assert.deepEqual(Object.keys(TOWN_GRAPH).sort(), all.slice().sort());
  for (const [a, list] of Object.entries(TOWN_GRAPH)) for (const b of list) assert.ok(TOWN_GRAPH[b].includes(a), a + '<->' + b);
  const seen = new Set(['adam']), todo = ['adam'];
  while (todo.length) for (const n of TOWN_GRAPH[todo.pop()]) if (!seen.has(n)) { seen.add(n); todo.push(n); }
  assert.equal(seen.size, all.length, 'connected');
  const g = game();
  for (const topic of Object.values(J(g.OVERMIND))) for (const [from, link] of Object.entries(topic.links)) assert.ok(TOWN_GRAPH[from].includes(link.to), from + '>' + link.to);
  for (const [id, order] of Object.entries(J(g.SPREAD))) for (const to of order.slice(0, 2)) assert.ok(TOWN_GRAPH[id].includes(to), id + '>' + to);
  for (const id of DATA.NPC_IDS) assert.ok(TOWN_GRAPH[id].length >= 3, id);
});
