'use strict';
// Plays the whole "Zrób to" week offline (the bot of tests/golden/weeks.test.cjs) and records what the coherence check and the transcripts need:
// every offer EGO made, the player's lines with the hint that came before them, and the offline voice's choice behind each reply.
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const loader = load({ suffix: `({get state(){return state}, initial, BUS, TALK, TALK_ORDER, WORLD, ENDING, HINTS, CLOCK, SESSION, PIPE, REPLIES, REPLY_ACTS, REPLY_BANK, ACQUAINT, OS})` });
const hhmm = min => String(Math.floor(min / 60) % 24).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');

async function playWeek(seed, lang, prepare) {
  const g = loader.run(sandbox());
  const s = g.state;
  s.started = true; s.region = lang === 'EN' ? 'US' : 'PL';
  g.WORLD.ensure(s).seed = seed;
  g.CLOCK.start(s);
  s.day = 0; s.minute = 900;
  if (prepare) prepare(g);
  const rec = { g, s, seed, lang, offers: [], taken: [], acts: [], hintOf: new Map(), replyOf: new Map() };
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
      g.HINTS.mark(s, h);
      if (h.act && h.act.type) {
        const at = [s.day, hhmm(s.minute)], before = to && s.chats[to] ? s.chats[to].length : 0;
        did = await g.HINTS.perform(s, h);
        if (did) {
          rec.taken.push(`d${at[0]} ${at[1]} ${h.id} ${h.act.type} ${target(h.act)}`);
          if (to && s.chats[to]) for (const m of s.chats[to].slice(before)) if (m.who === 'it') rec.hintOf.set(m, { id: h.id, pl: h.pl, en: h.en });
        }
      }
    }
    if (!did) {
      if (s.minute >= 25 * 60 - 1) g.SESSION.sleep(s);
      else { const r = g.SESSION.wait(s, 60); if (r.interrupt && r.interrupt.kind === 'window') g.SESSION.sleep(s); }
    }
  }
  return rec;
}
module.exports = { playWeek, hhmm };
