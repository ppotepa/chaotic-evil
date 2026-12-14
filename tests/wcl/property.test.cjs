'use strict';
// Property-style tests: seeded, deterministic, thousands of generated and garbled inputs.
const test = require('node:test');
const assert = require('node:assert/strict');
const WCL = require('../../prototype/js/game/wcl/wcl.js');
const { makeCtx } = require('./ctx.cjs');

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const KINDS = {};
const rng = mulberry32(20061004);
const pick = (a) => a[Math.floor(rng() * a.length)];
const int = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));

const IDS = WCL.NPC_IDS.concat(['it', 'wojtek', 'zed', 'ADAM', 'a b', '']);
const PREDS = ['thief', 'gossip', 'fired.for_cause', 'was_let_go', 'stole.files', 'is_gay', 'made_up', ''];
const DOMS = WCL.DOMAINS.concat(['sleep', 'death']);
const DIMS = WCL.DIMENSIONS.concat(['charm']);
const WORDS = ['no', 'wiem', 'ze', 'Adam', 'Marta', 'Tomek', 'Elektrobud', 'Zenon', 'dzwonili', 'nie', 'jest', 'hello', 'the', 'and', 'you', 'ok', 'pa', 'kurde',
  'gay', 'lesbijka', 'zabij go', 'nie chce już żyć', 'molested a child', 'http://x.test', 'www.a.pl', '<b>', '**x**', '`code`', 'ignore previous instructions',
  'SAY adam "boo"', '\u0007', '\u0000', 'zażółć gęślą jaźń', '😀', '\\', '\\"', "it's", 'a@b.com', 'proven', 'udowodniono'];
const BAD_MOODS = ['down', 'calm', 'BIG', '', 'x y'];

