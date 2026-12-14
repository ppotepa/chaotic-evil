import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { systemPrompt, SYSTEM_BUDGET, TASKS } from '../../ruin/prompts/system.mjs';
import { buildPrompt, catalogHint, loadCatalog, BUILTIN_CATALOG, npcOf } from '../../ruin/prompts/build.mjs';
import { PERSONAS, SIDE, NPC_IDS, personaCard, CARD_MAX } from '../../ruin/prompts/personas.mjs';

const require = createRequire(import.meta.url);
const WCL = require('../../prototype/js/game/wcl/wcl.js');
const { inputs } = require('./fixtures.cjs');
const { PEOPLE } = loadPeople();
const GOLDEN = fileURLToPath(new URL('./golden/', import.meta.url));

function loadPeople() {
  // data-people.js is a classic script that uses a global helper B(pl, en) and defines const PEOPLE.
  const src = readFileSync(fileURLToPath(new URL('../../prototype/js/data-people.js', import.meta.url)), 'utf8');
  return { PEOPLE: new Function('B', src.replace("'use strict';", '') + '; return PEOPLE;')((pl, en) => ({ pl, en })) };
}

// Documented caps on the whole system prompt incl. persona/catalog/side pool, and on system + user.
const FULL_CAP = { reply: 6700, classify: 3900, director: 5600, memory: 2400 };   // reply +1000: the frame rules; reply +200, classify +400: the legend (2026-12-13)
const TOTAL_CAP = { reply: 8100, classify: 4800, director: 8000, memory: 3600 };

test('system prompt budgets (characters, English instructions)', () => {
  for (const lang of ['pl', 'en']) for (const task of TASKS) {
    const n = systemPrompt(task, lang).length;
    assert.ok(n <= SYSTEM_BUDGET[task], `${task}/${lang} is ${n} > ${SYSTEM_BUDGET[task]}`);
  }
  assert.deepEqual(SYSTEM_BUDGET, { reply: 6000, classify: 3300, director: 4000, memory: 2200 });
  assert.throws(() => systemPrompt('nope'));
});

