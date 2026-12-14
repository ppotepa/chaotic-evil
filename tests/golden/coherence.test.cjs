'use strict';
// The coherence check (docs/director-review.md 13, docs/game-model.md 14b items 9 to 17): the bot plays the "Zrób to" week offline on the three seeds
// in PL and EN, and the transcript must read like talks. Every break is reported with the lines quoted, and the counts per kind are printed.
const test = require('node:test');
const assert = require('node:assert/strict');
const { playWeek, hhmm } = require('./play-week.cjs');

const SEEDS = ['seed-1', 'wierzbin', 'demo-3'];
const KINDS = {
  'same-text-sent': 'the same text sent twice to one person by the player or EGO',
  'offer-unseen': 'a line offered by EGO while its chat had unseen lines',
  'act-mismatch': 'a reply whose act kind does not fit the player\'s line (an agreement to a boast, greeting, comfort or news)',
  'reply-twice': 'the same reply text twice in a day from one person',
  'greeting-open': 'a greeting from a person inside a talk that is open that day',
  'spacing': 'two lines from one person closer than the spacing, the second not a reply',
  'same-words': 'the same words from two people on one day',
  'source': 'a line with no source, or offline a source reply.fallback or reply.model',
  'unknown-person': 'a request that names a person the other does not know',
  'reply-source': 'the first line of a person within the reply window after the player\'s line is not a reply (reply.model, reply.bank or reply.fallback)',
  'reply-late': 'a reply that came after another line of that person, or later than the person\'s next online window (+ grace)',
  'followup': 'a follow-up for being ignored that breaks the rules (owed reply, line not seen, nothing asked, under 90 awake minutes, 2nd a day, 3rd a week, meeting day after 16:00)',
  'agenda-repeat': 'the same text from one person twice in the week (agenda, follow-up, trace or week row)',
  'question-repeat': 'a question the player did not answer asked a 3rd time, or asked again within 2 days',
  'row-condition': 'a row of the week whose condition did not hold when its line arrived',
  'trace-voice': 'a trace that is not in the first person of its speaker, names its speaker, or tells of a story going round that the world never recorded'
};
// counted and printed, never failing (EGO answers them: part Y): a question from a person the bot left without an answer by the end of the day
const INFO = { 'question-unanswered': 'a question (line ending in ?) from a person left unanswered by the bot at the day\'s end' };
const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const GREET = /^(czesc|hej|hejka|hejo|siema|siemka|elo|witam|witaj|dzien dobry|dobry wieczor|hi|hello|hey|yo|good evening|good morning)\b/;
const DAY = 1440;
const absOf = m => {
  if (Number.isFinite(m.min)) return (m.day || 0) * DAY + m.min;
  const r = /^(\d\d):(\d\d)$/.exec(m.at || ''); if (!r) return null;
  let x = +r[1] * 60 + +r[2]; if (x < 10 * 60) x += DAY;
  return (m.day || 0) * DAY + x;
};
const REPLY_WINDOW = 30;   // game minutes within which the person's first line after the player's is their answer
const AGREE = /^yes:/;
const AWAKE_FROM = 15 * 60, AWAKE_TO = 25 * 60;   // the player is awake 15:00 to 01:00
const awake = (a, b) => { let n = 0; for (let d = Math.floor(a / DAY) - 1; d <= Math.floor(b / DAY); d++) n += Math.max(0, Math.min(b, d * DAY + AWAKE_TO) - Math.max(a, d * DAY + AWAKE_FROM)); return n; };
const seenAbs = m => (m.seenAt && Number.isFinite(m.seenAt.day)) ? m.seenAt.day * DAY + m.seenAt.minute : null;
const FIRST_PERSON = /\b(mnie|mi|mam|mamy|nas|nam|nasz\w*|moj\w*|moja|ja|jestem|wiem|wiedzialam|wiedzialem|chce|musze|prosze|bede|slysze|slyszalam|slyszalem|pytaja|zaczeli|robie|mowie|patrze|dzwonie|wyjezdzam|nie wiem|moge|probuje|pisze|martwie|widze|wiesz|ty|ci|cie|twoj\w*|you|know|idea|not sure|dunno|i|me|my|we|our|us|im|dont|cant|ive|id|ill)\b/;
const SPREAD_TALK = /rozpuscil|rozniosl|rozeszlo|pol miasta|ktos to puscil|puscil w obieg|roznosil|rozpowiadal|half the town|spread it|got around/;
// the next minute (absolute) the person is online by routine at or after t (null: not within 40 hours)
const nextOnline = (g, seed, id, t) => { for (let m = t; m < t + 40 * 60; m += 5) if (g.PRESENCE.routine(id, Math.floor(m / DAY), m % DAY, seed) === 'online') return m; return null; };
const REPLY_GRACE = 25;

