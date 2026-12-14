'use strict';
// Realistic WCL inputs for prompt tests (not a test file). Built with WCL.encode from fixture views.
const WCL = require('../../prototype/js/game/wcl/wcl.js');

const base = (over) => Object.assign({
  day: 34, date: '2006-10-04', weekday: 'wed', time: '19:40', lang: 'pl',
  npc: { id: 'adam', params: [76, 66, 79, 63, 67, 65], mood: 'tense', style: 'casual' },
  neighbours: ['tomek', 'piotr'],
  life: { home: 1, work: 2, friends: 1 },
  knows: [{ topic: 'files', src: 'it', day: 3 }, { topic: 'handover', src: 'tomek', day: 30 }],
  beliefs: [
    { holder: 'tomek', subject: 'adam', predicate: 'took_files', conf: 60, via: ['piotr', 'it'], ev: 'cap_034' },
    { holder: 'adam', subject: 'adam', predicate: 'was_let_go', conf: 40, via: [] },
    { holder: 'piotr', subject: 'adam', predicate: 'gossip', conf: 35, via: ['tomek'] }
  ],
  beliefs2: [{ holder: 'adam', other: 'tomek', subject: 'adam', predicate: 'took_files', conf: 50 }],
  img: { trust: 72, clean_hands: 90, usefulness: 55, closeness: 60 },
  caps: [{ id: 'cap_034', day: 20, app: 'chat', npc: 'adam', shown: 3, omitted: 4, partial: 0, owners: ['adam', 'it'] }],
  threads: [{ subject: 'adam', predicate: 'took_files', kn: ['tomek', 'piotr', 'marta'], heat: 3 }],
  mem: 'left the firm, still has his own notes, trusts It',
  last: [
    { who: 'npc', time: '19:34', text: 'no hej, co tam?' }, { who: 'it', time: '19:35', text: 'slyszales cos o Tomku?' },
    { who: 'npc', time: '19:37', text: 'podobno cos z handoverem' }, { who: 'it', time: '19:38', text: 'no, a co mowia?' }
  ]
}, over || {});

// The frame of a reply talk (docs/game-model.md 7.1): what buildView adds for a reply.
const frame = () => ({
  who: { name: 'Marek', age: 22, home: 'Wierzbin, ul. Lipowa', work: 'Właśnie odszedł z Net-SERWIS, szuka pracy', knowsIt: 'Od kilku dni pisze z nim na komunikatorze.' },
  now: { at: 'home.pc', since: '19:00', until: '20:30', energy: 'mid' },
  chan: { channel: 'chat', late: 2, unread: 1 },
  open: { by: 'adam', why: 'just got let go and wants someone to talk to', day: 34, time: '19:34' },
  gap: 26
});

const directorView = () => Object.assign(base({
  npc: undefined, life: undefined, knows: undefined, img: undefined, imgHolder: undefined, mem: undefined, last: undefined,
  beliefs: [
    { holder: 'tomek', subject: 'adam', predicate: 'took_files', conf: 60, via: ['piotr', 'it'], ev: 'cap_034' },
    { holder: 'marta', subject: 'adam', predicate: 'was_let_go', conf: 45, via: ['ewa'] },
    { holder: 'ewa', subject: 'tomek', predicate: 'gossip', conf: 50, via: [] },
    { holder: 'robert', subject: 'kasia', predicate: 'stingy', conf: 32, via: [] }
  ],
  beliefs2: [{ holder: 'ewa', other: 'tomek', subject: 'adam', predicate: 'took_files', conf: 50 }],
  town: { day: 34, events: ['meeting_d56'], threads: 3, domains: [{ npc: 'adam', domain: 'work', stage: 2 }, { npc: 'tomek', domain: 'friends', stage: 2 }] }
}), {});

const inputs = () => ({
  reply: WCL.encode(base(frame()), 'reply'),
  classify: WCL.encode(base({ last: [{ who: 'it', time: '19:38', text: 'Tomek podobno zabral pliki z firmy, sam widzialem' }] }), 'classify'),
  director: WCL.encode(directorView(), 'director'),
  memory: WCL.encode(base(), 'memory')
});

module.exports = { base, frame, directorView, inputs };
