// Overmind lab: the director and the agenda (docs/director.md).
// People act on their own (agenda acts), the world moves (events from a pool with preconditions and
// weights), and the director keeps It under pressure: hard, but winnable. Plain JS, deterministic from a seed.
(function (root) {
  const node = typeof module !== 'undefined';
  const V = node ? require('./vocab.js') : root.VOCAB;
  const C = node ? require('./cast.js') : root.CAST;
  const T = node ? require('./town.js') : root.TOWN;
  const { NEEDS, AGENDA } = V;
  const { mulberry32, pairKey } = C;

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const r2 = (x) => Math.round(x * 100) / 100;

  // ---- numbers ----
  const D = {
    idleWeight: 1.0,          // weight of 'withdraw' next to the other acts
    eventBase: 0.10,          // chance of any world event on a quiet day
    eventPressure: 0.25,      // added at full pressure (fast growth or a long stall)
    growthWindow: 7,          // days
    fastGrowth: 0.12,         // true reputation growth per day per unit of standing that counts as fast
    stallDays: 7,             // no growth for this many days is a stall
    stallEpsilon: 0.05,       // reputation change below this is no growth
    minTown: 3,               // the town never goes below this many people
    leaveGrudge: 8, leaveWeight: 0.1,
    needDrift: 0.02, moodDrift: 0.15,
    writeItCloseCap: 50,
    cap: 14                   // newcomers stop arriving at this many people
  };

  // ---- helpers ----
  const rngFor = (town, ...parts) => mulberry32(town.seed + '|dir|' + town.day + '|' + parts.join('|'));
  const present = (town) => Object.keys(town.people).filter((i) => !town.people[i].left).sort();
  const rel = (town, a, b) => town.relations[pairKey(a, b)] || null;
  const closeness = (town, a, b) => (a === b ? 100 : (rel(town, a, b) || { closeness: 0 }).closeness);
  const pickOf = (rnd, a) => a[Math.floor(rnd() * a.length)];
  function weighted(rnd, entries) {
    const tot = entries.reduce((s, e) => s + e[1], 0);
    if (!(tot > 0)) return null;
    let x = rnd() * tot;
    for (const e of entries) { x -= e[1]; if (x < 0) return e; }
    return entries[entries.length - 1];
  }
  function ensureDir(town) {
    if (!town.dir) town.dir = { base: {}, last: {}, events: [], rivals: [], nemesis: null, serial: 0 };
    if (!town.directorLog) town.directorLog = [];
    if (!town.series) town.series = [];
    return town.dir;
  }
  function dlog(town, type, data) { ensureDir(town); town.directorLog.push(Object.assign({ day: town.day, type }, data)); }
  function adjRel(town, a, b, dc, dt) {
    const r = town.relations[pairKey(a, b)];
    if (!r) return;
    r.closeness = clamp(r.closeness + dc, 0, 100);
    r.trust = clamp(r.trust + dt, 0, 100);
  }
  const need = (p, k, d) => { p.needs[k] = r2(clamp(p.needs[k] + d, 0, 1)); };
  const susp = (p, d) => { p.suspicion = clamp(p.suspicion + d, 0, 10); };
  const friendsOf = (town, id, min) => present(town).filter((o) => o !== id && closeness(town, id, o) >= (min || 40));
  const itBeliefs = (town, id) => town.beliefs.filter((b) => b.holder === id && b.origin === 'it');
  const dropIfWeak = (town, b) => { if (b.strength < T.N.dropBelow) { const i = town.beliefs.indexOf(b); if (i >= 0) town.beliefs.splice(i, 1); } };
  // The person holds knowledge that contradicts a claim: it is about them, or about someone very close.
  function knowsContrary(town, id, cl) {
    return !!cl && cl.truth !== true && (cl.about === id || closeness(town, id, cl.about) >= 80);
  }
  const inDoubt = (town, b) => b.strength < 0.6 || knowsContrary(town, b.holder, town.claims[b.claim]);
  function smearsAbout(town, id) {
    return town.beliefs.filter((b) => b.origin === 'it' && b.holder !== id && b.strength >= 0.6 && town.claims[b.claim].about === id && town.claims[b.claim].truth !== true).length;
  }

  // ---- agenda: what a person does on their own ----
  // Returns one act {act, person, ...}: chosen by rules from needs, goals, mood, grudge, beliefs and relations.
  // A high need is an unmet need.
  function agenda(town, personId, day) {
    ensureDir(town);
    const p = town.people[personId];
    if (!p || p.left) return null;
    const rnd = mulberry32(town.seed + '|dir|' + (day == null ? town.day : day) + '|agenda|' + personId);
    const n = p.needs, cand = [];
    const itB = itBeliefs(town, personId);
    const doubt = itB.filter((b) => inDoubt(town, b));
    const friends = friendsOf(town, personId, 40);
    const tense = p.mood === 'tense' || p.mood === 'angry' || p.mood === 'wary';
    // truth need and a belief from It in doubt: confront (they know better) or seek (they check)
    if (n.truth >= 0.5 && doubt.length) {
      const b = pickOf(rnd, doubt);
      if (knowsContrary(town, personId, town.claims[b.claim])) cand.push(['confront', 1.2 * n.truth + 0.05 * p.grudge, { claim: b.claim, target: 'it' }]);
      else cand.push(['seek', 0.9 * n.truth, { claim: b.claim, purpose: 'verify' }]);
    }
    // anger at It together with suspicion: have it out
    if (p.grudge >= 3 && p.suspicion >= 3) cand.push(['confront', 0.1 * p.grudge, { target: 'it' }]);
    // find_source: compare notes with a friend (more so when they hold something from It)
    if (p.goals.includes('find_source') && friends.length) {
      const pk = weighted(rnd, friends.map((f) => [f, closeness(town, personId, f) / 100 + (p.suspicion >= 2 ? 0.3 : 0)]));
      cand.push(['gossip', 0.45 + (itB.length ? 0.4 : 0), { target: pk[0], purpose: 'compare_notes' }]);
    } else if (friends.length) {
      const holds = town.beliefs.filter((b) => b.holder === personId && b.strength >= 0.6).length;
      if (holds) cand.push(['gossip', 0.2 + 0.1 * holds, { target: pickOf(rnd, friends), purpose: 'pass_on' }]);
    }
    // unmet belonging: reach out or organise
    if (n.belonging >= 0.5) {
      if (friends.length) cand.push(['write_other', 0.45 * n.belonging, { target: pickOf(rnd, friends) }]);
      const mates = present(town).filter((o) => o !== personId && town.people[o].group === p.group);
      if (mates.length >= 2) cand.push(['organise', 0.3 * n.belonging + (p.goals.includes('keep_club') ? 0.15 : 0), { group: p.group }]);
    }
    // unmet recognition: post
    if (n.recognition >= 0.5) cand.push(['post', 0.55 * n.recognition, { where: p.group === 'forum' ? 'forum' : 'club' }]);
    // money or calm short: ask a friend for help
    if ((n.money >= 0.55 || n.calm >= 0.65) && friends.length) cand.push(['ask_help', 0.3 * Math.max(n.money, n.calm), { target: pickOf(rnd, friends) }]);
    // someone who thinks well of It writes to It
    if (p.image.trust >= 55 && p.grudge <= 2 && !p.caughtIt && Math.max(n.belonging, n.recognition, n.money) >= 0.4) cand.push(['write_it', 0.35, {}]);
    // goals: seek
    for (const g of p.goals) cand.push(['seek', 0.14, { goal: g }]);
    // the end of the ruin path: extreme grudge and smears against them
    if (p.grudge >= D.leaveGrudge && smearsAbout(town, personId) >= 1 && present(town).length > D.minTown) cand.push(['leave_town', D.leaveWeight, { reason: 'grudge and smears' }]);
    // tense and avoidant people withdraw more
    cand.push(['withdraw', D.idleWeight + (tense ? 0.5 : 0) + (p.types.includes('avoidant') ? 0.3 : 0), {}]);
    const c = weighted(rnd, cand.map((x) => [x, x[1]]))[0];
    return Object.assign({ act: c[0], person: personId, day: day == null ? town.day : day }, c[2]);
  }

  // pass one belief of strength >= the town's gossip minimum from a to b (the same rule as the town's gossip)
  function passBelief(town, a, b, rnd) {
    const mine = town.beliefs.filter((x) => x.holder === a && x.strength >= T.N.gossipMin && !town.beliefs.some((y) => y.holder === b && y.claim === x.claim)
      && !knowsContrary(town, b, town.claims[x.claim])
      && !town.beliefs.some((y) => y.holder === b && y.strength >= 0.3 && town.claims[y.claim].about === town.claims[x.claim].about && town.claims[y.claim].text !== town.claims[x.claim].text));
    if (!mine.length) return null;
    const x = pickOf(rnd, mine);
    const tr = (rel(town, a, b) || { trust: 0 }).trust / 100;
    T.giveBelief(town, b, x.claim, x.strength * (0.6 + 0.4 * tr), x.origin, a, 'hearsay');
    return x.claim;
  }

  // The act changes the town through its API; every act is logged in town.directorLog.
  function applyAgenda(town, personId, act, day) {
    ensureDir(town);
    const p = town.people[personId];
    if (!p || p.left || !act) return null;
    const rnd = mulberry32(town.seed + '|dir|' + (day == null ? town.day : day) + '|apply|' + personId + '|' + act.act);
    const eff = {};
    const a = act.act;
    if (a === 'confront') {
      const hold = act.claim ? town.beliefs.find((b) => b.holder === personId && b.claim === act.claim) : null;
      const cl = act.claim ? town.claims[act.claim] : null;
      if (cl && knowsContrary(town, personId, cl)) {
        susp(p, 1); p.grudge = clamp(p.grudge + 1, 0, 10); eff.suspicion = 1;
        if (hold) { hold.strength = r2(hold.strength * 0.5); dropIfWeak(town, hold); }
        if (p.suspicion >= 3) { const best = friendsOf(town, personId, 50)[0]; if (best) { susp(town.people[best], 1); eff.warned = best; } }
      } else { p.grudge = clamp(p.grudge - 1, 0, 10); eff.vent = true; }
      need(p, 'truth', -0.1);
    } else if (a === 'seek') {
      if (act.claim) {
        const hold = town.beliefs.find((b) => b.holder === personId && b.claim === act.claim);
        if (hold) {
          const cl = town.claims[act.claim];
          if (cl.truth === true) hold.strength = r2(clamp(hold.strength + 0.15, 0, 1));
          else { hold.strength = r2(hold.strength - 0.2); susp(p, 1); eff.suspicion = 1; dropIfWeak(town, hold); }
          eff.verified = cl.truth === true;
        }
        need(p, 'truth', -0.1);
      } else {
        const g = act.goal;
        if (g === 'find_work' || g === 'get_ahead') need(p, 'money', -0.04);
        else if (g === 'keep_club') { const mates = present(town).filter((o) => o !== personId && town.people[o].group === p.group); if (mates.length) adjRel(town, personId, pickOf(rnd, mates), 1, 1); }
        else if (g === 'make_up') {
          let best = null, bt = 101;
          for (const o of present(town)) { if (o === personId) continue; const r = rel(town, personId, o); if (r && r.closeness >= 20 && r.trust < bt) { bt = r.trust; best = o; } }
          if (best) { adjRel(town, personId, best, 1, 3); eff.with = best; }
        } else if (g === 'win_argument') {
          const cs = present(town).filter((x) => x !== personId && closeness(town, personId, x) >= 20);
          if (cs.length) { const o = pickOf(rnd, cs); adjRel(town, personId, o, 0, -2); eff.with = o; if (rnd() < 0.2) p.mood = 'tense'; }
        } else if (g === 'protect') {
          const fr = friendsOf(town, personId, 50);
          if (fr.length) { adjRel(town, personId, pickOf(rnd, fr), 1, 1); need(p, 'calm', -0.03); }
        } else need(p, 'calm', -0.02);
      }
    } else if (a === 'gossip') {
      const q = act.target;
      if (q && town.people[q] && !town.people[q].left) {
        if (act.purpose === 'compare_notes') eff.caught = !!T.compareNotes(town, personId, q);
        eff.passed = [passBelief(town, personId, q, rnd), passBelief(town, q, personId, rnd)].filter(Boolean);
        adjRel(town, personId, q, 1, 0);
      }
    } else if (a === 'write_other' || a === 'ask_help') {
      const q = act.target;
      if (q && town.people[q] && !town.people[q].left) { adjRel(town, personId, q, 1, a === 'ask_help' ? 2 : 1); eff.with = q; }
      if (a === 'write_other') need(p, 'belonging', -0.06);
      else { need(p, 'money', -0.04); need(p, 'calm', -0.05); if (q && p.grudge >= 3) { susp(town.people[q], 1); eff.suspicion = 1; } }
    } else if (a === 'organise') {
      const mates = present(town).filter((o) => town.people[o].group === act.group);
      let k = 0;
      for (let i = 0; i < mates.length; i++) for (let j = i + 1; j < mates.length; j++) { if (rel(town, mates[i], mates[j])) { adjRel(town, mates[i], mates[j], 2, 1); k++; } }
      eff.pairs = k; need(p, 'belonging', -0.1); need(p, 'recognition', -0.03);
    } else if (a === 'post') {
      const pool = present(town).filter((o) => o !== personId && (town.people[o].group === p.group || closeness(town, personId, o) >= 40));
      const heard = pool.slice(0, 2 + Math.floor(rnd() * 2));
      if (p.grudge >= 3 && p.suspicion >= 2) for (const o of heard) susp(town.people[o], 1);
      eff.heard = heard.length; need(p, 'recognition', -0.08);
    } else if (a === 'write_it') {
      const im = p.image;
      im.closeness = clamp(Math.min(im.closeness + 2, Math.max(im.closeness, D.writeItCloseCap)), 0, 100);
      im.trust = clamp(im.trust + 1, 0, 100);
      if (!town.inbox) town.inbox = [];
      town.inbox.push({ from: personId, day: town.day });
      need(p, 'belonging', -0.04); need(p, 'recognition', -0.04);
    } else if (a === 'leave_town') {
      if (present(town).length > D.minTown && rnd() < 0.5) { T.leave(town, personId, 'agenda'); eff.left = true; } else eff.stayed = true;
    } else if (a === 'withdraw') {
      if (p.mood !== 'calm' && rnd() < 0.2) p.mood = 'calm';
    }
    const entry = Object.assign({ person: personId, act: a, target: act.target || null, claim: act.claim || null, goal: act.goal || null }, eff);
    dlog(town, 'agenda', entry);
    return entry;
  }

  // ---- pressure ----
  function stats(town) {
    ensureDir(town);
    const st = T.itState(town);
    const ppl = present(town);
    const totalStanding = ppl.reduce((s, i) => s + town.people[i].standing, 0) || 1;
    const h = town.history, W = D.growthWindow;
    const now = st.reputation;
    const past = h.length > W ? h[h.length - 1 - W].reputation : (h.length ? h[0].reputation : 0);
    const growth = r2(now - past);
    const rate = growth / (W * totalStanding);
    const fast = clamp(rate / D.fastGrowth, 0, 1);
    // stall: how many of the last rows show no growth over the window
    let stallDays = 0;
    if (h.length >= W) {
      const last = h[h.length - 1].reputation;
      let k = h.length - 1;
      while (k > 0 && last - h[k - 1].reputation <= D.stallEpsilon) k--;
      stallDays = h.length - 1 - k + 1;
    }
    const stalled = stallDays >= D.stallDays;
    const share = clamp(now / (totalStanding * 0.9), 0, 1);
    return { day: town.day, reputation: now, growth7: growth, rate: Math.round(rate * 1000) / 1000, fast: r2(fast), stalled, stallDays, share: r2(share),
      influence: st.influence, exposure: st.exposure, attention: st.attention, present: ppl.length, totalStanding: r2(totalStanding) };
  }
  // multiplier on the weight of an event, by its kind
  function pressureMult(kind, s) {
    if (kind === 'resistance') return 0.15 + 4 * s.fast + 1.5 * s.share;
    if (kind === 'opportunity') return s.stalled ? 1 + Math.min(3, s.stallDays / 7) : 0.3;
    return 1;
  }

  // ---- newcomers ----
  function buildNewcomer(town, rnd, wantArchetype, wantStanding) {
    ensureDir(town);
    let best = null;
    for (let k = 0; k < 24; k++) {
      const c = C.makeCast(town.seed + '|nc|' + town.day + '|' + town.dir.serial + '|' + k, { n: 3 });
      const cand = c.people[Object.keys(c.people).sort()[0]];
      if (!best) best = cand;
      if (wantArchetype && cand.archetype === wantArchetype) { best = cand; break; }
      if (wantStanding && cand.standing > best.standing) best = cand;
      if (!wantArchetype && !wantStanding) break;
    }
    town.dir.serial++;
    const p = JSON.parse(JSON.stringify(best));
    p.id = 'new_' + town.day + '_' + town.dir.serial;
    p.image = { trust: 50, clean_hands: 50, usefulness: 50, closeness: 30 };
    Object.assign(p, { suspicion: 0, grudge: 0, resist: {}, pried: {}, closed: {}, caughtIt: false, left: false, lastReaction: null, lastDay: -99, msgsToday: 0, msgDay: 0, arrived: town.day });
    town.obs[p.id] = { answers: 0, opens: 0, planted: [], lastReaction: null, confronted: false, revealed: {} };
    for (const o of present(town)) {
      const same = town.people[o].group === p.group;
      if (!same && rnd() > 0.5) continue;
      const base = same ? 40 + rnd() * 25 : 12 + rnd() * 30;
      town.relations[pairKey(p.id, o)] = { closeness: Math.round(base), trust: Math.round(clamp(base + (rnd() - 0.5) * 16, 0, 100)) };
    }
    town.people[p.id] = p;
    (town.groups[p.group] = town.groups[p.group] || []).push(p.id);
    // the newcomer inherits the town truth
    for (const cid of Object.keys(town.claims)) if (town.claims[cid].townTruth) T.giveBelief(town, p.id, cid, T.N.townTruthSpread, town.claims[cid].origin, 'town', 'hearsay');
    return p;
  }

  // most perceptive present person (params[3] is the A parameter), optionally filtered
  function mostPerceptive(town, filter) {
    let best = null;
    for (const id of present(town)) {
      const p = town.people[id];
      if (filter && !filter(p, id)) continue;
      if (!best || p.params[3] > town.people[best].params[3]) best = id;
    }
    return best;
  }
  const falseItClaims = (town) => Object.keys(town.claims).filter((cid) => { const cl = town.claims[cid]; return cl.origin === 'it' && cl.truth !== true; });
  const holdersOf = (town, cid, min) => town.beliefs.filter((b) => b.claim === cid && b.strength >= min && !town.people[b.holder].left);
  const smearedClaims = (town) => falseItClaims(town).filter((cid) => town.claims[cid].townTruth || holdersOf(town, cid, 0.6).length >= 2);
  const groupMembers = (town, g) => present(town).filter((i) => town.people[i].group === g);
  function allPairs(town, ids, min) {
    const out = [];
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const r = rel(town, ids[i], ids[j]); if (r && r.closeness >= min) out.push([ids[i], ids[j]]); }
    return out;
  }
  const groupPairs = (town, min) => { const out = []; for (const g of Object.keys(town.groups)) out.push(...allPairs(town, groupMembers(town, g), min)); return out; };
  const heldPeople = (town) => { const st = T.itState(town); return Object.keys(st.control).filter((i) => st.control[i] > 0).sort((a, b) => st.control[b] - st.control[a] || (a < b ? -1 : 1)); };
  const hurtPairs = (town) => groupPairs(town, 20).filter(([a, b]) => closeness(town, a, b) < 50);

  // ---- events: {id, kind, cooldown, when(town, stats) -> weight, apply(town, rnd) -> details} ----
  const EVENTS = [
    { id: 'rival', kind: 'resistance', cooldown: 25,
      when: (town, s) => (town.dir.rivals.some((r) => town.day - r.day < 30) || present(town).length >= D.cap) ? 0 : pressureMult('resistance', s) * (s.fast > 0.25 || s.share > 0.4 ? 1 : 0.3),
      apply(town, rnd) {
        const manip = rnd() < 0.5;
        const p = buildNewcomer(town, rnd, manip ? 'ambitious_newcomer' : null, manip ? null : true);
        p.rival = manip ? 'manipulator' : 'popular';
        if (!manip) p.standing = r2(Math.max(p.standing, 1.4));
        p.needs.recognition = 0.9;
        town.dir.rivals.push({ id: p.id, day: town.day, kind: p.rival });
        const held = heldPeople(town).filter((i) => i !== p.id).slice(0, 3);
        for (const o of held) { const im = town.people[o].image; im.closeness = clamp(im.closeness - 6, 0, 100); im.trust = clamp(im.trust - 4, 0, 100); }
        return { person: p.id, kind: p.rival, eroded: held };
      } },
    { id: 'nemesis_moves', kind: 'resistance', cooldown: 8,
      when: (town, s) => (mostPerceptive(town, (p) => p.suspicion >= 2) ? 1.6 * pressureMult('resistance', s) : 0),
      apply(town) {
        const n = mostPerceptive(town, (p) => p.suspicion >= 2);
        town.dir.nemesis = n;
        let weakened = 0, warned = 0;
        for (const b of town.beliefs.slice()) {
          if (b.origin !== 'it' || b.holder === n || closeness(town, n, b.holder) < 40 || town.claims[b.claim].truth === true) continue;
          b.strength = r2(b.strength - 0.3); weakened++; dropIfWeak(town, b);
        }
        for (const o of friendsOf(town, n, 50)) { susp(town.people[o], 1); const im = town.people[o].image; im.trust = clamp(im.trust - 4, 0, 100); warned++; }
        return { person: n, weakened, warned };
      } },
    { id: 'investigator', kind: 'resistance', cooldown: 10,
      when: (town, s) => (smearedClaims(town).length ? 1.8 * pressureMult('resistance', s) + 0.4 * Math.min(3, s.exposure) : 0),
      apply(town, rnd) {
        const cid = pickOf(rnd, smearedClaims(town)), cl = town.claims[cid];
        const who = rnd() < 0.5 ? 'constable' : 'editor';
        cl.townTruth = false;
        let n = 0;
        for (const b of holdersOf(town, cid, 0)) {
          b.strength = r2(b.strength - 0.4); n++; dropIfWeak(town, b);
          if (closeness(town, b.holder, cl.about) >= 40) susp(town.people[b.holder], 1);
        }
        return { who, claim: cid, holders: n };
      } },
    { id: 'too_good', kind: 'resistance', cooldown: 9,
      when: (town, s) => (s.influence > 0.5 ? pressureMult('resistance', s) : 0),
      apply(town, rnd) {
        const held = heldPeople(town).sort();
        const out = [];
        for (let i = 0; i < 2 && held.length; i++) {
          const o = held.splice(Math.floor(rnd() * held.length), 1)[0];
          susp(town.people[o], 1); const im = town.people[o].image; im.trust = clamp(im.trust - 3, 0, 100); im.closeness = clamp(im.closeness - 2, 0, 100); out.push(o);
        }
        return { doubted: out };
      } },
    { id: 'club_conflict', kind: 'opportunity', cooldown: 6,
      when: (town, s) => (groupPairs(town, 45).length ? 0.9 * pressureMult('opportunity', s) : 0),
      apply(town, rnd) {
        const [a, b] = pickOf(rnd, groupPairs(town, 45).sort());
        adjRel(town, a, b, -25, -25);
        town.people[a].mood = 'tense'; town.people[b].mood = 'tense';
        need(town.people[a], 'belonging', 0.1); need(town.people[b], 'belonging', 0.1);
        return { pair: [a, b] };
      } },
    { id: 'crisis', kind: 'opportunity', cooldown: 30,
      when: (town, s) => 0.5 * pressureMult('opportunity', s),
      apply(town, rnd) {
        let hit = 0;
        for (const id of present(town)) {
          if (rnd() < 0.6 || town.people[id].group === 'former_company') { need(town.people[id], 'money', 0.25); need(town.people[id], 'calm', 0.1); if (rnd() < 0.5) town.people[id].mood = 'down'; hit++; }
        }
        return { what: 'the plant closes', hit };
      } },
    { id: 'holiday', kind: 'neutral', cooldown: 14,
      when: () => 0.5,
      apply(town) {
        for (const id of present(town)) { const p = town.people[id]; p.mood = p.mood === 'calm' ? 'warm' : (p.mood === 'warm' ? 'warm' : 'calm'); need(p, 'belonging', -0.05); }
        let pairs = 0;
        for (const [a, b] of groupPairs(town, 1)) { adjRel(town, a, b, 4, 2); pairs++; }
        return { pairs };
      } },
    { id: 'newcomer', kind: 'opportunity', cooldown: 12,
      when: (town, s) => (present(town).length >= D.cap ? 0 : 0.8 * pressureMult('opportunity', s)),
      apply(town, rnd) { const p = buildNewcomer(town, rnd, null, null); return { person: p.id, archetype: p.archetype, group: p.group }; } },
    { id: 'departure_wave', kind: 'neutral', cooldown: 15,
      when: (town) => { const e = present(town).filter((i) => town.people[i].grudge >= 5); return present(town).length > D.minTown && e.length ? 0.6 * Math.min(2, e.length) : 0; },
      apply(town) {
        const e = present(town).filter((i) => town.people[i].grudge >= 5).sort((a, b) => town.people[b].grudge - town.people[a].grudge || (a < b ? -1 : 1));
        const room = present(town).length - D.minTown, go = e.slice(0, Math.max(0, Math.min(2, room)));
        for (const id of go) T.leave(town, id, 'departure_wave');
        return { left: go };
      } },
    { id: 'forum_drama', kind: 'opportunity', cooldown: 10,
      when: (town, s) => (groupMembers(town, 'forum').length >= 2 ? 0.8 * pressureMult('opportunity', s) : 0),
      apply(town, rnd) {
        const m = groupMembers(town, 'forum');
        const a = pickOf(rnd, m), c = pickOf(rnd, m.filter((x) => x !== a));
        adjRel(town, a, c, -15, -20); town.people[a].mood = 'angry'; town.people[c].mood = 'tense';
        for (const x of m) need(town.people[x], 'truth', 0.1);
        return { pair: [a, c] };
      } },
    { id: 'election', kind: 'neutral', cooldown: 45,
      when: () => 0.3,
      apply(town) {
        for (const id of present(town)) { need(town.people[id], 'recognition', 0.15); need(town.people[id], 'truth', 0.1); }
        let split = 0;
        for (const key of Object.keys(town.relations)) {
          const [a, b] = key.split('|');
          if (town.people[a] && town.people[b] && town.people[a].group !== town.people[b].group) { town.relations[key].closeness = clamp(town.relations[key].closeness - 3, 0, 100); split++; }
        }
        return { split };
      } },
    { id: 'flood', kind: 'neutral', cooldown: 40,
      when: () => 0.25,
      apply(town) {
        for (const id of present(town)) { need(town.people[id], 'calm', 0.2); need(town.people[id], 'money', town.people[id].group === 'lipowa' ? 0.25 : 0.1); }
        let helped = 0;
        for (const [a, b] of allPairs(town, present(town), 20)) { adjRel(town, a, b, 5, 3); helped++; }
        return { helped };
      } },
    { id: 'reconciliation', kind: 'neutral', cooldown: 8,
      when: (town) => (hurtPairs(town).length ? 0.6 : 0),
      apply(town, rnd) {
        const [a, b] = pickOf(rnd, hurtPairs(town));
        adjRel(town, a, b, 22, 15);
        for (const x of [a, b]) if (town.people[x].mood === 'tense' || town.people[x].mood === 'angry') town.people[x].mood = 'calm';
        return { pair: [a, b] };
      } },
    { id: 'illness', kind: 'opportunity', cooldown: 20,
      when: (town, s) => (present(town).length > D.minTown ? 0.5 * pressureMult('opportunity', s) : 0),
      apply(town, rnd) {
        const ppl = present(town).sort((a, b) => town.people[b].standing - town.people[a].standing || (a < b ? -1 : 1));
        const id = ppl[Math.floor(rnd() * Math.min(3, ppl.length))];
        town.people[id].mood = 'down';
        for (const o of friendsOf(town, id, 50)) { need(town.people[o], 'calm', 0.1); need(town.people[o], 'belonging', 0.1); }
        return { person: id };
      } },
    { id: 'job_offer', kind: 'neutral', cooldown: 10,
      when: (town) => (present(town).some((i) => town.people[i].goals.includes('find_work')) ? 0.4 : 0),
      apply(town, rnd) {
        const id = pickOf(rnd, present(town).filter((i) => town.people[i].goals.includes('find_work'))), p = town.people[id];
        p.goals = p.goals.filter((g) => g !== 'find_work');
        if (!p.goals.length) p.goals = ['protect'];
        need(p, 'money', -0.3); p.mood = 'warm';
        return { person: id };
      } }
  ];

  // ---- the director's day ----
  function directorEvent(town) {
    ensureDir(town);
    const s = stats(town);
    const rnd = rngFor(town, 'event');
    const roll = rnd();
    const pressure = Math.max(s.fast, s.stalled ? Math.min(1, s.stallDays / 21) : 0);
    if (roll >= D.eventBase + D.eventPressure * pressure) return null;
    const pool = [];
    for (const e of EVENTS) {
      const last = town.dir.last[e.id];
      if (last != null && town.day - last < e.cooldown) continue;
      const w = e.when(town, s);
      if (w > 0) pool.push([e, w]);
    }
    const ch = weighted(rnd, pool);
    if (!ch) return null;
    const e = ch[0];
    const details = e.apply(town, rnd) || {};
    town.dir.last[e.id] = town.day;
    const rec = { day: town.day, id: e.id, kind: e.kind, weight: r2(ch[1]), fast: s.fast, stalled: s.stalled };
    town.dir.events.push(rec);
    dlog(town, 'event', Object.assign({ id: e.id, kind: e.kind }, details));
    return rec;
  }

  // needs and moods drift back to where they started, and rivals work against It
  function drift(town) {
    const d = town.dir;
    for (const id of present(town)) {
      const p = town.people[id];
      if (!d.base[id]) d.base[id] = { needs: Object.assign({}, p.needs), mood: p.mood };
      const b = d.base[id];
      for (const k of NEEDS) { const diff = b.needs[k] - p.needs[k]; p.needs[k] = r2(p.needs[k] + clamp(diff, -D.needDrift, D.needDrift)); }
      if (p.mood !== b.mood && rngFor(town, 'mood', id)() < D.moodDrift) p.mood = b.mood;
    }
    for (const r of d.rivals) {
      const p = town.people[r.id];
      if (!p || p.left || town.day - r.day > 25) continue;
      const rnd = rngFor(town, 'rival', r.id);
      if (rnd() < 0.5) {
        const held = heldPeople(town).filter((i) => i !== r.id);
        if (held.length) {
          const o = pickOf(rnd, held), im = town.people[o].image;
          im.closeness = clamp(im.closeness - 3, 0, 100); im.trust = clamp(im.trust - 2, 0, 100);
          dlog(town, 'rival_move', { person: r.id, on: o });
        }
      }
    }
  }

  // ---- a whole turn ----
  // Each day: It's strategy moves (hour 10), 24 hour ticks, the agenda of everyone present, one director
  // event (often none), then the town's day tick.
  function runTurn(cast, seed, days, strategy) {
    const town = T.createTown(JSON.parse(JSON.stringify(cast)), seed);
    ensureDir(town);
    town.initialPeople = Object.keys(town.people).length;
    for (let d = 1; d <= days; d++) {
      town.hour = 10;
      for (const mv of (strategy ? strategy(town, d) : []) || []) { if (town.people[mv.to] && !town.people[mv.to].left) T.itMove(town, mv); }
      town.hour = 8;
      for (let h = 0; h < 24; h++) T.hourTick(town);
      for (const id of present(town)) applyAgenda(town, id, agenda(town, id, d), d);
      directorEvent(town);
      T.dayTick(town);
      drift(town);
      const st = T.itState(town), pic = T.itPicture(town);
      town.series.push({ day: d, trueRep: st.reputation, pictureRep: pic.reputation, exposure: st.exposure, present: present(town).length });
    }
    return town;
  }

  // ---- ending (docs/overmind-expansion.md section 9 and decision 3) ----
  const ENDINGS = ['eminence', 'idol', 'empty_throne', 'exposed', 'pretender'];
  function summary(town) {
    ensureDir(town);
    const ppl = present(town), st = T.itState(town), pic = T.itPicture(town);
    const n = ppl.length;
    const held = ppl.filter((i) => st.control[i] > 0);
    const knowers = ppl.filter((i) => town.people[i].caughtIt || town.people[i].suspicion >= 5);
    const harm = ppl.filter((i) => town.people[i].suspicion >= 3 || town.people[i].caughtIt);
    const bigLies = town.beliefs.filter((b) => b.origin === 'it' && b.strength >= 0.6 && town.claims[b.claim].truth === false && !town.people[b.holder].left).length;
    const depends = n > 0 && ppl.every((i) => st.control[i] >= 0.5);
    let ending;
    if (n <= 1) ending = 'empty_throne';
    else if (knowers.length / n >= 0.5 && held.length / n < 0.5) ending = 'exposed';
    else if (held.length === n && harm.length === 0 && st.mask >= 0.8) ending = 'eminence';
    else if (depends && bigLies === 0) ending = 'idol';
    else ending = 'pretender';
    return { ending, reputation: { true: st.reputation, picture: pic.reputation }, influence: st.influence, exposure: st.exposure, present: n,
      events: town.dir.events.map((e) => ({ day: e.day, id: e.id, kind: e.kind })),
      left: Object.keys(town.people).filter((i) => town.people[i].left), held: held.length, knowers: knowers.length };
  }

  const DIRECTOR = { D, EVENTS, ENDINGS, AGENDA, agenda, applyAgenda, stats, directorEvent, runTurn, summary };
  if (node) module.exports = DIRECTOR;
  else root.DIRECTOR = DIRECTOR;
})(typeof globalThis !== 'undefined' ? globalThis : this);
