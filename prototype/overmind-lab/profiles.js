// Overmind lab: the messenger reflection of the town (SPEC-town.md): profile, status, status texts.
// Casual speakers write Polish without diacritics. Every text carries `reveals` (topic ids it leaks).
(function (root) {
  const CAST = typeof module !== 'undefined' ? require('./cast.js') : root.CAST;
  const MAP = typeof module !== 'undefined' ? require('./map.js') : root.MAP;
  const VOCAB = typeof module !== 'undefined' ? require('./vocab.js') : root.VOCAB;
  const mulberry32 = CAST.mulberry32;
  const ri = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const pick = (r, a) => a[Math.floor(r() * a.length)];

  const DIA = { 'ą': 'a', 'ć': 'c', 'ę': 'e', 'ł': 'l', 'ń': 'n', 'ó': 'o', 'ś': 's', 'ź': 'z', 'ż': 'z', 'Ą': 'A', 'Ć': 'C', 'Ę': 'E', 'Ł': 'L', 'Ń': 'N', 'Ó': 'O', 'Ś': 'S', 'Ź': 'Z', 'Ż': 'Z' };
  const strip = (s) => s.replace(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g, (c) => DIA[c]);

  const INTERESTS = {
    photo: { pl: 'fotografia', en: 'photography' }, pc: { pl: 'komputery', en: 'computers' }, parts: { pl: 'stare podzespoły', en: 'old parts' },
    forum: { pl: 'forum', en: 'forums' }, music: { pl: 'muzyka', en: 'music' }, cinema: { pl: 'kino', en: 'cinema' },
    football: { pl: 'piłka nożna', en: 'football' }, walk: { pl: 'spacery', en: 'walks' }, books: { pl: 'książki', en: 'books' },
    diy: { pl: 'majsterkowanie', en: 'DIY' }, games: { pl: 'gry', en: 'games' }, cooking: { pl: 'gotowanie', en: 'cooking' }
  };
  const IDS = Object.keys(INTERESTS);
  const TEST_INTERESTS = {
    adam: ['pc', 'music', 'parts'], marta: ['music', 'books', 'cinema'], robert: ['pc', 'forum', 'diy'], ania: ['photo', 'cinema', 'walk'],
    piotr: ['parts', 'diy', 'pc'], kasia: ['books', 'cooking'], tomek: ['football', 'games', 'pc'], ewa: ['books', 'cinema', 'walk'], jacek: ['forum', 'games', 'pc']
  };
  const ARCH_INTEREST = { forum_moderator: 'forum', it_repairman: 'pc', student_photographer: 'photo', parts_collector: 'parts', hall_coordinator: 'music', local_journalist: 'books' };

  // templates: [pl (proper Polish, stripped for casual speakers), en, reveals]
  const T = {
    night: [['znowu nocka...', 'night shift again...', ['work']], ['nocka, kawa i do rana', 'night shift, coffee till morning', ['work']]],
    jobhunt: [['szukam pracy, polecajcie kogoś', 'looking for work, send me leads', ['work', 'money']], ['cv rozesłane, cisza w eterze', 'cvs sent, dead silence', ['work', 'money']]],
    mood: [['nie pytajcie', "don't ask", ['plans']], ['ciężki tydzień', 'rough week', ['work']]],
    event_club: [['w piątek spotkanie w Pikselu, wpadajcie', 'friday meeting at Pixel, come by', ['club', 'plans']]],
    event_hall: [['w sobotę impreza w domu kultury', 'saturday party at the community hall', ['club', 'place']]],
    travel: [['wyjazd na weekend, wracam w niedzielę', 'away for the weekend, back on sunday', ['plans', 'place']]],
    payday: [['wypłata wpadła, na chwilę', 'payday, for a moment', ['money']]],
    benefit: [['przelew przyszedł, trzeba rozdzielić', 'the transfer came, now to split it', ['money']]],
    health: [['w domu niezbyt dobrze, trzymajcie kciuki', 'not great at home, keep your fingers crossed', ['family', 'health']], ['rodzina się martwi, jadę pomóc', 'family is worried, going to help', ['family', 'health']]],
    idle: [['wierzbin dziś szary', 'wierzbin is grey today', ['place']], ['nic nowego', 'nothing new', ['place']]],
    photo: [['nowe zdjęcia na dysku, wrzucę wkrótce', 'new photos on the drive, uploading soon', ['hobby']]],
    pc: [['składam nowy komputer', 'building a new computer', ['hobby', 'it']]],
    parts: [['znalazłem płytę za grosze', 'found a board for pennies', ['hobby', 'money']]],
    forum: [['na forum znowu awantura', 'another row on the forum', ['forum']]],
    music: [['cały dzień ta sama płyta', 'the same record all day', ['hobby']]],
    cinema: [['wieczór z filmem', 'movie night', ['hobby']]],
    football: [['mecz w niedzielę, kto idzie?', 'match on sunday, who is going?', ['hobby', 'plans']]],
    walk: [['spacer po parku wyczyścił głowę', 'a walk in the park cleared my head', ['hobby', 'place']]],
    books: [['czytam do późna', 'reading late', ['hobby']]],
    diy: [['skręcam, lutuję, żyję', 'screwing, soldering, living', ['hobby', 'home']]],
    games: [['jeszcze jedna runda...', 'one more round...', ['hobby']]],
    cooking: [['dziś gotuję coś nowego', 'cooking something new today', ['hobby', 'home']]]
  };

  const seedOf = (town, id, label) => mulberry32(town.seed + '|' + label + '|' + id);
  const hashi = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };

  function interestsOf(town, id) {
    const p = town.byPerson[id];
    if (TEST_INTERESTS[id] && p.kind === 'cast' && p.archetype === 'test') return TEST_INTERESTS[id].slice();
    const r = seedOf(town, id, 'interests'), out = [];
    if (ARCH_INTEREST[p.archetype]) out.push(ARCH_INTEREST[p.archetype]);
    const n = ri(r, 2, 4);
    while (out.length < n) { const x = pick(r, IDS); if (!out.includes(x)) out.push(x); }
    return out;
  }

  function statusTextFor(town, personId, day) {
    const p = town.byPerson[personId];
    const off = hashi(personId) % 2, bd = day - ((((day + off) % 2) + 2) % 2); // a text lasts two days
    const r = seedOf(town, personId, 'st|' + bd);
    const wd = MAP.weekday(bd), date = MAP.dateOf(bd).getUTCDate();
    const c = [];
    if (p.job && p.job.shift === 'night' && MAP.worksOn(town, p, bd)) c.push(['night', 6]);
    if (!p.job && !p.student && !p.retired) c.push(['jobhunt', 5]);
    if (['down', 'tense', 'angry', 'wary'].includes(p.mood)) c.push(['mood', 3]);
    if (p.haunts.includes('piksel') && wd >= 3 && wd <= 5) c.push(['event_club', 3]);
    if ((p.haunts.includes('dom_kultury') || (p.job && p.job.place === 'dom_kultury')) && wd >= 4 && wd <= 6) c.push(['event_hall', 3]);
    if (p.job && (date === 10 || date === 11)) c.push(['payday', 6]);
    if (!p.job && (date === 5 || date === 6)) c.push(['benefit', 4]);
    if (wd >= 4 && wd <= 6) c.push(['travel', 0.7]);
    if (p.age >= 25) c.push(['health', 0.8]);
    const hobby = pick(r, interestsOf(town, personId));
    c.push([hobby, 2]); c.push(['idle', 1]);
    let x = r() * c.reduce((s, e) => s + e[1], 0), trig = 'idle';
    for (const [k, w] of c) { x -= w; if (x < 0) { trig = k; break; } }
    const [pl, en, reveals] = pick(r, T[trig]);
    return { pl: p.style === 'casual' ? strip(pl) : pl, en, reveals: reveals.slice(), trigger: trig };
  }

  function profileOf(town, personId, day, minute) {
    const p = town.byPerson[personId]; if (!p) throw new Error('unknown person ' + personId);
    const m = minute == null ? 1200 : minute; // default: eight in the evening
    const r = seedOf(town, personId, 'profile');
    const base = strip(p.name).toLowerCase().replace(/[^a-z]/g, '');
    const nick = p.style === 'casual' ? base + (r() < 0.5 ? '_' : '') + String((2006 - p.age) % 100).padStart(2, '0')
      : p.name + ' ' + String.fromCharCode(65 + ri(r, 0, 25)) + '.';
    const d = r() < 0.5 ? 0 : (r() < 0.5 ? -1 : 1) * ri(r, 1, 5);
    const ints = interestsOf(town, personId);
    const rolePl = p.style === 'casual' ? strip(p.role.pl) : p.role.pl;
    const pres = MAP.presenceAt(town, personId, day, m);
    // last seen: the last minute not offline, looking back up to three days
    let lastSeen = { day: day - 3, minute: 0 };
    if (pres.status !== 'offline') lastSeen = { day, minute: m };
    else search: for (let dd = day; dd >= day - 3; dd--) {
      const plan = MAP.dayPlan(town, personId, dd), lim = dd === day ? m : 1440;
      for (let i = plan.length - 1; i >= 0; i--) {
        const s = plan[i]; if (s.from >= lim) continue;
        if (MAP.slotStatus(s) !== 'offline') { lastSeen = { day: dd, minute: Math.min(lim, s.to) - 1 }; break search; }
      }
    }
    const history = [];
    for (let i = 13; i >= 0; i--) { const t = statusTextFor(town, personId, day - i); history.push({ day: day - i, pl: t.pl, en: t.en, reveals: t.reveals }); }
    return {
      nick, avatarSeed: 'av' + Math.floor(seedOf(town, personId, 'avatar')() * 1e9), ageShown: Math.max(16, p.age + d), city: 'Wierzbin',
      about: { pl: rolePl + '. Z Wierzbina.', en: p.role.en + '. From Wierzbin.' }, interests: ints,
      status: pres.status, statusText: statusTextFor(town, personId, day), statusHistory: history, lastSeen
    };
  }

  const PROFILES = { profileOf, statusTextFor, interestsOf, INTERESTS, strip };
  if (typeof module !== 'undefined') module.exports = PROFILES;
  else root.PROFILES = PROFILES;
})(typeof globalThis !== 'undefined' ? globalThis : this);
