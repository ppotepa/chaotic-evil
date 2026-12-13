// Run with node --test tests/overmind.test.cjs. No browser or network required.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { Script } = require('node:vm');

const html = readFileSync(join(__dirname, '../prototype/index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
// Load the actual campaign up to the first UI binding. Suppress rendering only.
const boundary = script.indexOf("$('#startBtn').addEventListener");
assert.ok(boundary > 0);
const campaign = new Script(script.slice(0, boundary) + `
  refreshAll=save;
  renderApp=refreshIcons=()=>{};
  ({state,advanceTo,resolveChoice,rememberTopic,topicOf,freeReply,advanceOvermind,OVERMIND,STORY})
`);

function play(saved) {
  const localStorage = { getItem: () => saved, setItem() {} };
  return campaign.runInNewContext({localStorage, tutorialDid() {}});
}
const peers = game => Array.from(game.state.events.filter(e => e.channel === 'peer'),
  e => [e.day, e.from, e.to]);

test('local introductions use the contact’s localized name, even during a story choice', () => {
  const {state, freeReply, topicOf} = play();
  for (const [id, contact] of Object.entries(state.contacts)) {
    for (const text of ['what is your name', "What's your name?", 'Hey, WHAT’S your name?!',
      'who are you?', 'Jak masz na imię?', 'Cześć! Jak sie nazywasz?', 'kim jesteś?']) {
      assert.equal(topicOf(id, text), undefined);
      assert.deepEqual([...freeReply(id, text)], ['Tu ' + contact.name + ' :)', "I'm " + contact.en + ' :)']);
    }
  }
  assert.notEqual(freeReply('adam', 'what is your name doing on that receipt?')[1], "I'm Mark :)");
  assert.equal(freeReply('adam', 'Cześć!')[1], 'Hey! How are you?');
});

test('a topic crosses one link per day, once, through saves and time skips', () => {
  const game = play();
  game.advanceTo(7);
  game.state.activeNpc = 'kasia';
  game.resolveChoice(0);
  game.rememberTopic('deposit', 'it', 'kasia', 'mail', 'second-message');
  assert.deepEqual(peers(game), []);
  const saved = JSON.stringify(game.state);
  game.advanceTo(8);
  assert.deepEqual(peers(game), [[8, 'kasia', 'marta']]);
  const resumed = play(JSON.stringify(game.state));
  resumed.advanceOvermind();
  resumed.advanceTo(14);
  const skipped = play(saved);
  skipped.advanceTo(14);
  assert.deepEqual(peers(resumed), [[8, 'kasia', 'marta'], [9, 'marta', 'ewa']]);
  assert.equal(JSON.stringify(resumed.state), JSON.stringify(skipped.state));
});

test('only the peer can recall the conversation, and a direct follow-up changes October', () => {
  const game = play();
  game.resolveChoice(0);
  game.advanceTo(1);
  const {state, topicOf, freeReply, rememberTopic, OVERMIND} = game;
  const untouched = play(JSON.stringify(state));
  assert.equal(topicOf('tomek', 'O które pliki chodzi?'), 'files');
  assert.equal(topicOf('tomek', 'Which files?'), 'files');
  assert.equal(topicOf('ania', 'Which files?'), undefined);
  assert.equal(topicOf('kasia', 'Kaucja?'), undefined);
  assert.equal(freeReply('tomek', 'files?', 'files'), OVERMIND.files.links.adam.reply);
  assert.notEqual(freeReply('adam', 'files?', 'files'), OVERMIND.files.links.adam.reply);
  rememberTopic('files', 'it', 'tomek', 'chat', 'chat:tomek:1');
  game.advanceTo(49);
  untouched.advanceTo(49);
  assert.equal(state.chats.tomek.length, untouched.state.chats.tomek.length + 1);
  assert.equal(state.chats.tomek.at(-1).day, 49);
  assert.equal(topicOf('tomek', 'files?'), undefined);
});

test('changing the subject and hitting a resolution date both suppress relays', () => {
  const game = play();
  game.resolveChoice(2);
  game.advanceTo(41);
  assert.equal(game.topicOf('robert', 'dyskusja'), undefined);
  assert.equal(game.topicOf('kasia', 'Wpłata'), 'deposit');
  game.rememberTopic('deposit', 'it', 'kasia', 'mail', 'late-mail');
  game.advanceTo(42);
  assert.deepEqual(peers(game), []);
});

test('all nine links deliver localized messages once and keep the three endings reachable', () => {
  const expected = [
    [1, 'adam', 'tomek'], [8, 'kasia', 'marta'], [9, 'marta', 'ewa'],
    [15, 'robert', 'piotr'], [22, 'ania', 'jacek'], [29, 'tomek', 'adam'],
    [36, 'jacek', 'robert'], [57, 'marta', 'ewa'], [64, 'ewa', 'marta']
  ];
  for (const [option, ending] of ['reconnect', 'fracture', 'distance'].entries()) {
    const game = play();
    const { state } = game;
    for (const episode of game.STORY) {
      game.advanceTo(episode.day);
      state.activeNpc = episode.focus;
      if (episode.choices.length) game.resolveChoice(option);
    }
    assert.equal(state.ending, ending);
    assert.deepEqual(peers(game), option === 2 ? [] : expected);
    for (const event of state.events.filter(e => e.channel === 'peer')) {
      const source = state.events.find(e => e.id === event.source);
      assert.equal(source.to, event.from);
      assert.equal(source.day + 1, event.day);
      const messages = state.chats[event.to].filter(m => m.source === event.id);
      assert.equal(messages.length, 1);
      assert.ok(messages[0].pl && messages[0].us);
    }
  }
});
