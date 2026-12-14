/* WCL, the validator's shared checks: the context made ready, shapes of an op, counters, text and outcome rules. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./base.js'));
  else factory(root.WCL_KIT);
})(this, function (K) {
  'use strict';
  const { CONTROL_RE, DOMAIN_FINAL, END_REASONS, GIVE_KINDS, LIM, MARKUP_RE, PROOF_RE, URL_RE, excludedContent, fold, unknownName, wrongLanguage } = K;

/* ------------------------------------------------------------- validator */

  const toSet = (x) => (x instanceof Set ? new Set(x) : new Set(Array.isArray(x) ? x : []));
const fail = (reason, detail) => ({ reason, detail });
const isInt = (s) => /^[+-]?\d+$/.test(String(s));
function beliefConfs(ctx, q) {
    const b = ctx.beliefs;
    let found = [];
    if (typeof b === 'function') {   // data: a check is a function or a plain value
      let r; try { r = b(q); } catch (e) { r = null; }
      found = r == null || r === false ? [] : Array.isArray(r) ? r : [r];
    } else if (Array.isArray(b)) {
      found = b.filter((x) => x && (!q.holder || x.holder === q.holder) && (!q.subject || x.subject === q.subject) && x.predicate === q.predicate);
    }
    return found.map((x) => (typeof x === 'number' ? x : x && typeof x.conf === 'number' ? x.conf : 100));
  }
