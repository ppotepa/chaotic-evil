/* Rumour catalog and town data (docs/rumour-catalog.md, docs/consequences.md, docs/town.md).
 * UMD classic script: module.exports under Node (the local server can require it),
 * window.CATALOG_DATA in a browser or in the headless game context. Pure data, no DOM.
 * A predicate is a claim about what someone did, never about who they are: nothing that
 * touches identity, sexual offences, minors or self-harm is listed (EXCLUDED_NOTE).
 * Test: tests/world/catalog.test.cjs runs every id and its label through WCL.excludedContent. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CATALOG_DATA = api;
})(typeof self !== 'undefined' ? self : this, function () {   // UMD: one file for Node and the page
  'use strict';

  const EXCLUDED_NOTE = 'No predicate may claim anything about identity (orientation, health, origin, religion), a sexual offence, ' +
    'anything involving minors, or self-harm. Ruin ends in leaving town. Enforced in code by WCL.excludedContent; see docs/rumour-catalog.md#excluded.';

  // speed: how many days a belief must have been held before it can be passed on (age) and the doc's word.
  const SPEED = {
    slow: { minAge: 2 },        // docs: 0.5 hops per day
    medium: { minAge: 1 },      // docs: 1
    fast: { minAge: 0 },        // docs: 2 (the second hop of the day is not implemented, see docs/world-model.md)
    very_fast: { minAge: 0 }
  };
  // durability: confidence lost per day when a belief is not refreshed, and the floor a defence cannot go below.
  const DURABILITY = {
    short: { decay: 5, floor: 0 },
    medium: { decay: 3, floor: 0 },
    long: { decay: 2, floor: 0 },
    permanent: { decay: 1, floor: 35 }
  };

  const ALL_DOMAINS = ['work', 'money', 'home', 'friends', 'club', 'institutions', 'digital', 'street'];

  // [category, {speed, durability, checker, domains}, [paths]]; a path is [[id, weight], ...] in escalation order.
  const ROWS = [
    ['competence', { speed: 'fast', durability: 'permanent', checker: 'nobody', domains: ['work', 'friends', 'digital'] },
      [[['slow_on_the_uptake', 1], ['idiot', 1], ['useless_ruins_things', 2]], [['bad_at_his_trade', 1]]]],
    ['character', { speed: 'medium', durability: 'long', checker: 'close_friends', domains: ['friends', 'home'] },
      [[['evasive', 1], ['liar', 2]], [['two_faced', 2]], [['flatterer', 1]], [['arrogant', 1]], [['gossip', 1]]]],
    ['money', { speed: 'fast', durability: 'long', checker: 'treasurer_board_hall_office', domains: ['money', 'club', 'institutions'] },
      [[['slow_to_repay', 1], ['shady', 2], ['swindler', 3], ['took_club_money', 3]], [['stingy', 1]]]],
    ['theft', { speed: 'fast', durability: 'permanent', checker: 'item_owner_police', domains: ['money', 'work', 'club', 'institutions', 'digital'] },
      [[['borrowed_and_kept', 1], ['keeps_others_things', 2], ['thief', 3], ['fence', 3]]]],
    ['work', { speed: 'medium', durability: 'medium', checker: 'hr_former_boss', domains: ['work', 'institutions', 'home'] },
      [[['looking_for_work', 1], ['was_let_go', 2], ['fired.for_cause', 3], ['took_files', 3], ['sold_the_firm', 4]]]],
    ['substances', { speed: 'fast', durability: 'long', checker: 'family_employer', domains: ['home', 'work', 'street'] },
      [[['likes_a_drink', 1], ['drinks', 2], ['drunkard', 3]], [['smokes_weed', 2]], [['gambles_away_money', 2]]]],
    ['relationships', { speed: 'very_fast', durability: 'medium', checker: 'the_partner', domains: ['home', 'friends'] },
      [[['flirts', 1], ['cheats', 2], ['breaks_up_couples', 3]], [['after_the_money', 2]]]],
    ['violence', { speed: 'medium', durability: 'long', checker: 'police_other_parents', domains: ['street', 'institutions', 'home'] },
      [[['short_tempered', 1], ['aggressive', 2], ['threatened_someone', 3], ['beat_someone_up', 3]]]],
    ['loyalty', { speed: 'slow', durability: 'permanent', checker: 'courier_institutions_elders', domains: ALL_DOMAINS.slice() },
      [[['tells_the_boss', 2], ['informer', 3], ['sold_the_club', 3], ['lustration_name', 4]]]]
  ];

  // Accumulation products (docs/rumour-catalog.md#accumulation). They are catalog predicates too, so they can be spread and cited.
  const COMBINED = [
    { id: 'derelict', weight: 3, domains: ALL_DOMAINS.filter((d) => d !== 'home'), speed: 'fast', durability: 'long', checker: 'family_employer' },
    { id: 'con_artist', weight: 3, domains: ['friends', 'home', 'money', 'club', 'institutions'], speed: 'fast', durability: 'long', checker: 'treasurer_board_hall_office' },
    { id: 'snake', weight: 3, domains: ['friends', 'home', 'club'], speed: 'medium', durability: 'long', checker: 'close_friends' },
    { id: 'waste_of_time', weight: 2, domains: ['work', 'friends', 'digital'], speed: 'fast', durability: 'permanent', checker: 'nobody' }
  ];

  const CATALOG = {};
  for (const [category, props, paths] of ROWS) {
    for (const path of paths) {
      path.forEach(([id, weight], i) => {
        CATALOG[id] = {
          id, category, weight, speed: props.speed, durability: props.durability, checker: props.checker,
          domains: props.domains.slice(), next: i + 1 < path.length ? path[i + 1][0] : null, path: path[0][0]
        };
      });
    }
  }
  for (const c of COMBINED) {
    CATALOG[c.id] = { id: c.id, category: 'combined', weight: c.weight, speed: c.speed, durability: c.durability,
      checker: c.checker, domains: c.domains.slice(), next: null, path: c.id };
  }

  // Beliefs about It itself (docs/game-model.md 8.3a). Weight 0 and no domains: they never move anyone's life (Marek's included),
  // they are not in the claim catalog a model may cite, and It cannot CLAIM them. `it_boasts`: "he makes things up about his past".
  const ABOUT_IT = [{ id: 'it_boasts', weight: 0, speed: 'fast', durability: 'medium', checker: 'close_friends' }];
  for (const c of ABOUT_IT) {
    CATALOG[c.id] = { id: c.id, category: 'about_it', weight: c.weight, speed: c.speed, durability: c.durability,
      checker: c.checker, domains: [], next: null, path: c.id, aboutIt: true };
  }

  // Held together by one listener, both at confidence >= minConf: becomes `into`. The id with an apostrophe in the doc
  // ("a_waste_of_everyone's_time") is written `waste_of_time` because ids are lowercase ASCII, `_` and `.` only.
  const ACCUMULATION = [
    { a: 'drinks', b: 'thief', into: 'derelict', minConf: 40 },
    { a: 'liar', b: 'swindler', into: 'con_artist', minConf: 40 },
    { a: 'informer', b: 'two_faced', into: 'snake', minConf: 40 },
    { a: 'idiot', b: 'shady', into: 'waste_of_time', minConf: 40 }
  ];

  // Chance (percent) that a claim moves one step along its path on arrival, per hop.
  const MUTATION = {
    base: 15,
    lowIntegrity: { below: 60, add: 15 },   // the teller's Integrity
    highFaith: { above: 75, add: 15 },      // the listener's Faith
    stake: 10,                              // the listener has a stake against the subject
    immuneAwareness: 80                     // listener Awareness above this questions instead of mutating
  };

  // Which of the nine have a stake against whom (a rival's friend, a creditor, an employer). Pairs listener -> subjects.
  const STAKES = {
    tomek: ['adam'], robert: ['jacek'], kasia: ['marta'], ewa: ['kasia'], hr_bielak: ['adam', 'tomek'],
    shop_irena: ['kasia'], boss_elektrobud: ['adam']
  };

  // The eight domains. Stage words are keys for the engine and for tests, never shown (canon: no stage names in the UI).
  const DOMAINS = {
    work: { final: 4, stages: ['normal', 'interviews_drag', 'refusals', 'nobody_hires', 'leaves_for_work_abroad'] },
    money: { final: 4, stages: ['normal', 'no_one_lends', 'debts_called_in', 'cut_off_from_collections', 'public_demand_for_payment'] },
    home: { final: 4, stages: ['calm', 'what_are_people_saying', 'arguments', 'family_withdraws', 'moves_away_from_home'] },
    friends: { final: 4, stages: ['one_of_us', 'fewer_invitations', 'conversation_stops', 'dropped_from_group', 'alone'] },
    club: { final: 3, stages: ['regular', 'better_not_come', 'suspended', 'banned_from_hall'] },
    institutions: { final: 3, stages: ['neutral', 'questions', 'review_or_summons', 'closed_doors'] },
    // docs/consequences.md gives digital a stage 4 ("account abandoned"); the task text said 0..3, the doc and WCL.DOMAIN_FINAL say 4.
    digital: { final: 4, stages: ['normal', 'removed_from_contact_lists', 'forum_ban', 'nickname_mocked', 'account_abandoned'] },
    street: { final: 3, stages: ['unnoticed', 'whispers_in_the_shop', 'mentioned_in_the_courier', 'that_is_the_one_who'] }
  };
  const DOMAIN_FINAL = {};
  for (const d of Object.keys(DOMAINS)) DOMAIN_FINAL[d] = DOMAINS[d].final;

  // What a belief needs before the domain may take stage s (index = s). The predicate's weight must also be >= s.
  const STAGE_RULES = [null, { minConf: 40, minHolders: 2 }, { minConf: 50, minHolders: 2 }, { minConf: 55, minHolders: 3 }, { minConf: 60, minHolders: 3 }];
  // Circles that can touch a domain. From `needFrom` stage upward at least one holder must come from `circle`
  // (holders are counted from the nine plus side characters; the subject never counts). friends needs no circle: it is the nine.
  const DOMAIN_CIRCLE = {
    friends: { needFrom: 99, circle: [] },
    work: { needFrom: 2, circle: ['boss_elektrobud', 'hr_bielak', 'tomek', 'robert'] },
    money: { needFrom: 2, circle: ['kasia', 'ewa', 'hr_bielak', 'shop_irena', 'boss_elektrobud'] },
    home: { needFrom: 2, circle: ['mother_teresa', 'father_stefan', 'neighbour_halina', 'priest_henryk', 'ania'] },
    club: { needFrom: 1, circle: ['marta', 'kasia', 'ewa', 'ania'] },
    institutions: { needFrom: 1, circle: ['hr_bielak', 'constable_nowak', 'editor_wojcik', 'marta', 'kasia'] },
    digital: { needFrom: 2, circle: ['jacek', 'robert', 'nick_bartek_w'] },
    street: { needFrom: 1, circle: ['shop_irena', 'neighbour_halina', 'priest_henryk', 'editor_wojcik', 'nick_bartek_w', 'ania'] }
  };

  const NPC_IDS = ['adam', 'marta', 'robert', 'ania', 'piotr', 'kasia', 'tomek', 'ewa', 'jacek'];
  const CASUAL = ['adam', 'robert', 'piotr', 'tomek', 'jacek'];
  const MOODS = ['calm', 'tense', 'down', 'wary', 'warm', 'angry', 'puzzled'];

  // Side characters (docs/town.md): a fixed pool, the model may not invent more. params = [Faith, Trust, Integrity, Awareness, Resilience, Affinity].
  const SIDE = [
    { id: 'neighbour_halina', role: 'neighbour on Lipowa', name: ['Halina', 'Halina'], params: [70, 55, 55, 60, 55, 40], links: ['adam', 'ania', 'shop_irena'] },
    { id: 'boss_elektrobud', role: 'owner of Elektrobud', name: ['Elektrobud', 'Elektrobud'], params: [55, 45, 65, 60, 70, 30], links: ['adam', 'hr_bielak'] },
    { id: 'priest_henryk', role: 'parish priest', name: ['Henryk', 'Henryk'], params: [90, 65, 75, 55, 60, 40], links: ['ewa', 'father_stefan', 'neighbour_halina'] },
    { id: 'shop_irena', role: 'shopkeeper', name: ['Irena', 'Irena'], params: [65, 60, 55, 65, 55, 45], links: ['kasia', 'neighbour_halina'] },
    { id: 'constable_nowak', role: 'local constable', name: ['Nowak', 'Nowak'], params: [55, 40, 80, 75, 75, 25], links: ['editor_wojcik', 'hr_bielak', 'ewa'] },
    { id: 'editor_wojcik', role: 'editor of the Courier', name: ['Wójcik', 'Wojcik'], params: [50, 45, 60, 70, 65, 35], links: ['jacek', 'constable_nowak', 'hr_bielak'] },
    { id: 'mother_teresa', role: 'Marek’s mother', name: ['Teresa', 'Teresa'], params: [80, 75, 70, 45, 50, 70], links: ['adam'] },
    { id: 'father_stefan', role: 'Ewa’s father', name: ['Stefan', 'Stefan'], params: [80, 60, 70, 50, 60, 60], links: ['ewa', 'priest_henryk'] },
    { id: 'hr_bielak', role: 'HR clerk at Net-SERWIS', name: ['Bielak', 'Bielak'], params: [55, 50, 70, 65, 60, 30], links: ['adam', 'tomek', 'constable_nowak'] },
    { id: 'nick_bartek_w', role: 'anonymous forum user', name: ['Bartek', 'Bartek'], params: [45, 35, 40, 50, 50, 20], links: ['jacek', 'robert'] }
  ];
  const SIDE_IDS = SIDE.map((s) => s.id);

  // Edges among the nine: the first three entries of SPREAD (data-ladder-content.js) per person plus the OVERMIND links
  // (adam-tomek, kasia-marta, marta-ewa, robert-piotr, ania-jacek, jacek-robert). Symmetric.
  const FRIEND_EDGES = [
    ['adam', 'tomek'], ['adam', 'piotr'], ['adam', 'robert'], ['marta', 'kasia'], ['marta', 'ania'], ['marta', 'piotr'],
    ['robert', 'piotr'], ['robert', 'jacek'], ['ania', 'kasia'], ['ania', 'piotr'], ['kasia', 'ewa'], ['tomek', 'robert'],
    ['tomek', 'piotr'], ['ewa', 'marta'], ['ewa', 'jacek'], ['jacek', 'piotr'], ['jacek', 'tomek'], ['ania', 'jacek']
  ];
  const TOWN_GRAPH = {};
  const link = (a, b) => {
    (TOWN_GRAPH[a] = TOWN_GRAPH[a] || []);
    (TOWN_GRAPH[b] = TOWN_GRAPH[b] || []);
    if (a !== b && !TOWN_GRAPH[a].includes(b)) TOWN_GRAPH[a].push(b);
    if (a !== b && !TOWN_GRAPH[b].includes(a)) TOWN_GRAPH[b].push(a);
  };
  NPC_IDS.forEach((id) => link(id, id));
  SIDE_IDS.forEach((id) => link(id, id));
  FRIEND_EDGES.forEach(([a, b]) => link(a, b));
  SIDE.forEach((s) => s.links.forEach((o) => link(s.id, o)));
  for (const id of Object.keys(TOWN_GRAPH)) TOWN_GRAPH[id].sort();

  // Place names (docs/town.md) that quoted text may use.
  const PLACES = ['Wierzbin', 'Rynek', 'Lipowa', 'Dom Kultury', 'Net-SERWIS', 'Elektrobud', 'Pixel', 'Piksel', 'Kurier', 'Courier', 'Wierzbinski', 'Wierzbinskiego'];

  return { EXCLUDED_NOTE, SPEED, DURABILITY, CATALOG, ACCUMULATION, MUTATION, STAKES, DOMAINS, DOMAIN_FINAL, STAGE_RULES,
    DOMAIN_CIRCLE, NPC_IDS, CASUAL, MOODS, SIDE, SIDE_IDS, FRIEND_EDGES, TOWN_GRAPH, PLACES };
});