function check(rec) {
  const { g, s } = rec, en = rec.lang === 'EN', br = [], info = [];
  const text = m => m.text ?? (en ? m.us : m.pl) ?? '';
  const quote = (id, m) => `d${m.day} ${m.at} ${m.who === 'it' ? 'it>' + id : id} [${m.source}] ${text(m)}`;
  const add = (kind, ...lines) => br.push({ kind, lines });
  const seed = (s.world && s.world.seed) || 'wierzbin';
  const chats = Object.entries(s.chats).map(([id, list]) => [id, list.filter(m => m.source !== 'past')]);
  for (const [id, list] of chats) {
    // the same text sent twice
    const sent = new Map();
    for (const m of list) if (m.who === 'it') {
      const k = norm(text(m)); if (!k) continue;
      if (sent.has(k)) add('same-text-sent', quote(id, sent.get(k)), quote(id, m)); else sent.set(k, m);
    }
    // the same reply text twice in a day from one person
    const said = new Map();
    for (const m of list) if (m.who === 'npc' && /^reply/.test(m.source || '')) {
      const k = m.day + '|' + norm(text(m)); if (!k) continue;
      if (said.has(k)) add('reply-twice', quote(id, said.get(k)), quote(id, m)); else said.set(k, m);
    }
    // a greeting inside a talk that is open today (both have written today, before this line), unless it answers the player's own greeting
    list.forEach((m, i) => {
      if (m.who !== 'npc' || !GREET.test(norm(text(m)))) return;
      const before = list.slice(0, i).filter(x => x.day === m.day);
      if (!(before.some(x => x.who === 'it') && before.some(x => x.who === 'npc'))) return;
      const mine = [...before].reverse().find(x => x.who === 'it');
      if (/^reply/.test(m.source || '') && mine && GREET.test(norm(text(mine)))) return;
      add('greeting-open', ...before.slice(-2).map(x => quote(id, x)), quote(id, m));
    });
    // the spacing between two lines of one person
    let prev = null;
    for (const m of list) {
      if (m.who !== 'npc') { if (m.who === 'it') prev = null; continue; }
      const t = absOf(m);
      if (prev && t != null && prev.t != null && t - prev.t < g.TALK_ORDER.SPACING && !/^reply/.test(m.source || '')) add('spacing', quote(id, prev.m), quote(id, m) + `   (${t - prev.t} min later)`);
      prev = { m, t };
    }
    // the line after the player's own line is that person's reply, and says so
    list.forEach((m, i) => {
      if (m.who !== 'it') return;
      const next = list.slice(i + 1).find(x => x.who === 'npc');
      // a person who never answers (away, or the talk ended) sends their next scheduled line much later: that is not an answer
      if (next && next.day === m.day && absOf(m) != null && absOf(next) - absOf(m) <= REPLY_WINDOW && !/^reply\.(model|bank|fallback)$/.test(next.source || '')) add('reply-source', quote(id, m), quote(id, next));
    });
    // sources
    for (const m of list) {
      const bad = !m.source || m.source === 'reply.fallback' || m.source === 'reply.model';
      if (bad) add('source', quote(id, m));
    }
    // a request that names a person the other does not know
    for (const m of list) if (m.who === 'it') {
      const cls = g.REPLY_ACTS.classify(s, id, text(m), { source: m.id });
      const ego = rec.hintOf.get(m);
      const e = ego && rec.offers.find(o => o.id === ego.id && o.act && o.act.to === id && o.act.about);
      const about = (e && e.act.about) || cls.about;
      if ((cls.act === 'favour' || (e && e.act.says === 'favour')) && about && about !== id && !g.ACQUAINT.knows(s, id, about)) add('unknown-person', quote(id, m) + `   (${id} does not know ${about})`);
    }
  }
  // an agreement to a line that is not a proposal or a request
  for (const [id, list] of chats) for (const m of list) if (m.who === 'npc' && /^reply/.test(m.source || '')) {
    const a = rec.replyOf.get(id + '|' + m.day + '|' + m.pl);
    if (!a || !a.kind) continue;
    if (AGREE.test(a.kind) && !['proposal', 'favour', 'offer'].includes(a.cls.act)) {
      const mine = [...list.slice(0, list.indexOf(m))].reverse().find(x => x.who === 'it');
      add('act-mismatch', mine ? quote(id, mine) + `   (read as ${a.cls.act})` : '(no line of the player)', quote(id, m) + `   (${a.kind})`);
    }
  }
  // the same words from two people on one day
  const byDay = new Map();
  for (const [id, list] of chats) for (const m of list) if (m.who === 'npc') {
    const k = m.day + '|' + norm(text(m)); if (norm(text(m)).length < 2) continue;
    if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push([id, m]);
  }
  for (const v of byDay.values()) {
    const people = new Set(v.map(x => x[0]));
    if (people.size > 1) add('same-words', ...v.map(([id, m]) => quote(id, m)));
  }
  // a line EGO offered while the chat had unseen lines
  for (const o of rec.offers) if (o.act && (o.act.type === 'say' || o.act.type === 'send_capture' || o.act.type === 'capture') && o.unseen > 0)
    add('offer-unseen', `d${o.day} ${hhmm(o.minute)} ${o.id} -> ${o.act.to} (${o.unseen} unseen): ${en ? o.en : o.pl}`);
  extra(rec, add, info, text, quote, chats);
  rec.info = info;
  return br;
}

