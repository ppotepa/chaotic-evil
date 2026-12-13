// Run with node --test tests/ladder.test.cjs. No browser or network required.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { Script } = require('node:vm');

const html = readFileSync(join(__dirname, '../prototype/index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const boundary = script.indexOf("$('#startBtn').addEventListener");
assert.ok(boundary > 0);
const campaign = new Script(script.slice(0, boundary) + `
  refreshAll=save;
  renderApp=refreshIcons=()=>{};
  ({state,advanceTo,resolveChoice,advanceLadder,ladderFill,ladderStage,episodeEffect,
    STORY,TOWN,NAME_FORMS,LADDER_TOPIC,LADDER_LINES,LADDER_MAIL,LADDER_STREET,LADDER_DESC,
    LADDER_EPILOGUE,TOWN_AMBIENT,SPREAD,PEOPLE,ORGS})
`);

function play(saved) {
  const localStorage = { getItem: () => saved, setItem() {} };
  return campaign.runInNewContext({localStorage, tutorialDid() {}});
}
// Play one choice per episode: pick(e) returns the wanted kind, or null to skip.
function choose(game, pick, until = 90) {
  for (const e of game.STORY) {
    if (e.day > until) break;
    game.advanceTo(e.day);
    const kind = pick(e), index = kind ? e.choices.findIndex(c => c[2] === kind) : -1;
    if (index < 0) continue;
    game.state.activeNpc = e.focus;
    game.resolveChoice(index);
  }
}
const threads = game => Object.values(game.state.ladder.threads);
const ladderEvents = game => game.state.events.filter(e => e.type === 'ladder');

test('content block covers every contact, episode and line kind', () => {
  const g = play();
  const cases = ['nom', 'gen', 'dat', 'acc', 'ins', 'loc'];
  for (const id of Object.keys(g.PEOPLE)) {
    for (const c of cases) assert.ok(g.NAME_FORMS[id][c], id + '.' + c);
    assert.equal(g.SPREAD[id].length, 8);
    assert.ok(!g.SPREAD[id].includes(id));
  }
  for (const e of g.STORY.filter(e => e.key !== 'finale')) {
    assert.ok(g.LADDER_TOPIC[e.key].nom && g.LADDER_TOPIC[e.key].loc, e.key);
  }
  for (const kind of ['whisper', 'gossip', 'talked', 'rift', 'confront', 'reversal', 'busted', 'cutoff', 'ruined']) {
    assert.ok(g.LADDER_LINES[kind].length >= 1 && g.LADDER_LINES[kind][0].c && g.LADDER_LINES[kind][0].p, kind);
  }
  assert.equal(g.TOWN.name, 'Wierzbin');
});

test('placeholders use Polish cases in PL and the English name in EN', () => {
  const g = play();
  const topic = g.LADDER_TOPIC.files;
  const out = g.ladderFill(['{n} {n.gen} {n.dat} {n.acc} {n.ins} {n.loc} / {k.ins} / {t} / {t.loc} / {town}',
    '{n} {n.gen} {n.dat} {n.acc} {n.ins} {n.loc} / {k.ins} / {t} / {t.loc} / {town}'], {n: 'adam', k: 'marta', key: 'files'});
  assert.equal(out[0], 'Marek Marka Markowi Marka Markiem Marku / Martą / ' + topic.nom[0] + ' / ' + topic.loc[0] + ' / Wierzbin');
  assert.equal(out[1], 'Mark Mark Mark Mark Mark Mark / Martha / ' + topic.nom[1] + ' / ' + topic.loc[1] + ' / Wierzbin');
});

test('all context: the ladder never starts', () => {
  const game = play();
  choose(game, () => 'context');
  game.advanceTo(90);
  assert.equal(threads(game).length, 0);
  assert.equal(ladderEvents(game).length, 0);
  assert.ok(!game.state.ladderEgo);
  assert.equal(game.state.street.length, 0);
  for (const id of Object.keys(game.state.contacts)) assert.equal(game.ladderStage(id), 0);
  assert.notEqual(game.episodeEffect(game.STORY.at(-1)), 'RUINED!!');
});

test('all doubt: someone is ruined, one stage per day, and the finale says so', () => {
  const game = play();
  choose(game, () => 'doubt');
  game.advanceTo(90);
  const ruined = Object.keys(game.state.contacts).filter(id => game.ladderStage(id) === 11);
  assert.ok(ruined.length >= 1);
  assert.equal(game.episodeEffect(game.STORY.at(-1)), 'RUINED!!');
  for (const id of ruined) {
    assert.equal(game.state.contacts[id].status, 'offline');
    assert.ok(game.state.contacts[id].desc);
  }
  assert.ok(game.state.street.some(s => s.kind === 'forum') && game.state.street.some(s => s.kind === 'paper'));
  assert.ok(game.state.mail.some(m => m.fromB), 'anonymous street mail');
  assert.ok(Object.values(game.state.chats).flat().some(m => m.ladder === 'epilogue'));
  // A thread never moves more than one stage in a day, and never twice on one day.
  for (const th of threads(game)) {
    const evs = ladderEvents(game).filter(e => e.subject === th.subject && e.key === th.key);
    for (let i = 1; i < evs.length; i++) {
      assert.ok(evs[i].day > evs[i - 1].day, th.subject + ':' + th.key);
      assert.ok(evs[i].outcome || evs[i].stage === evs[i - 1].stage + 1);
    }
  }
  const table = {};
  for (const e of ladderEvents(game)) (table[e.subject + ':' + e.key] ??= []).push(e.stage + (e.outcome ? 'r' : '') + '@' + e.day);
  console.log('all-doubt stage days', JSON.stringify(table));
});

test('a strong subject reverses the rumour, which freezes at the third stage', () => {
  const game = play();
  choose(game, e => ['deposit', 'receipt'].includes(e.key) ? 'doubt' : null);
  const kasia = () => game.state.ladder.threads['kasia:deposit'];
  game.advanceTo(60);
  assert.equal(kasia().reversed, true);
  assert.equal(kasia().busted, false);
  assert.equal(kasia().stage, 3);
  assert.ok(game.state.chats.kasia.some(m => m.ladder === 'reversal'));
  const frozen = JSON.stringify(kasia());
  game.advanceTo(90);
  assert.equal(JSON.stringify(kasia()), frozen);
  assert.equal(game.ladderStage('kasia'), 3);
});

test('a cropped capture sent to a sharp contact busts the thread', () => {
  const game = play();
  choose(game, e => e.key === 'deposit' ? 'doubt' : null, 7);
  game.advanceTo(10);
  const {state} = game;
  state.archives.push({id: 'snip1', kind: 'snip', npc: 'kasia', omitted: 3, partial: true, filename: 'capture_0010.png'});
  state.mail.unshift({id: 'sent1', folder: 'sent', toId: 'ewa', day: 10, attachment: {id: 'snip1', filename: 'capture_0010.png'}});
  assert.ok(state.contacts.ewa.params[3] >= 75);
  let egoSeen = null;
  while (state.day < 60 && !game.state.ladder.threads['kasia:deposit'].reversed) {
    game.advanceTo(state.day + 1);
    if (state.ladderEgo === 'BUSTED!') egoSeen = state.day;
  }
  const th = state.ladder.threads['kasia:deposit'];
  assert.ok(th.reversed && th.busted && th.stage === 3);
  assert.equal(egoSeen, state.day);
  assert.ok(state.chats.ewa.some(m => m.ladder === 'busted'));
  game.advanceTo(90);
  assert.equal(game.ladderStage('kasia'), 3);
});

test('saves and time skips agree', () => {
  const game = play();
  choose(game, e => e.day < 63 ? 'doubt' : 'context', 40);
  game.advanceTo(40);
  const saved = JSON.stringify(game.state);
  game.advanceTo(41);
  const resumed = play(JSON.stringify(game.state));
  resumed.advanceLadder();
  resumed.advanceTo(90);
  const skipped = play(saved);
  skipped.advanceTo(90);
  assert.ok(threads(skipped).length > 0);
  assert.equal(JSON.stringify(resumed.state.ladder), JSON.stringify(skipped.state.ladder));
  assert.equal(JSON.stringify(resumed.state), JSON.stringify(skipped.state));
  // Same inputs, same run.
  const again = play();
  choose(again, e => e.day < 63 ? 'doubt' : 'context', 40);
  again.advanceTo(90);
  assert.equal(JSON.stringify(again.state.ladder), JSON.stringify(skipped.state.ladder));
});

test('a v4 save without ladder state still loads and plays', () => {
  const base = play();
  choose(base, e => e.day < 30 ? 'doubt' : null, 30);
  const old = JSON.parse(JSON.stringify(base.state));
  delete old.ladder;
  delete old.street;
  assert.equal(old.version, 4);
  const game = play(JSON.stringify(old));
  assert.equal(Object.keys(game.state.ladder.threads).length, 0);
  assert.equal(game.state.street.length, 0);
  game.advanceTo(35);
  game.state.activeNpc = 'jacek';
  game.resolveChoice(game.STORY.find(e => e.key === 'rumour').choices.findIndex(c => c[2] === 'doubt'));
  assert.ok(game.state.ladder.threads['jacek:rumour']);
  game.advanceTo(90);
  assert.equal(game.state.day, 90);
});
