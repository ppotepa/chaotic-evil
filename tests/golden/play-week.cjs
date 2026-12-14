'use strict';
// Plays the whole "Zrób to" week offline (the bot of tests/golden/weeks.test.cjs) and records what the coherence check and the transcripts need:
// every offer EGO made, the player's lines with the hint that came before them, the offline voice's choice behind each reply, every reply the
// people owed (when it was asked for and when it was due), the rows of the week with the condition that held (or not) when they arrived,
// and a time-ordered list of every act of the days: lines, mail, captures, EGO's hints, waits and sleeps.
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const loader = load({ suffix: `({get state(){return state}, initial, BUS, TALK, TALK_ORDER, WORLD, ENDING, HINTS, CLOCK, SESSION, PIPE, PRESENCE, REPLIES, REPLY_ACTS, REPLY_BANK, ACQUAINT, OS, WEEK, NAME_FORMS, EGO, OVERMIND_PLAY})` });
const hhmm = min => String(Math.floor(min / 60) % 24).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
const DAY = 1440;

// What a scripted line of the week takes for granted, read from the world's own record (who told whom, beliefs, what was agreed), independent of the row's own condition.
const told = (st, id, about) => (st.world.beliefs || []).some(b => b.holder === id && b.subject === about && (b.via || []).length === 1 && b.via[0] === 'it');
const holds = (st, id, about) => (st.world.beliefs || []).some(b => b.holder === id && b.subject === about && b.c >= 30);
const wrote = (st, id, re, from = 0) => (st.chats[id] || []).some(m => m.who === 'it' && (m.day ?? 0) >= from && re.test(String(m.text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()));
function presupposed(g, st, row) {
  const f = row.forms, id = row.from, out = [];
  if (f && f.covered && g.TALK_ORDER.form(st, row) === f.covered && !told(st, id, f.about)) out.push('the line says Artur told ' + id + ' about ' + f.about + ', and the world has no such telling');
  if (row.id === 'w5_1710_robert' && !holds(st, 'robert', 'adam')) out.push('Robert asks about a story he never heard');
  if (row.id === 'w5_1745_robert' && !(wrote(st, 'adam', /robert|warsztat/, 3) && st.world.log.some(e => e.type === 'agree' && e.npc === 'adam' && e.day >= 3))) out.push('Robert reports a call from Marek who never agreed to write to him');
  if (row.id === 'w5_1630_kasia' && !holds(st, 'neighbour_halina', 'adam')) out.push('Kasia quotes Halina, who knows nothing');
  if (row.id === 'w4_1700_kasia' && g.TALK_ORDER.form(st, row).pl === row.pl && !wrote(st, 'kasia', /./)) out.push('Kasia thanks for an earlier nudge Artur never sent');
  return out.join('; ');
}

async function playWeek(seed, lang, prepare) {
  const g = loader.run(sandbox());
  const s = g.state;
  s.started = true; s.region = lang === 'EN' ? 'US' : 'PL';
  g.WORLD.ensure(s).seed = seed;
  g.CLOCK.start(s);
  s.day = 0; s.minute = 900;
  if (prepare) prepare(g);
  const rec = { g, s, seed, lang, offers: [], taken: [], acts: [], hintOf: new Map(), replyOf: new Map(), timeline: [], queued: [], rows: [], seq: 0 };
  const at = (day, minute) => ({ day, minute });
  const note = (t, kind, o) => rec.timeline.push({ t: t.day * DAY + t.minute, seq: rec.seq++, day: t.day, minute: t.minute, kind, ...o });
  // the bus tells every act in the order it happened (the transcripts and the coherence check read this list)
  g.BUS.on('*', (e, st) => {
    const d = e.data || {}, t = e.at;
    if (e.kind === 'line.added') {
      const m = (st.chats[d.chat] || []).find(x => x.id === d.id);
      if (m && m.source !== 'past') note(m.who === 'it' ? t : { day: m.day ?? t.day, minute: Number.isFinite(m.min) ? m.min : t.minute }, 'line', { chat: d.chat, m });
    } else if (e.kind === 'mail.sent') {
      const m = st.mail.find(x => x.id === d.id);
      note(t, 'mail.sent', { to: d.to, mail: m, attachment: d.attachment });
    } else if (e.kind === 'mail.received') {
      const m = st.mail.find(x => x.id === d.id);
      note(m ? { day: m.day ?? t.day, minute: Number.isFinite(m.min) ? m.min : t.minute } : t, 'mail.received', { from: d.from, mail: m });
    } else if (e.kind === 'capture.taken') note(t, 'capture', { npc: d.npc, id: d.id, shown: d.shown, omitted: d.omitted });
    else if (e.kind === 'hint.taken') note(t, 'hint.taken', { id: d.id, type: d.type });
    else if (e.kind === 'reply.queued') {
      const q = g.PRESENCE.ensure(st).queue[d.chat];
      rec.queued.push({ chat: d.chat, day: t.day, minute: t.minute, at: t.day * DAY + t.minute, due: q && Number.isFinite(q.due) ? q.due : null, status: g.PRESENCE.status(st, d.chat) });
    } else if (e.kind === 'scheduled.due') {
      // a row of the week that has a condition: does it hold at the moment the line arrives?
      const row = g.WEEK && g.WEEK.events.find(x => x.id === d.id);
      if (row && row.kind === 'chat') {
        const why = process.env.NOPRE ? '' : presupposed(g, st, row);
        if (why) rec.rows.push({ id: d.id, from: d.from, cond: why, ok: false, day: t.day, minute: t.minute });
      }
      if (row && row.if && row.kind === 'chat') {
        const f = typeof row.if === 'function' ? row.if : g.WEEK.conditions && g.WEEK.conditions[row.if];
        let ok = true; try { ok = typeof f === 'function' ? !!f(st) : true; } catch { ok = false; }
        rec.rows.push({ id: d.id, from: d.from, cond: String(typeof row.if === 'function' ? 'fn' : row.if), ok, day: t.day, minute: t.minute });
      }
    }
  });
  // the offline voice: what each reply was chosen for (REPLIES.act is asked once a reply, REPLIES.line right after)
  const act = g.REPLIES.act, line = g.REPLIES.line;
  g.REPLIES.act = (st, npc, text, opts) => { const cls = act(st, npc, text, opts); rec.acts.push({ npc, day: st.day, text, cls, kind: null }); return cls; };
  g.REPLIES.line = (st, npc, cls, outcome) => {
    const r = line(st, npc, cls, outcome), a = rec.acts[rec.acts.length - 1];
    if (a && a.npc === npc && a.cls === cls) { a.kind = r && r.kind; a.outcome = outcome; if (r) rec.replyOf.set(npc + '|' + st.day + '|' + r[0], a); }
    return r;
  };
  const target = a => a.to || a.npc || a.who || a.app || a.id || a.target || '';
  for (let guard = 0; !s.over && guard < 900; guard++) {
    const h = g.HINTS.next(s, {});
    let did = false;
    if (h) {
      const a = h.act, to = a && (a.npc || a.to);
      const unseen = to && s.chats[to] ? g.TALK.unseen(s, to).filter(m => m.who === 'npc' && m.source !== 'past').length : 0;
      rec.offers.push({ day: s.day, minute: s.minute, id: h.id, pl: h.pl, en: h.en, act: a ? { type: a.type, to, pl: a.pl, en: a.en, says: a.says, about: a.about } : null, unseen });
      note(at(s.day, s.minute), 'hint.offered', { id: h.id, pl: h.pl, en: h.en, act: a && a.type, to });
      g.HINTS.mark(s, h);
      if (h.act && h.act.type) {
        const when = [s.day, hhmm(s.minute)], before = to && s.chats[to] ? s.chats[to].length : 0;
        did = await g.HINTS.perform(s, h);
        if (did) {
          rec.taken.push(`d${when[0]} ${when[1]} ${h.id} ${h.act.type} ${target(h.act)}`);
          if (to && s.chats[to]) for (const m of s.chats[to].slice(before)) if (m.who === 'it') rec.hintOf.set(m, { id: h.id, pl: h.pl, en: h.en });
        }
      }
    }
    if (!did) {
      if (s.minute >= 25 * 60 - 1) { note(at(s.day, s.minute), 'sleep', {}); g.SESSION.sleep(s); }
      else {
        const d0 = s.day, m0 = s.minute, r = g.SESSION.wait(s, 60);
        if (r.minutes) note(at(d0, m0), 'wait', { minutes: r.minutes, until: hhmm(s.minute), interrupt: r.interrupt && r.interrupt.kind });
        if (r.interrupt && r.interrupt.kind === 'window') { note(at(s.day, s.minute), 'sleep', {}); g.SESSION.sleep(s); }
      }
    }
  }
  return rec;
}

const NAMES = { adam: 'Marek', marta: 'Marta', robert: 'Robert', ania: 'Ania', piotr: 'Piotr', kasia: 'Kasia', tomek: 'Tomek', ewa: 'Ewa', jacek: 'Jacek' };
// The transcript: one list for each day with every act in time order, each line with its chat, then the same lines chat by chat.
function transcript(rec) {
  const { s, lang } = rec, en = lang === 'EN', name = id => NAMES[id] || id;
  const text = m => m.text ?? (en ? m.us : m.pl) ?? '';
  const out = [`# Transcript ${rec.seed} ${lang}`, '',
    'Speaker "Artur" is the player (every act was made by EGO\'s "Zrób to"). Section 1: one list a day, every act in time order, each with its chat (HH:MM, kind, text, [source]).',
    'Section 2: the same lines chat by chat. "wait" = the clock ran on its own, "sleep" = the day was closed.', ''];
  const rows = rec.timeline.slice().sort((a, b) => a.t - b.t || a.seq - b.seq);
  const days = [...new Set(rows.map(r => r.day))].sort((a, b) => a - b);
  out.push('## 1. By day, in time order', '');
  const stamp = r => hhmm(r.minute);
  const sub = (mail, k) => (mail && (en ? mail.subjectUS : mail.subjectPL)) || (mail && mail.subject) || '';
  for (const d of days) {
    out.push(`### Day ${d}`, '');
    let lastOffer = '';
    for (const r of rows.filter(x => x.day === d)) {
      if (r.kind === 'line') {
        const m = r.m, who = m.who === 'it' ? 'Artur' : name(r.chat);
        out.push(`- ${stamp(r)} [chat ${name(r.chat)}] ${who}: ${text(m)}  [${m.source}]${m.offline ? ' (offline message)' : ''}`);
      } else if (r.kind === 'mail.sent') out.push(`- ${stamp(r)} [mail] sent to ${name(r.to)}${r.attachment ? ' with a capture' : ''}: subject "${sub(r.mail)}"${r.mail && r.mail.text ? ' - ' + String(r.mail.text).replace(/\s+/g, ' ').slice(0, 70) : ''}`);
      else if (r.kind === 'mail.received') out.push(`- ${stamp(r)} [mail] received from ${(r.mail && r.mail.from) || r.from}: subject "${sub(r.mail)}"`);
      else if (r.kind === 'capture') out.push(`- ${stamp(r)} [capture] of the chat with ${name(r.npc)} (${r.shown} lines shown${r.omitted ? ', ' + r.omitted + ' left out' : ''})`);
      else if (r.kind === 'hint.offered') {
        const _k = r.id + '|' + r.day;
        const kind = /^lekcja:/.test(r.id) ? 'EGO lesson' : /^(guide|tut|start)/.test(r.id) ? 'EGO guide step' : r.act ? 'EGO offers' : 'EGO says';
        if (lastOffer !== r.id + '|' + r.day) { out.push(`- ${stamp(r)} [${kind}]${r.act ? ' (' + r.act + (r.to ? ' ' + name(r.to) : '') + ')' : ''}: ${en ? r.en : r.pl}  (${r.id})`); lastOffer = _k; }
      } else if (r.kind === 'wait') out.push(`- ${stamp(r)} [wait] ${r.minutes} min, until ${r.until}${r.interrupt ? ' (stopped: ' + r.interrupt + ')' : ''}`);
      else if (r.kind === 'sleep') out.push(`- ${stamp(r)} [sleep] the day is closed`);
    }
    out.push('');
  }
  out.push('## 2. By chat', '');
  const abs = m => { if (Number.isFinite(m.min)) return m.min; const q = /^(\d\d):(\d\d)$/.exec(m.at || ''); let x = q ? +q[1] * 60 + +q[2] : 0; if (x < 600) x += 1440; return x; };
  const dset = new Set(); for (const l of Object.values(s.chats)) for (const m of l) if (m.source !== 'past') dset.add(m.day);
  for (const d of [...dset].sort((a, b) => a - b)) {
    out.push(`### Day ${d}`, '');
    for (const [id, list] of Object.entries(s.chats)) {
      const ls = list.filter(m => m.day === d && m.source !== 'past');
      if (!ls.length) continue;
      out.push(`#### ${name(id)}`, '');
      for (const m of ls.sort((a, b) => abs(a) - abs(b))) {
        const h = rec.hintOf.get(m);
        if (h) out.push(`> EGO: ${en ? h.en : h.pl}   (${h.id})`);
        out.push(`- ${m.at} ${m.who === 'it' ? 'Artur' : name(id)}: ${text(m)}  [${m.source}]`);
      }
      out.push('');
    }
  }
  const o = s.ending || rec.g.ENDING.outcome(s);
  out.push('## Ending', '', `outcome: ${o.id}`);
  return out.join('\n') + '\n';
}
module.exports = { playWeek, hhmm, transcript, NAMES };
