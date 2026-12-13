// Overmind lab: the situation of one decision and its feature vector (docs/overmind-policy.md).
// A situation describes one person receiving one move. Pure functions; deterministic.
(function (root) {
  const V = typeof module !== 'undefined' ? require('./vocab.js') : root.VOCAB;
  const { DIMS, TACTIC, TACTICS, FAMILIES, TOPICS, PRIVACY, TYPES, MOODS, STATUSES, STANCES, NEEDS,
    OPENNESS, MATRIX, METHOD_BASE, GOAL_SHIFT, PEOPLE, HEADS } = V;
  const EVIDENCE = ['none', 'hearsay', 'witness', 'capture', 'forged'];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // Defaults fill every field; `person` may be an id of the test cast or a full person (cast.js shape).
  function situation(s) {
    s = s || {};
    const out = Object.assign({
      person: 'adam', tactic: 'small_talk', tacticProbs: null, dims: null, topic: 'hobby', privacy: null,
      hasFact: true, knownShare: 0, contradicts: false, evidence: 'none', heardFromOthers: 0, subjectRel: 50,
      suspicion: 0, pried: 0, caught: false, closed: false, lastReaction: null,
      grudge: 0, resist: 0, goalTouched: false,
      mood: 'calm', tooMuch: false, informant: false, life: 0, left: false, status: 'online', hour: 0.3, daysSince: 1, msgsToday: 1
    }, s);
    out.image = Object.assign({ trust: 50, clean_hands: 50, usefulness: 50, closeness: 50 }, s.image);
    const p = personOf(out);
    out.needs = Object.assign({ money: 0.3, recognition: 0.3, belonging: 0.3, calm: 0.3, truth: 0.3 }, p.needs, s.needs);
    return out;
  }
  const personOf = (s) => (typeof s.person === 'string' ? PEOPLE[s.person] : s.person);
  const privacyOf = (s) => s.privacy || personOf(s).privacy[s.topic];
  const standingOf = (s) => personOf(s).standing || 1;

  // The move as a distribution over tactics (the classifier is never sure).
  function tacticProbs(s) {
    if (s.tacticProbs) return s.tacticProbs;
    return s.tactic ? { [s.tactic]: 1 } : {};
  }
  // Each dimension as a distribution; explicit `dims` (one value per dimension) override.
  function dimsOf(s) {
    const tp = tacticProbs(s), out = {};
    for (const d of Object.keys(DIMS)) {
      out[d] = Object.fromEntries(DIMS[d].map((v) => [v, 0]));
      if (s.dims && s.dims[d]) { out[d][s.dims[d]] = 1; continue; }
      let z = 0;
      for (const [t, p] of Object.entries(tp)) { const v = TACTIC[t] && TACTIC[t][d]; if (v) { out[d][v] += p; z += p; } }
      if (!z) out[d][DIMS[d][d === 'goal' ? 7 : 0]] = 1; // goal none / first value
      else for (const v of DIMS[d]) out[d][v] /= z;
    }
    return out;
  }
  const top = (dist) => Object.keys(dist).reduce((a, b) => (dist[b] > dist[a] ? b : a));
  // Probability that the move is manipulation: not sincere, or not true.
  function manipulation(s) {
    const tp = tacticProbs(s), dims = dimsOf(s);
    let fam = 0, z = 0;
    for (const [t, p] of Object.entries(tp)) { if (TACTIC[t]) { z += p; if (TACTIC[t].family !== 'sincere') fam += p; } }
    const famP = z ? fam / z : 0;
    return clamp(Math.max(famP, 1 - dims.truth.true), 0, 1);
  }

  // Base openness 0..3 for one tactic and a person's types (primary weighs double).
  function baseFor(tactic, dims, types) {
    const one = (ty) => {
      if (tactic && MATRIX[tactic]) return MATRIX[tactic][ty];
      const t = tactic ? TACTIC[tactic] : dims;
      return METHOD_BASE[t.method][ty] + GOAL_SHIFT[t.goal];
    };
    const b1 = one(types[0]), b2 = types[1] ? one(types[1]) : b1;
    return (2 * b1 + b2) / 3;
  }
  function baseOpenness(s) {
    const types = personOf(s).types, tp = tacticProbs(s);
    if (s.dims && !Object.keys(tp).length) return baseFor(null, { method: s.dims.method || 'state', goal: s.dims.goal || 'none' }, types);
    let sum = 0, z = 0;
    for (const [t, p] of Object.entries(tp)) { if (!TACTIC[t]) continue; sum += p * baseFor(t, null, types); z += p; }
    return z ? sum / z : 2;
  }

  // ---- features ----
  const oneHot = (list, v) => list.map((x) => (x === v ? 1 : 0));
  const LAST = ['none'].concat(STANCES);
  const lastBucket = (r) => (r == null ? 'none' : STANCES[OPENNESS[r] != null ? OPENNESS[r] : 2]);
  const FEATURE_NAMES = [].concat(
    ['F', 'T', 'I', 'A', 'R', 'Af'],
    TYPES.map((t) => 'type:' + t), ['style:proper'],
    FAMILIES.map((f) => 'family:' + f),
    ...Object.keys(DIMS).map((d) => DIMS[d].map((v) => d + ':' + v)),
    ['base_openness', 'manipulation'],
    TOPICS.map((t) => 'topic:' + t), PRIVACY.map((p) => 'privacy:' + p),
    ['has_fact', 'known_share', 'contradicts'], EVIDENCE.map((e) => 'evidence:' + e), ['heard_from_others', 'subject_rel'],
    ['img:trust', 'img:clean_hands', 'img:usefulness', 'img:closeness', 'suspicion'],
    ['pried', 'caught', 'closed'], LAST.map((x) => 'last:' + x),
    ['grudge', 'resist'], NEEDS.map((n) => 'need:' + n), ['goal_touched', 'standing'],
    MOODS.map((m) => 'mood:' + m), ['life', 'left'], STATUSES.map((x) => 'status:' + x),
    ['hour', 'days_since', 'msgs_today'], ['too_much']
  );
  function hash(str) { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0; return h.toString(16); }
  const SCHEMA = hash(FEATURE_NAMES.join('|') + '#' + JSON.stringify(HEADS));

  function features(raw) {
    const s = situation(raw), p = personOf(s), im = s.image, tp = tacticProbs(s), dims = dimsOf(s);
    const fam = FAMILIES.map((f) => Object.entries(tp).reduce((a, [t, q]) => a + (TACTIC[t] && TACTIC[t].family === f ? q : 0), 0));
    return [].concat(
      p.params.map((x) => x / 100),
      TYPES.map((t) => (p.types.includes(t) ? 1 : 0)), [p.style === 'proper' ? 1 : 0],
      fam,
      ...Object.keys(DIMS).map((d) => DIMS[d].map((v) => dims[d][v])),
      [clamp(baseOpenness(s), 0, 3.5) / 3.5, manipulation(s)],
      oneHot(TOPICS, s.topic), oneHot(PRIVACY, privacyOf(s)),
      [s.hasFact ? 1 : 0, clamp(s.knownShare, 0, 1), s.contradicts ? 1 : 0], oneHot(EVIDENCE, s.evidence),
      [clamp(s.heardFromOthers, 0, 3) / 3, clamp(s.subjectRel, 0, 100) / 100],
      [im.trust, im.clean_hands, im.usefulness, im.closeness].map((x) => clamp(x, 0, 100) / 100), [clamp(s.suspicion, 0, 10) / 10],
      [clamp(s.pried, 0, 3) / 3, s.caught ? 1 : 0, s.closed ? 1 : 0], oneHot(LAST, lastBucket(s.lastReaction)),
      [clamp(s.grudge, 0, 10) / 10, clamp(s.resist, 0, 1)], NEEDS.map((n) => clamp(s.needs[n], 0, 1)),
      [s.goalTouched ? 1 : 0, clamp(standingOf(s), 0, 2) / 2],
      oneHot(MOODS, s.mood), [clamp(s.life, 0, 1), s.left ? 1 : 0], oneHot(STATUSES, s.status),
      [clamp(s.hour, 0, 1), clamp(s.daysSince, 0, 14) / 14, clamp(s.msgsToday, 0, 10) / 10],
      [s.tooMuch ? 1 : 0]
    );
  }

  const FEATURES = { situation, personOf, privacyOf, standingOf, tacticProbs, dimsOf, top, manipulation,
    baseOpenness, features, FEATURE_NAMES, SCHEMA, EVIDENCE, clamp };
  if (typeof module !== 'undefined') module.exports = FEATURES;
  else root.FEATURES = FEATURES;
})(typeof globalThis !== 'undefined' ? globalThis : this);
