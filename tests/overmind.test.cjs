// Run with node --test tests/overmind.test.cjs. No browser or network required.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./helpers/load-game.cjs');
const { sandbox } = require('./helpers/game.cjs');

const campaign = load({suffix: `
  ({state,advanceTo,addMessage,STRANGERS,demoHide:v=>{DEMO_HIDE=v},rememberTopic,topicOf,freeReply,advanceOvermind,OVERMIND,STORY})
`});

function play(saved) {
  const localStorage = { getItem: () => saved, setItem() {} };
  return campaign.run(sandbox({localStorage}));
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
  assert.notEqual(freeReply('adam', 'what is your name doing on that receipt?')[1], "I'm Marek :)");
  assert.equal(freeReply('adam', 'Cześć!')[1], 'hey! how are you?'); // Marek writes in lower case
});

test('a topic crosses one link per night, once, through saves and sleeps', () => {
  const game = play();
  game.rememberTopic('files', 'it', 'adam', 'chat', 'chat:adam:1');
  assert.deepEqual(peers(game), []);
  const saved = JSON.stringify(game.state);
  game.advanceTo(1);
  assert.deepEqual(peers(game), [[1, 'adam', 'tomek']]);
  const resumed = play(JSON.stringify(game.state));
  resumed.advanceOvermind();
  resumed.advanceTo(3);
  const skipped = play(saved);
  skipped.advanceTo(3);
  assert.deepEqual(peers(resumed), [[1, 'adam', 'tomek']]);
  assert.equal(JSON.stringify(resumed.state), JSON.stringify(skipped.state));
  const relayed = resumed.state.chats.tomek.filter(m => m.via);
  assert.equal(relayed.length, 1);
  assert.ok(relayed[0].pl && relayed[0].us);
});

test('only the peer can recall the conversation, and topics open on their day of the week', () => {
  const game = play();
  game.rememberTopic('files', 'it', 'adam', 'chat', 'chat:adam:1');
  game.advanceTo(1);
  const {topicOf, freeReply, OVERMIND} = game;
  assert.equal(topicOf('tomek', 'O które pliki chodzi?'), 'files');
  assert.equal(topicOf('tomek', 'Which files?'), 'files');
  assert.equal(topicOf('ania', 'Which files?'), undefined);
  assert.equal(topicOf('kasia', 'Kaucja?'), undefined);
  assert.equal(freeReply('tomek', 'files?', 'files'), OVERMIND.files.links.adam.reply);
  assert.notEqual(freeReply('adam', 'files?', 'files'), OVERMIND.files.links.adam.reply);
  game.advanceTo(2);
  assert.equal(topicOf('kasia', 'Wpłata'), 'deposit');
  assert.equal(topicOf('jacek', 'Wątek?'), undefined);
  game.advanceTo(3);
  assert.equal(topicOf('jacek', 'Wątek?'), 'rumour');
});

test('a stranger joins the contact list on the first message, marked as one (not in the demo: DEMO_HIDE)', () => {
  const game = play();
  game.addMessage('stranger_2', ['x', 'x']);
  assert.equal(game.state.contacts.stranger_2, undefined, 'the demo keeps strangers out');
  game.demoHide(false);
  assert.equal(game.state.contacts.stranger_1, undefined);
  game.addMessage('stranger_1', [game.STRANGERS.stranger_1.about[0], game.STRANGERS.stranger_1.about[1]]);
  const s = game.state.contacts.stranger_1;
  assert.deepEqual([...s.desc], ['nieznajomy', 'stranger']);
  assert.equal(game.state.chats.stranger_1.length, 1);
  assert.equal(game.state.unread.stranger_1, 1);
  game.demoHide(true);
});
