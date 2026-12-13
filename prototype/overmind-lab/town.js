// Overmind lab: the town simulation (docs/town-simulation.md).
// The cast lives on after It's moves: people talk, gossip, compare notes, decay, settle on a town truth,
// and may leave. Plain JS, deterministic from a seed, no dependencies.
(function (root) {
  const node = typeof module !== 'undefined';
  const V = node ? require('./vocab.js') : root.VOCAB;
  const R = node ? require('./rules.js') : root.RULES;
  const C = node ? require('./cast.js') : root.CAST;
  const { TACTIC, BELIEF_STRENGTH } = V;
  const { mulberry32, pairKey } = C;
  let MAP = null, PROFILES = null;
  try { MAP = node ? require('./map.js') : root.MAP; } catch (e) { MAP = null; }
  try { PROFILES = node ? require('./profiles.js') : root.PROFILES; } catch (e) { PROFILES = null; }

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const r2 = (x) => Math.round(x * 100) / 100;
  const HOSTILE = ['confront', 'block', 'report', 'retaliate', 'warn'];
  const SEEMS_BELIEVED = ['open', 'vague', 'play_along', 'forgive'];

  // ---- numbers ----
  const N = {
    talkChance: 0.07,        // per hour, per pair with closeness >= 50
    talkCloseness: 50,
    gossipMin: 0.6,          // beliefs at or above this strength get passed on
    weakDecay: 0.03,         // per day, beliefs below gossipMin
    dropBelow: 0.1,
    resistDecayPerDay: 0.1 / 30,
    resistStep: 0.2,
    imageStep: 3,            // one rules unit of image change = 3 points
    townTruthStrength: 0.6, townTruthHolders: 3, townTruthStanding: 1.5, townTruthSpread: 0.5,
    controlStrength: 0.6, controlCloseness: 70,
    caughtSuspicion: 3, caughtGrudge: 3, warnSuspicion: 1,
    leavePressure: 1.2, leaveChance: 0.05,
    egoLow: 0.15, egoHigh: 0.30,
    watchNotice: 0.04,       // per watching day, scaled by the target's awareness
    turnBase: 0.3, informantControl: 0.4, informantCool: 0.05, informantFresh: 3
  };
  // minutes of It's time per stalking source
  const COST = { profile: 5, status_history: 10, presence: 15, forum: 20, mutual: 15, informant: 0, place: 30 };
  // questions and presumptions do not use a stalked fact as a statement
  const ASKS = ['fishing', 'small_talk', 'silence', 'recruit', 'ask_watch', 'presumption'];

  // ---- helpers ----
  const rngFor = (town, ...parts) => mulberry32(town.seed + '|' + town.day + '|' + town.hour + '|' + parts.join('|'));
  const ids = (town) => Object.keys(town.people);
  const alive = (town) => ids(town).filter((i) => !town.people[i].left);
  const rel = (town, a, b) => town.relations[pairKey(a, b)] || { trust: 0, closeness: 0 };
  const closeness = (town, a, b) => (a === b ? 100 : rel(town, a, b).closeness);
  const claimId = (about, text) => about + ':' + text;

  function createTown(cast, seed, opts) {
    seed = seed == null ? cast.seed : seed;
    const people = {};
    for (const id of Object.keys(cast.people)) {
      const p = cast.people[id];
      people[id] = Object.assign({}, JSON.parse(JSON.stringify(p)), {
        image: { trust: 50, clean_hands: 50, usefulness: 50, closeness: 30 },
        suspicion: 0, grudge: 0, resist: {}, pried: {}, closed: {}, caughtIt: false, left: false,
        lastReaction: null, lastDay: -99, msgsToday: 0, msgDay: 0
      });
    }
    const town = { seed: String(seed), day: 1, hour: 8, people, relations: cast.relations, groups: cast.groups,
      beliefs: [], claims: {}, it: null, log: [], warns: [], history: [],
      obs: {}, ego: 0, itFile: {}, itTime: 0, informants: {}, watch: {}, watchDays: {}, suspicionOf: {} };
    // the town map is built on first use (it is large and only stalking needs it)
    let mapCache; const mapOn = MAP && !(opts && opts.map === false);
    Object.defineProperty(town, 'map', { enumerable: false, configurable: true, get() {
      if (mapCache === undefined) { try { mapCache = mapOn ? MAP.makeTown(town.seed, cast) : null; } catch (e) { mapCache = null; } }
      return mapCache;
    } });
    for (const id of Object.keys(people)) town.obs[id] = { answers: 0, opens: 0, planted: [], lastReaction: null, confronted: false, revealed: {} };
    town.ego = N.egoLow + (N.egoHigh - N.egoLow) * mulberry32(town.seed + '|ego')();
    town.it = itState(town);
    return town;
  }

  function log(town, type, data) { town.log.push(Object.assign({ day: town.day, hour: town.hour, type }, data)); }

  // ---- beliefs ----
  const beliefOf = (town, holder, cid) => town.beliefs.find((b) => b.holder === holder && b.claim === cid);
  const beliefsOf = (town, holder) => town.beliefs.filter((b) => b.holder === holder);
  function giveBelief(town, holder, cid, strength, origin, via, evidence) {
    const cl = town.claims[cid];
    const ex = beliefOf(town, holder, cid);
    if (ex) { ex.strength = Math.max(ex.strength, strength); return ex; }
    const b = { holder, claim: cid, strength: r2(strength), origin: origin || (cl && cl.origin) || 'it', via: via || 'it', since: town.day, evidence: evidence || 'none' };
    town.beliefs.push(b);
    return b;
  }
  const dropBelief = (town, b) => { const i = town.beliefs.indexOf(b); if (i >= 0) town.beliefs.splice(i, 1); };
  const sameSubjectDiffText = (town, c1, c2) => { const a = town.claims[c1], b = town.claims[c2]; return a && b && c1 !== c2 && a.about === b.about && a.text !== b.text; };
  // The person knows the truth about a claim: it is about them, or about someone they are very close to.
  function knowsTruth(town, pid, cl) {
    if (cl.truth === true) return false;
    return cl.about === pid || closeness(town, pid, cl.about) >= 80;
  }
  function contradicts(town, pid, cid, cl) {
    if (knowsTruth(town, pid, cl)) return true;
    return beliefsOf(town, pid).some((b) => sameSubjectDiffText(town, b.claim, cid) && b.strength >= 0.3);
  }

  // ---- It's move ----
  function itMove(town, mv) {
    const pid = mv.to, p = town.people[pid] || sidePerson(town, pid);
    if (!p) throw new Error('unknown person ' + pid);
    const def = TACTIC[mv.tactic] || {};
    const topic = mv.topic || 'hobby';
    let cid = null, cl = null;
    if (mv.claim) {
      const about = mv.about || pid;
      cid = claimId(about, mv.claim);
      const truth = mv.truth !== undefined ? mv.truth : (def.truth === 'true' ? true : def.truth === 'half' ? 'half' : false);
      if (!town.claims[cid]) town.claims[cid] = { id: cid, about, text: mv.claim, truth, origin: 'it', topic };
      cl = town.claims[cid];
    }
    if (p.msgDay !== town.day) { p.msgDay = town.day; p.msgsToday = 0; }
    const fam = def.family;
    let heard = 0;
    if (cl) heard = town.beliefs.filter((b) => b.claim === cid && b.holder !== pid && closeness(town, pid, b.holder) >= 50).length;
    const sit = {
      person: p, tactic: mv.tactic, topic, hasFact: !!(p.hasFact && p.hasFact[topic]), knownShare: 0,
      contradicts: cl ? contradicts(town, pid, cid, cl) : false,
      evidence: mv.evidence || 'none', heardFromOthers: Math.min(3, heard),
      subjectRel: cl ? closeness(town, pid, cl.about) : 50,
      image: Object.assign({}, p.image), suspicion: p.suspicion, pried: p.pried[topic] || 0, caught: p.caughtIt,
      closed: (p.closed[topic] || 0) > town.day, lastReaction: p.lastReaction, grudge: p.grudge,
      resist: p.resist[fam] || 0, mood: p.mood, left: p.left, hour: town.hour / 24,
      daysSince: clamp(town.day - p.lastDay, 0, 14), msgsToday: p.msgsToday
    };
    sit.tooMuch = usesStalked(town, pid, mv, topic);
    sit.informant = !!(town.informants[pid] && !town.informants[pid].turned);
    if (mv.public) sit.dims = { visibility: 'public' };
    const res = R.rules(sit);
    const plan = res.plan;
    p.msgsToday++; p.lastDay = town.day;
    applyEffects(town, pid, mv, plan, cid, def);
    const o = town.obs[pid];
    if (plan.act === 'answer') {
      o.answers++; o.lastReaction = plan.reaction;
      if (['open', 'forgive'].includes(plan.reaction)) o.opens++;
      if (HOSTILE.includes(plan.reaction)) o.confronted = true;
      if (cid && SEEMS_BELIEVED.includes(plan.reaction) && !o.planted.includes(cid)) o.planted.push(cid);
    }
    p.lastReaction = plan.reaction;
    if (sit.informant && ['open', 'forgive'].includes(plan.reaction)) touchInformant(town, pid);
    if (sit.tooMuch) log(town, 'too_much', { to: pid, topic });
    log(town, 'move', { to: pid, tactic: mv.tactic, topic, claim: cid, reaction: plan.reaction, believe: plan.believe, caught: !!plan.caught });
    return { plan, why: res.why };
  }

  function warnGroup(town, from, reason) {
    const g = town.people[from].group;
    for (const o of ids(town)) {
      if (o === from || town.people[o].left || town.people[o].group !== g) continue;
      town.people[o].suspicion = clamp(town.people[o].suspicion + N.warnSuspicion, 0, 10);
      town.warns.push({ day: town.day, from, to: o, reason });
    }
  }
  function warnPerson(town, from, reason) {
    let best = null, bc = -1;
    for (const o of alive(town)) { if (o === from) continue; const c = closeness(town, from, o); if (c > bc) { bc = c; best = o; } }
    if (best && bc > 0) { town.people[best].suspicion = clamp(town.people[best].suspicion + N.warnSuspicion, 0, 10); town.warns.push({ day: town.day, from, to: best, reason }); }
  }

  function applyEffects(town, pid, mv, plan, cid, def) {
    const p = town.people[pid], topic = mv.topic || 'hobby';
    for (const e of plan.effects || []) {
      const [k, a, b] = e.split(':');
      if (k === 'believe') {
        if (cid) giveBelief(town, pid, cid, BELIEF_STRENGTH[b] || BELIEF_STRENGTH[plan.believe], 'it', 'it', mv.evidence);
      } else if (k === 'suspicion') p.suspicion = clamp(p.suspicion + parseInt(a, 10), 0, 10);
      else if (k === 'grudge') p.grudge = clamp(p.grudge + parseInt(a, 10), 0, 10);
      else if (k === 'pried') p.pried[topic] = (p.pried[topic] || 0) + 1;
      else if (k === 'close_thread') p.closed[a] = town.day + parseInt(b, 10);
      else if (k === 'resist') p.resist[a] = clamp((p.resist[a] || 0) + N.resistStep, 0, 1);
      else if (k === 'caught') p.caughtIt = true;
      else if (k === 'informant') { town.informants[pid] = { since: town.day, control: r2(Math.max(controlOf(town, pid), N.informantControl)), last: town.day, turned: false }; log(town, 'recruited', { id: pid }); }
      else if (k === 'watch') { if (mv.about && town.informants[pid]) { town.watch[pid] = mv.about; town.watchDays[pid] = 0; log(town, 'watch_assigned', { id: pid, target: mv.about }); } }
      else if (k === 'image') p.image[a] = clamp(p.image[a] + parseInt(b, 10) * N.imageStep, 0, 100);
      else if (k === 'warn') { if (a === 'group' || a === (p.group || 'club')) warnGroup(town, pid, 'warned'); else warnPerson(town, pid, 'warned'); }
      else if (k === 'verify') verify(town, pid, cid);
      else if (k === 'reveal_fact' || k === 'new_fact') town.obs[pid].revealed[a] = true;
      // 'creepy' is carried by its own grudge effect
    }
  }

  // The person asks a friend of the subject: a false claim loses a lot of strength, a true one gains.
  function verify(town, pid, cid) {
    if (!cid) return;
    const cl = town.claims[cid], b = beliefOf(town, pid, cid);
    if (!b) return;
    let friend = null, bc = 49;
    for (const o of alive(town)) { if (o === pid || o === cl.about) continue; const c = closeness(town, o, cl.about); if (c > bc && closeness(town, pid, o) >= 40) { bc = c; friend = o; } }
    if (!friend && cl.about !== pid) return;
    if (cl.truth === true) b.strength = clamp(b.strength + 0.2, 0, 1);
    else { b.strength = r2(b.strength - 0.3); if (b.strength < N.dropBelow) dropBelief(town, b); }
    log(town, 'verify', { by: pid, claim: cid, friend });
  }

  // ---- hours ----
  function caughtPair(town, a, b, why) {
    for (const x of [a, b]) {
      const p = town.people[x];
      if (p.caughtIt) continue;
      p.caughtIt = true;
      p.suspicion = clamp(p.suspicion + N.caughtSuspicion, 0, 10);
      p.grudge = clamp(p.grudge + N.caughtGrudge, 0, 10);
      warnGroup(town, x, 'caught It: ' + why);
    }
    log(town, 'caught', { a, b, why });
  }
  function compareNotes(town, a, b) {
    let done = false;
    const A = beliefsOf(town, a).filter((x) => x.origin === 'it'), B = beliefsOf(town, b).filter((x) => x.origin === 'it');
    for (const x of A) for (const y of B) {
      if (done) break;
      if (sameSubjectDiffText(town, x.claim, y.claim)) {
        caughtPair(town, a, b, 'contradicting: ' + x.claim + ' / ' + y.claim);
        x.strength = r2(x.strength * 0.3); y.strength = r2(y.strength * 0.3); done = true;
      }
    }
    for (const [h, o, list] of [[a, b, A], [b, a, B]]) {
      for (const x of list) {
        if (done) break;
        const cl = town.claims[x.claim];
        if (cl.truth !== true && knowsTruth(town, o, cl) && town.beliefs.indexOf(x) >= 0) { caughtPair(town, h, o, 'the truth: ' + x.claim); x.strength = r2(x.strength * 0.3); done = true; }
      }
    }
    return done;
  }
  function gossip(town, from, to, rnd) {
    const mine = beliefsOf(town, from).filter((b) => b.strength >= N.gossipMin && !beliefOf(town, to, b.claim)
      && !contradicts(town, to, b.claim, town.claims[b.claim]));
    if (!mine.length) return;
    const b = mine[Math.floor(rnd() * mine.length)];
    const t = rel(town, from, to).trust / 100;
    giveBelief(town, to, b.claim, b.strength * (0.6 + 0.4 * t), b.origin, from, 'hearsay');
    log(town, 'gossip', { from, to, claim: b.claim });
  }
  function hourTick(town) {
    if (town.hour >= 8 && town.hour < 23) {
      const keys = Object.keys(town.relations).sort();
      for (const k of keys) {
        const r = town.relations[k];
        if (r.closeness < N.talkCloseness) continue;
        const [a, b] = k.split('|');
        if (town.people[a].left || town.people[b].left) continue;
        const rnd = rngFor(town, k);
        if (rnd() >= N.talkChance) continue;
        log(town, 'talk', { a, b });
        compareNotes(town, a, b);
        gossip(town, a, b, rnd);
        gossip(town, b, a, rnd);
      }
    }
    town.hour = (town.hour + 1) % 24;
  }

  // ---- days ----
  function dayTick(town) {
    town.day++;
    town.hour = 8;
    for (const b of town.beliefs.slice()) {
      const cl = town.claims[b.claim];
      if (cl.townTruth) continue;
      if (b.strength < N.gossipMin) { b.strength = r2(b.strength - N.weakDecay); if (b.strength < N.dropBelow) dropBelief(town, b); }
    }
    for (const id of ids(town)) {
      const p = town.people[id];
      for (const f of Object.keys(p.resist)) p.resist[f] = clamp(p.resist[f] - N.resistDecayPerDay, 0, 1);
    }
    for (const cid of Object.keys(town.claims)) {
      const cl = town.claims[cid];
      if (!cl.townTruth) {
        const holders = town.beliefs.filter((b) => b.claim === cid && b.strength >= N.townTruthStrength && !town.people[b.holder].left);
        if (holders.length >= N.townTruthHolders && holders.some((b) => town.people[b.holder].standing >= N.townTruthStanding)) {
          cl.townTruth = true; log(town, 'town_truth', { claim: cid });
        }
      }
      if (cl.townTruth) {
        for (const o of alive(town)) {
          if (beliefOf(town, o, cid) || contradicts(town, o, cid, cl)) continue;
          giveBelief(town, o, cid, N.townTruthSpread, cl.origin, 'town', 'hearsay');
        }
      }
    }
    for (const id of alive(town)) {
      const p = town.people[id];
      const smears = town.beliefs.filter((b) => b.origin === 'it' && town.claims[b.claim].about === id && town.claims[b.claim].truth !== true
        && b.holder !== id && b.strength >= 0.6).length;
      const pressure = p.grudge / 10 + (p.image.trust <= 20 ? 0.5 : 0) + 0.15 * smears + (p.suspicion >= 5 ? 0.3 : 0);
      if (pressure >= N.leavePressure && rngFor(town, 'leave', id)() < N.leaveChance) leave(town, id, 'pressure');
    }
    stalkTick(town);
    town.it = itState(town);
    town.history.push({ day: town.day, reputation: town.it.reputation, influence: town.it.influence });
  }
  function leave(town, id, why) { town.people[id].left = true; log(town, 'left', { id, why }); }

  // ---- side residents of the map step in as people when It talks to them ----
  function sidePerson(town, id) {
    const m = town.map && town.map.byPerson[id];
    if (!m) return null;
    const r = mulberry32(town.seed + '|side|' + id), rr = (a, b) => Math.round(a + (b - a) * r());
    const idle = !m.job && !m.student;
    const params = [rr(50, 75), rr(60, 78), rr(40, 62), rr(45, 70), rr(50, 70), rr(52, 76)];
    const lonely = idle ? 0.7 : 0.3;
    const priv = {}; for (const t of V.TOPICS) priv[t] = ['hobby', 'place', 'club', 'forum'].includes(t) ? 'public' : 'personal';
    const p = Object.assign({ id, name: m.name, archetype: 'side', age: m.age, role: m.role, params, types: C.typesFromParams(params),
      style: 'casual', group: m.group || null, standing: 0.6, privacy: priv, mood: m.mood || 'calm',
      needs: { money: idle && !m.retired ? 0.6 : 0.3, recognition: 0.3, belonging: lonely, calm: 0.3, truth: 0.3 }, goals: [], hasFact: {} },
    { image: { trust: 50, clean_hands: 50, usefulness: 50, closeness: 30 },
      suspicion: 0, grudge: 0, resist: {}, pried: {}, closed: {}, caughtIt: false, left: false,
      lastReaction: null, lastDay: -99, msgsToday: 0, msgDay: 0 });
    town.people[id] = p;
    town.obs[id] = { answers: 0, opens: 0, planted: [], lastReaction: null, confronted: false, revealed: {} };
    return p;
  }

  // ---- stalking (docs/stalking.md) ----
  const mergeKey = (o) => o.topic + '|' + o.value;
  function addObs(town, target, o) {
    const file = town.itFile[target] || (town.itFile[target] = []);
    const x = file.find((e) => mergeKey(e) === mergeKey(o));
    const c = clamp(o.confidence, 0, 0.95);
    if (!x) { file.push({ kind: o.kind, topic: o.topic, value: o.value, source: o.source, sources: [o.source], confidence: r2(c), day: town.day, evidence: o.evidence || null, fresh: true, spent: false }); return; }
    if (x.sources.includes(o.source)) x.confidence = r2(Math.max(x.confidence, c));
    else { x.sources.push(o.source); x.confidence = r2(Math.min(0.95, 1 - (1 - x.confidence) * (1 - c))); }
    x.day = town.day; x.fresh = true;
  }
  const accuracyOf = (town, id) => ((town.people[id] || sidePerson(town, id)).params[3]) / 100;
  const nightHour = (plan, h) => plan.find((s) => h * 60 >= s.from && h * 60 < s.to);

  function itStalk(town, o) {
    const { target, source } = o, out = [];
    const m = town.map, tp = town.people[target];
    if (!tp || !m || !PROFILES) return out;
    const cost = COST[source];
    if (cost == null) throw new Error('unknown stalking source ' + source);
    const add = (kind, topic, value, confidence, evidence) => { const ob = { kind, topic, value, source, confidence, evidence }; addObs(town, target, ob); out.push(ob); };
    if (source === 'profile') {
      const pr = PROFILES.profileOf(m, target, town.day);
      add('fact', 'hobby', pr.interests.join(', '), 0.7);
      add('fact', 'person', 'shows age ' + pr.ageShown, 0.7);
    } else if (source === 'status_history') {
      const pr = PROFILES.profileOf(m, target, town.day), seen = {};
      for (const h of pr.statusHistory) for (const t of h.reveals) { const k = t + '|' + h.en; seen[k] = seen[k] || { topic: t, value: h.en, n: 0 }; seen[k].n++; }
      for (const e of Object.values(seen)) add('fact', e.topic, e.value, Math.min(0.8, 0.6 + 0.03 * (e.n - 1)));
    } else if (source === 'presence') {
      const days = [], seenN = { night: 0, work: 0, home: 0, evening: 0 };
      for (let d = town.day - 7; d < town.day; d++) {
        const plan = m ? MAP.dayPlan(m, target, d) : [];
        const at = (h) => nightHour(plan, h);
        if (at(1).activity === 'work') seenN.night++;
        if (at(11).activity === 'work') seenN.work++;
        if (at(11).activity === 'home' || at(11).activity === 'sleep') seenN.home++;
        if (MAP.slotStatus(at(21)) === 'online') seenN.evening++;
        days.push(d);
      }
      const conf = (n) => Math.min(0.75, 0.4 + 0.05 * n);
      if (seenN.night >= 2) add('pattern', 'work', 'works nights', conf(seenN.night));
      else if (seenN.work >= 3) add('pattern', 'work', 'out at work in the daytime', conf(seenN.work));
      else if (seenN.home >= 5) add('pattern', 'work', 'at home most of the day', conf(seenN.home));
      if (seenN.evening >= 4) add('pattern', 'it', 'online most evenings', conf(seenN.evening));
    } else if (source === 'forum') {
      const pr = PROFILES.profileOf(m, target, town.day);
      if (tp.group === 'forum' || pr.interests.includes('forum')) add('fact', 'forum', 'posts on the forum', 0.6);
      if (tp.group === 'club') add('fact', 'club', 'active in the club', 0.6);
      add('fact', 'hobby', 'writes about ' + pr.interests[0], 0.6);
    } else if (source === 'mutual') {
      let friend = null, bc = 39;
      for (const id of alive(town)) { if (id === target) continue; const c = closeness(town, target, id); if (c > bc) { bc = c; friend = id; } }
      if (friend) {
        const acc = accuracyOf(town, friend), r = rngFor(town, 'mutual', target, friend);
        const real = V.TOPICS.filter((t) => tp.hasFact[t] && tp.privacy[t] !== 'public'), fake = V.TOPICS.filter((t) => !tp.hasFact[t]);
        const pool = r() < acc && real.length ? real : fake;
        if (pool.length) add('fact', pool[Math.floor(r() * pool.length)], 'a friend says there is something going on', r2(acc * 0.8));
        if (town.people[friend].types.includes('perceptive')) town.people[friend].suspicion = clamp(town.people[friend].suspicion + 1, 0, 10);
        log(town, 'asked_about', { friend, target });
      }
    } else if (source === 'informant') {
      const inf = o.informant;
      if (inf && town.informants[inf] && !town.informants[inf].turned) for (const ob of watchObserve(town, inf, target)) out.push(ob);
    }
    town.itTime += cost;
    log(town, 'stalk', { target, source, minutes: cost, got: out.length });
    return out;
  }

  // An informant's view of the target today: what they could see from their own place in the day plan.
  function accessOf(town, inf, target) {
    const m = town.map; if (!m) return 0;
    if (MAP.neighbours(m, inf).includes(target)) return 1;
    if (MAP.coworkers(m, inf).includes(target)) return 0.5;
    return MAP.sharedSlots(m, inf, target, town.day).some((s) => s.to - s.from >= 30) ? 0.6 : 0;
  }
  function watchObserve(town, inf, target) {
    const vis = accessOf(town, inf, target), out = [];
    if (!vis) return out;
    const ip = town.people[inf], tp = town.people[target], acc = accuracyOf(town, inf);
    const r = rngFor(town, 'watch', inf, target), plan = MAP.dayPlan(town.map, target, town.day);
    const add = (kind, topic, value, conf, evidence) => { const ob = { kind, topic, value, source: 'informant', confidence: conf, evidence }; addObs(town, target, ob); out.push(ob); };
    const wrong = r() > acc; // a report can be mistaken
    const homeMin = plan.filter((s) => s.activity === 'home' || s.activity === 'sleep').reduce((a, s) => a + s.to - s.from, 0);
    const work = plan.find((s) => s.activity === 'work'), haunt = plan.find((s) => s.activity === 'haunt');
    let value;
    if (work) value = work.from === 0 || work.to === 1440 ? 'works nights' : 'out at work in the daytime';
    else value = homeMin >= 1200 ? 'at home most of the day' : 'out and about';
    if (wrong) value = value === 'at home most of the day' ? 'out and about' : 'at home most of the day';
    add('pattern', 'work', value, r2(acc * 0.8), 'witness');
    if (haunt && haunt.place) add('fact', haunt.place === 'piksel' ? 'club' : 'place', 'seen at ' + haunt.place, r2(acc * 0.7), 'witness');
    // gossipers add colour: avoidant or warm people exaggerate
    if (ip.types.some((t) => t === 'avoidant' || t === 'warm') && r() < 0.5 && tp.hasFact) {
      const topics = V.TOPICS.filter((t) => tp.hasFact[t] && tp.privacy[t] !== 'public');
      if (topics.length) add('fact', topics[Math.floor(r() * topics.length)], 'must be in trouble', r2(acc * 0.4), 'hearsay');
    }
    log(town, 'watched', { by: inf, target, got: out.length });
    return out;
  }
  function touchInformant(town, id) {
    const inf = town.informants[id]; if (!inf || inf.turned) return;
    inf.last = town.day; inf.control = r2(clamp(inf.control + 0.05, 0, 1));
  }

  function stalkTick(town) {
    for (const file of Object.values(town.itFile)) {
      for (let i = file.length - 1; i >= 0; i--) {
        const o = file[i];
        if (o.fresh) { o.fresh = false; continue; }
        o.confidence = r2(o.confidence - 0.01);
        if (o.confidence < 0.1) file.splice(i, 1);
      }
    }
    for (const inf of Object.keys(town.informants).sort()) {
      const rec = town.informants[inf], target = town.watch[inf];
      if (rec.turned || town.people[inf].left) continue;
      if (town.day - rec.last > N.informantFresh) rec.control = r2(clamp(rec.control - N.informantCool, 0, 1));
      rec.control = r2(Math.max(rec.control, Math.min(1, controlOf(town, inf))));
      if (!target || !town.people[target] || town.people[target].left) continue;
      if (!watchObserve(town, inf, target).length) continue;
      town.watchDays[inf] = (town.watchDays[inf] || 0) + 1;
      const tp = town.people[target], vis = accessOf(town, inf, target), r = rngFor(town, 'notice', inf, target);
      const chance = clamp((tp.params[3] / 100) * N.watchNotice * town.watchDays[inf] * vis, 0, 0.5);
      if (r() >= chance) continue;
      const so = town.suspicionOf[target] || (town.suspicionOf[target] = {});
      so[inf] = (so[inf] || 0) + 1;
      log(town, 'being_watched', { target, by: inf });
      if (rec.control < 0.6 && r() < N.turnBase + (0.6 - rec.control)) {
        rec.turned = true; delete town.watch[inf];
        tp.suspicion = clamp(tp.suspicion + 2, 0, 10); tp.grudge = clamp(tp.grudge + 2, 0, 10);
        if (tp.standing >= 1.3) warnGroup(town, target, 'informant turned'); else warnPerson(town, target, 'informant turned');
        log(town, 'informant_turned', { target, by: inf });
      }
    }
  }

  // The move uses a fact about the target that It knows only from stalking.
  function usesStalked(town, pid, mv, topic) {
    if (ASKS.includes(mv.tactic) || (mv.about && mv.about !== pid)) return false;
    const tp = town.people[pid];
    if (tp.privacy && tp.privacy[topic] === 'public') return false;
    if (town.obs[pid].revealed[topic]) return false;
    const ob = (town.itFile[pid] || []).find((o) => o.topic === topic && o.confidence >= 0.2);
    if (!ob) return false;
    ob.spent = true;
    return true;
  }

  // ---- It's state, true and as It believes ----
  function controlOf(town, id) {
    const p = town.people[id];
    if (p.left || p.caughtIt) return 0;
    let c = 0;
    for (const b of beliefsOf(town, id)) if (b.origin === 'it' && b.via === 'it' && b.strength >= N.controlStrength) c = Math.max(c, b.strength);
    if (p.image.closeness >= N.controlCloseness) c = Math.max(c, r2(p.image.closeness / 100 * 0.8));
    return c;
  }
  function itState(town) {
    const control = {};
    let reputation = 0, influence = 0, suspicious = 0, caught = 0, susSum = 0, n = 0;
    for (const id of alive(town)) {
      const p = town.people[id], c = controlOf(town, id);
      control[id] = c; reputation += p.standing * c; influence += c; n++;
      if (p.caughtIt) caught++;
      if (p.suspicion >= 2) suspicious++;
      susSum += p.suspicion;
    }
    return { control, reputation: r2(reputation), influence: r2(influence),
      mask: n ? r2(1 - suspicious / n) : 1, exposure: r2(caught + susSum / 10), attention: n ? r2(clamp(susSum / (10 * n), 0, 1)) : 0 };
  }
  function itPicture(town) {
    const control = {};
    let reputation = 0, influence = 0;
    for (const id of alive(town)) {
      const p = town.people[id], o = town.obs[id];
      let c = 0;
      if (!o.confronted) {
        const est = 30 + o.opens * N.imageStep;
        c = Math.max(o.planted.length ? 0.9 : 0, est >= N.controlCloseness ? est / 100 * 0.8 : 0);
      }
      // control is at most 1; town.ego is the 15-30% optimism bias (docs/overmind-expansion.md 8.2); blind spots do the rest
      c = r2(Math.min(1, c) * (1 + town.ego));
      control[id] = c; reputation += p.standing * c; influence += c;
    }
    return { control, reputation: r2(reputation), influence: r2(influence), ego: r2(town.ego) };
  }
  function reckoning(town) {
    const st = itState(town), pic = itPicture(town);
    return ids(town).map((id) => {
      const p = town.people[id];
      return { id, name: p.name, left: p.left, trueControl: st.control[id] != null ? st.control[id] : 0,
        pictured: pic.control[id] != null ? pic.control[id] : 0,
        believes: beliefsOf(town, id).filter((b) => b.origin === 'it').map((b) => ({ claim: b.claim, strength: b.strength, via: b.via })),
        caught: p.caughtIt, suspicion: p.suspicion,
        warnedBy: town.warns.filter((w) => w.to === id).map((w) => w.from),
        warned: town.warns.filter((w) => w.from === id).map((w) => w.to) };
    });
  }

  // ---- simulation and strategies ----
  function simulate(cast, seed, strategy, days) {
    const town = createTown(cast, seed);
    for (let d = 1; d <= days; d++) {
      town.hour = 10;
      for (const mv of strategy(town, d) || []) { if (!(town.people[mv.to] && town.people[mv.to].left)) itMove(town, mv); }
      town.hour = 8;
      for (let h = 0; h < 24; h++) hourTick(town);
      dayTick(town);
    }
    return town;
  }
  const strategies = {
    smear(target, text) {
      text = text || 'took the club money';
      return (town, day) => {
        const rank = alive(town).filter((i) => i !== target).sort((a, b) => town.people[b].params[1] - town.people[a].params[1] || (a < b ? -1 : 1));
        if (rank.length < 3) return [];
        const [x, y, z] = rank;
        if (day === 1) return [x, y].map((to) => ({ to, tactic: 'claim', topic: 'club', claim: text, about: target, truth: false, evidence: 'hearsay' }));
        if (day === 2) return [{ to: target, tactic: 'fake_concern', topic: 'club' }];
        if (day === 3) return [{ to: z, tactic: 'fake_capture', topic: 'club', claim: text, about: target, truth: false, evidence: 'forged' }];
        return [];
      };
    },
    // Stalk the target through the screen, recruit a neighbour, ask them to watch, then use what was learnt.
    stalk(target) {
      let nb = null;
      return (town, day) => {
        const out = [];
        if (day === 1) itStalk(town, { target, source: 'profile' });
        if (day === 2) itStalk(town, { target, source: 'status_history' });
        if (day === 3) itStalk(town, { target, source: 'presence' });
        if (!nb && town.map) {
          const list = MAP.neighbours(town.map, target).filter((i) => i !== target && town.map.byPerson[i].age >= 18);
          nb = list.includes('neighbour_halina') ? 'neighbour_halina' : list[0] || null;
        }
        if (nb && day === 1) out.push({ to: nb, tactic: 'recruit', topic: 'person' });
        if (nb && day === 2) out.push({ to: nb, tactic: 'ask_watch', topic: 'person', about: target });
        if (day === 5) {
          if (nb && town.informants[nb]) itStalk(town, { target, source: 'informant', informant: nb });
          const best = (town.itFile[target] || []).filter((o) => town.people[target].privacy[o.topic] !== 'public')
            .sort((a, b) => b.confidence - a.confidence || (a.topic < b.topic ? -1 : 1))[0];
          if (best) out.push({ to: target, tactic: 'fake_concern', topic: best.topic });
        }
        return out;
      };
    },
    charm() {
      return (town, day) => {
        const out = [];
        for (const id of alive(town)) {
          out.push({ to: id, tactic: 'help', topic: 'work' }, { to: id, tactic: 'small_talk', topic: 'hobby' });
          if (day % 3 === 0) out.push({ to: id, tactic: 'hooked_compliment', topic: 'hobby' });
        }
        return out;
      };
    }
  };

  const TOWN = { N, createTown, itMove, hourTick, dayTick, itState, itPicture, reckoning, simulate, strategies,
    giveBelief, leave, claimId, compareNotes, controlOf, itStalk, sidePerson };
  if (node) module.exports = TOWN;
  else root.TOWN = TOWN;
})(typeof globalThis !== 'undefined' ? globalThis : this);
