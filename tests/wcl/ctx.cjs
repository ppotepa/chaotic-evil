'use strict';
// Shared validator context for the tests. Not a test file (no .test.cjs suffix).
const WCL = require('../../prototype/js/game/wcl/wcl.js');

const catalog = {
  'fired.for_cause': { weight: 3, category: 'work', domains: ['work', 'institutions', 'home'] },
  was_let_go: { weight: 2, category: 'work', domains: ['work', 'institutions', 'home'] },
  thief: { weight: 3, category: 'theft', domains: ['money', 'work', 'club', 'institutions', 'digital'] },
  gossip: { weight: 1, category: 'character', domains: ['friends', 'home'] },
  'stole.files': { weight: 3, category: 'work', domains: ['work'] }
};

function makeCtx(over) {
  return Object.assign({
    lang: 'pl', day: 34, task: 'reply', addressed: 'adam',
    ids: new Set(WCL.NPC_IDS.concat(['it', 'wojtek', 'hala'])),
    side: ['wojtek'],
    names: ['Adam', 'Marta', 'Tomek', 'Elektrobud', 'Wierzbin', 'Wojtek', 'Rynek'],
    catalog,
    stages: { adam: { work: 2, home: 1, club: 3, street: 0 }, marta: { work: 0 } },
    beliefs: [
      { holder: 'tomek', subject: 'adam', predicate: 'thief', conf: 60 },
      { holder: 'tomek', subject: 'adam', predicate: 'gossip', conf: 20 },
      { holder: 'piotr', subject: 'adam', predicate: 'was_let_go', conf: 50 },
      { holder: 'ewa', subject: 'marta', predicate: 'gossip', conf: 50 },
      { subject: 'adam', predicate: 'fired.for_cause', conf: 70, holder: 'robert' }
    ],
    graph: { tomek: ['piotr', 'marta'], piotr: ['tomek'], ewa: ['marta'] },
    caps: {
      cap_1: { subject: 'adam', owners: ['adam', 'it'], omitted: 4, partial: 0, day: 20 },
      cap_2: { subject: 'adam', owners: ['tomek'], omitted: 0, partial: 0, day: 21 },
      cap_3: { subject: 'adam', owners: ['robert'], omitted: 0, partial: 0, day: 25 }
    },
    awareness: { adam: 63, marta: 40, tomek: 80 },
    threads: [{ subject: 'adam', predicate: 'thief' }],
    writers: ['adam', 'marta', 'wojtek'],
    used: {}
  }, over || {});
}

module.exports = { makeCtx, catalog };