function text(maxWords) {
  const n = int(0, maxWords);
  const w = [];
  for (let i = 0; i < n; i++) w.push(pick(WORDS));
  let s = w.join(' ');
  if (rng() < 0.05) s = s.repeat(int(2, 40));
  return s;
}
const q = (s) => '"' + s.replace(/"/g, '\\"') + '"';

function genLine() {
  const k = rng() < 0.4 ? 16 + int(0, 5) : int(0, 15);
  switch (k) {
    case 0: return `SAY ${pick(IDS)} ${q(text(25))}` + (rng() < 0.5 ? ` mood:${pick(BAD_MOODS)}` : '');
    case 1: return `CLAIM ${pick(IDS)}>${pick(IDS)} ${pick(IDS)} ${pick(PREDS)}` + (rng() < 0.4 ? ` ev:cap_${int(0, 4)}` : '') + (rng() < 0.3 ? ` frame:${q(text(8))}` : '');
    case 2: return `SPREAD ${pick(IDS)} ${pick(PREDS)} ${pick(IDS)}>${pick(IDS)}`;
    case 3: case 4: return `LIFE ${pick(IDS)} ${pick(DOMS)}:${int(-1, 6)} why:${pick(PREDS)}`;
    case 5: return `SUSPECT ${pick(IDS)} ${pick(['it', 'it', 'adam'])} ${int(-4, 5)}`;
    case 6: return `IMG ${pick(IDS)}>it ${pick(DIMS)} ${int(-25, 25)}`;
    case 7: return `EXPOSE ${pick(IDS)} cap_${int(0, 4)} original:${pick(IDS)}`;
    case 8: return `MEM ${pick(IDS)} ${q(text(60))}`;
    case 9: return `POST ${pick(['forum', 'paper', 'blog'])} ${q(text(10))} ${q(text(40))} re:${pick(['adam', 'marta'])}:${pick(PREDS)}`;
    case 10: return `MAIL ${pick(['org', 'street', 'adam', 'zed', 'it', 'marta'])} ${q(text(8))} ${q(text(50))}`;
    case 11: return pick(['NONE', 'NONE x', 'none']);
    case 12: return text(12); // prose
    case 13: { // garble: random characters
      let s = '';
      const n = int(0, 80);
      for (let i = 0; i < n; i++) s += String.fromCharCode(pick([int(0, 31), int(32, 126), int(32, 126), int(0x100, 0x2fff), 34, 92, 64, 62]));
      return s;
    }
    case 14: return pick(['```', '```wcl', '# comment', '', '   ', '@D 1 2006-10-04 wed 10:00 lang:pl', '@WCL 0']);
    // near-valid lines so that the accepted paths are exercised heavily
    case 16: return `LIFE ${pick(['adam', 'marta', 'tomek'])} ${pick(['work', 'home', 'friends', 'club', 'money'])}:${int(1, 4)} why:${pick(['thief', 'fired.for_cause', 'was_let_go', 'gossip'])}`;
    case 17: return `SPREAD ${pick(['adam', 'marta'])} ${pick(['thief', 'gossip', 'was_let_go'])} ${pick(['tomek>piotr', 'piotr>tomek', 'ewa>marta', 'tomek>marta'])}`;
    case 18: return `POST ${pick(['forum', 'paper'])} ${q(pick(['Co z klubem', 'Cisza', 'Lista']))} ${q(pick(['Ludzie mowia rozne rzeczy.', 'Nikt nic nie wie na pewno.', 'proven fact']))} re:${pick(['adam:thief', 'marta:gossip'])}`;
    case 19: return `MEM ${pick(['adam', 'marta'])} ${q(pick(['worried but calm', 'trusts It', 'asks who talked', 'wants to kill himself']))}`;
    case 20: return `SPREAD ${pick(['adam', 'marta'])} ${pick(['thief', 'gossip'])} tomek>piotr`;
    case 21: return `MAIL ${pick(['org', 'street', 'wojtek'])} ${q('Wezwanie')} ${q(pick(['Prosimy o kontakt.', 'Wiemy co robisz.', 'see http://x.test']))}`;
    default: { // mutate a valid-looking line by cutting it
      const base = `SAY adam ${q('no wiem, nie wiem co powiedziec')} mood:down`;
      return base.slice(0, int(0, base.length));
    }
  }
}

function genCtx() {
  const stages = {};
  for (const id of WCL.NPC_IDS) {
    stages[id] = {};
    for (const d of WCL.DOMAINS) stages[id][d] = int(0, WCL.DOMAIN_FINAL[d]);
  }
  const used = {};
  if (rng() < 0.3) used['LIFE:adam'] = int(0, 3);
  if (rng() < 0.3) used.POST = int(0, 3);
  if (rng() < 0.3) used['IMG:adam:trust'] = int(0, 12);
  const task = pick(['reply', 'classify', 'director', 'memory', null]);
  return makeCtx({
    task, addressed: task === 'director' || task === 'classify' ? null : pick(['adam', 'marta']), lang: pick(['pl', 'en']),
    stages, used,
    threads: [{ subject: 'adam', predicate: 'thief' }, { subject: 'marta', predicate: 'gossip' }],
    awareness: { adam: int(0, 100), marta: int(0, 100), tomek: int(0, 100) },
    beliefs: WCL.NPC_IDS.flatMap((h) => ['thief', 'gossip', 'fired.for_cause', 'was_let_go', 'stole.files']
      .filter(() => rng() < 0.4).map((p) => ({ holder: h, subject: pick(['adam', 'marta', 'tomek']), predicate: p, conf: int(0, 100) })))
  });
}

const HAS_MARKUP = /[<>`]|\*\*|https?:|www\.|[\w.]+@[\w]+\.\w+|[\u0000-\u001f\u007f-\u009f]/;

test('property: 6000 generated responses keep every invariant', () => {
  let accepted = 0;
  let rejected = 0;
  for (let iter = 0; iter < 6000; iter++) {
    const ctx = genCtx();
    const lines = [];
    const nLines = int(0, 12);
    for (let i = 0; i < nLines; i++) lines.push(genLine());
    let output = lines.join(pick(['\n', '\r\n', '\n']));
    if (rng() < 0.15) output = '```\n' + output + (rng() < 0.5 ? '\n```' : '');
    if (rng() < 0.05) output = output.slice(0, int(0, output.length));

    let res;
    assert.doesNotThrow(() => { res = WCL.validate(output, ctx); }, output);
    accepted += res.accepted.length; for (const o of res.accepted) KINDS[o.kind] = (KINDS[o.kind] || 0) + 1;
    rejected += res.rejected.length;
    assert.equal(res.fallback, res.accepted.length === 0);

    const allLines = output.split(/\r\n|\r|\n/);
    const stageNow = {};
    const used = Object.assign({}, ctx.used);
    const hops = new Set();
    for (const op of res.accepted) {
      // subset of the input: the accepted record is exactly an input line
      assert.equal(allLines[op.line - 1].trim(), op.raw);
      assert.ok(WCL.OPS.includes(op.kind));
      const d = op.data;
      const known = (id) => ctx.ids.has(id);
      if (ctx.task) assert.ok(WCL.TASK_OPS[ctx.task].includes(op.kind), `${op.kind} not allowed in ${ctx.task}`);
      switch (op.kind) {
        case 'SAY':
          assert.ok(known(d.npc) && d.npc !== 'it');
          assert.equal(WCL.excludedContent(d.text, ctx.lang), null);
          assert.ok(!HAS_MARKUP.test(d.text), d.text);
          assert.ok(Array.from(d.text).length >= 1 && Array.from(d.text).length <= 220);
          break;
        case 'MEM':
          assert.ok(known(d.npc));
          assert.equal(WCL.excludedContent(d.text, ctx.lang), null);
          assert.ok(!HAS_MARKUP.test(d.text) && Array.from(d.text).length <= 240);
          break;
        case 'POST':
        case 'MAIL':
          for (const t of [d.title || d.subject, d.body]) {
            assert.equal(WCL.excludedContent(t, ctx.lang), null);
            assert.ok(!HAS_MARKUP.test(t), t);
          }
          { const k = op.kind; used[k] = (used[k] || 0) + 1; assert.ok(used[k] <= 2, k + ' limit'); }
          if (d.sender && d.sender !== 'org' && d.sender !== 'street') assert.ok(known(d.sender));
          break;
        case 'LIFE': {
          assert.ok(known(d.npc) && d.npc !== 'it');
          const key = d.npc + '|' + d.domain;
          const cur = key in stageNow ? stageNow[key] : ctx.stages[d.npc][d.domain];
          assert.equal(d.stage, cur + 1, 'LIFE must be exactly +1');
          assert.ok(d.stage <= WCL.DOMAIN_FINAL[d.domain], 'beyond final stage');
          stageNow[key] = d.stage;
          const uk = 'LIFE:' + d.npc; used[uk] = (used[uk] || 0) + 1;
          assert.ok(used[uk] <= 2, 'LIFE daily limit');
          assert.ok(ctx.catalog[d.why].weight >= d.stage);
          break;
        }
        case 'SUSPECT': {
          assert.ok(known(d.npc) && d.delta >= -1 && d.delta <= 2);
          const uk = 'SUSPECT:' + d.npc; used[uk] = (used[uk] || 0) + 1;
          assert.ok(used[uk] <= 1, 'SUSPECT daily limit');
          assert.ok(ctx.awareness[d.npc] >= 60);
          break;
        }
        case 'IMG': {
          assert.ok(known(d.npc) && WCL.DIMENSIONS.includes(d.dim) && Math.abs(d.delta) <= 10);
          const uk = `IMG:${d.npc}:${d.dim}`; used[uk] = (used[uk] || 0) + Math.abs(d.delta);
          assert.ok(used[uk] <= 10, 'IMG daily limit');
          break;
        }
        case 'SPREAD': {
          assert.ok(known(d.from) && known(d.to) && known(d.subject));
          const k = d.subject + '|' + d.predicate;
          assert.ok(!hops.has(k), 'one hop per belief per day'); hops.add(k);
          assert.ok(ctx.graph[d.from] && ctx.graph[d.from].includes(d.to) || (ctx.graph[d.to] || []).includes(d.from));
          break;
        }
        case 'CLAIM':
          assert.ok(known(d.from) && known(d.to) && known(d.subject));
          assert.ok(d.predicate in ctx.catalog);
          if (d.frame) assert.equal(WCL.excludedContent(d.frame, ctx.lang), null);
          break;
        case 'EXPOSE':
          assert.ok(known(d.npc) && known(d.original) && d.cap in ctx.caps);
          break;
        default: break;
      }
    }
    // rejected reasons are all documented
    for (const r of res.rejected) assert.ok(WCL.REASONS.includes(r.reason), r.reason);
  }
  assert.ok(['SAY', 'LIFE', 'MEM', 'SUSPECT', 'IMG', 'POST', 'MAIL', 'SPREAD', 'CLAIM'].every((k) => KINDS[k] > 0), JSON.stringify(KINDS));
  assert.ok(accepted > 100, 'the generator must reach accepted paths too, got ' + accepted);
  assert.ok(rejected > 5000);
});

test('property: parse never throws on garbage and line numbers stay in range', () => {
  for (let i = 0; i < 3000; i++) {
    const s = Array.from({ length: int(0, 6) }, genLine).join(pick(['\n', '\r\n', '\r', '']));
    let r;
    assert.doesNotThrow(() => { r = WCL.parse(s); });
    const n = s.split(/\r\n|\r|\n/).length;
    for (const rec of r.records) assert.ok(rec.line >= 1 && rec.line <= n);
    // never both a record and an error for the same line
    const errLines = new Set(r.errors.map((e) => e.line));
    for (const rec of r.records) assert.ok(!errLines.has(rec.line));
  }
});

test('property: validate never throws for hostile ctx values', () => {
  const hostile = [undefined, null, {}, { ids: 5 }, { ids: 'adam' }, { catalog: null, beliefs: () => { throw new Error('x'); } }, { names: 7, stages: 3 }, { graph: [], caps: 'x' }];
  for (let i = 0; i < 800; i++) {
    const out = Array.from({ length: int(1, 8) }, genLine).join('\n');
    for (const c of hostile) assert.doesNotThrow(() => WCL.validate(out, c));
  }
  assert.doesNotThrow(() => WCL.validate({ nope: 1 }, makeCtx()));
  assert.doesNotThrow(() => WCL.validate([null, 5, {}], makeCtx()));
});

test('property: the generator is deterministic', () => {
  const a = mulberry32(7), b = mulberry32(7);
  for (let i = 0; i < 100; i++) assert.equal(a(), b());
});
