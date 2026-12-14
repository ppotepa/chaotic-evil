'use strict';
// The "Zrób to" bot plays whole weeks and the transcript is checked against what EGO knows and remembers (docs/game-model.md 14b items 11-14):
// no text sent twice to one person, no offer whose premise was not seen, no step into a chat with lines not read, no next offer for a person
// before the answer to the last line was seen. The bot also wins on three seeds in both languages and takes every lesson.
const test = require('node:test');
const assert = require('node:assert/strict');
const { newGame } = require('../helpers/game.cjs');

const WINS = ['prorok', 'dobry_kolega', 'dziel_i_rzadz'];
const norm = x => String(x || '').toLowerCase().replace(/[\s.,!?]+/g, ' ').trim();

async function play(seed, lang) {
  const t = newGame({ seed, lang });
  const { g, s } = t;
  const bad = [], pend = {}, taken = [];
  const seenWeek = (id, prefix) => s.chats[id].some(m => g.TALK.isSeen(m) && typeof m.week === 'string' && m.week.startsWith(prefix));
  const heard = () => seenWeek('adam', 'w0_') && s.chats.adam.some(m => g.TALK.isSeen(m) && /^w0_\d+_adam$/.test(m.week || ''));
  const PREMISE = {
    'okazja:capture': heard, 'okazja:plant': heard, 'okazja:remind': heard, 'okazja:console': heard, 'ostrzezenie:marek': heard,
    'okazja:help': () => seenWeek('adam', 'w4_1540_adam'), 'okazja:eve': () => seenWeek('adam', 'w6_1515_adam'),
    'okazja:heard': () => seenWeek('tomek', 'w5_1520_tomek'),
    'okazja:interview': () => s.mail.some(m => g.TALK.mailSeen(m) && String(m.week || '').startsWith('w3_1555_elektrobud'))
  };
  g.BUS.on('player.sent', (e, st) => {
    const open = st.chats[e.data.chat].filter(m => m.who === 'npc' && m.source !== 'past' && m.seenAt === null);
    if (open.length) bad.push(`d${st.day} a line into ${e.data.chat} with ${open.length} unseen line(s)`);
  });
  const lineIdx = {};
  for (let guard = 0; !s.over && guard < 900; guard++) {
    const h = g.HINTS.next(s, {});
    // the answer to a line EGO sent: until it is seen, no offer for that person (an offer to read it is fine)
    for (const p of Object.keys(pend)) {
      const rec = pend[p];
      if (rec.day !== s.day) { delete pend[p]; continue; }
      if (s.chats[p].slice(rec.n).some(m => m.who === 'npc' && /^(reply|trace)/.test(m.source) && g.TALK.isSeen(m))) { delete pend[p]; continue; }
      const target = h && (h.who || (h.act && (h.act.npc || h.act.to)));
      if (h && target === p && h.kind !== 'zegar' && !/^czytaj:/.test(h.id)) bad.push(`d${s.day} ${h.id}: an offer for ${p} before the answer was seen`);
    }
    if (h) {
      const key = Object.keys(PREMISE).find(k => h.id === k || h.id.startsWith(k + ':'));
      if (key && !PREMISE[key]()) bad.push(`d${s.day} ${h.id}: the premise was not seen`);
    }
    let did = false;
    if (h) {
      g.HINTS.mark(s, h);
      if (h.act && h.act.type) {
        const before = h.act.type === 'say' ? s.chats[h.act.npc].length : 0;
        did = await g.HINTS.perform(s, h);
        if (did) taken.push(h);
        if (did && h.act.type === 'say') { const n = s.chats[h.act.npc].findIndex((m, i) => i >= before && m.who === 'it') + 1; pend[h.act.npc] = { day: s.day, n }; }
      }
    }
    if (!did) {
      if (s.minute >= 25 * 60 - 1) g.SESSION.sleep(s);
      else { const r = g.SESSION.wait(s, 60); if (r.interrupt && r.interrupt.kind === 'window') g.SESSION.sleep(s); }
    }
  }
  for (const [id, list] of Object.entries(s.chats)) {
    const seen = new Set();
    for (const m of list) {
      if (m.who !== 'it') continue;
      const k = norm(m.text);
      if (seen.has(k)) bad.push(`${id}: "${m.text}" sent twice`);
      seen.add(k);
    }
  }
  return { t, g, s, bad, taken };
}

for (const [seed, lang] of [['seed-1', 'PL'], ['demo-3', 'EN']]) {
  test(`transcript ${seed} ${lang}: no repeated text, no unseen premise, no step into an unread chat, no offer before the answer was seen`, async () => {
    const r = await play(seed, lang);
    assert.deepEqual(r.bad, []);
    assert.ok(r.taken.length > 20, 'the bot took many steps');
  });
}

for (const seed of ['seed-1', 'wierzbin', 'demo-3']) for (const lang of ['PL', 'EN']) {
  test(`the "Zrób to" bot wins ${seed} ${lang} and takes every lesson`, async () => {
    const r = await play(seed, lang);
    const o = r.s.ending || r.g.ENDING.outcome(r.s);
    assert.ok(WINS.includes(o.id), `${seed} ${lang}: ${o.id}`);
    assert.equal(Object.keys(r.s.hints.lessons).length, 8, JSON.stringify(r.s.hints.lessons));
  });
}
