'use strict';
// Shared loader for the world-model tests (not a test file). Each call to game() is a fresh vm context.
const { load } = require('../helpers/load-game.cjs');

const campaign = load({ suffix: `
  refreshAll=save; renderApp=refreshIcons=()=>{};
  ({state, initial, advanceTo, resolveChoice, WORLD, WCL, CATALOG_DATA, STORY, PEOPLE, SPREAD, OVERMIND, NAME_FORMS,
    LADDER_LINES, LADDER_MAIL, LADDER_STREET, LADDER_DESC, LADDER_EPILOGUE, TOWN_AMBIENT, LADDER_TOPIC,
    PIPE, OFFLINE, DRIVER, LLMHOOK, advanceToAsync, snipChatFrame, makeSnipArchive, storeSnip, freeReply, episodeEffect, ladderStage, MAX_DAY})
` });

const J = x => JSON.parse(JSON.stringify(x));

function game(saved) {
  return campaign.run({ localStorage: { getItem: () => saved, setItem() {} }, tutorialDid() {} });
}

// A fresh, started state of its own (not the global one) plus the world API.
function fresh(day = 10) {
  const g = game();
  const s = g.initial();
  s.started = true; s.day = day;
  g.WORLD.ensure(s);
  return { g, s, W: g.WORLD, C: g.CATALOG_DATA };
}

// Gives `holders` a belief about `subject` on predicate `pred`.
function seed(W, s, subject, pred, holders, c = 80, via = []) {
  for (const h of holders) W.addBelief(s, { holder: h, subject, pred, c, via: via.slice(), day: s.day });
}

module.exports = { game, fresh, seed, J };
