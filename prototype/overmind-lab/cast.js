// Overmind lab: the cast generator (docs/cast-generator.md).
// Every new game is a new timeline with its own seed; the nine of vocab.js are the test cast.
// Plain JS, deterministic, no dependencies.
(function (root) {
  const VOCAB = typeof module !== 'undefined' ? require('./vocab.js') : root.VOCAB;
  const { TOPICS, PRIVACY, TYPES, MOODS, NEEDS, GOALS, PEOPLE } = VOCAB;
  const GROUPS = ['club', 'forum', 'former_company', 'culture_house', 'lipowa'];

  // ---- seeded random ----
  function hashSeed(seed) {
    let h = 1779033703 ^ String(seed).length;
    const s = String(seed);
    for (let i = 0; i < s.length; i++) {
      h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^ (h >>> 16)) >>> 0;
  }
  function mulberry32(seed) {
    let a = hashSeed(seed);
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const round2 = (x) => Math.round(x * 100) / 100;
  function weighted(r, entries) { // entries: [[key, weight], ...]
    const tot = entries.reduce((s, e) => s + e[1], 0);
    let x = r() * tot;
    for (const [k, w] of entries) { x -= w; if (x < 0) return k; }
    return entries[entries.length - 1][0];
  }

  // ---- the type rule ----
  // params [F,T,I,A,R,Af]; each matching type has a strength (margin of its deciding parameter).
  function typesFromParams(params, habit) {
    const [, T, I, A, R, Af] = params;
    const found = [];
    if (A >= 78) found.push(['perceptive', A - 78]);
    if (I >= 85) found.push(['guarded', I - 85]);
    else if (Af <= 50 && I >= 78) found.push(['guarded', Math.max(I - 78, 50 - Af)]);
    if (T >= 70 && A < 75) found.push(['trusting', T - 70]);
    if (Af >= 58) found.push(['warm', Af - 58]);
    if (R <= 62) found.push(['avoidant', 62 - R]);
    found.sort((a, b) => b[1] - a[1]); // stable: ties keep rule order
    const out = found.map((f) => f[0]).slice(0, 2);
    if (habit && TYPES.includes(habit) && !out.includes(habit)) out.push(habit);
    if (!out.length) out.push(Af >= 50 ? 'warm' : 'guarded');
    return out.slice(0, 2);
  }

  // ---- archetypes ----
  // p: ranges for F T I A R Af. priv: topic -> level shifts over the base (personal).
  // needs: bias added to a base of 0.2..0.6. facts: topics the person tends to have facts for.
  const A_ = (id, pl, en, p, habit, style, g, standing, age, priv, needs, goals, facts) =>
    ({ id, roles: { pl, en }, params: p, habit, style, groups: g, standing, age, privacy: priv, needBias: needs, goals, facts });
  const ARCHETYPES = [
    A_('club_treasurer', 'skarbnik klubu', 'club treasurer', [[55, 80], [45, 65], [80, 92], [65, 85], [65, 80], [45, 60]], null, 'proper',
      { club: 6, forum: 1, culture_house: 2, lipowa: 1 }, [1.2, 1.8], [30, 55], { money: 'private', family: 'private', club: 'personal' },
      { money: 0.1, calm: 0.2 }, ['keep_club', 'protect'], ['work', 'club', 'money', 'family']),
    A_('unemployed_technician', 'bezrobotny technik', 'unemployed technician', [[60, 80], [55, 70], [65, 82], [55, 72], [55, 72], [55, 70]], null, 'casual',
      { former_company: 5, club: 3, lipowa: 3, forum: 2 }, [0.6, 1.1], [20, 32], { work: 'private', money: 'private', past: 'private', plans: 'personal' },
      { money: 0.35, recognition: 0.1 }, ['find_work', 'get_ahead', 'make_up'], ['work', 'hobby', 'past', 'money']),
    A_('forum_moderator', 'moderator forum, pracuje zmianowo', 'shift-working forum moderator', [[55, 72], [50, 62], [70, 85], [76, 88], [65, 80], [45, 58]], 'avoidant', 'casual',
      { forum: 7, club: 1, lipowa: 1 }, [1.4, 1.9], [25, 40], { forum: 'public', money: 'private', home: 'personal' },
      { truth: 0.3, calm: 0.15 }, ['find_source', 'win_argument', 'protect'], ['forum', 'work', 'hobby', 'it']),
    A_('student_photographer', 'studentka, fotografuje', 'student photographer', [[75, 90], [68, 82], [70, 85], [55, 72], [55, 70], [58, 72]], null, 'casual',
      { club: 4, lipowa: 3, culture_house: 2, forum: 1 }, [0.6, 1.0], [18, 24], { love: 'private', family: 'private', hobby: 'public' },
      { belonging: 0.25, recognition: 0.2, money: 0.1 }, ['get_ahead', 'make_up', 'move_away'], ['hobby', 'plans', 'family', 'club']),
    A_('parts_collector', 'zbieracz podzespolow', 'parts collector', [[60, 72], [52, 65], [68, 80], [52, 68], [58, 72], [50, 62]], 'avoidant', 'casual',
      { club: 4, forum: 3, lipowa: 3, former_company: 1 }, [0.6, 1.0], [20, 45], { hobby: 'public', money: 'personal', home: 'personal' },
      { calm: 0.25 }, ['keep_club', 'find_source', 'make_up'], ['hobby', 'home', 'money', 'place']),
    A_('hall_coordinator', 'koordynatorka domu kultury', 'hall coordinator', [[70, 85], [60, 75], [82, 94], [78, 90], [72, 85], [42, 55]], null, 'proper',
      { culture_house: 8, club: 1, forum: 1 }, [1.5, 2.0], [35, 60], { family: 'private', love: 'private', past: 'private', place: 'public', club: 'public' },
      { recognition: 0.2, calm: 0.15 }, ['protect', 'keep_club', 'find_source'], ['work', 'place', 'club', 'past']),
    A_('shopkeeper', 'sprzedawca w sklepie', 'shopkeeper', [[60, 78], [58, 72], [60, 78], [60, 76], [62, 78], [58, 72]], null, 'casual',
      { lipowa: 6, culture_house: 2, forum: 1 }, [1.0, 1.6], [28, 62], { money: 'private', family: 'personal', place: 'public' },
      { money: 0.25, belonging: 0.15 }, ['get_ahead', 'protect', 'win_argument'], ['work', 'money', 'family', 'place']),
    A_('young_teacher', 'mloda nauczycielka', 'young teacher', [[68, 82], [62, 76], [76, 90], [62, 80], [60, 75], [55, 68]], null, 'proper',
      { culture_house: 3, club: 3, lipowa: 2, forum: 1 }, [0.9, 1.5], [24, 32], { love: 'private', work: 'personal', past: 'personal' },
      { recognition: 0.15, belonging: 0.15 }, ['get_ahead', 'make_up', 'move_away'], ['work', 'plans', 'hobby', 'love']),
    A_('retired_clerk', 'emerytowany urzednik', 'retired clerk', [[65, 85], [55, 72], [78, 92], [60, 78], [60, 74], [48, 62]], null, 'proper',
      { lipowa: 4, culture_house: 4, club: 1 }, [1.1, 1.8], [58, 70], { health: 'private', money: 'private', past: 'private', family: 'private' },
      { calm: 0.3, truth: 0.15 }, ['win_argument', 'protect', 'find_source'], ['past', 'family', 'place', 'health']),
    A_('local_journalist', 'dziennikarz-amator z lokalnej gazety', 'local journalist-wannabe', [[65, 82], [50, 65], [58, 74], [72, 88], [60, 78], [50, 62]], null, 'casual',
      { forum: 4, culture_house: 3, club: 2, former_company: 1 }, [0.8, 1.4], [20, 35], { it: 'public', forum: 'public', love: 'private' },
      { truth: 0.35, recognition: 0.3 }, ['find_source', 'get_ahead', 'win_argument'], ['forum', 'person', 'club', 'plans']),
    A_('it_repairman', 'serwisant komputerow', 'IT repairman', [[45, 62], [42, 55], [72, 86], [78, 90], [68, 82], [40, 52]], null, 'casual',
      { forum: 5, club: 3, lipowa: 1 }, [1.1, 1.8], [24, 40], { it: 'public', forum: 'public', money: 'private', home: 'personal' },
      { truth: 0.25, recognition: 0.1 }, ['find_source', 'win_argument', 'get_ahead'], ['work', 'hobby', 'it', 'forum']),
    A_('returning_emigrant', 'wraca z emigracji', 'returning emigrant', [[55, 75], [48, 62], [60, 78], [64, 80], [60, 78], [48, 62]], 'avoidant', 'casual',
      { lipowa: 4, former_company: 3, club: 2, forum: 1 }, [0.7, 1.3], [28, 50], { past: 'private', money: 'private', plans: 'personal', family: 'personal' },
      { belonging: 0.3, money: 0.15 }, ['find_work', 'make_up', 'move_away'], ['past', 'money', 'plans', 'family']),
    A_('single_parent_shop', 'samotna matka, pracuje w sklepie', 'single parent with a shop job', [[60, 78], [52, 66], [66, 82], [60, 76], [48, 62], [55, 70]], 'avoidant', 'casual',
      { lipowa: 6, culture_house: 2, club: 1 }, [0.6, 1.1], [24, 45], { family: 'private', money: 'secret', love: 'private', home: 'private' },
      { money: 0.4, calm: 0.3 }, ['find_work', 'protect', 'move_away'], ['family', 'money', 'work', 'home']),
    A_('ambitious_newcomer', 'ambitny nowy w miescie', 'ambitious newcomer', [[72, 88], [56, 70], [55, 72], [60, 78], [75, 88], [58, 72]], null, 'proper',
      { club: 3, culture_house: 3, former_company: 2, forum: 2 }, [0.7, 1.3], [24, 42], { plans: 'private', past: 'private', money: 'private', place: 'public' },
      { recognition: 0.4, money: 0.15 }, ['get_ahead', 'win_argument', 'find_work'], ['work', 'plans', 'person', 'club'])
  ];

  const NAMES = ['Agnieszka', 'Bartek', 'Celina', 'Damian', 'Dorota', 'Filip', 'Grazyna', 'Halina', 'Igor', 'Iwona',
    'Janusz', 'Karolina', 'Krzysztof', 'Lena', 'Lukasz', 'Magda', 'Michal', 'Natalia', 'Olek', 'Patryk',
    'Renata', 'Rafal', 'Sylwia', 'Stefan', 'Tadeusz', 'Urszula', 'Wiktor', 'Wojtek', 'Zofia', 'Zbyszek',
    'Basia', 'Darek', 'Ela', 'Franek', 'Gosia', 'Henryk', 'Ilona', 'Jola', 'Kamil', 'Lidia'];

  // ---- one person ----
  function makePerson(r, n, arch, name, group) {
    const params = arch.params.map(([lo, hi]) => int(r, lo, hi));
    const types = typesFromParams(params, arch.habit);
    const privacy = {};
    for (const t of TOPICS) privacy[t] = 'personal';
    privacy.place = 'public'; privacy.forum = 'public'; privacy.it = 'public';
    Object.assign(privacy, arch.privacy);
    // small personal noise: two topics move one level
    for (let i = 0; i < 2; i++) {
      const t = pick(r, TOPICS);
      const idx = PRIVACY.indexOf(privacy[t]) + (r() < 0.5 ? -1 : 1);
      privacy[t] = PRIVACY[clamp(idx, 0, 3)];
    }
    if (types.includes('guarded')) for (const t of ['money', 'love', 'past']) if (privacy[t] === 'personal') privacy[t] = 'private';
    const needs = {};
    for (const k of NEEDS) needs[k] = round2(clamp(0.2 + r() * 0.4 + (arch.needBias[k] || 0), 0, 1));
    const goals = [];
    const gcount = int(r, 1, 3);
    const pool = arch.goals.concat(r() < 0.5 ? [pick(r, GOALS)] : []);
    while (goals.length < gcount && goals.length < pool.length) {
      const g = pick(r, pool);
      if (!goals.includes(g)) goals.push(g);
      if (pool.every((x) => goals.includes(x))) break;
    }
    const hasFact = {};
    for (const t of TOPICS) {
      if (t === 'person' || t === 'it') hasFact[t] = false;
      else if (t === 'health') hasFact[t] = r() < 0.12 || arch.facts.includes('health');
      else hasFact[t] = arch.facts.includes(t) ? r() < 0.92 : r() < 0.35;
    }
    return {
      id: 'p_' + n, name, archetype: arch.id, age: int(r, arch.age[0], arch.age[1]),
      role: arch.roles, params, types, style: arch.style, group, standing: round2(arch.standing[0] + r() * (arch.standing[1] - arch.standing[0])),
      privacy, mood: r() < 0.6 ? 'calm' : pick(r, MOODS), needs, goals, hasFact
    };
  }

  const pairKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);

  function buildRelations(r, people, order) {
    const relations = {};
    for (let i = 0; i < order.length; i++) {
      for (let j = i + 1; j < order.length; j++) {
        const a = people[order[i]], b = people[order[j]];
        const same = a.group === b.group;
        if (!same && r() > 0.4) continue; // sparse across groups
        const base = same ? 45 + r() * 35 : 12 + r() * 38;
        const closeness = Math.round(clamp(base + (r() - 0.5) * 16, 0, 100));
        const trust = Math.round(clamp(base + (r() - 0.5) * 24 + ((a.params[1] + b.params[1]) / 2 - 60) * 0.3, 0, 100));
        relations[pairKey(a.id, b.id)] = { trust, closeness };
      }
    }
    return relations;
  }

  function groupsOf(people) {
    const groups = {};
    for (const p of Object.values(people)) (groups[p.group] = groups[p.group] || []).push(p.id);
    return groups;
  }

  // ---- validation ----
  function validateCast(cast) {
    const problems = [];
    const list = Object.values(cast.people);
    for (const p of list) {
      const best = Object.entries(cast.relations).reduce((m, [k, v]) => (k.split('|').includes(p.id) ? Math.max(m, v.trust, v.closeness) : m), 0);
      if (best <= 40) problems.push('no relation above 40: ' + p.id);
    }
    if (list.length > 1 && new Set(list.map((p) => p.types[0])).size === 1) problems.push('all the same primary type');
    if (!list.some((p) => p.types.includes('perceptive'))) problems.push('no perceptive person');
    for (const [g, ids] of Object.entries(cast.groups)) if (ids.length < 2) problems.push('group with fewer than 2 members: ' + g);
    if (list.filter((p) => p.standing >= 1.5).length < 2) problems.push('fewer than 2 people with standing >= 1.5');
    return problems;
  }

  function attempt(seed, n) {
    const r = mulberry32(seed);
    const k = Math.max(1, Math.min(GROUPS.length, Math.floor(n / 2), n >= 6 ? 4 : 3));
    // choose the cast's groups, then seat two members in each before the rest
    const chosen = [];
    const gw = GROUPS.map((g) => [g, g === 'club' ? 3 : 2]);
    while (chosen.length < k) {
      const g = weighted(r, gw.filter(([x]) => !chosen.includes(x)));
      chosen.push(g);
    }
    const seats = [];
    for (const g of chosen) seats.push(g, g);
    while (seats.length < n) seats.push(pick(r, chosen));
    seats.length = n;
    // shuffle seats
    for (let i = seats.length - 1; i > 0; i--) { const j = int(r, 0, i); [seats[i], seats[j]] = [seats[j], seats[i]]; }
    const names = NAMES.slice();
    for (let i = names.length - 1; i > 0; i--) { const j = int(r, 0, i); [names[i], names[j]] = [names[j], names[i]]; }
    const people = {}, order = [];
    for (let i = 0; i < n; i++) {
      const g = seats[i];
      const arch = weighted(r, ARCHETYPES.map((x) => [x, x.groups[g] || 0.15]));
      const p = makePerson(r, i + 1, arch, names[i % names.length], g);
      people[p.id] = p; order.push(p.id);
    }
    return { seed, people, relations: buildRelations(r, people, order), groups: groupsOf(people) };
  }

  function makeCast(seed, opts) {
    const n = Math.max(2, Math.min((opts && opts.n) || 9, NAMES.length));
    let cast;
    for (let i = 0; i < 20; i++) {
      cast = attempt(i === 0 ? seed : seed + '#' + i, n);
      cast.seed = seed;
      cast.problems = validateCast(cast);
      if (!cast.problems.length) break;
    }
    return cast;
  }

  // ---- the test cast: the nine of vocab.js in the full shape ----
  const TRUST = { deep: 85, solid: 70, fair: 55, cautious: 35, low: 20 };
  const CLOSE = { close: 80, friendly: 62, acquainted: 45, distant: 20 };
  const PAIRS = `adam-marta solid close|adam-robert fair friendly|adam-ania solid friendly|adam-piotr solid close|adam-kasia fair acquainted
adam-tomek fair friendly|adam-ewa fair distant|adam-jacek fair acquainted|marta-robert fair friendly|marta-ania deep close
marta-piotr solid friendly|marta-kasia deep close|marta-tomek low distant|marta-ewa solid acquainted|marta-jacek fair acquainted
robert-ania fair friendly|robert-piotr solid close|robert-kasia fair acquainted|robert-tomek cautious distant|robert-ewa cautious distant
robert-jacek solid close|ania-piotr solid friendly|ania-kasia fair acquainted|ania-tomek fair distant|ania-ewa fair acquainted
ania-jacek fair acquainted|piotr-kasia fair acquainted|piotr-tomek fair distant|piotr-ewa fair distant|piotr-jacek fair acquainted
kasia-tomek low distant|kasia-ewa solid acquainted|kasia-jacek fair distant|tomek-ewa low distant|tomek-jacek fair distant|ewa-jacek fair acquainted`;
  const NINE = { // age, role, mood, needs [money recognition belonging calm truth], goals, facts (topics with authored facts)
    adam: [22, 'technik po firmie, bez pracy', 'former company technician, out of work', 'down', [0.7, 0.4, 0.5, 0.4, 0.5], ['find_work', 'make_up'], 'work hobby past money plans home family club place'],
    marta: [31, 'organizuje klub Piksel', 'organizes the Pixel club', 'calm', [0.3, 0.5, 0.6, 0.4, 0.4], ['keep_club', 'protect'], 'club work family hobby plans place home past'],
    robert: [29, 'naprawia komputery, technik forum', 'repairs PCs, forum technician', 'calm', [0.4, 0.4, 0.3, 0.4, 0.7], ['find_source', 'win_argument'], 'work hobby it forum home past place club'],
    ania: [20, 'studentka, fotografuje', 'student, photographer', 'warm', [0.4, 0.5, 0.7, 0.3, 0.3], ['get_ahead', 'make_up'], 'hobby family plans club place home love past'],
    piotr: [26, 'pozycza sprzet, zbiera podzespoly', 'lends equipment, collects parts', 'calm', [0.4, 0.2, 0.4, 0.6, 0.3], ['keep_club', 'find_source'], 'hobby money home work place club past'],
    kasia: [33, 'prowadzi finanse klubu', "keeps the club's accounts", 'tense', [0.5, 0.3, 0.4, 0.7, 0.6], ['protect', 'keep_club'], 'work club money family home place'],
    tomek: [28, 'dawny kolega Marka, nadal w firmie', "Marek's former coworker, still at the firm", 'wary', [0.6, 0.3, 0.3, 0.5, 0.4], ['move_away', 'get_ahead'], 'work money past home plans place'],
    ewa: [41, 'koordynuje dom kultury', 'coordinates the community hall', 'calm', [0.3, 0.5, 0.4, 0.5, 0.6], ['protect', 'find_source', 'keep_club'], 'work place club past family home plans'],
    jacek: [30, 'moderator forum, pracuje zmianowo', 'forum moderator, shift worker', 'tense', [0.4, 0.4, 0.3, 0.6, 0.6], ['win_argument', 'find_source'], 'forum work hobby it home past place plans']
  };
  function testCast() {
    const people = {}, order = Object.keys(PEOPLE);
    for (const id of order) {
      const v = PEOPLE[id], x = NINE[id];
      const facts = x[6].split(' ');
      const needs = {}; NEEDS.forEach((k, i) => { needs[k] = x[4][i]; });
      const hasFact = {}; for (const t of TOPICS) hasFact[t] = facts.includes(t);
      people[id] = { id, name: v.name, archetype: 'test', age: x[0], role: { pl: x[1], en: x[2] }, params: v.params.slice(), types: v.types.slice(),
        style: v.style, group: v.group, standing: v.standing, privacy: Object.assign({}, v.privacy), mood: x[3], needs, goals: x[5].slice(), hasFact };
    }
    const relations = {};
    for (const pr of PAIRS.split('|').join('\n').split('\n')) {
      const [pair, t, c] = pr.trim().split(/\s+/);
      const [a, b] = pair.split('-');
      relations[pairKey(a, b)] = { trust: TRUST[t], closeness: CLOSE[c] };
    }
    return { seed: 'test', people, relations, groups: groupsOf(people) };
  }

  const CAST = { GROUPS, ARCHETYPES, typesFromParams, makeCast, validateCast, testCast, mulberry32, pairKey };
  if (typeof module !== 'undefined') module.exports = CAST;
  else root.CAST = CAST;
})(typeof globalThis !== 'undefined' ? globalThis : this);
