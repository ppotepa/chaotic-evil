'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./helpers/load-game.cjs');
const { sandbox } = require('./helpers/game.cjs');

const campaign = load({ suffix: '({state, DaySummary, WORLD, HINTS})' });
function game(region = 'PL') {
  const g = campaign.run(sandbox());
  g.state.region = region; g.state.started = true; g.state.day = 4;
  g.WORLD.ensure(g.state);
  return g;
}

test('day summary: an empty day is a quiet one', () => {
  const g = game();
  // the first line says it; whatever follows is the voice of the hints (tomorrow, the lesson), never a claim about the day
  const pl = [...g.DaySummary.lines(g.state, 3)], en = [...game('US').DaySummary.lines(g.state, 3)];
  assert.equal(pl[0], 'Spokojny dzień.'); assert.equal(en[0], 'A quiet day.');
  assert.ok(!pl.concat(en).some(l => /zepsułem|spoil/.test(l)));
});

test('day summary: messages, screenshots and mail are told in words, without digits', () => {
  const g = game('US'), s = g.state;
  s.chats.marta = [{ who: 'it', day: 3, text: 'a' }, { who: 'it', day: 3, text: 'b' }, { who: 'it', day: 2, text: 'old' }];
  s.archives.push({ kind: 'snip', day: 3 });
  s.mail.push({ folder: 'sent', day: 3, toId: 'marta' });
  const out = [...g.DaySummary.lines(s, 3)];
  assert.ok(out.some(l => /twice/.test(l)), out.join('|'));
  assert.ok(out.some(l => /capture/.test(l)));
  assert.ok(out.some(l => /letters/.test(l)));
  assert.ok(!out.some(l => /\d/.test(l)));
  assert.ok(!out.includes('A quiet day.'));
});

test('one diary line preserves every contact and frequency when several chats are active', () => {
  for (const region of ['PL','US']) {
    const g=game(region), s=g.state;
    for (const [id,n] of [['piotr',2],['marta',1],['ania',3]]) {
      s.chats[id]=Array.from({length:n},()=>({who:'it',day:2,text:'ok'}));
      s.chats[id].push({who:'npc',day:2,text:'reply'},{who:'it',day:1,text:'earlier'});
    }
    const sent=[...g.DaySummary.lines(s,2)].filter(x=>/^(I wrote to|Pisałem do)/.test(x));
    assert.equal(sent.length,1);
    if(region==='PL'){
      assert.match(sent[0],/Piotra \(dwa razy\)/);
      assert.match(sent[0],/Marty \(raz\)/);
      assert.match(sent[0],/Ani \(trzy razy\)/);
    }else{
      assert.match(sent[0],/Piotr twice/);
      assert.match(sent[0],/Marta once/);
      assert.match(sent[0],/Ania three times/);
    }
  }
});

test('day summary: gains and losses from the world log, and the Jutro line from HINTS', () => {
  const g = game('US'), s = g.state;
  s.world.log.push({ type: 'claim', from: 'it', subject: 'adam', day: 3 }, { type: 'life', npc: 'adam', domain: 'work', stage: 1, day: 3 }, { type: 'alarm', npc: 'marta', day: 3 }, { type: 'end', npc: 'marta', day: 3 });
  const out = [...g.DaySummary.lines(s, 3)];
  assert.ok(out.some(l => /^Gains: /.test(l)), out.join('|'));
  assert.ok(out.some(l => /^Losses: /.test(l)));
  assert.ok(!out.some(l => /\d/.test(l)));
  const t = g.HINTS.tomorrow(s);
  if (t) assert.ok(out.some(l => /^Tomorrow: /.test(l)), 'the Jutro line is the hints\' tomorrow, when there is one');
});

