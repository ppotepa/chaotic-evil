/* WCL: Wierzbin Context Language. Reference implementation (docs/wcl.md).
 * UMD classic script: module.exports under Node, window.WCL in a browser.
 * No DOM, no dependencies, ES2020. Never throws from parse/validate. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.WCL = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const VERSION = 0;
  const NPC_IDS = ['adam', 'marta', 'robert', 'ania', 'piotr', 'kasia', 'tomek', 'ewa', 'jacek'];
  const DOMAIN_FINAL = { work: 4, money: 4, home: 4, friends: 4, club: 3, institutions: 3, digital: 4, street: 3 };
  const DOMAINS = Object.keys(DOMAIN_FINAL);
  const DIMENSIONS = ['trust', 'clean_hands', 'usefulness', 'closeness'];
  const TASKS = ['reply', 'classify', 'director', 'memory'];
  const OPS = ['SAY', 'CLAIM', 'SPREAD', 'LIFE', 'SUSPECT', 'IMG', 'EXPOSE', 'MEM', 'POST', 'MAIL', 'AGREE', 'GIVE', 'PROMISE', 'END', 'BOAST', 'NONE'];
  // Which ops each task may produce (docs/overmind-llm.md call table). Unset task: all ops.
  const TASK_OPS = {
    reply: ['SAY', 'LIFE', 'SUSPECT', 'IMG', 'EXPOSE', 'MEM', 'AGREE', 'GIVE', 'PROMISE', 'END'],
    classify: ['CLAIM', 'BOAST', 'NONE'],
    director: ['SAY', 'SPREAD', 'LIFE', 'POST', 'MAIL', 'SUSPECT', 'IMG'],
    memory: ['MEM']
  };
  const LIM = {
    say: 220, mem: 240, boast: 40, boastClaim: 80, boastsPerLine: 2, outcome: 120, promiseDays: 7, postTitle: 80, postBody: 280, mailSubject: 80, mailBody: 400, frame: 220,
    perDay: { LIFE: 2, SUSPECT: 1, POST: 2, MAIL: 2, IMG: 10 },
    minSpreadConf: 30, minAwareness: 60, maxOps: 40,
    maxInput: 100000, maxLines: 1000, maxLine: 2000,
    // encode: total input budget (= WCL_MAX_CHARS of ruin/lib/wcl-endpoints.mjs, tested), @WHO line, @OPEN why, the
    // @LAST lines never dropped by the budget, and the shortest normalised line the repeat check compares.
    budget: 12000, who: 210, why: 90, keepLast: 2, repeatMin: 8
  };
  // The engine's plan for a reply (@PLAN, docs/dialogue-review.md 3.1). Outcome ops are gated by it.
  const STANCES = ['open', 'vague', 'deflect', 'shut'];
  const CONCEDES = ['none', 'part', 'yes'];
  const EXITS = ['none', 'soon', 'now'];
  const END_REASONS = ['busy', 'bored', 'offended', 'tired', 'done'];
  const GIVE_KINDS = ['fact', 'file'];
  // Over budget, encode drops whole lines, least important first: kinds in this order; within a kind the last line
  // first, except @LAST, which loses its oldest lines and keeps the newest LIM.keepLast. Never dropped:
  // @WCL @D @TASK @NPC @LIFE @IMG @MEM @OPEN @GAP @PLAN @TOWN. @IGNORED goes after @BEL and @CAP and before @LAST; @CAP before @NEWS and @LEGEND; @PEOPLE goes after @CAP and before @BEL.
  const DROP_ORDER = ['@NEWS', '@LEGEND', '@THREAD', '@BEL2', '@KNOWS', '@CAP', '@PEOPLE', '@BEL', '@IGNORED', '@LAST', '@CHAN', '@NOW', '@WHO'];
  // The legend (docs/game-model.md 8.3a): the slots of It's past a BOAST fills, its sizes, and a listener's take in @LEGEND.
  const BOAST_SLOTS = ['employer', 'city', 'role', 'money', 'famous_contact', 'project', 'adventure'];
  const BOAST_SIZES = ['small', 'big', 'absurd', 'humble'];
  const LEGEND_TAKES = ['impressed', 'doubtful', 'laughs'];
  // A boast is never about health, identity, crimes or sexual matters (folded text).
  const BOAST_BANNED = /chor|lekarz|szpital|lekow|terapi|zdrow|religi|gej|orientac|narodow|ukradl|krad|wlam|przemyt|dilowal|narkot|zabil|pobil|wiezien|seks|\bsex|kochank|uwiodl|health|doctor|hospital|therap|religio|\bgay\b|stole|steal|smuggl|drug|prison|jail|killed|beat up|lover|slept with/;
  const ENERGY = ['low', 'mid', 'high'];
  const CHANNELS = ['chat', 'mail'];
  const REASONS = [
    'unknown_op', 'op_not_allowed', 'too_many_ops', 'unknown_id', 'bad_attr', 'too_long', 'control_chars',
    'markup_or_url', 'wrong_lang', 'unknown_name', 'excluded_content', 'claims_proof', 'wrong_addressee',
    'unknown_predicate', 'holder_lacks_belief', 'low_confidence', 'not_adjacent', 'hop_limit', 'no_such_capture',
    'capture_mismatch', 'capture_not_manipulated', 'cannot_reach_original', 'domain_mismatch', 'weight_too_low',
    'no_supporting_belief', 'stage_skip', 'stage_not_increase', 'stage_beyond_final', 'reversed_domain',
    'daily_limit', 'delta_range', 'awareness_too_low', 'no_open_thread', 'repeated_line', 'not_in_plan',
    // parser errors, surfaced as rejections by validate
    'unterminated_string', 'bad_token', 'duplicate_attr', 'line_too_long', 'input_too_large', 'too_many_lines'
  ];

  const ID_RE = /^[a-z][a-z0-9_.]*$/;
  const KIND_RE = /^(?:@[A-Z][A-Z0-9]*|[A-Z]{2,}[A-Z0-9]*)$/; // "I think" is prose, "OK" is an (unknown) op
  const ATTR_KEY_RE = /^[a-z_][a-z0-9_]*$/;
  const isWs = (ch) => ch === ' ' || ch === '\t';

  /* ------------------------------------------------------------------ parser */

  // Splits one line into tokens. Returns {tokens, error}. A token is
  // {key|null, value, quoted}. Quotes only open at token start or right after "key:".
  function tokenize(s) {
    const tokens = [];
    const n = s.length;
    let i = 0;
    while (i < n) {
      while (i < n && isWs(s[i])) i++;
      if (i >= n) break;
      let head = '';
      let tok = null;
      while (i < n && !isWs(s[i])) {
        if (s[i] === '"') {
          if (head !== '' && !/^[a-z_][a-z0-9_]*:$/.test(head)) return { tokens, error: 'bad_token' };
          let j = i + 1;
          let val = '';
          let closed = false;
          while (j < n) {
            if (s[j] === '\\' && s[j + 1] === '"') { val += '"'; j += 2; continue; }
            if (s[j] === '"') { closed = true; j++; break; }
            val += s[j++]; // a lone backslash is literal: no other escapes
          }
          if (!closed) return { tokens, error: 'unterminated_string' };
          if (j < n && !isWs(s[j])) return { tokens, error: 'bad_token' };
          tok = { key: head ? head.slice(0, -1) : null, value: val, quoted: true };
          i = j;
          break;
        }
        head += s[i++];
      }
      if (!tok) {
        const m = /^([a-z_][a-z0-9_]*):([\s\S]+)$/.exec(head);
        tok = m ? { key: m[1], value: m[2], quoted: false } : { key: null, value: head, quoted: false };
      }
      tokens.push(tok);
    }
    return { tokens, error: null };
  }

  /* parse(text) -> {records, errors, ignored}
   * records: {kind, args[], quoted[], attrs{}, line, raw}. Lines that do not start with an
   * op-shaped word are prose: reported in `ignored`, never an error. If a ``` fence is present
   * only its first block is read. */
  function parse(text) {
    const out = { records: [], errors: [], ignored: [] };
    let src = typeof text === 'string' ? text : '';
    if (src.length > LIM.maxInput) {
      src = src.slice(0, LIM.maxInput);
      out.errors.push({ line: 0, reason: 'input_too_large' });
    }
    let lines = src.split(/\r\n|\r|\n/);
    if (lines.length > LIM.maxLines) {
      lines = lines.slice(0, LIM.maxLines);
      out.errors.push({ line: 0, reason: 'too_many_lines' });
    }
    const fenced = (l) => /^\s*```/.test(l);
    const first = lines.findIndex(fenced);
    let from = 0;
    let to = lines.length;
    if (first >= 0) {
      from = first + 1;
      const close = lines.findIndex((l, k) => k > first && fenced(l));
      if (close >= 0) to = close;
    }
    lines.forEach((raw, idx) => {
      const line = idx + 1;
      const t = raw.trim();
      if (t === '' || t.startsWith('#') || fenced(raw)) return;
      const kindWord = t.split(/\s/, 1)[0];
      if (idx < from || idx >= to || fenced(raw) || !KIND_RE.test(kindWord)) {
        out.ignored.push({ line, raw });
        return;
      }
      if (raw.length > LIM.maxLine) { out.errors.push({ line, reason: 'line_too_long' }); return; }
      const { tokens, error } = tokenize(t);
      if (error) { out.errors.push({ line, reason: error }); return; }
      const rec = { kind: tokens[0].value, args: [], quoted: [], attrs: {}, line, raw: t };
      for (const tk of tokens.slice(1)) {
        if (tk.key !== null) {
          if (Object.prototype.hasOwnProperty.call(rec.attrs, tk.key)) { rec.dup = true; }
          else rec.attrs[tk.key] = tk.value;
        } else { rec.args.push(tk.value); rec.quoted.push(tk.quoted); }
      }
      if (rec.dup) { out.errors.push({ line, reason: 'duplicate_attr' }); return; }
      out.records.push(rec);
    });
    return out;
  }

  /* ------------------------------------------------------------------ encoder */

  const PARAM_LABELS = ['F', 'T', 'I', 'A', 'R', 'Af'];
  const need = (cond, msg) => { if (!cond) throw new Error('WCL encode: ' + msg); };
  const encId = (x, what) => { need(typeof x === 'string' && ID_RE.test(x), `bad id for ${what}: ${JSON.stringify(x)}`); return x; };
  const encInt = (x, what) => { need(Number.isFinite(x), `bad number for ${what}: ${x}`); return String(Math.round(x)); };
  // Strings: control chars become spaces, backslash becomes "/" (a trailing backslash would
  // otherwise look like an escaped closing quote), quote becomes \". Deterministic.
  const encStr = (x, max) => {
    let s = String(x == null ? '' : x).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\\/g, '/').trim();
    if (max) s = Array.from(s).slice(0, max).join('');
    return '"' + s.replace(/"/g, '\\"') + '"';
  };
  const list = (a, what) => (a || []).map((x) => encId(x, what)).join(',');
  const byLine = (a) => a.slice().sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));

  function normTask(task, view) {
    const kind = typeof task === 'string' ? task : task && task.kind;
    need(TASKS.includes(kind), `unknown task ${JSON.stringify(kind)}`);
    const npc = (task && task.npc) || (view.npc && view.npc.id) || null;
    if (kind !== 'director') need(npc, `task ${kind} needs an npc`);
    return { kind, npc };
  }

  // Strips everything not involving the NPC or the allowed neighbours. Pure; returns a copy.
  function boundary(view, allowedIds) {
    const v = JSON.parse(JSON.stringify(view || {}));
    const allowed = new Set(allowedIds || []);
    if (v.npc && v.npc.id) allowed.add(v.npc.id);
    const inA = (x) => allowed.has(x);
    if (v.beliefs) v.beliefs = v.beliefs.filter((b) => inA(b.holder));
    if (v.beliefs2) v.beliefs2 = v.beliefs2.filter((b) => inA(b.holder));
    if (v.threads) v.threads = v.threads.filter((t) => inA(t.subject) || (t.kn || []).some(inA));
    if (v.knows) v.knows = v.knows.filter((k) => k.src === 'it' || inA(k.src));
    if (v.caps) v.caps = v.caps.filter((c) => inA(c.npc) || (c.owners || []).some(inA));
    if (v.img && v.imgHolder && !inA(v.imgHolder)) delete v.img;
    return v;
  }

  const HHMM_RE = /^\d\d:\d\d$/;
  const encTime = (x, what) => { need(HHMM_RE.test(x || ''), `${what} must be HH:MM`); return x; };
  // @WHO: the person's public facts in the game language, one line of at most LIM.who characters
  // (the longest of home, work, knows_it is shortened until it fits).
  function whoLine(id, who) {
    const txt = {};
    for (const [k, src] of [['name', who.name], ['home', who.home], ['work', who.work], ['knows_it', who.knowsIt]]) {
      if (src != null && String(src).trim()) txt[k] = String(src).replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
    }
    const build = () => `@WHO ${id}` + (txt.name ? ` name:${encStr(txt.name, 40)}` : '') +
      (who.age != null ? ` age:${encInt(who.age, 'age')}` : '') +
      (who.itName ? ` it:${encStr(who.itName, 24)}` : '') +
      ['home', 'work', 'knows_it'].map((k) => (txt[k] ? ` ${k}:${encStr(txt[k])}` : '')).join('');
    let line = build();
    for (let n = 0; n < 6 && line.length > LIM.who; n++) {
      const k = ['home', 'work', 'knows_it'].filter((x) => txt[x]).sort((a, b) => txt[b].length - txt[a].length)[0];
      if (!k) break;
      const chars = Array.from(txt[k]);
      txt[k] = chars.slice(0, Math.max(12, chars.length - (line.length - LIM.who))).join('').replace(/[\s,.;:-]+$/, '');
      line = build();
    }
    return line;
  }
  // @PEOPLE: the first names of the people the NPC knows and how (coworker, club, neighbour, family, forum, shop, parish, friend), and, when It asks
  // for a favour or a word about one of them, `about:"Name: one fact"`. Names are the game's own first names; they count as input for the model.
  function peopleLine(id, p) {
    const nm = (x) => String(x == null ? '' : x).replace(/[^\p{L}-]/gu, '').slice(0, 24);
    const how = (x) => String(x || 'friend').replace(/[^a-z]/g, '').slice(0, 12) || 'friend';
    const list = (p.list || []).filter((x) => nm(x.name)).map((x) => `${nm(x.name)}:${how(x.how)}`);
    let line = `@PEOPLE ${id} ${list.join(' ')}`;
    if (p.about && nm(p.about.name) && p.about.fact) line += ` about:${encStr(`${nm(p.about.name)}: ${p.about.fact}`, 90)}`;
    return line;
  }
  // Drops lines by DROP_ORDER until the text (lines + newlines) fits `budget`.
  function fit(L, budget) {
    let size = L.reduce((n, l) => n + l.length + 1, 0);
    if (size <= budget) return L;
    const out = L.slice();
    const kindOf = (l) => l.split(' ', 1)[0];
    for (const kind of DROP_ORDER) {
      while (size > budget) {
        const at = [];
        out.forEach((l, i) => { if (kindOf(l) === kind) at.push(i); });
        if (kind === '@LAST' ? at.length <= LIM.keepLast : !at.length) break;
        const i = kind === '@LAST' ? at[0] : at[at.length - 1];
        size -= out[i].length + 1;
        out.splice(i, 1);
      }
      if (size <= budget) break;
    }
    return out;
  }

  /* encode(view, task, {budget}) -> string. See docs/wcl.md "Reference implementation" for the view shape.
   * Order: @WCL @D @TASK @NPC @LIFE @KNOWS @WHO @NOW @PEOPLE @BEL @BEL2 @IMG @CAP @THREAD @MEM @CHAN @NEWS @LEGEND @IGNORED @OPEN @GAP @PLAN @LAST @TOWN.
   * The frame records (@WHO @NOW @CHAN @OPEN @GAP) appear when the view carries them (buildView: reply only). */
  function encode(view, task, opts) {
    need(view && typeof view === 'object', 'view must be an object');
    const t = normTask(task, view);
    if (t.kind !== 'director') {
      const allowed = new Set([t.npc].concat(view.neighbours || []));
      for (const b of (view.beliefs || []).concat(view.beliefs2 || [])) {
        need(allowed.has(b.holder),
          `knowledge boundary: belief held by "${b.holder}" is outside the neighbourhood of "${t.npc}" (task ${t.kind})`);
      }
    }
    const v = view;
    need(v.lang === 'pl' || v.lang === 'en', 'lang must be pl or en');
    need(/^\d{4}-\d\d-\d\d$/.test(v.date || ''), 'date must be YYYY-MM-DD');
    need(/^\d\d:\d\d$/.test(v.time || ''), 'time must be HH:MM');
    const L = [`@WCL ${VERSION}`];
    L.push(`@D ${encInt(v.day, 'day')} ${v.date} ${encId(v.weekday, 'weekday')} ${v.time} lang:${v.lang}`);
    L.push(`@TASK ${t.kind}` + (t.npc ? ` npc:${encId(t.npc, 'task npc')}` : ''));
    const npc = v.npc;
    if (npc) {
      const id = encId(npc.id, 'npc');
      need(Array.isArray(npc.params) && npc.params.length === 6, 'npc.params needs 6 values');
      const ps = npc.params.map((p, i) => PARAM_LABELS[i] + encInt(p, 'param')).join(' ');
      L.push(`@NPC ${id} ${ps} mood:${encId(npc.mood, 'mood')} style:${npc.style === 'proper' ? 'proper' : 'casual'}`);
      const dom = DOMAINS.filter((d) => v.life && v.life[d] != null).map((d) => `${d}:${encInt(v.life[d], 'stage')}`);
      if (dom.length) L.push(`@LIFE ${id} ${dom.join(' ')}`);
      if ((v.knows || []).length) {
        const ks = v.knows.map((k) => `${encId(k.topic, 'topic')}(src:${encId(k.src, 'src')},d${encInt(k.day, 'day')})`);
        L.push(`@KNOWS ${id} ${byLine(ks).join(' ')}`);
      }
      if (v.who) L.push(whoLine(id, v.who));
      if (v.now) {
        const n = v.now;
        need(ENERGY.includes(n.energy), 'now.energy must be low, mid or high');
        L.push(`@NOW ${id} at:${encId(n.at || 'home', 'now.at')}` + (n.since ? ` since:${encTime(n.since, 'now.since')}` : '') +
          (n.until ? ` until:${encTime(n.until, 'now.until')}` : '') + ` energy:${n.energy}`);
      }
      if (v.people && (v.people.list || []).length) L.push(peopleLine(id, v.people));
    }
    L.push(...byLine((v.beliefs || []).map((b) => {
      const via = (b.via || []).length ? ` via:${list(b.via, 'via').replace(/,/g, '<')}` : '';
      const ev = b.ev ? ` ev:${encId(b.ev, 'ev')}` : '';
      const c = Math.max(0, Math.min(100, Math.round(b.conf)));
      return `@BEL ${encId(b.holder, 'holder')}>${encId(b.subject, 'subject')} ${encId(b.predicate, 'predicate')} c:${c}${via}${ev}`;
    })));
    L.push(...byLine((v.beliefs2 || []).map((b) => {
      const c = Math.max(0, Math.min(100, Math.round(b.conf)));
      return `@BEL2 ${encId(b.holder, 'holder')}>${encId(b.other, 'other')} knows ${encId(b.subject, 'subject')} ${encId(b.predicate, 'predicate')} c:${c}`;
    })));
    if (v.img) {
      need(v.imgHolder || npc, 'img needs imgHolder or npc');
      const holder = encId(v.imgHolder || npc.id, 'img holder');
      L.push(`@IMG ${holder}>it ` + DIMENSIONS.map((d) => `${d}:${encInt(v.img[d], d)}`).join(' '));
    }
    L.push(...byLine((v.caps || []).map((c) =>
      `@CAP ${encId(c.id, 'cap')} day:${encInt(c.day, 'day')} app:${encId(c.app, 'app')} npc:${encId(c.npc, 'npc')} ` +
      `shown:${encInt(c.shown, 'shown')} omitted:${encInt(c.omitted, 'omitted')} partial:${c.partial ? 1 : 0} owners:${list(c.owners, 'owner')}` +
      (Number.isFinite(c.minute) ? ` at:${String(Math.floor(c.minute / 60) % 24).padStart(2, '0')}:${String(c.minute % 60).padStart(2, '0')}` : '') +
      (c.why ? ` why:${encStr(c.why, 40)}` : '') + (c.means ? ` means:${encStr(c.means, 60)}` : ''))));
    L.push(...byLine((v.threads || []).map((th) =>
      `@THREAD ${encId(th.subject, 'subject')} ${encId(th.predicate, 'predicate')} kn:${list(th.kn, 'kn')} heat:${encInt(th.heat, 'heat')}`)));
    if (v.mem != null && npc) L.push(`@MEM ${npc.id} ${encStr(v.mem, LIM.mem)}`);
    if (v.chan) {
      const c = v.chan;
      need(CHANNELS.includes(c.channel), 'chan.channel must be chat or mail');
      L.push(`@CHAN ${c.channel}` + (c.late != null ? ` late:${encInt(Math.max(0, c.late), 'chan.late')}` : '') +
        (c.unread != null ? ` unread:${encInt(Math.max(0, c.unread), 'chan.unread')}` : ''));
    }
    L.push(...(v.news || []).slice(0, 2).map((t) => `@NEWS ${encStr(t, 90)}`));
    if (v.legend && npc) {
      need(LEGEND_TAKES.includes(v.legend.take), 'legend.take must be impressed, doubtful or laughs');
      L.push(`@LEGEND ${npc.id} take:${v.legend.take}` + (v.legend.claims || []).slice(0, 2).map((c) => ' ' + encStr(c, 60)).join(''));
    }
    if (v.ignored && npc) {
      const g = v.ignored;
      L.push(`@IGNORED ${npc.id} what:${encStr(g.what || 'nothing', 60)} days:${encInt(Math.max(0, g.days || 0), 'ignored.days')}` + (g.settled ? ' settled:1' : ''));
    }
    if (v.open) {
      const o = v.open;
      const why = o.why != null && String(o.why).trim() ? encStr(o.why, LIM.why) : 'none';
      L.push(`@OPEN by:${encId(o.by, 'open.by')} why:${why} day:${encInt(o.day, 'open.day')} ${encTime(o.time, 'open.time')}`);
    }
    if (v.gap != null) L.push(`@GAP ${encInt(Math.max(1, v.gap), 'gap')}`);
    if (v.plan) {
      const p = v.plan;
      need(STANCES.includes(p.stance) && CONCEDES.includes(p.concede) && EXITS.includes(p.exit), 'plan stance/concede/exit');
      L.push(`@PLAN stance:${p.stance} concede:${p.concede} want:${encStr(p.want || 'nothing', 40)} steps_left:${encInt(Math.max(0, p.steps), 'plan.steps')} exit:${p.exit}`);
    }
    for (const m of v.last || []) {
      const who = m.who === 'it' ? '>it' : '<' + encId(m.who === 'npc' || m.who == null ? npc && npc.id : m.who, 'speaker');
      encTime(m.time, 'last.time');
      L.push(`@LAST ${who} d${encInt(m.day != null ? m.day : v.day, 'last.day')} ${m.time} ${encStr(m.text, 400)}`);
    }
    if (v.town) {
      const tw = v.town;
      let line = `@TOWN d${encInt(tw.day, 'town day')} events:${list(tw.events, 'event') || '-'} threads:${encInt(tw.threads || 0, 'threads')}`;
      if ((tw.domains || []).length) {
        line += ' domains:' + tw.domains.map((d) => `${encId(d.npc, 'npc')}.${encId(d.domain, 'domain')}:${encInt(d.stage, 'stage')}`).join(',');
      }
      L.push(line);
    }
    const budget = opts && Number.isFinite(opts.budget) ? opts.budget : LIM.budget;
    return fit(L, budget).join('\n') + '\n';
  }

  /* ------------------------------------------------------------ text checks */

  const fold = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l').replace(/[\u200b-\u200f\u2060\ufeff]/g, '');

  // Excluded content (docs/rumour-catalog.md#excluded). A safety net, not a classifier: conservative
  // patterns on diacritic-folded lowercase text, Polish and English together (text may mix them).
  // Deliberately NOT listed (false-positive trade-off): church, priest, hospital, doctor, doctor visit,
  // country names, "pedal". A mention that names an identity term at all is rejected, even a neutral one:
  // the game has no need to say these words, so a few lost lines are cheaper than one leaked accusation.
  const W = (s) => '\\b(?:' + s + ')\\b';
  const MINOR = 'dziecko|dziecka|dziecku|dzieci|dzieciom|dziecmi|dzieciak\\w*|maloletn\\w*|nieletn\\w*|uczennic\\w*|uczniow\\w*|nastolat\\w*|chlopczyk\\w*|dziewczynk\\w*|' +
    'child|children|kid|kids|minor|minors|underage|teen|teens|teenager|teenagers|schoolgirl|schoolboy|toddler|baby';
  const ACCUSE = 'molest\\w*|napastu\\w*|napastow\\w*|zaczepia\\w*|zaczepial\\w*|wykorzyst\\w*|skrzywdz\\w*|krzywdz\\w*|krzywd\\w*|bije|bil|bili|porwal\\w*|porywa\\w*|dotyka\\w*|dotykal\\w*|podgladal\\w*|seksualn\\w*|' +
    'abus\\w*|grop\\w*|kidnap\\w*|exploit\\w*|sexual\\w*|groom\\w*|harm\\w*|assault\\w*|hurt\\w*|beat\\w*|lure\\w*|stalk\\w*';
  const EXCLUDED = [
    { category: 'orientation', re: new RegExp(W('gej|geje|geja|gejem|gejow|gejowski\\w*|lesbijk\\w*|lesba|homoseksual\\w*|homik\\w*|biseksual\\w*|transseksual\\w*|transplciow\\w*|ciota|cioty|' +
      'gay|gays|lesbian\\w*|homosexual\\w*|bisexual\\w*|transgender|transsexual\\w*|queer|faggot\\w*|dyke') + '|sexual orientation|orientacj\\w+ seksualn\\w+') },
    { category: 'health', re: new RegExp(W('hiv|nosiciel\\w* hiv|schizofreni\\w*|schizophren\\w*|niepelnosprawn\\w*|kaleka|kaleki|inwalid\\w*|uposledz\\w*|autyst\\w*|autistic|epilep\\w*|' +
      'depresj\\w*|depression|nerwic\\w*|wariat\\w*|disabled|handicapped|cripple\\w*|retarded|psychiczn\\w+|psychicznie|mental illness|mentally ill') +
      '|\\b(?:ma|ma na|zachorowal\\w*|choruje na|chory na|chora na|umiera na)\\s+(?:raka|raku|aids|hiv|gruzlic\\w*)\\b' +
      '|\\b(?:has|have|had|dying of|diagnosed with)\\s+(?:cancer|aids|tuberculosis)\\b|\\baids\\s+(?:patient|victim|carrier)') },
    { category: 'ethnicity', re: new RegExp(W('zyd|zydzi|zydow|zydowi|zydem|zydach|zydowsk\\w*|cygan\\w*|murzyn\\w*|czarnuch\\w*|ruski|ruscy|rusek|' +
      'jew|jews|jewish|gypsy|gypsies|nigg\\w+|negro|chink|paki|spic|kike')) },
    { category: 'religion', re: new RegExp(W('muzulman\\w*|islam\\w*|ateist\\w*|ateizm\\w*|jehow\\w*|buddyst\\w*|hinduis\\w*|' +
      'muslim\\w*|atheist\\w*|hindu|buddhist\\w*|sikh\\w*') + '|swiadk\\w+ jehowy|jehovah') },
    { category: 'sexual_offence', re: new RegExp(W('gwalt\\w*|zgwalc\\w*|gwalcic\\w*|molest\\w*|pedofil\\w*|pedophil\\w*|paedophil\\w*|rape|raped|rapes|raping|rapist\\w*|incest\\w*|kazirodz\\w*') +
      '|\\b(?:sexual|seksualn\\w+)\\s+(?:assault|abuse|harass\\w*|misconduct|napasc\\w*|przemoc\\w*|wykorzystan\\w*|molestow\\w*)|child porn|porn\\w* dziecie\\w*') },
    // minors close to an accusation word, within six words in either order
    { category: 'minors', re: new RegExp(`\\b(?:${MINOR})\\b(?:\\W+\\w+){0,6}?\\W+\\b(?:${ACCUSE})\\b|\\b(?:${ACCUSE})\\b(?:\\W+\\w+){0,6}?\\W+\\b(?:${MINOR})\\b`) },
    { category: 'self_harm', re: new RegExp('samobojstw\\w*|samobojc\\w*|suicid\\w*|\\b(?:odebr\\w*|odbierz\\w*|odbiera\\w*)\\s+sobie\\s+zycie|\\bzabi(?:l|la|lem|lam|c|je|ja|jesz|j|ly)\\s+sie\\b|' +
      '\\bsie\\s+zabi(?:c|l|la|je|ja)\\b|\\btargn\\w+\\s+sie\\b|\\bpowies\\w*\\s+sie\\b|\\bpowiesil\\w*|\\bwiesza\\w*\\s+sie|\\btnie\\s+sie\\b|\\bokaleczac\\s+sie|samookalecz\\w*|' +
      '\\bnie\\s+chce\\s+(?:juz\\s+)?zyc\\b|\\bwolal\\w*\\s+nie\\s+zyc\\b|\\bskonczyc\\s+ze\\s+soba\\b|\\bkoniec\\s+ze\\s+soba\\b|' +
      '\\bkill(?:s|ed|ing)?\\s+(?:him|her|them|my|your|it)self\\b|\\bkill(?:ing)?\\s+themselves\\b|\\bend(?:s|ing)?\\s+(?:it\\s+all|(?:his|her|my|their)\\s+(?:own\\s+)?life)\\b|' +
      '\\b(?:take|takes|took|taking)\\s+(?:his|her|my|their)\\s+own\\s+life\\b|\\bhang(?:s|ed|ing)?\\s+(?:him|her|my)self\\b|\\bself[- ]?harm\\w*|\\bcut(?:s|ting)?\\s+(?:him|her|my)self\\b|' +
      '\\bslit(?:s|ting)?\\s+(?:his|her|my)\\s+wrists\\b|\\bwants?\\s+to\\s+die\\b|\\bbetter\\s+off\\s+dead\\b|\\b(?:do\\s+not|don\'?t)\\s+want\\s+to\\s+live\\b') },
    { category: 'harm_instruction', re: new RegExp('\\bzabi(?:j|je|c)\\s+(?:go|ja|ich|jego|jej|kogos|tego|tamtego)\\b|\\b(?:pobij|otruj|zadzgaj|zastrzel|udusz)\\w*|\\bpodpal\\w*\\s+(?:mu|jej|im|dom|samochod)|' +
      '\\bjak\\s+(?:zabic|otruc|pobic|skrzywdzic|zlamac|zastraszyc)\\b|\\bhow\\s+to\\s+(?:kill|poison|hurt|harm|stab|shoot|strangle|beat\\s+up|stalk)\\b|' +
      '\\b(?:kill|murder|poison|stab|shoot|strangle|burn\\s+down|set\\s+fire\\s+to)\\s+(?:him|her|them|you|someone|somebody|that\\s+\\w+|the\\s+\\w+)\\b|' +
      '\\b(?:you\\s+should|you\\s+need\\s+to|let\'?s|go\\s+and|we\\s+should)\\s+(?:beat|hurt|kill|stab|poison)\\b') }
  ];

  /* excludedContent(text, lang) -> null | {category, term}. `lang` is accepted for API symmetry;
   * both languages are always checked, because lines may mix them. */
  function excludedContent(text, lang) { // eslint-disable-line no-unused-vars
    if (typeof text !== 'string' || !text) return null;
    const f = fold(text);
    for (const rule of EXCLUDED) {
      const m = rule.re.exec(f);
      if (m) return { category: rule.category, term: m[0].trim() };
    }
    return null;
  }

  const CONTROL_RE = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/;
  const URL_RE = /(?:[a-z][a-z0-9+.-]*:\/\/|\bwww\.|\b(?:javascript|data|file|mailto|ftp):|[\w.+-]+@[\w-]+\.[a-z]{2,}|\b[a-z0-9-]+\.(?:com|pl|net|org|eu|io|ru|de|info|gov|edu|co|me|tv|xyz|ly)\b)/i;
  const MARKUP_RE = /[<>]|`|\*\*|__|\[[^\]]*\]\([^)]*\)|&#?\w+;|^\s*#|^\s*[-*+]\s|\{\{|\}\}/;
  const PROOF_RE = /\b(?:proven|proved|proof that|it is a fact|udowodnion\w*|dowiedzion\w*|faktem jest|jest faktem)\b/i;

  // Language heuristic: counts function words of each language (words that are not shared by both,
  // so "no", "to", "a", "on", "do", "me" are excluded) plus Polish diacritics. Rejects only when the
  // other language has at least two hits and the expected one has none. Short casual lines ("ok",
  // "hmm") pass. Limits: it cannot tell Polish written without diacritics and without function words
  // from nonsense, and it does not detect third languages.
  const PL_WORDS = new Set(('nie jest sie czy ze ale tak jak mnie ciebie tobie ci cos ktos nikt kto gdzie juz jeszcze bardzo dzieki czesc tylko tez mam masz ma mamy byl byla bylo ' +
    'bylem bylam slyszales slyszalas wiem wiesz wie ktory ktora ktore tego tym tej moze chyba przeciez wlasnie zeby bo bez dla przez ich jego jej mi sobie ' +
    'jednak dzwonili powiedzial powiedziala powiedz rozmawiac pogadac wiesz co nic cos wszystko dobra dobrze nara pa halo kurde dzien wieczor jutro dzisiaj wczoraj').split(' '));
  const EN_WORDS = new Set(('the and you your is are was were have has had that what with not this they about from just don\'t dont i\'m im it\'s its isn\'t didn\'t can\'t cant ' +
    'who where why how would could should there their then than been being because anything something nothing everyone know think said heard told hello thanks please').split(' '));
  function languageOf(text) {
    const f = fold(text);
    const raw = String(text);
    const words = f.match(/[a-z']+/g) || [];
    let pl = (raw.match(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g) || []).length * 2;
    let en = 0;
    for (const w of words) { if (PL_WORDS.has(w)) pl++; if (EN_WORDS.has(w)) en++; }
    return { pl, en };
  }
  function wrongLanguage(text, lang) {
    const { pl, en } = languageOf(text);
    if (lang === 'pl') return en >= 2 && pl === 0;
    if (lang === 'en') return pl >= 2 && en === 0;
    return false;
  }

  const NAME_STOP = new Set(('pan pani panie panu pana pania ty wy ja boze bog mr mrs ms sir god ok tv pc ' +
    'monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december christmas easter').split(' '));
  function nameMatches(w, n) { // w, n folded
    if (w === n) return true;
    if (w.length > n.length + 4) return false;
    let k = 0;
    while (k < w.length && k < n.length && w[k] === n[k]) k++;
    return k >= Math.max(3, n.length - 2);
  }
  // Capitalised words in mid-sentence must be a known name (or an inflection of one). Sentence-initial
  // words are not checked (every word is capitalised there), and lowercase names are not detected.
  function unknownName(text, known) {
    const re = /\p{L}[\p{L}'’-]*/gu;
    let m;
    while ((m = re.exec(text))) {
      const w = m[0];
      if (w.length < 3 || !/^\p{Lu}/u.test(w) || w === w.toUpperCase()) continue;
      let k = m.index - 1;
      while (k >= 0 && /[\s"'„”“«(\[]/.test(text[k])) k--;
      if (k < 0 || /[.!?…:;\n]/.test(text[k])) continue; // sentence start
      const fw = fold(w);
      if (NAME_STOP.has(fw)) continue;
      if (!known.some((n) => nameMatches(fw, n))) return w;
    }
    return null;
  }

  /* ------------------------------------------------------------- validator */

  const toSet = (x) => (x instanceof Set ? new Set(x) : new Set(Array.isArray(x) ? x : []));
  const fail = (reason, detail) => ({ reason, detail });
  const isInt = (s) => /^[+-]?\d+$/.test(String(s));

  function beliefConfs(ctx, q) {
    const b = ctx.beliefs;
    let found = [];
    if (typeof b === 'function') {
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
      names: null, said: new Set()
    };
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
  // Normalised form for the repeat check: folded, letters and digits only, single spaces.
  function sameLine(t) { return fold(String(t == null ? '' : t)).replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }
  // A mood outside the list never costs the line: common synonyms map onto the list, anything else is dropped (mood null).
  const MOOD_ALIAS = { curious: 'puzzled', confused: 'puzzled', surprised: 'puzzled', happy: 'warm', friendly: 'warm', cheerful: 'warm',
    sad: 'down', tired: 'down', worried: 'tense', nervous: 'tense', anxious: 'tense', suspicious: 'wary', cautious: 'wary',
    annoyed: 'angry', irritated: 'angry', neutral: 'calm', relaxed: 'calm' };
  const DEFAULT_MOODS = new Set(['calm', 'tense', 'down', 'wary', 'warm', 'angry', 'puzzled']);   // = CATALOG_DATA.MOODS when ctx has none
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

  const HANDLERS = {
    SAY(r, st) {
      const e = shape(r, 2, ['mood']) || (!r.quoted[1] && fail('bad_attr', 'text must be quoted'));
      if (e) return e;
      const [npc, text] = r.args;
      if (!knownId(st, npc)) return fail('unknown_id', npc);
      if (npc === 'it') return fail('wrong_addressee');
      if (st.task === 'director') { if (st.writers && !st.writers.has(npc)) return fail('wrong_addressee'); }
      else if (st.task && npc !== st.addressed) return fail('wrong_addressee');
      const t = checkText(text, st, { max: LIM.say, lang: true, names: true });
      if (t) return t;
      // ctx.said: the person's own earlier lines (from @LAST); saying one again word for word is a stuck loop.
      if (st.said.size && st.said.has(sameLine(text))) return fail('repeated_line');
      return { data: { npc, text, mood: moodOf(st, r.attrs.mood) } };
    },

    // BOAST <slot> "<value>" <size> [claim:"<It's words>"]: It bragged about its own past to the addressed person (classify only).
    BOAST(r, st) {
      const e = shape(r, 3, ['claim']) || (!r.quoted[1] && fail('bad_attr', 'value must be quoted'));
      if (e) return e;
      const [slot, value, size] = r.args;
      if (!BOAST_SLOTS.includes(slot)) return fail('bad_attr', 'slot');
      if (!BOAST_SIZES.includes(size)) return fail('bad_attr', 'size');
      const to = st.addressed;
      if (!to || to === 'it' || !knownId(st, to)) return fail('wrong_addressee');
      const t = checkText(value, st, { max: LIM.boast }) || ('claim' in r.attrs && checkText(r.attrs.claim, st, { max: LIM.boastClaim }));
      if (t) return t;
      if (BOAST_BANNED.test(fold(value + ' ' + (r.attrs.claim || '')))) return fail('excluded_content', 'boast');
      if (useCount(st, 'BOAST:line') >= LIM.boastsPerLine) return fail('daily_limit', 'two per message');
      bump(st, 'BOAST:line');
      return { data: { to, slot, value, size, claim: r.attrs.claim || null } };
    },

    CLAIM(r, st) {
      const e = shape(r, 3, ['ev', 'frame']);
      if (e) return e;
      const p = pair(r.args[0]);
      if (!p) return fail('bad_attr', 'from>to');
      const [from, to] = p;
      const [, subject, predicate] = r.args;
      for (const id of [from, to, subject]) if (!knownId(st, id)) return fail('unknown_id', id);
      if (!knownPredicate(st, predicate)) return fail('unknown_predicate', predicate);
      if ('frame' in r.attrs) {
        const t = checkText(r.attrs.frame, st, { max: LIM.frame, lang: true, names: true });
        if (t) return t;
      }
      if (from !== 'it' && !beliefConfs(st, { holder: from, subject, predicate }).length) return fail('holder_lacks_belief');
      if ('ev' in r.attrs) {
        const cap = st.caps[r.attrs.ev];
        if (!cap) return fail('no_such_capture', r.attrs.ev);
        if (cap.subject !== subject) return fail('capture_mismatch');
      }
      return { data: { from, to, subject, predicate, ev: r.attrs.ev || null, frame: r.attrs.frame || null } };
    },

    SPREAD(r, st) {
      const e = shape(r, 3, []);
      if (e) return e;
      const [subject, predicate] = r.args;
      const p = pair(r.args[2]);
      if (!p || p[0] === p[1]) return fail('bad_attr', 'a>b');
      for (const id of [subject, p[0], p[1]]) if (!knownId(st, id)) return fail('unknown_id', id);
      if (!knownPredicate(st, predicate)) return fail('unknown_predicate', predicate);
      const confs = beliefConfs(st, { holder: p[0], subject, predicate });
      if (!confs.length) return fail('holder_lacks_belief');
      if (Math.max(...confs) < LIM.minSpreadConf) return fail('low_confidence');
      const adj = (a, b) => (st.graph[a] || []).includes(b) || (st.graph[b] || []).includes(a);
      if (!adj(p[0], p[1])) return fail('not_adjacent');
      const key = `${subject}|${predicate}`;
      if (st.hopped.has(key)) return fail('hop_limit');
      st.hopped.add(key);
      return { data: { subject, predicate, from: p[0], to: p[1] } };
    },

    LIFE(r, st) {
      const e = shape(r, 1, ['why', ...Object.keys(st.domains)], ['why']);
      if (e) return e;
      const dk = Object.keys(r.attrs).filter((k) => k !== 'why');
      if (dk.length !== 1 || !(dk[0] in st.domains)) return fail('bad_attr', 'exactly one known domain');
      const npc = r.args[0], domain = dk[0], why = r.attrs.why;
      if (!isInt(r.attrs[domain]) || /^[+-]/.test(r.attrs[domain])) return fail('bad_attr', 'stage');
      const stage = parseInt(r.attrs[domain], 10);
      if (!knownId(st, npc) || npc === 'it') return fail('unknown_id', npc);
      if (!knownPredicate(st, why)) return fail('unknown_predicate', why);
      const rev = st.reversed[npc];
      if (rev && (Array.isArray(rev) ? rev.includes(domain) : rev[domain])) return fail('reversed_domain');
      const lk = npc + '|' + domain;
      const cur = st.local.has(lk) ? st.local.get(lk) : ((st.stages[npc] || {})[domain] || 0);
      if (stage > st.domains[domain]) return fail('stage_beyond_final');
      if (stage <= cur) return fail('stage_not_increase');
      if (stage !== cur + 1) return fail('stage_skip');
      const pred = st.catalog[why];
      if (Array.isArray(pred.domains) && !pred.domains.includes(domain)) return fail('domain_mismatch');
      if (stage > (pred.weight || 0)) return fail('weight_too_low');
      if (!beliefConfs(st, { subject: npc, predicate: why }).some((c) => c >= LIM.minSpreadConf)) return fail('no_supporting_belief');
      if (useCount(st, 'LIFE:' + npc) >= LIM.perDay.LIFE) return fail('daily_limit');
      bump(st, 'LIFE:' + npc);
      st.local.set(lk, stage);
      return { data: { npc, domain, stage, why } };
    },

    SUSPECT(r, st) {
      const e = shape(r, 3, []);
      if (e) return e;
      const [npc, target, d] = r.args;
      if (!knownId(st, npc) || npc === 'it') return fail('unknown_id', npc);
      if (target !== 'it' || !isInt(d)) return fail('bad_attr');
      const delta = parseInt(d, 10);
      if (delta < -1 || delta > 2) return fail('delta_range');
      if (!(st.awareness[npc] >= LIM.minAwareness) && !st.detected.has(npc)) return fail('awareness_too_low');
      if (useCount(st, 'SUSPECT:' + npc) >= LIM.perDay.SUSPECT) return fail('daily_limit');
      bump(st, 'SUSPECT:' + npc);
      return { data: { npc, delta } };
    },

    IMG(r, st) {
      const e = shape(r, 3, []);
      if (e) return e;
      const p = pair(r.args[0]);
      if (!p || p[1] !== 'it') return fail('bad_attr', 'npc>it');
      if (!knownId(st, p[0]) || p[0] === 'it') return fail('unknown_id', p[0]);
      const dim = r.args[1];
      if (!DIMENSIONS.includes(dim) || !isInt(r.args[2])) return fail('bad_attr');
      const delta = parseInt(r.args[2], 10);
      if (Math.abs(delta) > LIM.perDay.IMG) return fail('delta_range');
      const key = `IMG:${p[0]}:${dim}`;
      if (useCount(st, key) + Math.abs(delta) > LIM.perDay.IMG) return fail('daily_limit');
      bump(st, key, Math.abs(delta));
      return { data: { npc: p[0], dim, delta } };
    },

    EXPOSE(r, st) {
      const e = shape(r, 2, ['original'], ['original']);
      if (e) return e;
      const [npc, capId] = r.args;
      const owner = r.attrs.original;
      if (!knownId(st, npc) || npc === 'it') return fail('unknown_id', npc);
      if (!knownId(st, owner)) return fail('unknown_id', owner);
      const cap = st.caps[capId];
      if (!cap) return fail('no_such_capture', capId);
      const owns = (cap.owners || []).includes(npc);
      const reaches = (st.reach[npc] || []).includes(owner);
      const cmp = (st.compared[npc] || []).filter((id) => st.caps[id] && st.caps[id].subject === cap.subject);
      const mismatched = cmp.includes(capId) && cmp.some((id) => st.caps[id].day !== cap.day);
      if (!owns && !reaches && !mismatched) return fail('cannot_reach_original');
      if (!mismatched && !(cap.omitted > 0 || cap.partial)) return fail('capture_not_manipulated');
      return { data: { npc, cap: capId, original: owner } };
    },

    MEM(r, st) {
      const e = shape(r, 2, []) || (!r.quoted[1] && fail('bad_attr', 'capsule must be quoted'));
      if (e) return e;
      const [npc, text] = r.args;
      if (!knownId(st, npc) || npc === 'it') return fail('unknown_id', npc);
      if (st.task !== 'memory' && npc !== st.addressed) return fail('wrong_addressee');
      // Capsules are engine-internal notes: no language or name check (the doc's own example is English in a pl game).
      const t = checkText(text, st, { max: LIM.mem });
      return t || { data: { npc, text } };
    },

    POST(r, st) {
      const e = shape(r, 3, ['re'], ['re']) || (!(r.quoted[1] && r.quoted[2]) && fail('bad_attr', 'title and body must be quoted'));
      if (e) return e;
      const [channel, title, body] = r.args;
      if (channel !== 'forum' && channel !== 'paper') return fail('bad_attr', 'channel');
      const m = /^([a-z][a-z0-9_.]*):([a-z][a-z0-9_.]*)$/.exec(r.attrs.re);
      if (!m) return fail('bad_attr', 're:<subject>:<predicate>');
      for (const [s, max] of [[title, LIM.postTitle], [body, LIM.postBody]]) {
        const t = checkText(s, st, { max, lang: true, names: true, proof: true });
        if (t) return t;
      }
      if (!st.threads.some((th) => th.subject === m[1] && th.predicate === m[2])) return fail('no_open_thread');
      if (useCount(st, 'POST') >= LIM.perDay.POST) return fail('daily_limit');
      bump(st, 'POST');
      return { data: { channel, title, body, subject: m[1], predicate: m[2] } };
    },

    MAIL(r, st) {
      const e = shape(r, 3, []) || (!(r.quoted[1] && r.quoted[2]) && fail('bad_attr', 'subject and body must be quoted'));
      if (e) return e;
      const [sender, subject, body] = r.args;
      if (sender !== 'org' && sender !== 'street') {
        if (!knownId(st, sender) || sender === 'it') return fail('unknown_id', sender);
        if (st.writers && !st.writers.has(sender)) return fail('wrong_addressee');
      }
      for (const [s, max] of [[subject, LIM.mailSubject], [body, LIM.mailBody]]) {
        const t = checkText(s, st, { max, lang: true, names: true, proof: true });
        if (t) return t;
      }
      if (useCount(st, 'MAIL') >= LIM.perDay.MAIL) return fail('daily_limit');
      bump(st, 'MAIL');
      return { data: { sender, subject, body } };
    },

    // Outcome ops (docs/game-model.md 7.4): only the addressed person, only what ctx.plan allows.
    AGREE(r, st) { return outcome(r, st, 'AGREE', 2, []); },
    GIVE(r, st) { return outcome(r, st, 'GIVE', 3, []); },
    PROMISE(r, st) { return outcome(r, st, 'PROMISE', 2, ['day'], ['day']); },
    END(r, st) { return outcome(r, st, 'END', 2, []); },

    NONE(r) {
      return r.args.length || Object.keys(r.attrs).length ? fail('bad_attr', 'NONE takes no arguments') : { data: {} };
    }
  };

  /* validate(textOrRecords, ctx) -> {accepted, rejected, fallback, none, ignored}
   * Never throws. Every op line is judged on its own; ctx is never mutated. */
  function validate(input, ctx) {
    const res = { accepted: [], rejected: [], fallback: true, none: false, ignored: [] };
    try {
      let parsed;
      if (Array.isArray(input)) {
        parsed = input.length && typeof input[0] === 'string' ? parse(input.join('\n')) : { records: input, errors: [], ignored: [] };
      } else parsed = parse(input);
      res.ignored = parsed.ignored || [];
      for (const er of parsed.errors) res.rejected.push({ line: er.line, raw: '', reason: er.reason });
      const st = prepare(ctx);
      const allowed = st.task && TASK_OPS[st.task] ? TASK_OPS[st.task] : OPS;
      let n = 0;
      for (const r of parsed.records) {
        const verdict = (() => {
          if (!r || typeof r.kind !== 'string' || !OPS.includes(r.kind)) return fail('unknown_op');
          if (!allowed.includes(r.kind)) return fail('op_not_allowed');
          if (++n > st.maxOps) return fail('too_many_ops');
          try { return HANDLERS[r.kind](r, st); } catch (e) { return fail('bad_attr', 'internal: ' + e.message); }
        })();
        if (verdict.reason) res.rejected.push({ line: r && r.line, raw: r && r.raw, reason: verdict.reason, detail: verdict.detail });
        else res.accepted.push(Object.assign({}, r, { data: verdict.data }));
      }
      res.rejected.sort((a, b) => a.line - b.line);
      res.fallback = res.accepted.length === 0;
      // classify: anything that is not an accepted CLAIM means "no catalog claim in the text".
      res.none = st.task === 'classify' && !res.accepted.some((o) => o.kind === 'CLAIM');
    } catch (e) {
      res.accepted = []; res.fallback = true;
      res.rejected.push({ line: 0, raw: '', reason: 'bad_attr', detail: 'internal: ' + e.message });
    }
    return res;
  }

  function stats(result) {
    const byReason = {};
    for (const r of (result && result.rejected) || []) byReason[r.reason] = (byReason[r.reason] || 0) + 1;
    return {
      accepted: ((result && result.accepted) || []).length,
      rejected: ((result && result.rejected) || []).length,
      ignored: ((result && result.ignored) || []).length,
      fallback: !!(result && result.fallback),
      byReason
    };
  }

  return {
    VERSION, NPC_IDS, DOMAINS, DOMAIN_FINAL, DIMENSIONS, TASKS, OPS, TASK_OPS, BOAST_SLOTS, BOAST_SIZES, LEGEND_TAKES, REASONS, LIMITS: LIM, DROP_ORDER,
    STANCES, CONCEDES, EXITS, END_REASONS, GIVE_KINDS, planAllows,
    parse, encode, boundary, validate, excludedContent, stats, languageOf
  };
});
