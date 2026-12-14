'use strict';
// First names keep their capital letter in every case form, also in the casual register ("pogadam z Jackiem", "odezwe sie do Ani"): a scan of the reply tables,
// the answer tables, every rendered variant of every person, the agenda lines and the ladder lines of the casual six for a first name written in lower case.
// "ani" is also the conjunction: it counts as a name only after a preposition or a verb that takes a person.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const loader = load({ suffix: '({get state(){return state}, initial, WORLD, PIPE, REPLIES, REPLY_BANK, REPLY_ANSWERS, OVERMIND_PLAY, NAME_FORMS, LADDER_LINES, LADDER_CASUAL})' });
const fold = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l');

function finder(g) {
  const forms = new Set();
  for (const f of Object.values(g.NAME_FORMS)) for (const v of Object.values(f)) { const k = v.toLowerCase(); forms.add(k); forms.add(fold(k)); }
  forms.delete('ani');
  const rx = new RegExp('(?<![\\p{L}\\d_.@])(' + [...forms].join('|') + ')(?![\\p{L}\\d_])', 'gu');
  const prep = /(?<![\p{L}\d_])(do|od|dla|z|ze|u|o|przy|za|na|po|bez|powiedz|napisz|daj|wspomnij) ani(?![\p{L}\d_])/gu;
  return text => [...String(text || '').matchAll(rx)].map(m => m[1]).concat([...String(text || '').matchAll(prep)].map(() => 'ani'));
}
const strings = (x, out = []) => { if (typeof x === 'string') out.push(x); else if (Array.isArray(x)) x.forEach(y => strings(y, out)); else if (x && typeof x === 'object') Object.values(x).forEach(y => strings(y, out)); return out; };

test('no table holds a first name in lower case', () => {
  const g = loader.run(sandbox()), low = finder(g), bad = [];
  for (const [label, T] of [['REPLY_BANK', g.REPLY_BANK], ['REPLY_ANSWERS', g.REPLY_ANSWERS], ['LADDER_LINES', g.LADDER_LINES]])
    for (const t of strings(T, [])) { const w = low(t); if (w.length) bad.push(`${label}: ${w.join(',')} in "${t}"`); }
  assert.deepEqual(bad.slice(0, 20), [], bad.length + ' lines with a lower-case first name');
});

test('every rendered variant of every person writes first names with a capital', () => {
  const g = loader.run(sandbox()), s = g.initial(), low = finder(g), bad = [];
  s.started = true; s.day = 3; s.minute = 1100; g.WORLD.ensure(s).seed = 'names';
  for (const region of ['PL', 'US']) {
    s.region = region;
    for (const id of Object.keys(g.NAME_FORMS)) for (const about of Object.keys(g.NAME_FORMS)) {
      if (about === id) continue;
      for (const v of g.REPLIES.variants(s, id, about)) for (const t of v.pair) { const w = low(t); if (w.length) bad.push(`${id}/${about} ${v.label}: ${w.join(',')} in "${t}"`); }
    }
  }
  assert.deepEqual(bad.slice(0, 20), [], bad.length + ' variants with a lower-case first name');
});

test('the agenda lines and the ladder lines of the casual six keep the capital of a name', () => {
  const g = loader.run(sandbox()), s = g.initial(), low = finder(g), bad = [];
  s.started = true; s.region = 'PL'; s.day = 3; s.minute = 1100; g.WORLD.ensure(s).seed = 'names';
  const P = g.OVERMIND_PLAY, ids = Object.keys(g.NAME_FORMS);
  for (const id of ids) for (const sub of ids) {
    if (sub === id) continue;
    const xs = [['question', { subject: sub, from: ids.find(f => f !== id && f !== sub) }], ['confront', { subject: sub }], ['news', { departed: true, subject: sub }], ['news', { domain: 'work', subject: sub }]];
    for (const [kind, x] of xs) { const l = P.line(kind, s, id, x); if (l) for (const t of l) { const w = low(t); if (w.length) bad.push(`agenda ${kind} ${id}/${sub}: ${w.join(',')} in "${t}"`); } }
  }
  for (const [kind, list] of Object.entries(g.LADDER_LINES)) for (const from of g.LADDER_CASUAL) for (const subject of ids) {
    if (subject === from) continue;
    const t = g.PIPE.fillLine(kind, { subject, stage: 1, key: 'files' }, from);
    if (t) { const w = low(t[0]); if (w.length) bad.push(`ladder ${kind} ${from}/${subject}: ${w.join(',')} in "${t[0]}"`); }
  }
  assert.deepEqual(bad.slice(0, 20), [], bad.length + ' lines with a lower-case first name');
});

test('casual(): a name in any case form gets its capital, the conjunction "ani" stays', () => {
  const g = loader.run(sandbox()), c = g.REPLIES.casual;
  assert.equal(c('Odezwę się do Ani, pogadam z Jackiem i z Markiem'), 'odezwe sie do Ani, pogadam z Jackiem i z Markiem');
  assert.equal(c('nie mam ani czasu, ani ochoty'), 'nie mam ani czasu, ani ochoty');
  assert.equal(c('Powiedz Ani, że dzwoniłem do Roberta'), 'powiedz Ani, ze dzwonilem do Roberta');
});
