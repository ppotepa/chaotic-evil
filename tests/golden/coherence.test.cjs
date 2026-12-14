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
  'reply-source': 'the first line of a person within the reply window after the player\'s line is not a reply (reply.model, reply.bank or reply.fallback)'
};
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

function check(rec) {
  const { g, s } = rec, en = rec.lang === 'EN', br = [];
  const text = m => m.text ?? (en ? m.us : m.pl) ?? '';
  const quote = (id, m) => `d${m.day} ${m.at} ${m.who === 'it' ? 'it>' + id : id} [${m.source}] ${text(m)}`;
  const add = (kind, ...lines) => br.push({ kind, lines });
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
    if (AGREE.test(a.kind) && !['proposal', 'favour'].includes(a.cls.act)) {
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
  return br;
}

const all = [];
for (const seed of SEEDS) for (const lang of ['PL', 'EN']) {
  test(`coherence: the bot's week reads like talks (${seed} ${lang})`, async () => {
    const rec = await playWeek(seed, lang);
    const br = check(rec);
    all.push(...br.map(b => ({ ...b, run: `${seed}-${lang}` })));
    const counts = {};
    for (const b of br) counts[b.kind] = (counts[b.kind] || 0) + 1;
    console.log(`coherence ${seed}-${lang}: ` + (Object.keys(KINDS).map(k => `${k}=${counts[k] || 0}`).join(' ')));
    if (br.length) {
      const shown = br.slice(0, 40).map(b => `[${b.kind}] ${KINDS[b.kind]}\n    ` + b.lines.join('\n    ')).join('\n');
      assert.fail(`${br.length} breaks in ${seed}-${lang}\n` + shown);
    }
  });
}
