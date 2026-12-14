'use strict';
// The one way to build a headless game in a test.
//
//   const { newGame } = require('../helpers/game.cjs');
//   const t = newGame({ seed: 'demo-3', lang: 'PL', day: 0, minute: 900, model: 'offline' });
//   t.advance(60); t.say('adam', 'hej'); t.transcript(t);
//
// newGame returns { g, s, w, advance, say, transcript }:
//   g  the game's globals (state getter, BUS, TALK, WORLD, CLOCK, SESSION, PIPE, PRESENCE, HINTS, ENDING, ...)
//   s  the live state (re-read through g.state; newGame does not replace it)
//   advance(minutes)  runs the game's beats until that many game minutes passed (SESSION.advance: delivers due lines and mail, and
//                     lets the people answer); stops at the window end, the finale or a hold; returns the totals
//   say(npc, text)    the player's line, through the same path as the chat window's send, offline
//   transcript(t)     every chat line, in order, as readable text (see tests/golden/weeks.test.cjs for the full dump)
// Options: seed, lang ('PL'|'EN'), day, minute, model ('offline' = no model hook, the default;
//   or an object { reply, classify, director } installed into LLMHOOK as a stub model).
// The page is not there: OS is the recording shell (prototype/js/shell/recording.js), so game code calls it as on the page. The standing
// stubs of the sandbox are sandbox(): localStorage (no storage) and tutorialDid (the tutorial layer is not loaded).
const { load } = require('./load-game.cjs');

const loader = load({ suffix: `({get state(){return state}, initial, BUS, TALK, WORLD, WCL, ENDING, HINTS, CLOCK, SESSION, PIPE, PRESENCE, LLMHOOK, OFFLINE, PEOPLE, OS, save, makeSnipArchive, storeSnip})` });

// The standing stubs of a headless game's sandbox; `extra` adds or replaces.
// `saved` is the text a stored game would read back (null: no save); `props` adds members to the storage stub (a test that plants sentinels).
const storageStub = (saved = null, props = {}) => ({ getItem: () => saved, setItem() {}, ...props });
const sandbox = (extra = {}) => ({ localStorage: storageStub(), tutorialDid() {}, ...extra });

function newGame({ seed = 'test', lang = 'PL', day = 0, minute = 900, model = 'offline' } = {}) {
  const g = loader.run(sandbox());
  const s = g.state;
  s.started = true; s.region = lang === 'EN' || lang === 'US' ? 'US' : 'PL';
  g.WORLD.ensure(s).seed = seed;
  g.CLOCK.start(s);
  s.day = day; s.minute = minute;
  if (model && model !== 'offline') Object.assign(g.LLMHOOK, model);
  const t = { g, s, w: s.world };
  t.advance = minutes => g.SESSION.advance(s, { minutes });
  t.say = (npc, text) => g.PIPE.turn(s, 'classify', npc, text, { offline: true, channel: 'chat' });
  t.transcript = transcript;
  return t;
}

function transcript(t) {
  const out = [];
  for (const [id, list] of Object.entries(t.s.chats)) for (const m of list) out.push(line(id, m));
  return out.join('\n');
}
const line = (id, m) => `d${m.day} ${m.at} ${id} ${m.who}: ${m.text ?? m.pl ?? ''}`;

module.exports = { newGame, transcript, sandbox, storageStub };
