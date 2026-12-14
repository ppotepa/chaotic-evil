'use strict';
// Golden weeks: the "Zrób to" bot plays the whole week offline on three seeds in PL and EN; the transcript
// (chats with the source of each line, mail, hints taken, ending, world-log counts) is compared with tests/golden/weeks/<seed>-<lang>.txt.
// UPDATE_GOLDEN=1 rewrites the files. Wall-clock ids (capture ids, `ev`) are left out of the dump on purpose.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newGame } = require('../helpers/game.cjs');

const DIR = path.join(__dirname, 'weeks');
const SEEDS = ['seed-1', 'wierzbin', 'demo-3'];
const PROV = ['week', 'ladder', 'llm', 'offline', 'id', 'source'];
const hhmm = min => String(Math.floor(min / 60) % 24).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');

async function play(seed, lang) {
  const t = newGame({ seed, lang });
  const { g, s } = t;
  const taken = [];
  const target = a => a.to || a.npc || a.who || a.app || a.id || a.target || '';
  for (let guard = 0; !s.over && guard < 900; guard++) {
    const h = g.HINTS.next(s, {});
    let did = false;
    if (h) {
      g.HINTS.mark(s, h);
      if (h.act && h.act.type) {
        const at = [s.day, hhmm(s.minute)];
        did = await g.HINTS.perform(s, h);
        if (did) taken.push(`d${at[0]} ${at[1]} ${h.id} ${h.act.type} ${target(h.act)}`.trimEnd());
      }
    }
    if (!did) {
      if (s.minute >= 25 * 60 - 1) g.SESSION.sleep(s);
      else { const r = g.SESSION.wait(s, 60); if (r.interrupt && r.interrupt.kind === 'window') g.SESSION.sleep(s); }
    }
  }
  return dump(t, seed, lang, taken);
}

function dump(t, seed, lang, taken) {
  const { g, s } = t, en = lang === 'EN';
  const out = [`# golden week ${seed} ${lang}`, '', '## chats'];
  const chats = [];
  for (const [id, list] of Object.entries(s.chats)) list.forEach((m, i) => chats.push({ id, m, i }));
  // stable order: day, minute of day (parsed from "at"), chat id, position in chat
  const mins = m => { const [h, mm] = (m.at || '00:00').split(':').map(Number); return (h < 15 ? h + 24 : h) * 60 + mm; };
  chats.sort((a, b) => (a.m.day - b.m.day) || (mins(a.m) - mins(b.m)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) || (a.i - b.i));
  for (const { id, m } of chats) {
    // a line's id is shown only when the player's own line carries one (chat:<npc>:<n>); every line has a source
    const prov = PROV.filter(k => m[k] !== undefined && (k !== 'id' || /^chat:/.test(m.id))).map(k => `${k}=${m[k]}`).join(' ');
    const text = m.text ?? (en ? m.us : m.pl) ?? '';
    out.push(`d${m.day} ${m.at} ${m.who === 'it' ? 'it>' + id : id} [${m.who}]${prov ? ' {' + prov + '}' : ''} ${text}`);
  }
  out.push('', '## mail');
  const mails = s.mail.map((m, i) => ({ m, i }));
  mails.sort((a, b) => (a.m.day - b.m.day) || ((a.m.date || '') < (b.m.date || '') ? -1 : (a.m.date || '') > (b.m.date || '') ? 1 : 0) || (a.i - b.i));
  for (const { m } of mails) {
    const subj = m.subject ?? (en ? m.subjectUS : m.subjectPL) ?? '';
    out.push(`d${m.day} ${m.date} from=${m.fromId || m.from || ''} to=${m.toId || m.to || 'it'} ${subj}`);
  }
  out.push('', '## hints taken', ...taken);
  const o = s.ending || g.ENDING.outcome(s);
  out.push('', '## ending', `outcome: ${o.id}`);
  for (const w of o.why || []) out.push('cause: ' + (en ? w.en : w.pl));
  const counts = {};
  for (const e of s.world.log) counts[e.type] = (counts[e.type] || 0) + 1;
  out.push('', '## world log counts', ...Object.keys(counts).sort().map(k => `${k}: ${counts[k]}`), `total: ${s.world.log.length}`);
  return out.join('\n') + '\n';
}

function diff(want, got) {
  const a = want.split('\n'), b = got.split('\n'), out = [];
  for (let i = 0; i < Math.max(a.length, b.length) && out.length < 12; i++) {
    if (a[i] !== b[i]) out.push(`@@ line ${i + 1}`, '- ' + (a[i] ?? '(missing)'), '+ ' + (b[i] ?? '(missing)'));
  }
  return out.join('\n');
}

for (const seed of SEEDS) for (const lang of ['PL', 'EN']) {
  test(`golden week ${seed} ${lang}`, async () => {
    const file = path.join(DIR, `${seed}-${lang}.txt`);
    const got = await play(seed, lang);
    if (process.env.UPDATE_GOLDEN || !fs.existsSync(file)) { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(file, got); return; }
    const want = fs.readFileSync(file, 'utf8');
    assert.ok(want === got, `golden ${seed}-${lang} differs (UPDATE_GOLDEN=1 to rewrite):\n` + diff(want, got));
  });
}
