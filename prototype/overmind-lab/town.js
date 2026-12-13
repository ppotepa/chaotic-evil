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
    egoLow: 0.15, egoHigh: 0.30
  };

  // ---- helpers ----
  const rngFor = (town, ...parts) => mulberry32(town.seed + '|' + town.day + '|' + town.hour + '|' + parts.join('|'));
  const ids = (town) => Object.keys(town.people);
  const alive = (town) => ids(town).filter((i) => !town.people[i].left);
  const rel = (town, a, b) => town.relations[pairKey(a, b)] || { trust: 0, closeness: 0 };
  const closeness = (town, a, b) => (a === b ? 100 : rel(town, a, b).closeness);
  const claimId = (about, text) => about + ':' + text;

  function createTown(cast, seed) {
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
      obs: {}, ego: 0 };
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
    const pid = mv.to, p = town.people[pid];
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
      else if (k === 'image') p.image[a] = clamp(p.image[a] + parseInt(b, 10) * N.imageStep, 0, 100);
      else if (k === 'warn') { if (a === 'group' || a === (p.group || 'club')) warnGroup(town, pid, 'warned'); else warnPerson(town, pid, 'warned'); }
      else if (k === 'verify') verify(town, pid, cid);
      else if (k === 'reveal_fact' || k === 'new_fact') town.obs[pid].revealed[a] = true;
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
    town.it = itState(town);
    town.history.push({ day: town.day, reputation: town.it.reputation, influence: town.it.influence });
  }
  function leave(town, id, why) { town.people[id].left = true; log(town, 'left', { id, why }); }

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
      for (const mv of strategy(town, d) || []) { if (!town.people[mv.to].left) itMove(town, mv); }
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
    giveBelief, leave, claimId, compareNotes, controlOf };
  if (node) module.exports = TOWN;
  else root.TOWN = TOWN;
})(typeof globalThis !== 'undefined' ? globalThis : this);