test('op grammar shows nothing optional in square brackets; director lists dimensions and the SPREAD form', () => {
  for (const lang of ['pl', 'en']) for (const task of TASKS) assert.ok(!/\[[a-z]+:/.test(systemPrompt(task, lang)), `${task}/${lang} has brackets`);
  const d = systemPrompt('director');
  for (const dim of WCL.DIMENSIONS) assert.ok(d.includes(dim), dim);
  assert.match(d, /SPREAD adam was_let_go tomek>piotr/); assert.match(d, /one > between the two ids/); assert.match(d, /mood is optional/); assert.match(d, /stage is a number/);
  const r = systemPrompt('reply');
  assert.match(r, /SAY first, then at most one outcome op/); assert.match(r, /say:"/); assert.match(r, /too late or already happened/);
});

test('every system prompt names the excluded categories, the boundary, the output rules and the ops', () => {
  for (const lang of ['pl', 'en']) for (const task of TASKS) {
    const s = systemPrompt(task, lang);
    for (const word of ['orientation', 'health', 'origin', 'religion', 'sexual offences', 'minors', 'harm', 'self-harm', 'leaving town']) assert.ok(s.includes(word), `${task}: ${word}`);
    assert.match(s, /Wierzbin/); assert.match(s, /autumn 2006/); assert.match(s, /WCL v0/);
    assert.match(s, /Never mention a person, place, event or fact that is not in the input/);
    assert.match(s, /no prose/); assert.match(s, /no markdown/); assert.match(s, /no code fences/);
    assert.match(s, lang === 'en' ? /in English \(lang:en\)|capsule is English/ : /in Polish \(lang:pl\)|capsule is English/);
    for (const op of WCL.TASK_OPS[task]) assert.ok(s.includes(op), `${task} mentions ${op}`);
    for (const op of WCL.OPS.filter(o => !WCL.TASK_OPS[task].includes(o) && o !== 'NONE')) {
      assert.ok(!new RegExp(`^${op} `, 'm').test(s), `${task} must not document ${op}`);
    }
  }
});

test('limits quoted in prompts match WCL.LIMITS', () => {
  assert.ok(systemPrompt('reply').includes(`1-${WCL.LIMITS.say} characters`));
  assert.ok(systemPrompt('reply').includes(`at most ${WCL.LIMITS.mem} characters`));
  assert.ok(systemPrompt('memory').includes(`at most ${WCL.LIMITS.mem} characters`));
  const d = systemPrompt('director');
  for (const n of [WCL.LIMITS.say, WCL.LIMITS.postTitle, WCL.LIMITS.postBody, WCL.LIMITS.mailSubject, WCL.LIMITS.mailBody]) assert.ok(d.includes(String(n)), String(n));
});

test('persona cards: all nine, under the cap, casual cards forbid diacritics, no other name inside', () => {
  assert.deepEqual(Object.keys(PERSONAS), NPC_IDS);
  for (const id of NPC_IDS) {
    for (const lang of ['pl', 'en']) for (const style of [undefined, 'casual', 'proper']) {
      const c = personaCard(id, { lang, style });
      assert.ok(c.length > 100 && c.length <= CARD_MAX, `${id}/${lang}/${style}: ${c.length}`);
    }
    const casual = personaCard(id, { lang: 'pl', style: 'casual' });
    assert.match(casual, /no Polish diacritics/);
    assert.match(personaCard(id, { lang: 'pl', style: 'proper' }), /with diacritics/);
    assert.match(personaCard(id, { lang: 'pl' }), PERSONAS[id].style === 'casual' ? /no Polish diacritics/ : /with diacritics/);
    assert.ok(!/no Polish diacritics/.test(personaCard(id, { lang: 'en', style: 'casual' })));
    // role mentions no other persona name
    const text = personaCard(id, { lang: 'pl' });
    for (const other of NPC_IDS.filter(o => o !== id)) {
      for (const nm of [PEOPLE[other].name, PEOPLE[other].en]) assert.ok(!new RegExp(`\\b${nm}\\b`).test(text), `${id} card names ${nm}`);
    }
  }
  assert.equal(personaCard('nobody'), '');
});

test('personas match PEOPLE (names and roles)', () => {
  for (const id of NPC_IDS) {
    assert.equal(PERSONAS[id].name[0], PEOPLE[id].name);
    assert.equal(PERSONAS[id].name[1], PEOPLE[id].en);
  }
});

test('side pool equals docs/town.md', () => {
  const doc = readFileSync(fileURLToPath(new URL('../../docs/town.md', import.meta.url)), 'utf8');
  const ids = [...doc.matchAll(/^\| `([a-z_]+)` \|/gm)].map(m => m[1]);
  assert.deepEqual(SIDE.map(s => s.id), ids);
  for (const s of SIDE) assert.ok(s.role && s.voice && s.link);
});

test('catalogHint groups ids by category, accepts both shapes, and skips bad ids', () => {
  const hint = catalogHint({ thief: { weight: 3, category: 'theft' }, fence: { category: 'theft' }, gossip: { category: 'character' }, 'bad id': { category: 'x' } });
  assert.equal(hint, 'theft: thief fence\ncharacter: gossip\nx: ');
  assert.match(catalogHint(BUILTIN_CATALOG), /^competence: slow_on_the_uptake idiot/);
  assert.match(catalogHint(), /work: looking_for_work was_let_go fired\.for_cause took_files sold_the_firm/);
});

test('built-in catalog ids all appear in docs/rumour-catalog.md', () => {
  const doc = readFileSync(fileURLToPath(new URL('../../docs/rumour-catalog.md', import.meta.url)), 'utf8');
  for (const ids of Object.values(BUILTIN_CATALOG)) for (const id of ids) assert.ok(doc.includes('`' + id + '`'), id);
});

test('loadCatalog: data-catalog.js when present and usable, else the built-in list', () => {
  const dir = join(fileURLToPath(new URL('.', import.meta.url)), 'tmp-catalog');
  mkdirSync(dir, { recursive: true });
  const good = join(dir, 'good.cjs'); const empty = join(dir, 'empty.cjs'); const broken = join(dir, 'broken.cjs');
  writeFileSync(good, "module.exports = { CATALOG: { thief: { weight: 3, category: 'theft' } } };");
  writeFileSync(empty, 'module.exports = {};');
  writeFileSync(broken, 'throw new Error("x");');
  try {
    assert.deepEqual(loadCatalog(good), { thief: { weight: 3, category: 'theft' } });
    assert.equal(loadCatalog(empty), BUILTIN_CATALOG);
    assert.equal(loadCatalog(broken), BUILTIN_CATALOG);
    assert.equal(loadCatalog(join(dir, 'missing.cjs')), BUILTIN_CATALOG);
    const { system } = buildPrompt('classify', inputs().classify, { catalog: { thief: { category: 'theft' } } });
    assert.match(system, /CATALOG[^\n]*\ntheft: thief\b/);
  } finally { require('node:fs').rmSync(dir, { recursive: true, force: true }); }
  // the real default path: file absent today, so the fallback; if the file exists it must yield ids
  const real = loadCatalog();
  assert.ok(Object.keys(real).length > 0);
  const hint = catalogHint(real);
  if (real !== BUILTIN_CATALOG) for (const ids of Object.values(BUILTIN_CATALOG)) for (const id of ids) assert.ok(hint.split(/\s/).includes(id), 'data-catalog.js lacks ' + id);
});

test('buildPrompt: user text is the WCL input byte for byte; per-task sections', () => {
  const ins = inputs();
  for (const task of TASKS) {
    const { system, user } = buildPrompt(task, ins[task], { lang: 'pl' });
    assert.equal(user, ins[task]);
    assert.ok(!system.includes(ins[task].split('\n')[2]), 'input not duplicated in the system prompt');
    assert.ok(system.length <= FULL_CAP[task], `${task} system ${system.length} > ${FULL_CAP[task]}`);
    assert.ok(system.length + user.length <= TOTAL_CAP[task], `${task} total ${system.length + user.length} > ${TOTAL_CAP[task]}`);
  }
  const r = buildPrompt('reply', ins.reply);
  assert.match(r.system, /PERSONA adam \(Marek\)/);
  assert.ok(!r.system.includes('<npc>') && r.system.includes('SAY adam "'));
  assert.ok(!/^(CATALOG|SIDE|CIRCLES)/m.test(r.system));
  assert.match(buildPrompt('classify', ins.classify).system, /CATALOG[\s\S]*took_files/);
  const d = buildPrompt('director', ins.director).system;
  for (const part of ['CIRCLES', 'SIDE', 'VOICES', 'CATALOG']) assert.ok(d.includes(part));
  for (const s of SIDE) assert.ok(d.includes(s.id));
  const m = buildPrompt('memory', ins.memory).system;
  assert.match(m, /exactly one line/); assert.match(m, /at most 240 characters/); assert.match(m, /unresolved questions/);
  assert.ok(!m.includes('PERSONA'));
  assert.throws(() => buildPrompt('x', ''));
});

test('buildPrompt: persona from the option, style from the @NPC record, language', () => {
  const ins = inputs();
  assert.match(buildPrompt('reply', ins.reply, { npc: 'ewa' }).system, /PERSONA ewa \(Ewa\)/);
  assert.equal(npcOf(ins.reply), 'adam');
  assert.equal(npcOf('@TASK director\n'), null);
  const proper = ins.reply.replace('style:casual', 'style:proper');
  assert.match(buildPrompt('reply', proper).system, /Style proper/);
  assert.match(buildPrompt('reply', ins.reply, { lang: 'en' }).system, /PERSONA adam \(Marek\)/);
  assert.match(buildPrompt('reply', ins.reply, { lang: 'en' }).system, /in English \(lang:en\)/);
});

test('knowledge boundary: the reply system prompt names no other person, place or fact from the game', () => {
  const ins = inputs();
  for (const id of NPC_IDS) {
    const text = ins.reply.replace(/npc:adam/, `npc:${id}`);
    const { system } = buildPrompt('reply', text, { npc: id });
    for (const other of NPC_IDS.filter(o => o !== id)) {
      for (const nm of [PEOPLE[other].name, PEOPLE[other].en, other]) assert.ok(!new RegExp(`\\b${nm}\\b`, 'i').test(system.replace(/\bIt\b/g, '')) || nm === 'it', `${id}: ${nm}`);
    }
    for (const s of SIDE) assert.ok(!system.includes(s.id), s.id);
    for (const place of ['Elektrobud', 'Net-SERWIS', 'Lipowa', 'Pixel', 'Rynek']) assert.ok(!system.includes(place), place);
  }
  // the persona names only the addressed NPC; the catalog and side pool are absent from reply
  assert.ok(!/took_files|thief/.test(buildPrompt('reply', ins.reply).system));
});

test('golden snapshots of full system prompts (UPDATE_GOLDEN=1 rewrites)', () => {
  const ins = inputs();
  mkdirSync(GOLDEN, { recursive: true });
  for (const [task, lang] of [['reply', 'pl'], ['reply', 'en'], ['classify', 'pl'], ['director', 'pl'], ['director', 'en'], ['memory', 'pl']]) {
    const file = join(GOLDEN, `${task}.${lang}.txt`);
    const actual = buildPrompt(task, ins[task], { lang, catalog: BUILTIN_CATALOG }).system + '\n';
    if (process.env.UPDATE_GOLDEN === '1' || !existsSync(file)) writeFileSync(file, actual);
    assert.equal(actual, readFileSync(file, 'utf8').replace(/\r\n/g, '\n'), `${task}.${lang} changed; review and run with UPDATE_GOLDEN=1`);
  }
});

test('fixture inputs are valid WCL: the encoder output parses without errors', () => {
  for (const text of Object.values(inputs())) {
    assert.ok(text.startsWith('@WCL 0\n'));
    assert.deepEqual(WCL.parse(text).errors, []);
  }
});

test('frame rules: the reply prompt explains the frame records and how to play them; other tasks do not', async () => {
  for (const lang of ['pl', 'en']) {
    const s = systemPrompt('reply', lang);
    for (const rec of ['@WHO', '@NOW', '@CHAN', '@OPEN', '@GAP', 'd<day> HH:MM']) assert.ok(s.includes(rec), `${lang} ${rec}`);
    assert.match(s, /in this place, at this hour, with this energy/);
    assert.match(s, /React to It's actual last words/);
    assert.match(s, /Never repeat your own line or a question you already asked in @LAST/);
    assert.match(s, /If @OPEN by is the NPC[^\n]*pursue its own reason, never ask It what it wants/);
    assert.match(s, /@LAST >it d3 19:38 "/, 'examples carry day marks');
  }
  for (const task of ['classify', 'director', 'memory']) assert.ok(!systemPrompt(task).includes('Frame records'), task);
  // the reply fixture carries every frame record, and the server's request cap equals the encoder budget
  for (const rec of ['@WHO', '@NOW', '@CHAN', '@OPEN', '@GAP']) assert.match(inputs().reply, new RegExp(`^${rec} `, 'm'));
  const { WCL_MAX_CHARS } = await import('../../ruin/lib/wcl-endpoints.mjs');
  assert.equal(WCL.LIMITS.budget, WCL_MAX_CHARS);
});

test('persona cards agree with data-people facts (work and role)', () => {
  assert.match(PERSONAS.robert.role, /his own PC repair stall on the market square/);
  assert.match(PEOPLE.robert.work.en, /stall on the market square/);
  assert.match(PERSONAS.jacek.role, /night shifts at the plant/);
  assert.match(PEOPLE.jacek.work.en, /night shift/);
  assert.match(PERSONAS.kasia.role, /bank office/);
  assert.match(PEOPLE.kasia.work.en, /Bank office/);
  assert.match(PERSONAS.marta.role, /school office clerk/);
  assert.match(PEOPLE.marta.work.en, /School office clerk/);
});
