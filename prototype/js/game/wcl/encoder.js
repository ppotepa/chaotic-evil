/* WCL, the frame builder: a view becomes the text the model reads (boundary, encode, the token budget). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./base.js'));
  else factory(root.WCL_KIT);
})(this, function (K) {
  'use strict';
  const { CHANNELS, CONCEDES, DIMENSIONS, DOMAINS, DROP_ORDER, ENERGY, EXITS, ID_RE, LEGEND_TAKES, LIM, STANCES, TASKS, VERSION } = K;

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
          (n.hours ? ` hours:${n.hours}` : '') + (Number.isFinite(n.left) ? ` left:${n.left}` : '') +
          (n.until ? ` until:${encTime(n.until, 'now.until')}` : '') + ` energy:${n.energy}`);
      }
      if (v.people && (v.people.list || []).length) L.push(peopleLine(id, v.people));
    }
    // director: one @LIFE per NPC still in town, with the real stage of every domain
    for (const x of v.lives || []) {
      const dom = DOMAINS.filter((d) => x.life && x.life[d] != null).map((d) => `${d}:${encInt(x.life[d], 'stage')}`);
      if (dom.length) L.push(`@LIFE ${encId(x.npc, 'npc')} ${dom.join(' ')}`);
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
    for (const x of v.imgs || []) L.push(`@IMG ${encId(x.holder, 'img holder')}>it ` + DIMENSIONS.map((d) => `${d}:${encInt(x.img[d], d)}`).join(' '));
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
      L.push(`@IGNORED ${npc.id} what:${encStr(g.what || 'nothing', 120)} days:${encInt(Math.max(0, g.days || 0), 'ignored.days')}` + (g.settled ? ' settled:1' : ''));
    }
    if (v.open) {
      const o = v.open;
      const why = o.why != null && String(o.why).trim() ? encStr(o.why, LIM.why) : 'none';
      const say = o.say != null && String(o.say).trim() ? ` say:${encStr(o.say, LIM.say)}` : '';
      L.push(`@OPEN by:${encId(o.by, 'open.by')} why:${why}${say} day:${encInt(o.day, 'open.day')} ${encTime(o.time, 'open.time')}`);
    }
    if (v.gap != null) L.push(`@GAP ${encInt(Math.max(1, v.gap), 'gap')}`);
    if (v.plan) {
      const p = v.plan;
      need(STANCES.includes(p.stance) && CONCEDES.includes(p.concede) && EXITS.includes(p.exit), 'plan stance/concede/exit');
      L.push(`@PLAN stance:${p.stance} concede:${p.concede} want:${encStr(p.want || 'nothing', 40)} steps_left:${encInt(Math.max(0, p.steps), 'plan.steps')} exit:${p.exit}` + (p.late === 'stale' ? ' late:stale' : ''));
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

  Object.assign(K, { boundary, encode });
  return K;
});
