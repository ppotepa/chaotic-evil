// Overmind lab: the town (SPEC-town.md). Streets, buildings, units, places, residents, day plans, presence.
// Plain JS, deterministic from the seed, no dependencies besides cast.js (seeded random).
(function (root) {
  const CAST = typeof module !== 'undefined' ? require('./cast.js') : root.CAST;
  const mulberry32 = CAST.mulberry32;
  const ri = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  function shuffle(r, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = ri(r, 0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  const DISTRICTS = [
    { id: 'centrum', name: { pl: 'Centrum', en: 'Centre' } },
    { id: 'osiedle', name: { pl: 'Osiedle', en: 'Estate' } },
    { id: 'lipowa', name: { pl: 'Lipowa', en: 'Lipowa' } },
    { id: 'przemyslowa', name: { pl: 'Dzielnica przemysłowa', en: 'Industrial district' } }
  ];
  const STREETS = [
    ['rynek', 'Rynek', 'Market Sq.', 'centrum'], ['kwiatowa', 'Kwiatowa', 'Kwiatowa St', 'centrum'],
    ['szkolna', 'Szkolna', 'Szkolna St', 'centrum'], ['mlynska', 'Młyńska', 'Mlynska St', 'centrum'],
    ['polna', 'Polna', 'Polna St', 'osiedle'], ['ogrodowa', 'Ogrodowa', 'Ogrodowa St', 'osiedle'],
    ['krotka', 'Krótka', 'Krotka St', 'osiedle'], ['dluga', 'Długa', 'Dluga St', 'osiedle'],
    ['lipowa', 'Lipowa', 'Lipowa St', 'lipowa'], ['parkowa', 'Parkowa', 'Parkowa St', 'lipowa'],
    ['kolejowa', 'Kolejowa', 'Kolejowa St', 'przemyslowa'], ['fabryczna', 'Fabryczna', 'Fabryczna St', 'przemyslowa']
  ];

  // kind defaults: hours, days, jobs [role, shift, count], districts, how many to generate, name base [pl, en]
  const KINDS = {
    shop: { h: [420, 1260], d: 'mon-sat', jobs: [['sprzedawca', 'day', 2], ['sprzedawca', 'evening', 1]], dist: ['centrum', 'osiedle', 'lipowa'], n: 14, nm: ['Sklep', 'Shop'] },
    workshop: { h: [420, 960], d: 'mon-fri', jobs: [['monter', 'day', 3]], dist: ['przemyslowa', 'osiedle'], n: 6, nm: ['Warsztat', 'Workshop'] },
    office: { h: [480, 960], d: 'mon-fri', jobs: [['referent', 'office', 3]], dist: ['centrum'], n: 6, nm: ['Biuro', 'Office'] },
    school: { h: [420, 960], d: 'mon-fri', jobs: [['nauczyciel', 'office', 3]], dist: ['centrum', 'osiedle'], n: 2, nm: ['Przedszkole', 'Nursery'] },
    clinic: { h: [420, 1140], d: 'mon-fri', jobs: [['pielegniarka', 'day', 2], ['lekarz', 'office', 1]], dist: ['centrum', 'osiedle'], n: 2, nm: ['Przychodnia', 'Clinic'] },
    plant: { h: [0, 1440], d: 'all', jobs: [['operator', 'day', 6], ['operator', 'evening', 6], ['operator', 'night', 6]], dist: ['przemyslowa'], n: 0, nm: ['Zakład', 'Plant'] },
    bar: { h: [720, 1440], d: 'all', jobs: [['barman', 'evening', 2]], dist: ['centrum', 'osiedle', 'przemyslowa'], n: 8, nm: ['Bar', 'Bar'] },
    church: { h: [360, 1200], d: 'all', jobs: [['zakrystianin', 'day', 1]], dist: ['centrum', 'osiedle'], n: 1, nm: ['Kaplica', 'Chapel'] },
    club: { h: [1020, 1440], d: 'all', jobs: [['barman', 'evening', 1]], dist: ['centrum', 'osiedle'], n: 3, nm: ['Klub', 'Club'] },
    hall: { h: [480, 1320], d: 'mon-sat', jobs: [['animator', 'office', 1]], dist: ['centrum', 'osiedle', 'lipowa'], n: 2, nm: ['Świetlica', 'Community room'] },
    post: { h: [480, 1080], d: 'mon-fri', jobs: [['listonosz', 'day', 2]], dist: ['centrum', 'osiedle'], n: 3, nm: ['Poczta', 'Post office'] },
    bus_stop: { h: [0, 1440], d: 'all', jobs: [], dist: ['centrum', 'osiedle', 'lipowa', 'przemyslowa'], n: 12, nm: ['Przystanek', 'Bus stop'], outdoor: true },
    park: { h: [0, 1440], d: 'all', jobs: [], dist: ['lipowa', 'osiedle', 'centrum'], n: 4, nm: ['Park', 'Park'], outdoor: true },
    market: { h: [360, 1080], d: 'all', jobs: [['handlarz', 'day', 3]], dist: ['centrum', 'osiedle'], n: 2, nm: ['Targowisko', 'Market'], outdoor: true },
    bank: { h: [540, 1020], d: 'mon-fri', jobs: [['ksiegowa', 'office', 3]], dist: ['centrum'], n: 3, nm: ['Bank', 'Bank'] },
    library: { h: [540, 1080], d: 'mon-sat', jobs: [['bibliotekarz', 'office', 2]], dist: ['centrum', 'osiedle'], n: 2, nm: ['Biblioteka', 'Library'] },
    pharmacy: { h: [480, 1200], d: 'mon-sat', jobs: [['farmaceuta', 'day', 2]], dist: ['centrum', 'osiedle'], n: 3, nm: ['Apteka', 'Pharmacy'] },
    hairdresser: { h: [540, 1080], d: 'mon-sat', jobs: [['fryzjer', 'day', 1]], dist: ['centrum', 'osiedle', 'lipowa'], n: 4, nm: ['Fryzjer', 'Hairdresser'] },
    garage: { h: [420, 1020], d: 'mon-sat', jobs: [['mechanik', 'day', 2]], dist: ['przemyslowa', 'osiedle'], n: 4, nm: ['Warsztat samochodowy', 'Garage'] },
    bakery: { h: [360, 1080], d: 'mon-sat', jobs: [['piekarz', 'day', 2]], dist: ['centrum', 'osiedle', 'lipowa'], n: 5, nm: ['Piekarnia', 'Bakery'] },
    kiosk: { h: [360, 1260], d: 'all', jobs: [['sprzedawca', 'day', 1]], dist: ['centrum', 'osiedle', 'przemyslowa'], n: 6, nm: ['Kiosk', 'Kiosk'] }
  };
  const WORDS = ['Alfa', 'Zenit', 'Stokrotka', 'Centrum', 'Orion', 'Pod Lipą', 'Wisła', 'Jarzębina', 'Delta', 'Róża', 'Atut', 'Pod Dębem', 'Nowość', 'Kometa', 'Gwiazda', 'Złoty Róg', 'Promyk', 'Kłos', 'Wiking', 'Sezam'];
  const INSTITUTIONAL = ['school', 'church', 'hall', 'clinic', 'post', 'library'];

  // fixed anchors: id, kind, name pl, en, street, no, building kind, extra
  const ANCHORS = [
    ['rynek', 'market', 'Rynek', 'Market Square', 'rynek', null, null, { jobs: [['handlarz', 'day', 3]] }],
    ['lipowa', 'park', 'Podwórko przy Lipowej', 'Lipowa courtyard', 'lipowa', 12, 'blok', {}],
    ['dom_kultury', 'hall', 'Dom Kultury', 'Community Hall', 'kwiatowa', 4, 'instytucja', { h: [480, 1320], d: 'all', jobs: [['koordynator', 'office', 1], ['animator', 'office', 2]] }],
    ['net_serwis', 'office', 'Net-Serwis', 'Net-Serwis', 'kwiatowa', 6, 'lokal', { jobs: [['serwisant', 'office', 3], ['kadrowa', 'office', 1]] }],
    ['elektrobud', 'shop', 'Elektrobud', 'Elektrobud', 'mlynska', 2, 'lokal', { jobs: [['kierownik', 'day', 1], ['sprzedawca', 'day', 2]] }],
    ['piksel', 'club', 'Piksel', 'Pixel', 'kwiatowa', 4, 'instytucja', { h: [1020, 1440], d: 'all', jobs: [] }],
    ['shop', 'shop', 'Sklep u Ireny', "Irena's shop", 'lipowa', 16, 'lokal', { jobs: [['sprzedawca', 'day', 2], ['sprzedawca', 'evening', 1]] }],
    ['church', 'church', 'Kościół parafialny', 'Parish church', 'rynek', 2, 'instytucja', {}],
    ['school', 'school', 'Szkoła podstawowa', 'Primary school', 'szkolna', 2, 'instytucja', { jobs: [['nauczyciel', 'office', 6], ['sekretarka', 'office', 2], ['woźny', 'day', 1]] }],
    ['plant', 'plant', 'Zakład Wierzbin', 'Wierzbin plant', 'fabryczna', 2, 'zaklad', {}],
    ['courier', 'office', 'Kurier Wierzbiński', 'Wierzbin Courier', 'kwiatowa', 8, 'lokal', { jobs: [['redaktor', 'office', 3]] }],
    ['police', 'office', 'Posterunek policji', 'Police post', 'rynek', 6, 'instytucja', { h: [0, 1440], d: 'all', jobs: [['dzielnicowy', 'day', 2], ['dzielnicowy', 'evening', 1], ['dzielnicowy', 'night', 1]] }]
  ];

  const SIDE = { // id: [name, age, job spec [place, role, shift] | null]
    neighbour_halina: ['Halina', 52, null], mother_teresa: ['Teresa', 61, null], shop_irena: ['Irena', 47, ['shop', 'sprzedawca', 'day']],
    boss_elektrobud: ['Zbigniew', 54, ['elektrobud', 'kierownik', 'day']], priest_henryk: ['Henryk', 61, ['church', 'ksiądz', 'day']],
    constable_nowak: ['Nowak', 43, ['police', 'dzielnicowy', 'day']], editor_wojcik: ['Wójcik', 45, ['courier', 'redaktor', 'office']],
    hr_bielak: ['Bielak', 39, ['net_serwis', 'kadrowa', 'office']], father_stefan: ['Stefan', 72, null]
  };
  const TEST_IDS = ['adam', 'marta', 'robert', 'ania', 'piotr', 'kasia', 'tomek', 'ewa', 'jacek'];
  // test cast anchors: [home, job [place, role, shift] | 'student', haunts, pc]
  const TEST = {
    adam: [['lipowa', 12, 1, 4], null, ['piksel', 'rynek', 'lipowa'], 0.6],
    ania: [['lipowa', 12, 2, 10], 'student', ['piksel', 'rynek', '$park'], 0.5],
    marta: [['centrum'], ['school', 'sekretarka', 'office'], ['dom_kultury', 'piksel'], 0.35],
    robert: [['osiedle'], ['net_serwis', 'serwisant', 'office'], ['piksel', '$bar'], 0.75],
    piotr: [['osiedle'], ['$garage', 'mechanik', 'day'], ['piksel', 'rynek'], 0.5],
    kasia: [['centrum'], ['$bank', 'ksiegowa', 'office'], ['piksel', '$library'], 0.3],
    tomek: [['osiedle'], ['plant', 'operator', 'evening'], ['$bar', 'rynek'], 0.35],
    ewa: [['centrum'], ['dom_kultury', 'koordynator', 'office'], ['dom_kultury', '$library', 'church'], 0.25],
    jacek: [['osiedle'], ['plant', 'operator', 'night'], ['piksel', '$bar'], 0.8],
    mother_teresa: [['lipowa', 12, 1, 4], null, ['church', 'lipowa', 'shop'], 0.1],
    neighbour_halina: [['lipowa', 12, 1, 5], null, ['church', 'lipowa'], 0.3],
    shop_irena: [['lipowa'], null, ['church', 'rynek'], 0.2],
    boss_elektrobud: [['centrum'], null, ['rynek', '$bar'], 0.3],
    priest_henryk: [['centrum'], null, ['church', 'rynek'], 0.1],
    constable_nowak: [['osiedle'], null, ['rynek', '$bar'], 0.2],
    editor_wojcik: [['centrum'], null, ['dom_kultury', 'rynek', '$bar'], 0.6],
    hr_bielak: [['osiedle'], null, ['rynek', '$library'], 0.4],
    father_stefan: [['lipowa'], null, ['church', 'lipowa', 'rynek'], 0.1]
  };
  // generated casts: archetype -> job [place id or $kind, role, shift] | 'student' | null
  const ARCH_JOB = {
    club_treasurer: ['$bank', 'ksiegowa', 'office'], unemployed_technician: null, forum_moderator: ['plant', 'operator', 'night'],
    student_photographer: 'student', parts_collector: ['$garage', 'mechanik', 'day'], hall_coordinator: ['dom_kultury', 'koordynator', 'office'],
    shopkeeper: ['$shop', 'sprzedawca', 'day'], young_teacher: ['school', 'nauczyciel', 'office'], retired_clerk: null,
    local_journalist: ['courier', 'reporter', 'office'], it_repairman: ['net_serwis', 'serwisant', 'office'],
    returning_emigrant: ['$workshop', 'monter', 'day'], single_parent_shop: ['$shop', 'kasjer', 'evening'], ambitious_newcomer: ['$office', 'referent', 'office']
  };
  const FIRST = ['Agnieszka', 'Bartek', 'Celina', 'Damian', 'Dorota', 'Filip', 'Grazyna', 'Halina', 'Igor', 'Iwona', 'Janusz', 'Karolina', 'Krzysztof', 'Lena', 'Lukasz', 'Magda', 'Michal', 'Natalia', 'Olek', 'Patryk', 'Renata', 'Rafal', 'Sylwia', 'Tadeusz', 'Urszula', 'Wiktor', 'Wojtek', 'Zofia', 'Basia', 'Darek', 'Ela', 'Franek', 'Gosia', 'Ilona', 'Jola', 'Kamil', 'Lidia'];
  const LAST = ['Kowal', 'Nowak', 'Wrona', 'Lis', 'Sowa', 'Kruk', 'Mazur', 'Dudek', 'Pawlak', 'Sikora', 'Baran', 'Zajac', 'Gorski', 'Wilk', 'Jasinski', 'Malina', 'Cieslak', 'Rutkowski', 'Szulc', 'Brzozowski', 'Mroz', 'Kubik', 'Lasota', 'Bielecki'];

  // ---- time ----
  const weekday = (day) => (((5 + day) % 7) + 7) % 7; // day 0 = Friday 1 Sep 2006; 0 = Sunday
  const dateOf = (day) => new Date(Date.UTC(2006, 8, 1 + day));

  // ---- the town ----
  function makeTown(seed, cast) {
    const R = (label) => mulberry32(seed + '|' + label);
    const town = { seed, districts: [], streets: {}, buildings: {}, units: {}, places: {}, residents: [], byPerson: {} };
    for (const d of DISTRICTS) town.districts.push({ id: d.id, name: d.name, streets: [] });
    for (const [id, pl, en, dist] of STREETS) {
      town.streets[id] = { id, name: pl, en, district: dist, prefix: id === 'rynek' ? '' : 'ul.' };
      town.districts.find((d) => d.id === dist).streets.push(id);
    }
    const used = {}; for (const s of Object.keys(town.streets)) used[s] = new Set();
    const resUnits = { all: [], centrum: [], osiedle: [], lipowa: [], przemyslowa: [] };

    function addBuilding(street, no, kind, stairs, floors, fpf) {
      const id = 'b_' + street + '_' + no;
      used[street].add(no);
      const b = { id, street, no, kind, district: town.streets[street].district, staircases: stairs, floors, flatsPerFloor: fpf || 1 };
      town.buildings[id] = b;
      if (kind === 'blok' || kind === 'kamienica' || kind === 'dom') {
        for (let s = 1; s <= stairs; s++) for (let f = 1; f <= floors; f++) for (let k = 1; k <= b.flatsPerFloor; k++) {
          const flat = (s - 1) * floors * b.flatsPerFloor + (f - 1) * b.flatsPerFloor + k;
          const u = { id: 'u_' + id + '_' + s + '_' + flat, building: id, staircase: s, floor: f, flat };
          town.units[u.id] = u; resUnits.all.push(u.id); resUnits[b.district].push(u.id);
        }
      }
      return b;
    }
    // residential buildings
    const rb = R('buildings');
    addBuilding('lipowa', 12, 'blok', 2, 4, 2); addBuilding('lipowa', 14, 'blok', 1, 3, 2);
    for (const [sid, st] of Object.entries(town.streets)) {
      if (st.district === 'centrum') for (let no = 1; no <= 9; no += 2) addBuilding(sid, no, 'kamienica', 1, ri(rb, 3, 4), ri(rb, 2, 3));
      else if (st.district === 'osiedle') for (let no = 1; no <= 5; no += 2) addBuilding(sid, no, 'blok', ri(rb, 2, 4), ri(rb, 4, 5), 2);
      else if (sid === 'lipowa') for (let no = 1; no <= 17; no += 2) addBuilding(sid, no, 'dom', 1, ri(rb, 1, 2), 1);
      else if (sid === 'parkowa') for (let no = 1; no <= 13; no += 2) addBuilding(sid, no, 'dom', 1, ri(rb, 1, 2), 1);
      else for (let no = 1; no <= 5; no += 2) addBuilding(sid, no, 'dom', 1, ri(rb, 1, 2), 1);
    }
    // places
    let pn = 0;
    const byKind = {};
    function addPlace(id, kind, pl, en, street, buildingId, over) {
      const k = KINDS[kind];
      const jobs = ((over && over.jobs) || k.jobs).map(([role, shift, count]) => ({ role, shift, count }));
      const p = { id, name: { pl, en }, kind, street, building: buildingId, hours: (over && over.h) || k.h, days: (over && over.d) || k.d, jobs };
      town.places[id] = p; (byKind[kind] = byKind[kind] || []).push(id);
      return p;
    }
    for (const [id, kind, pl, en, street, no, bkind, over] of ANCHORS) {
      let bid = null;
      if (no != null) {
        bid = 'b_' + street + '_' + no;
        if (!town.buildings[bid]) addBuilding(street, no, bkind, 1, 2, 1);
      }
      addPlace(id, kind, pl, en, street, bid, over);
    }
    const rp = R('places');
    let wi = 0;
    for (const kind of Object.keys(KINDS)) {
      const k = KINDS[kind];
      for (let i = 0; i < k.n; i++) {
        const cand = [].concat(...k.dist.map((d) => town.districts.find((x) => x.id === d).streets));
        const street = pick(rp, cand);
        pn++;
        let bid = null, pl, en;
        if (k.outdoor) { pl = k.nm[0] + ' ' + town.streets[street].name; en = k.nm[1] + ' ' + town.streets[street].en.replace(' St', ''); }
        else {
          let no = 2; while (used[street].has(no)) no += 2;
          const bk = (kind === 'workshop' || kind === 'garage') ? 'zaklad' : INSTITUTIONAL.includes(kind) ? 'instytucja' : 'lokal';
          bid = addBuilding(street, no, bk, 1, 1, 1).id;
          const w = WORDS[wi++ % WORDS.length];
          if (kind === 'bus_stop' || kind === 'post' || kind === 'library' || kind === 'clinic' || kind === 'school' || kind === 'hall' || kind === 'church') { pl = k.nm[0] + ' nr ' + pn; en = k.nm[1] + ' no. ' + pn; }
          else { pl = k.nm[0] + ' "' + w + '"'; en = '"' + w + '" ' + k.nm[1].toLowerCase(); }
        }
        addPlace('pl_' + pn, kind, pl, en, street, bid, null);
      }
    }
    // residents
    const rr = R('residents');
    const idx = (kind) => byKind[kind] || [];
    const occupied = new Set();
    function resolvePlace(spec, r) { return spec[0] === '$' ? pick(r, idx(spec.slice(1))) : spec; }
    function freeUnit(r, dist) {
      const list = dist && resUnits[dist] ? resUnits[dist] : resUnits.all;
      for (let i = 0; i < 40; i++) { const u = pick(r, list); if (!occupied.has(u)) { occupied.add(u); return u; } }
      return pick(r, list);
    }
    function unitAt(street, no, stair, flat) { const id = 'u_b_' + street + '_' + no + '_' + stair + '_' + flat; occupied.add(id); return id; }
    const pool = [].concat(idx('bar'), idx('club'), idx('park'), idx('library'), idx('market'), idx('hall'));
    function add(o) {
      o.retired = !o.job && !o.student && o.age >= 60;
      town.residents.push(o); town.byPerson[o.id] = o; return o;
    }
    function haunts(r, pref, group) {
      const h = (pref || []).slice();
      if (group === 'club') h.push('piksel'); else if (group === 'culture_house') h.push('dom_kultury'); else if (group === 'lipowa') h.push('lipowa'); else if (group) h.push(pick(r, idx('bar')));
      while (h.length < 2) h.push(pick(r, pool));
      if (r() < 0.4 && h.length < 4) h.push(pick(r, pool));
      return [...new Set(h)];
    }
    function jobFrom(spec, r) { return spec ? { place: resolvePlace(spec[0], r), role: spec[1], shift: spec[2] } : null; }
    function homeFor(spec, r) {
      if (spec.length === 4) return unitAt(spec[0], spec[1], spec[2], spec[3]);
      return freeUnit(r, spec[0]);
    }
    const people = (cast && cast.people) || {};
    const isTest = TEST_IDS.every((id) => people[id]);
    const ids = Object.keys(people);
    for (const id of ids) {
      const p = people[id], r = R('cast|' + id);
      let home, job = null, student = false, hs, pc;
      if (isTest && TEST[id]) {
        const t = TEST[id];
        home = homeFor(t[0], r);
        if (t[1] === 'student') student = true; else job = jobFrom(t[1], r);
        hs = t[2].map((x) => resolvePlace(x, r)); pc = t[3];
      } else {
        const aj = ARCH_JOB[p.archetype];
        if (aj === 'student') student = true; else job = jobFrom(aj || null, r);
        home = (p.group === 'lipowa' || r() < 0.3) ? freeUnit(r, 'lipowa') : freeUnit(r, pick(r, ['centrum', 'osiedle', 'osiedle']));
        hs = haunts(r, null, p.group);
        pc = { forum_moderator: 0.8, it_repairman: 0.6, unemployed_technician: 0.55, student_photographer: 0.5, retired_clerk: 0.1 }[p.archetype] || 0.3;
      }
      add({ id, name: p.name, age: p.age, home, job, haunts: hs, student, kind: 'cast', style: p.style || 'casual', mood: p.mood, role: p.role, archetype: p.archetype, group: p.group, pc });
    }
    for (const id of Object.keys(SIDE)) {
      const r = R('side|' + id), [name, age, js] = SIDE[id], t = TEST[id];
      add({ id, name, age, home: homeFor(t[0], r), job: jobFrom(js, r), haunts: t[2].map((x) => resolvePlace(x, r)), student: false, kind: 'side', style: 'casual', mood: 'calm',
        role: js ? { pl: js[1], en: js[1] } : { pl: 'na emeryturze', en: 'retired' }, archetype: 'side', group: null, pc: t[3] });
    }
    // background residents with the jobs left in the places
    const slots = [];
    for (const pl of Object.values(town.places)) for (const j of pl.jobs) for (let i = 0; i < j.count; i++) slots.push({ place: pl.id, role: j.role, shift: j.shift });
    const free = shuffle(rr, slots);
    for (let n = 1; n <= 300; n++) {
      const r = R('bg|' + n), u = r();
      let age, job = null, student = false;
      if (u < 0.12) { age = ri(r, 8, 19); student = true; }
      else if (u < 0.27) age = ri(r, 62, 88);
      else if (u < 0.35) age = ri(r, 20, 58);
      else { age = ri(r, 20, 61); job = free.length ? free.pop() : null; }
      const name = pick(r, FIRST) + ' ' + pick(r, LAST);
      add({ id: 'bg_' + String(n).padStart(3, '0'), name, age, home: freeUnit(r, null), job, haunts: haunts(r, null, null), student, kind: 'bg', style: 'casual',
        mood: r() < 0.8 ? 'calm' : 'tense', role: job ? { pl: job.role, en: job.role } : student ? { pl: 'uczeń', en: 'student' } : age >= 60 ? { pl: 'na emeryturze', en: 'retired' } : { pl: 'bez pracy', en: 'out of work' },
        archetype: 'background', group: null, pc: Math.round((0.1 + r() * 0.35) * 100) / 100 });
    }
    return town;
  }

  function address(town, unitId, lang) {
    const u = town.units[unitId]; if (!u) return null;
    const b = town.buildings[u.building], s = town.streets[b.street];
    if (lang === 'en') return b.no + '/' + u.flat + ' ' + s.en;
    return (s.prefix ? s.prefix + ' ' : '') + s.name + ' ' + b.no + '/' + u.flat;
  }

  function nearUnits(town, ua, ub) {
    if (ua.id === ub.id) return false;
    if (ua.building === ub.building) return ua.staircase === ub.staircase;
    const a = town.buildings[ua.building], b = town.buildings[ub.building];
    return a.kind === 'dom' && b.kind === 'dom' && a.street === b.street && Math.abs(a.no - b.no) <= 2;
  }
  function neighbours(town, personId) {
    const me = town.byPerson[personId]; if (!me) return [];
    const mu = town.units[me.home];
    return town.residents.filter((o) => o.id !== personId && nearUnits(town, mu, town.units[o.home])).map((o) => o.id);
  }
  function coworkers(town, personId) {
    const me = town.byPerson[personId]; if (!me || !me.job) return [];
    return town.residents.filter((o) => o.id !== personId && o.job && o.job.place === me.job.place).map((o) => o.id);
  }

  // ---- day plans ----
  const PLAN_CACHE = new WeakMap();
  const SHIFT = { day: [420, 900], office: [480, 960], evening: [840, 1320] };
  function worksOn(town, p, d) {
    if (!p.job && !p.student) return false;
    const wd = weekday(d);
    if (wd >= 1 && wd <= 5) return true;
    if (p.student) return false;
    const days = town.places[p.job.place].days, r = mulberry32(town.seed + '|wk|' + p.id + '|' + d);
    if (wd === 6) return days !== 'mon-fri' && r() < 0.4;
    return days === 'all' && p.job.shift !== 'office' && r() < 0.3;
  }
  function dayPlan(town, personId, day) {
    let cache = PLAN_CACHE.get(town); if (!cache) { cache = {}; PLAN_CACHE.set(town, cache); }
    const key = personId + '|' + day; if (cache[key]) return cache[key];
    const p = town.byPerson[personId]; if (!p) throw new Error('unknown person ' + personId);
    const r = mulberry32(town.seed + '|plan|' + personId + '|' + day);
    const pcd = []; for (let i = 0; i < 16; i++) pcd.push(r());
    const wd = weekday(day), weekend = wd === 0 || wd === 6;
    const plc = new Array(1440).fill(p.home), act = new Array(1440).fill('home'), pcw = new Array(1440).fill(false);
    const paint = (from, to, place, a, comp) => { for (let m = Math.max(0, from); m < Math.min(1440, to); m++) { plc[m] = place; act[m] = a; pcw[m] = !!comp; } };
    const free = (from, to) => { for (let m = Math.max(0, from); m < Math.min(1440, to); m++) if (act[m] !== 'home') return false; return true; };
    let wake = 390 + ri(r, -30, 30) + (weekend ? 60 : 0), bed = Math.min(1425, 1350 + ri(r, -45, 45) + (weekend ? 40 : 0));
    const sleeps = [];
    const job = p.job, works = worksOn(town, p, day);
    const compJob = job && (job.shift === 'office' || job.place === 'net_serwis');
    if (p.student && works) {
      wake = Math.min(wake, 440); sleeps.push([0, wake], [bed, 1440]);
      paint(455, 480, null, 'commute'); paint(480, 840, 'school', 'work'); paint(840, 865, null, 'commute');
    } else if (job && job.shift === 'night') {
      const prev = worksOn(town, p, day - 1);
      if (prev) { sleeps.push([420, 900]); paint(0, 335, job.place, 'work', false); paint(335, 360, null, 'commute'); } else sleeps.push([0, wake]);
      if (works) { paint(1295, 1320, null, 'commute'); paint(1320, 1440, job.place, 'work', false); } else sleeps.push([bed, 1440]);
    } else if (job && works) {
      const [s, e] = SHIFT[job.shift];
      wake = Math.min(wake, s - 85); sleeps.push([0, wake]);
      if (e + 25 < bed) sleeps.push([bed, 1440]); else sleeps.push([Math.max(bed, e + 60), 1440]);
      paint(s - 25, s, null, 'commute'); paint(s, e, job.place, 'work', compJob); paint(e, e + 25, null, 'commute');
    } else sleeps.push([0, wake], [bed, 1440]);
    for (const [a, b] of sleeps) paint(a, b, p.home, 'sleep');
    const outing = (from, dur, place) => {
      if (free(from - 20, from + dur + 20) && from + dur + 20 < bed) { paint(from - 20, from, null, 'commute'); paint(from, from + dur, place, 'haunt'); paint(from + dur, from + dur + 20, null, 'commute'); }
    };
    const hp = () => (p.haunts.length ? pick(r, p.haunts) : 'rynek');
    if (!job && !p.student) { // unemployed or retired: an errand, sometimes an afternoon out
      if (!weekend && r() < (p.retired ? 0.5 : 0.35)) outing(600 + ri(r, 0, 120), ri(r, 45, 100), pick(r, ['rynek', hp()]));
      if (r() < 0.2) outing(840 + ri(r, 0, 90), ri(r, 60, 120), hp());
    } else if (weekend && r() < 0.3) outing(840 + ri(r, 0, 90), ri(r, 60, 150), hp());
    const pe = wd === 5 || wd === 6 ? 0.45 : wd === 0 ? 0.2 : 0.15;
    if (r() < pe) outing(1110 + ri(r, 0, 90), ri(r, 90, 180), hp());
    for (let m = 0; m < 1440; m++) if (act[m] === 'home') pcw[m] = pcd[Math.floor(m / 90)] < p.pc;
    const slots = []; let s = 0;
    for (let m = 1; m <= 1440; m++) {
      if (m === 1440 || plc[m] !== plc[s] || act[m] !== act[s] || pcw[m] !== pcw[s]) { slots.push({ from: s, to: m, place: plc[s], activity: act[s], atComputer: pcw[s] }); s = m; }
    }
    cache[key] = slots;
    return slots;
  }
  function slotStatus(slot) {
    if (slot.activity === 'home') return slot.atComputer ? 'online' : 'away';
    if (slot.activity === 'work') return slot.atComputer ? 'away' : 'offline';
    return 'offline';
  }
  function presenceAt(town, personId, day, minute) {
    const plan = dayPlan(town, personId, day), m = Math.max(0, Math.min(1439, minute | 0));
    const s = plan.find((x) => m >= x.from && m < x.to);
    return { status: slotStatus(s), place: s.place, activity: s.activity };
  }
  function sharedSlots(town, a, b, day) {
    const pa = dayPlan(town, a, day), pb = dayPlan(town, b, day), out = [];
    for (const x of pa) for (const y of pb) {
      const from = Math.max(x.from, y.from), to = Math.min(x.to, y.to);
      if (to > from && x.place && x.place === y.place) {
        const last = out[out.length - 1];
        if (last && last.to === from && last.place === x.place) last.to = to; else out.push({ from, to, place: x.place });
      }
    }
    return out;
  }

  const MAP = { makeTown, address, neighbours, coworkers, sharedSlots, dayPlan, presenceAt, slotStatus, weekday, dateOf, worksOn, KINDS, STREETS };
  if (typeof module !== 'undefined') module.exports = MAP;
  else root.MAP = MAP;
})(typeof globalThis !== 'undefined' ? globalThis : this);
