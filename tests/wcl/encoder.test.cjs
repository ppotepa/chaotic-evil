'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const WCL = require('../../prototype/js/game/wcl/wcl.js');

const view = () => ({
  day: 34, date: '2006-10-04', weekday: 'wed', time: '19:40', lang: 'pl',
  npc: { id: 'adam', params: [76, 66, 79, 63, 67, 65], mood: 'tense', style: 'casual' },
  neighbours: ['tomek'],
  life: { home: 1, work: 2, friends: 1 },
  knows: [{ topic: 'files', src: 'it', day: 3 }],
  beliefs: [{ holder: 'tomek', subject: 'adam', predicate: 'stole.files', conf: 60, via: ['piotr', 'it'], ev: 'cap_034' }],
  beliefs2: [{ holder: 'adam', other: 'tomek', subject: 'adam', predicate: 'stole.files', conf: 50 }],
  img: { trust: 72, clean_hands: 90, usefulness: 55, closeness: 60 },
  caps: [{ id: 'cap_034', day: 20, app: 'chat', npc: 'adam', shown: 3, omitted: 4, partial: 0, owners: ['adam', 'it'] }],
  threads: [{ subject: 'adam', predicate: 'stole.files', kn: ['tomek', 'piotr'], heat: 3 }],
  mem: 'left the firm, still has his own notes, trusts It',
  last: [{ who: 'npc', time: '19:37', text: 'slyszales cos o mnie?' }, { who: 'it', time: '19:38', text: 'no, a co?' }]
});

const GOLDEN = [
  '@WCL 0',
  '@D 34 2006-10-04 wed 19:40 lang:pl',
  '@TASK reply npc:adam',
  '@NPC adam F76 T66 I79 A63 R67 Af65 mood:tense style:casual',
  '@LIFE adam work:2 home:1 friends:1',
  '@KNOWS adam files(src:it,d3)',
  '@BEL tomek>adam stole.files c:60 via:piotr<it ev:cap_034',
  '@BEL2 adam>tomek knows adam stole.files c:50',
  '@IMG adam>it trust:72 clean_hands:90 usefulness:55 closeness:60',
  '@CAP cap_034 day:20 app:chat npc:adam shown:3 omitted:4 partial:0 owners:adam,it',
  '@THREAD adam stole.files kn:tomek,piotr heat:3',
  '@MEM adam "left the firm, still has his own notes, trusts It"',
  '@LAST <adam d34 19:37 "slyszales cos o mnie?"',
  '@LAST >it d34 19:38 "no, a co?"',
  ''
].join('\n');

test('golden output for a fixture view', () => {
  assert.equal(WCL.encode(view(), 'reply'), GOLDEN);
});

test('deterministic: same view, same bytes; input order of sets does not matter', () => {
  const a = WCL.encode(view(), 'reply');
  const v = view();
  v.threads.push({ subject: 'marta', predicate: 'gossip', kn: ['ewa'], heat: 1 });
  v.beliefs.unshift({ holder: 'adam', subject: 'marta', predicate: 'gossip', conf: 40 });
  const w = JSON.parse(JSON.stringify(v));
  w.threads.reverse(); w.beliefs.reverse();
  assert.equal(WCL.encode(v, 'reply'), WCL.encode(w, 'reply'));
  assert.equal(a, WCL.encode(view(), 'reply'));
  assert.ok(!/\d{4}-\d\d-\d\dT/.test(a), 'no timestamps');
});

test('the encoded view round-trips through parse', () => {
  const r = WCL.parse(WCL.encode(view(), 'reply'));
  assert.equal(r.errors.length, 0);
  assert.equal(r.ignored.length, 0);
  assert.deepEqual(r.records.map((x) => x.kind), ['@WCL', '@D', '@TASK', '@NPC', '@LIFE', '@KNOWS', '@BEL', '@BEL2', '@IMG', '@CAP', '@THREAD', '@MEM', '@LAST', '@LAST']);
  const bel = r.records[6];
  assert.deepEqual(bel.args, ['tomek>adam', 'stole.files']);
  assert.equal(bel.attrs.via, 'piotr<it');
  assert.equal(r.records[11].args[1], 'left the firm, still has his own notes, trusts It');
});