test('day summary: losses and gains are plain sentences, no jargon or raw ids (PL and EN)', () => {
  for (const region of ['PL', 'US']) {
    const g = game(region), s = g.state, w = s.world;
    w.log = [];
    for (const type of ['alarm', 'traced', 'exposed', 'life', 'give', 'reversal', 'defend', 'departure'])
      w.log.push({ type, day: 3, npc: 'ewa' });
    w.log.push({ type: 'legend_clash', day: 3, a: 'ewa', b: 'adam' }, { type: 'claim', from: 'it', subject: 'adam', day: 3 }, { type: 'life', npc: 'adam', day: 3 });
    const text = [...g.DaySummary.lines(s, 3)].join('\n');
    assert.ok(text.length > 20);
    assert.ok(!/podejrzliwo|suspicion|trust:|closeness|it_boasts|_|\bewa\b|\badam\b|undefined|\[object/.test(text), text);
    assert.ok(!/\d/.test(text), text);
  }
});

test('day summary: only earned learning is stated, and the one Jutro line uses a real EGO priority', () => {
  for (const [region, today, tomorrow, other] of [['PL', /^Dziś: /, /^Jutro: /, /^(Today|Tomorrow): /], ['US', /^Today: /, /^Tomorrow: /, /^(Dziś|Jutro): /]]) {
    const g = game(region), s = g.state;
    s.chats.marta = [{ who: 'it', day: 3, text: 'a' }];
    s.chats.adam = [{ who: 'npc', day: 0, week: 'w0_1945_adam', seenAt: { day: 0, minute: 1185 }, text: 'files' }];
    s.hints = { lessons: { briefcase: 3 } };
    const l = g.HINTS.lessonLine(s);
    const t = g.HINTS.tomorrow(s);
    assert.ok(today.test(l.today), JSON.stringify(l));
    const out = [...g.DaySummary.lines(s, 3)];
    assert.equal(out.filter(x => today.test(x)).length, 1, out.join('|'));
    assert.equal(out.filter(x => tomorrow.test(x)).length, t ? 1 : 0, out.join('|'));
    assert.ok(!out.some(x => other.test(x)), out.join('|'));
    assert.equal(new Set(out).size, out.length, 'no line twice');
    if (t) assert.ok(out.find(x => tomorrow.test(x)).includes(String(t).replace(tomorrow, '')), 'the Jutro line is the actual upcoming EGO priority');
    assert.ok(out.includes(l.today));
    s.hints.lessons = {};
    assert.ok(!g.DaySummary.lines(s, 3).some(x => today.test(x)), 'an unearned feature is not reported as learned');
  }
});

test('day summary: the combined mail, calendar and forum lesson needs all three visits', () => {
  const g = game('PL'), s = g.state;
  s.day = 3; s.minute = 900;
  s.hints = { lessons: { mail: 2, calendar: 2 } };
  const today = /^Dziś: /;
  assert.ok(!g.DaySummary.lines(s, 2).some(x => today.test(x)), 'two visits do not claim the whole lesson');
  s.hints.lessons.forum = 2;
  assert.ok(g.DaySummary.lines(s, 2).some(x => today.test(x)), 'all three visits earn the combined lesson');
});

test('day summary: missed choices come only from logged lapsed deadlines and opinion is labeled', () => {
  for (const [region, missed, opinion] of [['PL', /Nie odpisałem na czas: Piotrowi\./, /^Moje wrażenie: /], ['US', /I left Piotr unanswered past the deadline\./, /^My impression: /]]) {
    const g = game(region), s = g.state;
    s.world.log.push({ type: 'lapsed', day: 3, npc: 'piotr' }, { type: 'claim', day: 3, from: 'it', subject: 'adam' });
    const out = [...g.DaySummary.lines(s, 3)];
    assert.ok(out.some(x => missed.test(x)), out.join('|'));
    assert.ok(out.some(x => opinion.test(x)), out.join('|'));
    assert.ok(!out.some(x => /piotr|Piotr/.test(x) && !missed.test(x)), 'the missed choice is not inferred from unrelated events');

    s.world.log = [{ type: 'claim', day: 3, from: 'it', subject: 'adam' }];
    assert.ok(!g.DaySummary.lines(s, 3).some(x => missed.test(x)), 'without a lapsed record there is no missed-choice claim');
  }
});

test('Thursday diary recaps an actual pass-on and omits the generic lesson claim without one', () => {
  for (const [region, label, subject] of [['PL', /^Dziś: /, 'Marku'], ['US', /^Today: /, 'Marek']]) {
    const g = game(region), s = g.state;
    s.day = 7; s.minute = 900; // the diary for day 6 opens after the next morning transition
    s.world.log = [{ type: 'spread', day: 6, from: 'marta', to: 'piotr', subject: 'adam', pred: 'took_files' }];
    const out = [...g.DaySummary.lines(s, 6)];
    const recap = out.find(x => label.test(x));
    assert.ok(recap && recap.includes('Marta') && recap.includes(subject), out.join('|'));
    assert.ok(!/who hears what|kto co usłyszy/i.test(recap));
    s.world.log = [];
    const quiet = [...g.DaySummary.lines(s, 6)];
    assert.ok(!quiet.some(x => label.test(x)), quiet.join('|'));
  }
});

test('day summary: Polish diary uses the right cases for message targets and pass-on subjects', () => {
  const g = game('PL'), s = g.state;
  s.chats.marta = [{ who: 'it', day: 3, text: 'hej' }];
  s.mail.push({ folder: 'sent', day: 3, toId: 'marta' });
  s.world.log = [
    { type: 'spread', day: 3, from: 'marta', to: 'piotr', subject: 'adam' },
    { type: 'claim', day: 3, from: 'it', subject: 'adam' },
    { type: 'defend', day: 3, npc: 'marta' },
    { type: 'lapsed', day: 3, npc: 'piotr' }
  ];
  const text = [...g.DaySummary.lines(s, 3)].join('\n');
  assert.match(text, /Pisałem do Marty/);
  assert.match(text, /Wysłałem listy: Marcie/);
  assert.match(text, /o Marku/);
  assert.match(text, /przed Martą/);
  assert.match(text, /Piotrowi/);
});
