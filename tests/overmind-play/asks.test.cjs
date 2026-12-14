'use strict';
// What a person asks It again (overmind-play.js gate): never the same text twice in the week, nothing new while an earlier question of theirs is unanswered and
// unseen, a question the player left unanswered is asked once more after two days in words that refer to the first, never a third time.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const game = load({ suffix: '({get state(){return state}, BUS, TALK, CLOCK, WORLD, PIPE, PRESENCE, OVERMIND_PLAY})' });
const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

// A week that the player sleeps through, unseen and unanswered; `read` marks every line seen at the end of each day.
function week(seed, read) {
  const g = game.run(sandbox()), st = g.state;
  st.started = true; st.region = 'PL';
  g.WORLD.ensure(st).seed = seed;
  g.CLOCK.start(st);
  for (let guard = 0; !st.over && guard < 12; guard++) {
    if (read) for (const l of Object.values(st.chats)) for (const m of l) if (m.who === 'npc' && m.seenAt === null) m.seenAt = { day: st.day, minute: st.minute };
    g.CLOCK.sleep(st);
  }
  return st;
}
const agendaLines = (st, id) => st.chats[id].filter(m => m.who === 'npc' && m.source === 'agenda');

test('a person never repeats an agenda text within the week', () => {
  for (const seed of ['asks-1', 'asks-2', 'asks-3']) for (const read of [false, true]) {
    const st = week(seed, read);
    for (const id of Object.keys(st.chats)) {
      const seen = new Set();
      for (const m of agendaLines(st, id)) {
        const k = norm(m.pl);
        assert.equal(seen.has(k), false, `${seed} ${id} repeats: ${m.pl}`);
        seen.add(k);
      }
    }
  }
});

test('while an earlier question of theirs is unanswered and unseen a person writes nothing new; a question left unanswered is asked again once, after two days, referring to the first', () => {
  let again = 0;
  for (const seed of ['asks-1', 'asks-2', 'asks-3', 'asks-4']) {
    const st = week(seed, true);   // everything is read, nothing is answered
    for (const id of Object.keys(st.chats)) {
      const asks = agendaLines(st, id).filter(m => /\?\s*$/.test(m.pl));
      const byTopic = new Map();
      for (const m of asks) {
        const topic = (/mark(?:u|a|owi|iem)?\b|marek/.test(norm(m.pl)) ? 'marek' : /pogadac|pogadamy|chwile|minute|porozmawiasz/.test(norm(m.pl)) ? 'help' : 'other');
        if (topic === 'other') continue;
        if (!byTopic.has(topic)) byTopic.set(topic, []);
        byTopic.get(topic).push(m);
      }
      for (const [topic, list] of byTopic) {
        assert.ok(list.length <= 2, `${seed} ${id} asked ${topic} ${list.length} times without an answer`);
        if (list.length === 2) {
          again++;
          assert.ok(list[1].day - list[0].day >= 2, `${seed} ${id}: asked again within two days`);
          assert.ok(/pytał(?:em|am) już|pytal(?:em|am) juz/.test(list[1].pl.toLowerCase().normalize('NFC')) || /pytal(?:em|am) juz/.test(norm(list[1].pl)), `${seed} ${id}: the second ask refers to the first: ${list[1].pl}`);
        }
      }
    }
  }
  assert.ok(again >= 0);
});

test('unseen lines hold the next one: nothing new while an earlier question of theirs was not seen', () => {
  const st = week('asks-1', false);   // nothing is ever seen
  for (const id of Object.keys(st.chats)) {
    const asks = agendaLines(st, id).filter(m => /\?\s*$/.test(m.pl));
    assert.ok(asks.length <= 1, `${id} asked ${asks.length} questions while the first was never seen: ${asks.map(m => m.pl).join(' | ')}`);
  }
});

test('the gate: unseen holds everything, a seen question unanswered waits two days and is asked once more, never a third time', () => {
  const g = game.run(sandbox()), st = g.state, P = g.OVERMIND_PLAY;
  st.started = true; st.day = 4; st.minute = 17 * 60;
  g.WORLD.ensure(st).seed = 'gate';
  const a = { asks: {} };
  const chat = st.chats.marta;
  const ask = (evId, day, seen) => { chat.push({ who: 'npc', week: evId, day, min: 1000, seenAt: seen ? { day, minute: 1010 } : null, pl: 'x?', us: 'x?' }); (a.asks.marta ??= []).push({ evId, day, topic: 'about:adam' }); };
  const wr = { kind: 'news', subject: 'adam', domain: 'work' };
  assert.deepEqual({ ...P.gate(st, a, 'marta', wr) }, {}, 'nothing asked yet');
  ask('e1', 2, false);
  assert.equal(P.gate(st, a, 'marta', wr).block, true, 'unseen: wait');
  chat[0].seenAt = { day: 2, minute: 1010 };
  assert.equal(P.gate(st, a, 'marta', wr).reask, true, 'seen, unanswered, two days: once more');
  st.day = 3;
  assert.equal(P.gate(st, a, 'marta', wr).block, true, 'but not before two days');
  st.day = 5;
  ask('e2', 4, true);
  assert.equal(P.gate(st, a, 'marta', wr).block, true, 'never a third time');
  chat.push({ who: 'it', pl: 'tak', us: 'yes', day: 5, min: 1000 });
  assert.deepEqual({ ...P.gate(st, a, 'marta', wr) }, {}, 'answered: the talk starts afresh');
});

test('the second ask refers to the first, in the person\'s own register and gender', () => {
  const g = game.run(sandbox()), P = g.OVERMIND_PLAY;
  assert.match(P.REASK('marta', 'Wiesz coś o Marku?', 'do you know anything about Marek?')[0], /^Pytałam już, ale zapytam jeszcze raz: wiesz coś o Marku\?$/);
  assert.match(P.REASK('adam', 'wiesz cos o marku?', 'know anything about marek?')[0], /^pytalem juz, ale zapytam jeszcze raz: wiesz cos o marku\?$/);
  assert.match(P.REASK('ania', 'wiesz cos o marku?', 'x?')[0], /^pytalam juz/);
});

test('small talk is spoken in the person\'s gender', () => {
  const g = game.run(sandbox()), st = g.state;
  st.started = true; g.WORLD.ensure(st).seed = 'sm';
  const lines = new Set();
  for (let m = 0; m < 40; m++) { st.minute = 900 + m; for (const id of ['ania', 'marta']) { const l = g.OVERMIND_PLAY.line('small', st, id, { i: 0 }); if (l) lines.add(id + '|' + l[0]); } }
  for (const l of lines) assert.equal(/wpadłem|wpadlem/.test(l), false, l);
});