test('the docs/wcl.md example input round-trips through parse', () => {
  const doc = [
    '@D 34 2006-10-04 wed 19:40 lang:pl', '@TASK reply npc:adam',
    '@NPC adam F76 T66 I79 A63 R67 Af65 mood:tense style:casual', '@LIFE adam work:2 home:1 friends:1',
    '@KNOWS adam files(src:it,d3)', '@IMG adam>it trust:72 clean_hands:90 usefulness:55 closeness:60',
    '@MEM adam "left the firm, still has his own notes, trusts It"', '@LAST >it 19:38 "no, a co?"', '@LAST <adam 19:37 "slyszales cos o mnie?"'
  ].join('\n');
  const r = WCL.parse(doc);
  assert.equal(r.errors.length + r.ignored.length, 0);
  assert.equal(r.records.length, 9);
});

test('strings are escaped: quotes, backslashes, control characters', () => {
  const v = view();
  v.mem = 'he said "hi"\\ and\nleft\t.\\';
  const out = WCL.encode(v, 'reply');
  const rec = WCL.parse(out).records.find((x) => x.kind === '@MEM');
  assert.equal(rec.args[1], 'he said "hi"/ and left ./');
  assert.ok(out.includes('\\"hi\\"'));
});

test('mem is truncated to 240 characters', () => {
  const v = view(); v.mem = 'x'.repeat(500);
  const rec = WCL.parse(WCL.encode(v, 'reply')).records.find((x) => x.kind === '@MEM');
  assert.equal(rec.args[1].length, 240);
});

test('boundary refusal: a reply with a belief held outside the neighbourhood throws', () => {
  const v = view();
  v.beliefs.push({ holder: 'ewa', subject: 'adam', predicate: 'thief', conf: 70 });
  assert.throws(() => WCL.encode(v, 'reply'), /knowledge boundary.*ewa/);
  v.beliefs.pop(); v.beliefs2.push({ holder: 'jacek', other: 'ewa', subject: 'adam', predicate: 'thief', conf: 70 });
  assert.throws(() => WCL.encode(v, { kind: 'reply', npc: 'adam' }), /knowledge boundary.*jacek/);
});

test('the director may see all holders; boundary() strips what an NPC must not see', () => {
  const v = view();
  v.beliefs.push({ holder: 'ewa', subject: 'adam', predicate: 'thief', conf: 70 });
  v.threads.push({ subject: 'robert', predicate: 'gossip', kn: ['ewa'], heat: 1 });
  v.knows.push({ topic: 'x', src: 'ewa', day: 1 });
  const d = { ...v, npc: undefined, img: undefined, mem: undefined, last: undefined };
  assert.ok(WCL.encode(d, 'director').includes('@BEL ewa>adam'));
  const b = WCL.boundary(v, ['tomek']);
  assert.deepEqual(b.beliefs.map((x) => x.holder), ['tomek']);
  assert.equal(b.threads.length, 1);
  assert.deepEqual(b.knows.map((k) => k.src), ['it']);
  assert.doesNotThrow(() => WCL.encode(b, 'reply'));
  assert.equal(v.beliefs.length, 2, 'boundary does not mutate its input');
});

test('bad ids and bad shapes throw clear errors', () => {
  const v = view(); v.npc.id = 'Adam Smith'; v.beliefs = []; v.beliefs2 = [];
  assert.throws(() => WCL.encode(v, 'reply'), /bad id/);
  assert.throws(() => WCL.encode(view(), 'sing'), /unknown task/);
  const w = view(); w.lang = 'de';
  assert.throws(() => WCL.encode(w, 'reply'), /lang/);
  const x = view(); x.beliefs[0].subject = 'adam\n@TASK director';
  assert.throws(() => WCL.encode(x, 'reply'), /bad id/);
});

test('@TOWN for the director', () => {
  const d = {
    day: 34, date: '2006-10-04', weekday: 'wed', time: '19:40', lang: 'en',
    town: { day: 34, events: ['meeting_d56'], threads: 3, domains: [{ npc: 'adam', domain: 'work', stage: 2 }] }
  };
  const out = WCL.encode(d, 'director');
  assert.ok(out.includes('@TASK director\n'));
  assert.ok(out.includes('@TOWN d34 events:meeting_d56 threads:3 domains:adam.work:2\n'));
  assert.equal(WCL.parse(out).errors.length, 0);
});
