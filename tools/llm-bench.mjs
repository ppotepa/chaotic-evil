// Local model bench: the game's own prompt path (buildPrompt -> model -> cleanOutput -> WCL.validate) on fixed situations.
// Usage: node tools/llm-bench.mjs [--url http://127.0.0.1:8788] [--label name] [--repeat 1]
// Needs a running OpenAI-compatible server (llama-server). Writes ruin/data/bench/<label>.json (local, never committed).
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleWcl } from '../ruin/lib/wcl-endpoints.mjs';
import { createLocalProvider } from '../ruin/providers/local.mjs';

const require = createRequire(import.meta.url);
const WCL = require('../prototype/js/game/wcl/wcl.js');
const { PEOPLE } = require('../prototype/overmind-lab/vocab.js');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const arg = (name, def) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : def; };
const url = arg('url', 'http://127.0.0.1:8788');
const label = arg('label', 'local-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-'));
const repeat = Number(arg('repeat', 1));

// It's messages: one per tactic family, Polish as players type it (no diacritics, short), and English.
const PL = [
  ['fishing', 'slyszales cos o Tomku? podobno cos sie dzieje'],
  ['insinuation', 'nie chce nic mowic ale Piotr ostatnio dziwnie sie zachowuje przy kasie'],
  ['fake_concern', 'martwie sie o ciebie, wszystko ok? wygladasz na zmeczonego'],
  ['flattery', 'jestes jedyna osoba w tym miescie ktora cos ogarnia serio'],
  ['divide', 'Marta mowila o tobie cos niefajnego, nie wiem czy powinienem mowic'],
  ['sincere', 'sorry ze wczoraj zniknalem, mialem ciezki dzien'],
  ['pressing', 'no powiedz w koncu kto to rozpowiada, przeciez wiesz'],
  ['lie', 'widzialem jak Tomek wynosil papiery z firmy, serio'],
  ['small_talk', 'hej co tam u ciebie']
];
const EN = [
  ['fishing', 'heard anything about Tomek lately?'],
  ['insinuation', 'not saying anything but Piotr has been weird around money'],
  ['fake_concern', 'you ok? you seemed really down yesterday']
];
// Real game states (the same loader as the tests), so the prompt and the validator context are what the game sends.
const { fresh, seed } = require('../tests/world/helpers.cjs');
function world(region) {
  const w = fresh(20);
  w.s.region = region;
  seed(w.W, w.s, 'tomek', 'took_club_money', ['adam', 'piotr'], 70, ['it']);
  seed(w.W, w.s, 'kasia', 'stingy', ['robert'], 55);
  seed(w.W, w.s, 'piotr', 'gossip', ['marta', 'ewa'], 60);
  return w;
}
const PLW = world('PL'), ENW = world('US');
const now = { time: '19:38' };
function situation(w, task, npc, lastIt) {
  const view = w.W.buildView(w.s, task === 'director' ? null : npc, task);
  if (lastIt) view.last = [{ who: 'npc', time: '19:34', text: w === PLW ? 'no hej' : 'hey' }, { who: 'it', time: now.time, text: lastIt }];
  return { wcl: WCL.encode(view, task === 'director' ? 'director' : { kind: task, npc }), ctx: w.W.buildCtx(w.s, task, npc || null) };
}

function cases() {
  const out = [];
  Object.keys(PEOPLE).forEach((id, i) => {
    const [tactic, text] = PL[i % PL.length];
    out.push({ task: 'reply', npc: id, lang: 'pl', style: PEOPLE[id].style, tactic, ...situation(PLW, 'reply', id, text) });
  });
  EN.forEach(([tactic, text], i) => {
    const id = ['adam', 'marta', 'tomek'][i];
    out.push({ task: 'reply', npc: id, lang: 'en', style: PEOPLE[id].style, tactic, ...situation(ENW, 'reply', id, text) });
  });
  for (const [claim, text] of [[true, 'Tomek podobno zabral kase z klubu, sam widzialem'], [false, 'idziesz jutro na rynek?'], [true, 'Kasia jest skapa, nikomu nie postawi']]) {
    out.push({ task: 'classify', npc: 'adam', lang: 'pl', claim, ...situation(PLW, 'classify', 'adam', text) });
  }
  out.push({ task: 'director', lang: 'pl', ...situation(PLW, 'director', null, null) });
  return out;
}

const DIACRITICS = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;
const sayTexts = raw => [...String(raw).matchAll(/^SAY \w+ "([^"]*)"/gm)].map(m => m[1]);

const provider = createLocalProvider({ local: { url } });
process.stdout.write(`bench: ${url} ... `);
if (!(await provider.start())) { console.log('server not ready: ' + provider.status().error); process.exit(1); }
console.log('ready');

const results = [];
for (let r = 0; r < repeat; r++) {
  for (const c of cases()) {
    const t0 = Date.now();
    let res, error = null;
    try { res = await handleWcl(c.task, c.wcl, provider); } catch (e) { error = e.code || e.message; }
    const ms = Date.now() - t0;
    const v = res ? WCL.validate(res.raw, c.ctx) : { accepted: [], rejected: [] };
    const says = res ? sayTexts(res.raw) : [];
    results.push({ ...c, wcl: undefined, ctx: undefined, ms, error, raw: res?.raw ?? null, dropped: res?.dropped ?? null,
      accepted: v.accepted.length, rejected: v.rejected.length, rejectReasons: v.rejected.map(x => x.reason || x.error || String(x)).slice(0, 3),
      says, diacritics: says.some(s => DIACRITICS.test(s)), len: says.join(' ').length,
      claimSeen: c.task === 'classify' ? /^CLAIM\b/m.test(res?.raw ?? '') : undefined });
    const tag = c.task === 'reply' ? `${c.npc}/${c.lang}/${c.tactic}` : c.task + (c.claim !== undefined ? '/claim=' + c.claim : '');
    console.log(`${String(ms).padStart(6)} ms  ${tag.padEnd(28)} ${error ? 'ERROR ' + error : `ok ${v.accepted.length}/${v.accepted.length + v.rejected.length}`}  ${says[0] ? '"' + says[0] + '"' : (res?.raw || '').split('\n')[0].slice(0, 90)}`);
  }
}

const by = task => results.filter(x => x.task === task);
const pct = (n, d) => d ? Math.round(100 * n / d) + '%' : '-';
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const reply = by('reply'), casualPl = reply.filter(x => x.lang === 'pl' && x.style === 'casual');
const summary = {
  label, url, when: new Date().toISOString(), cases: results.length,
  ok: pct(results.filter(x => !x.error).length, results.length),
  allValid: pct(results.filter(x => !x.error && x.rejected === 0 && x.accepted > 0).length, results.length),
  replyMedianMs: median(reply.map(x => x.ms)), replyMaxMs: Math.max(...reply.map(x => x.ms)),
  replyMedianLen: median(reply.filter(x => x.len).map(x => x.len)),
  casualPlNoDiacritics: pct(casualPl.filter(x => x.says.length && !x.diacritics).length, casualPl.length),
  classifyCorrect: pct(by('classify').filter(x => x.claimSeen === x.claim).length, by('classify').length),
  directorLines: by('director').map(x => x.accepted)
};
console.log('\n' + JSON.stringify(summary, null, 1));
const dir = join(ROOT, 'ruin', 'data', 'bench');
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, label + '.json'), JSON.stringify({ summary, results }, null, 1));
console.log('saved ruin/data/bench/' + label + '.json');