// the rules of the later stages: replies, follow-ups, repeats, rows, traces
function extra(rec, add, info, text, quote, chats) {
  const { g, s } = rec, en = rec.lang === 'EN';
  const seed = (s.world && s.world.seed) || 'wierzbin';
  const expects = x => (g.WORLD.expectsAnswer ? g.WORLD.expectsAnswer(x) : /\?/.test(x));
  const byT = list => list.map((m, i) => ({ m, i, t: absOf(m) })).sort((a, b) => (a.t ?? 0) - (b.t ?? 0) || a.i - b.i).map(x => x.m);
  const NF = g.NAME_FORMS || {};
  const mentions = x => { const n = norm(x), out = []; for (const [id, f] of Object.entries(NF)) if (Object.values(f).some(v => new RegExp('\\b' + norm(v) + '\\b').test(n))) out.push(id); return out; };
  const weekFollow = {};
  for (const [id, list0] of chats) {
    const list = byT(list0);
    // replies: first after another line, or later than the next online window
    list.forEach((m, i) => {
      if (m.who !== 'it' || (list[i + 1] && list[i + 1].who === 'it')) return;
      const span = []; for (let j = i + 1; j < list.length && list[j].who !== 'it'; j++) span.push(list[j]);
      const rep = span.find(x => /^reply/.test(x.source || ''));
      if (!rep) return;
      const other = span.find(x => !/^reply/.test(x.source || '') && absOf(x) <= absOf(rep));
      if (other) add('reply-late', quote(id, m), quote(id, other), quote(id, rep) + '   (a reply after another line)');
      const T = absOf(m), on = nextOnline(g, seed, id, T);
      const bound = (on == null ? 40 * 60 : Math.max(0, on - T)) + REPLY_GRACE + 30;
      if (T != null && absOf(rep) - T > bound) add('reply-late', quote(id, m), quote(id, rep) + `   (${absOf(rep) - T} min after the line; the next online window is in ${on == null ? '?' : on - T} min)`);
    });
    // follow-ups
    const perDay = {};
    list.forEach((f, i) => {
      if (f.who !== 'npc' || f.source !== 'followup') return;
      const t = absOf(f), before = list.slice(0, i), why = [];
      const lastIt = [...before].reverse().find(x => x.who === 'it');
      if (lastIt && !before.slice(before.indexOf(lastIt) + 1).some(x => x.who === 'npc' && /^reply/.test(x.source || ''))) why.push('the person still owes a reply');
      const last = [...before].reverse().find(x => x.who === 'npc');
      if (!last) why.push('nothing was said before');
      else {
        const sa = seenAbs(last);
        if (last.seenAt === null || (sa != null && sa > t)) why.push('the last line was not seen yet');
        else if (sa != null && awake(sa, t) < 90) why.push(`only ${awake(sa, t)} awake minutes since it was seen`);
        if (!expects(text(last))) why.push('the last line asked nothing and expected no answer');
      }
      perDay[f.day] = (perDay[f.day] || 0) + 1;
      if (perDay[f.day] > 1) why.push('a second one on the day');
      weekFollow[id] = (weekFollow[id] || 0) + 1;
      if (weekFollow[id] > 2) why.push('a third one in the week');
      if (f.day === 7 && (f.min ?? 0) > 16 * 60) why.push('the day of the meeting after 16:00');
      if (why.length) add('followup', ...before.slice(-2).map(x => quote(id, x)), quote(id, f) + '   (' + why.join('; ') + ')');
    });
    // the same text twice in the week
    const seen = new Map();
    for (const m of list) if (m.who === 'npc' && /^(agenda|followup|trace|week)$/.test(m.source || '')) {
      const k = norm(text(m)); if (k.length < 3) continue;
      if (seen.has(k)) add('agenda-repeat', quote(id, seen.get(k)), quote(id, m)); else seen.set(k, m);
    }
    // a question not answered, asked again
    const asks = {};
    for (const m of list) {
      if (m.who === 'it') { for (const k of Object.keys(asks)) asks[k] = []; continue; }
      if (m.who !== 'npc' || !/^(agenda|followup)$/.test(m.source || '') || !/\?/.test(text(m))) continue;
      for (const topic of mentions(text(m)).filter(x => x !== id)) {
        const a = asks[topic] || (asks[topic] = []);
        if (a.length >= 2) add('question-repeat', ...a.map(x => quote(id, x)), quote(id, m) + '   (a third time)');
        else if (a.length === 1 && m.day - a[0].day < 2) add('question-repeat', quote(id, a[0]), quote(id, m) + '   (again within 2 days)');
        a.push(m);
      }
    }
    // traces
    for (const m of list) if (m.who === 'npc' && m.source === 'trace') {
      const n = norm(text(m)), why = [];
      const own = Object.values(NF[id] || {}).map(norm);
      if (own.some(v => new RegExp('\\b' + v + '\\b').test(n))) why.push('names its own speaker');
      if (!FIRST_PERSON.test(n)) why.push('not in the first person');
      if (SPREAD_TALK.test(n) && !s.world.log.some(e => e.type === 'spread' && e.day <= m.day)) why.push('a story going round that the world never recorded');
      if (why.length) add('trace-voice', quote(id, m) + '   (' + why.join('; ') + ')');
    }
    // questions left without an answer at the day's end (counted only)
    list.forEach((m, i) => {
      if (m.who !== 'npc' || !/\?\s*$/.test(text(m).trim())) return;
      const end = (m.day + 1) * DAY + AWAKE_FROM;
      if (!list.slice(i + 1).some(x => x.who === 'it' && absOf(x) <= end)) info.push({ kind: 'question-unanswered', lines: [quote(id, m)] });
    });
  }
  for (const r of rec.rows) if (!r.ok) add('row-condition', `d${r.day} ${hhmm(r.minute)} ${r.from} row ${r.id}: the condition "${r.cond}" did not hold when the line arrived`);
}

const all = [];
for (const seed of SEEDS) for (const lang of ['PL', 'EN']) {
  test(`coherence: the bot's week reads like talks (${seed} ${lang})`, async () => {
    const rec = await playWeek(seed, lang);
    const br = check(rec);
    all.push(...br.map(b => ({ ...b, run: `${seed}-${lang}` })));
    const counts = {};
    for (const b of br) counts[b.kind] = (counts[b.kind] || 0) + 1;
    const open = rec.info.length;
    console.log(`coherence ${seed}-${lang}: ` + Object.keys(KINDS).map(k => `${k}=${counts[k] || 0}`).join(' ') + ` | counted, not failing: question-unanswered=${open}`);
    if (process.env.COHERENCE_INFO && open) console.log(rec.info.map(b => '  [' + b.kind + '] ' + b.lines.join(' | ')).join('\n'));
    if (br.length) {
      const shown = br.slice(0, 40).map(b => `[${b.kind}] ${KINDS[b.kind]}\n    ` + b.lines.join('\n    ')).join('\n');
      assert.fail(`${br.length} breaks in ${seed}-${lang}\n` + shown);
    }
  });
}