function prepare(ctx) {
    const c = ctx || {};
    const st = {
      lang: c.lang || null, task: c.task || null, addressed: c.addressed || null,
      ids: new Set([...toSet(c.ids), ...toSet(c.side)]),
      writers: c.writers ? toSet(c.writers) : null,
      moods: c.moods ? toSet(c.moods) : null,
      catalog: c.catalog || {}, domains: c.domains || DOMAIN_FINAL, stages: c.stages || {}, graph: c.graph || {},
      caps: c.caps || {}, awareness: c.awareness || {}, detected: toSet(c.detected), beliefs: c.beliefs,
      reversed: c.reversed || {}, threads: c.threads || [], reach: c.reach || {}, compared: c.compared || {},
      hopped: toSet(c.hopped), used: Object.assign({}, c.used || {}), local: new Map(), maxOps: c.maxOps || LIM.maxOps,
      names: null, said: new Set(), aliases: {}
    };
    // ctx.aliases: other names of a person (name forms, English equivalents) -> id, for an id written as a name.
    for (const [k, v] of Object.entries(c.aliases || {})) if (typeof v === 'string') st.aliases[fold(k)] = v;
    for (const t of Array.isArray(c.said) ? c.said : []) { const k = sameLine(t); if (k.length >= LIM.repeatMin) st.said.add(k); }
    if (c.names) {
      st.names = [];
      for (const n of [...toSet(c.names), ...st.ids]) for (const part of fold(n).split(/[\s'’-]+/)) if (part.length >= 3) st.names.push(part);
    }
    st.ctx = c;
    return st;
  }
function shape(r, nargs, keys, req) {
    if (r.args.length !== nargs) return fail('bad_attr', `expected ${nargs} positional arguments`);
    for (const k of Object.keys(r.attrs)) if (!keys.includes(k)) return fail('bad_attr', 'unknown attribute ' + k);
    for (const k of req || []) if (!(k in r.attrs)) return fail('bad_attr', 'missing attribute ' + k);
    return null;
  }
const pair = (s) => { const m = /^([a-z][a-z0-9_.]*)>([a-z][a-z0-9_.]*)$/.exec(s || ''); return m ? [m[1], m[2]] : null; };
const useCount = (st, key) => st.used[key] || 0;
const bump = (st, key, by) => { st.used[key] = useCount(st, key) + (by == null ? 1 : by); };
// One shared plain-text pipeline. opts: {max, lang, names, proof}
  function checkText(text, st, opts) {
    if (typeof text !== 'string' || text.trim() === '') return fail('bad_attr', 'empty text');
    if (Array.from(text).length > opts.max) return fail('too_long');
    if (CONTROL_RE.test(text)) return fail('control_chars');
    if (MARKUP_RE.test(text) || URL_RE.test(text)) return fail('markup_or_url');
    const ex = excludedContent(text, st.lang);
    if (ex) return fail('excluded_content', ex.category);
    if (opts.proof && PROOF_RE.test(text)) return fail('claims_proof');
    if (opts.lang && wrongLanguage(text, st.lang)) return fail('wrong_lang');
    if (opts.names && st.names) {
      const u = unknownName(text, st.names);
      if (u) return fail('unknown_name', u);
    }
    return null;
  }
const knownId = (st, id) => st.ids.has(id);
// An id written as a person's name ("mark", "Marka") becomes the id; anything else is returned unchanged.
function resolveId(st, x) {
    if (knownId(st, x)) return x;
    const k = fold(String(x || ''));
    return Object.prototype.hasOwnProperty.call(st.aliases, k) ? st.aliases[k] : x;
  }
// Normalised form for the repeat check: folded, letters and digits only, single spaces.
  function sameLine(t) { return fold(String(t == null ? '' : t)).replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }
// A mood outside the list never costs the line: common synonyms map onto the list, anything else is dropped (mood null).
  const MOOD_ALIAS = { curious: 'puzzled', confused: 'puzzled', surprised: 'puzzled', happy: 'warm', friendly: 'warm', cheerful: 'warm',
    sad: 'down', tired: 'down', worried: 'tense', nervous: 'tense', anxious: 'tense', suspicious: 'wary', cautious: 'wary',
    annoyed: 'angry', irritated: 'angry', neutral: 'calm', relaxed: 'calm' };
const DEFAULT_MOODS = new Set(['calm', 'tense', 'down', 'wary', 'warm', 'angry', 'puzzled']);
// = CATALOG_DATA.MOODS when ctx has none
  const moodOf = (st, m) => {
    if (m === undefined) return null;
    const k = String(m).toLowerCase(), a = MOOD_ALIAS[k] || k;
    return (st.moods || DEFAULT_MOODS).has(a) ? a : null;
  };
const knownPredicate = (st, p) => Object.prototype.hasOwnProperty.call(st.catalog, p);
// planAllows(plan, kind) -> bool. AGREE/GIVE/PROMISE need concede part|yes; END needs exit soon|now or stance shut.
  function planAllows(plan, kind) {
    if (!plan || typeof plan !== 'object') return false;
    if (kind === 'END') return plan.exit === 'soon' || plan.exit === 'now' || plan.stance === 'shut';
    return plan.concede === 'part' || plan.concede === 'yes';
  }
function outcome(r, st, kind, nargs, keys, req) {
    const e = shape(r, nargs, keys, req);
    if (e) return e;
    const npc = r.args[0];
    if (!knownId(st, npc) || npc === 'it') return fail('unknown_id', npc);
    if (st.task && npc !== st.addressed) return fail('wrong_addressee');
    if (!planAllows(st.ctx.plan, kind)) return fail('not_in_plan');
    if (useCount(st, kind) >= 1) return fail('daily_limit', 'one per reply');
    const data = { npc };
    if (kind === 'END') {
      if (!END_REASONS.includes(r.args[1])) return fail('bad_attr', 'reason');
      data.reason = r.args[1];
    } else {
      if (kind === 'GIVE') {
        if (!GIVE_KINDS.includes(r.args[1])) return fail('bad_attr', 'fact|file');
        data.item = r.args[1];
      }
      const idx = kind === 'GIVE' ? 2 : 1;
      if (!r.quoted[idx]) return fail('bad_attr', 'what must be quoted');
      const t = checkText(r.args[idx], st, { max: LIM.outcome, lang: true, names: true });
      if (t) return t;
      data.what = r.args[idx];
      if (kind === 'PROMISE') {
        const today = Number.isFinite(st.ctx.day) ? st.ctx.day : 0, d = r.attrs.day;
        if (!isInt(d) || /^[+-]/.test(d)) return fail('bad_attr', 'day');
        const n = parseInt(d, 10);
        if (n < today || n > today + LIM.promiseDays) return fail('bad_attr', 'day range');
        data.day = n;
      }
    }
    bump(st, kind);
    return { data };
  }

  Object.assign(K, { fail, isInt, beliefConfs, prepare, shape, pair, useCount, bump, checkText, knownId, resolveId, sameLine, moodOf, knownPredicate, planAllows, outcome });
  return K;
});
