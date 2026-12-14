'use strict';
// Shared loader for the reply tests (not a test file): the game's headless files plus the globals of game/replies/.
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const loader = load({ suffix: `({get state(){return state}, initial, BUS, TALK, WORLD, WCL, CLOCK, PIPE, PRESENCE, LLMHOOK, OFFLINE, PEOPLE, NAME_FORMS,
  REPLY_ACTS, REPLY_BANK, REPLIES, ACQUAINT, CATALOG_DATA, HINTS, EGO, specificReply, freeReply})` });

// A started game of its own: state, the globals, and say(npc, text, opts) = the player's line, then the offline reply as the person sends it.
function game({ seed = 'replies', lang = 'PL', day = 4, minute = 1200 } = {}) {
  const g = loader.run(sandbox());
  const s = g.initial();
  s.started = true; s.region = lang === 'EN' ? 'US' : 'PL'; s.day = day; s.minute = minute;
  g.WORLD.ensure(s).seed = seed;
  const ask = (npc, text, opts = {}) => {
    const n = s.chats[npc].length;
    g.TALK.add(s, { chat: npc, who: 'it', at: '20:00', day: s.day, text, id: 'q' + n + '_' + s.chats[npc].length, source: opts.lineSource || 'player' });
    const id = s.chats[npc].at(-1).id;
    const r = g.PIPE.turn(s, 'reply', npc, text, { offline: true, channel: 'chat', source: id, ...opts });
    return { r, line: s.chats[npc].filter(m => m.who === 'npc').at(-1) };
  };
  return { g, s, ask };
}
module.exports = { game, loader };
