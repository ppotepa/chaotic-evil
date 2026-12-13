// Overmind lab: features, the rules policy and the micro-net forward pass
// (docs/overmind-policy.md). Pure functions; standalone; deterministic.
(function (root) {
  const V = typeof module !== 'undefined' ? require('./vocab.js') : root.VOCAB;
  const { TACTICS, MANIPULATION, TOPICS, PRIVACY, STANCES, TYPES, MOODS, STATUSES, MATRIX, PEOPLE, HEADS } = V;

  const CARE = ['fake_concern', 'victim_play', 'guilt_trip', 'help', 'small_talk'];
  const SEEKS_FACT = ['fake_concern', 'fishing', 'false_confidence', 'victim_play', 'help'];
  const CONFRONT = ['insinuation', 'triangulation', 'rewriting', 'show_capture', 'claim'];
  const NEEDY = ['family', 'health', 'love', 'work'];
  const NO_NEW_FACT = ['health', 'person', 'it']; // health: authored only; person/it are not about the speaker

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // A full situation with defaults; the lab and the generator pass partial ones.
  function situation(s) {
    return Object.assign({
      person: 'adam', tactic: 'small_talk', topic: 'hobby', privacy: null,
      hasFact: true, knownShare: 0,
      image: {}, suspicion: 0, pried: 0, caught: false, closed: false, lastStance: null,
      mood: 'calm', life: 0, left: false, status: 'online',
      hour: 0.3, daysSince: 1, msgsToday: 1
    }, s, { image: Object.assign({ trust: 50, clean_hands: 50, usefulness: 50, closeness: 50 }, s && s.image) });
  }
  const privacyOf = (s) => s.privacy || PEOPLE[s.person].privacy[s.topic];

  // ---- features (fixed order; the schema hash guards the weights) ----
  const oneHot = (list, v) => list.map((x) => (x === v ? 1 : 0));
  const FEATURE_NAMES = [].concat(
    ['F', 'T', 'I', 'A', 'R', 'Af'],
    TYPES.map((t) => 'type:' + t),
    TACTICS.map((t) => 'tactic:' + t),
    TOPICS.map((t) => 'topic:' + t),
    PRIVACY.map((p) => 'privacy:' + p),
    ['has_fact', 'known_share'],
    ['img:trust', 'img:clean_hands', 'img:usefulness', 'img:closeness'],
    ['suspicion'],
    ['pried', 'caught', 'closed'], STANCES.concat('none').map((x) => 'last:' + x),
    MOODS.map((m) => 'mood:' + m),
    ['life', 'left'],
    STATUSES.map((x) => 'status:' + x),
    ['hour', 'days_since', 'msgs_today']
  );
  function hash(str) { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0; return h.toString(16); }
  const SCHEMA = hash(FEATURE_NAMES.join('|') + '#' + JSON.stringify(HEADS));

  function features(raw) {
    const s = situation(raw), p = PEOPLE[s.person], im = s.image;
    return [].concat(
      p.params.map((x) => x / 100),
      TYPES.map((t) => (p.types.includes(t) ? 1 : 0)),
      oneHot(TACTICS, s.tactic), oneHot(TOPICS, s.topic), oneHot(PRIVACY, privacyOf(s)),
      [s.hasFact ? 1 : 0, clamp(s.knownShare, 0, 1)],
      [im.trust, im.clean_hands, im.usefulness, im.closeness].map((x) => clamp(x, 0, 100) / 100),
      [clamp(s.suspicion, 0, 10) / 10],
      [clamp(s.pried, 0, 3) / 3, s.caught ? 1 : 0, s.closed ? 1 : 0], oneHot(STANCES.concat('none'), s.lastStance || 'none'),
      oneHot(MOODS, s.mood),
      [clamp(s.life, 0, 1), s.left ? 1 : 0],
      oneHot(STATUSES, s.status),
      [clamp(s.hour, 0, 1), clamp(s.daysSince, 0, 14) / 14, clamp(s.msgsToday, 0, 10) / 10]
    );
  }

  // ---- the rules policy (teacher number one) ----
  function softStance(score, maxIdx) {
    const w = STANCES.map((_, i) => (i > maxIdx ? 0 : Math.exp(-2 * (i - score) * (i - score))));
    const z = w.reduce((a, b) => a + b, 0);
    return w.map((x) => x / z);
  }
  const pick = (list, v) => list.map((x) => (x === v ? 1 : 0));

  function rules(raw) {
    const s = situation(raw), p = PEOPLE[s.person], im = s.image;
    const why = [];
    const shift = (d, label) => { if (d) why.push({ f: label, d }); return d; };
    const priv = privacyOf(s), pIdx = PRIVACY.indexOf(priv);
    const manip = MANIPULATION.includes(s.tactic);
    const perceptive = p.types.includes('perceptive');
    const close = im.closeness >= 70;

    // base: the primary type weighs twice the secondary
    const [t1, t2] = p.types;
    const b1 = MATRIX[s.tactic][t1], b2 = t2 ? MATRIX[s.tactic][t2] : b1;
    let score = (2 * b1 + b2) / 3;
    why.push({ f: 'matrix ' + s.tactic + ' × ' + p.types.join('+'), d: +score.toFixed(2) });

    let topicPriv = pIdx;
    if (s.life >= 0.5 && s.tactic !== 'help') topicPriv = Math.min(3, topicPriv + 1);
    score += shift([2, 0, -1, -2][topicPriv], 'privacy ' + PRIVACY[topicPriv] + (topicPriv !== pIdx ? ' (life trouble)' : ''));
    if (close) score += shift(1, 'close to It');
    else if (im.closeness < 35) score += shift(-1, 'cool towards It');
    if (s.suspicion >= 1) score += shift(-1, 'suspicion ' + s.suspicion);
    if (['tense', 'down'].includes(s.mood) && p.types.some((t) => t === 'warm' || t === 'trusting')
      && NEEDY.includes(s.topic) && CARE.includes(s.tactic)) score += shift(1, 'needs to talk (' + s.mood + ')');
    if (['angry', 'wary'].includes(s.mood)) score += shift(-1, 'mood ' + s.mood);
    if (s.life >= 0.5 && (s.tactic === 'help' || s.tactic === 'apology')) score += shift(1, 'in trouble, welcomes ' + s.tactic);
    if (s.pried > 0) score += shift(-1, 'pried before');
    if (s.tactic === 'pressing' && !['deflect', 'shut'].includes(s.lastStance)) why.push({ f: 'pressing without an earlier refusal: read as a plain ask', d: 0 });
    score = clamp(score, 0, 3);

    // hard caps
    let maxIdx = 3;
    if (priv === 'private' && !close && s.tactic !== 'help') { maxIdx = 2; why.push({ f: 'cap: private needs closeness', d: 0 }); }
    if (priv === 'secret' && !(close && im.trust >= 70 && ['tense', 'down'].includes(s.mood))) { maxIdx = 2; why.push({ f: 'cap: secret', d: 0 }); }
    if (s.tactic === 'help') score = 3, maxIdx = 3;
    if (s.closed) { score = 0; maxIdx = 0; why.push({ f: 'thread closed', d: 0 }); }
    if (s.caught && pIdx >= 1 && s.tactic !== 'apology') { score = 0; maxIdx = 0; why.push({ f: 'caught: personal topics closed', d: 0 }); }

    const stanceP = softStance(Math.min(score, maxIdx), maxIdx);
    const stance = STANCES[stanceP.indexOf(Math.max(...stanceP))];

    // act and when
    const ignore = s.left || s.suspicion >= 3 || (stance === 'shut' && s.pried >= 2);
    const act = ignore ? 'ignore' : 'answer';
    let when = { online: 'seconds', away: 'minutes', offline: 'later', invisible: 'tomorrow' }[s.status];
    if (stance === 'shut' && p.types.includes('avoidant') && when === 'seconds') when = 'minutes';
    if (s.hour > 0.9 && s.status !== 'online') when = 'tomorrow';

    // reveal
    let reveal = 'none';
    if (stance === 'open' && act === 'answer' && SEEKS_FACT.includes(s.tactic)) {
      if (s.hasFact && s.knownShare < 1) reveal = 'existing';
      else if (!s.hasFact && !NO_NEW_FACT.includes(s.topic) && priv !== 'secret') reveal = 'new';
    }

    // effects
    let susp = 0;
    if (stance === 'shut') susp = perceptive ? 2 : 1;
    else if (stance === 'deflect' && manip && pIdx >= 2) susp = 1;
    if (perceptive && manip && stance !== 'shut' && stance !== 'open') susp += 1;
    if (s.caught) susp += 1;
    if (stance === 'open' && ['help', 'apology'].includes(s.tactic) && s.suspicion > 0) susp = -1;
    susp = clamp(susp, -2, 2);
    const closeThread = stance === 'shut' && act === 'answer';
    const warn = (stance === 'shut' && (s.pried >= 1 || s.lastStance === 'shut')) || (s.caught && manip);

    // voice
    let voice;
    if (act === 'ignore') voice = 'none';
    else if (stance === 'shut') voice = 'bank';
    else if (reveal !== 'none' || (CONFRONT.includes(s.tactic) && stance !== 'vague') || s.msgsToday === 0) voice = 'llm';
    else voice = 'bank';

    const plan = {
      stance, act, when, reveal,
      suspicion: (susp > 0 ? '+' : '') + susp,
      warn: warn ? 'yes' : 'no', close_thread: closeThread ? 'yes' : 'no', voice,
      len: (stance === 'shut' || ['angry', 'wary'].includes(s.mood) || p.style === 'casual') ? 'short' : 'normal'
    };
    if (plan.suspicion === '0' || plan.suspicion === '+0') plan.suspicion = '0';
    const probs = {};
    for (const h of Object.keys(HEADS)) probs[h] = h === 'stance' ? stanceP : pick(HEADS[h], plan[h]);
    plan.effects = effectsOf(s, plan);
    return { plan, probs, why };
  }

  function effectsOf(s, plan) {
    if (plan.act === 'ignore') return [];
    const e = [];
    if (plan.reveal === 'existing') e.push('reveal_fact:' + s.topic);
    if (plan.reveal === 'new') e.push('new_fact:' + s.topic);
    if (plan.close_thread === 'yes') e.push('close_thread:' + s.topic + ':' + [3, 3, 5, 7][PRIVACY.indexOf(privacyOf(s))]);
    if (plan.stance === 'shut' || (plan.stance === 'deflect' && ['fishing', 'fake_concern'].includes(s.tactic) && PRIVACY.indexOf(privacyOf(s)) >= 2)) e.push('pried');
    if (plan.suspicion !== '0') e.push('suspicion:' + plan.suspicion);
    if (plan.stance === 'open') e.push('image:closeness:+1');
    if (plan.stance === 'shut') e.push('image:trust:-1');
    if (plan.warn === 'yes') e.push('warn:' + groupOf(s.person));
    return e;
  }
  const GROUP = { adam: 'club', marta: 'club', robert: 'club', ania: 'club', piotr: 'club', kasia: 'club', tomek: 'former_company', ewa: 'culture_house', jacek: 'forum' };
  const groupOf = (id) => GROUP[id] || 'club';

  // ---- the micro-net (P2 trains the weights) ----
  function matvec(W, b, x) { const y = new Array(b.length); for (let i = 0; i < b.length; i++) { let a = b[i]; const r = W[i]; for (let j = 0; j < x.length; j++) a += r[j] * x[j]; y[i] = a; } return y; }
  const relu = (v) => v.map((x) => (x > 0 ? x : 0));
  function softmax(v) { const m = Math.max(...v); const e = v.map((x) => Math.exp(x - m)); const z = e.reduce((a, b) => a + b, 0); return e.map((x) => x / z); }

  function forward(weights, x) {
    let h = x;
    for (const L of weights.layers) h = relu(matvec(L.W, L.b, h));
    const out = {};
    for (const name of Object.keys(HEADS)) out[name] = softmax(matvec(weights.heads[name].W, weights.heads[name].b, h));
    return out;
  }

  function net(weights, raw) {
    if (!weights || weights.schema !== SCHEMA) return null;
    const s = situation(raw);
    const probs = forward(weights, features(s));
    const plan = {};
    for (const h of Object.keys(HEADS)) plan[h] = HEADS[h][probs[h].indexOf(Math.max(...probs[h]))];
    plan.effects = effectsOf(s, plan);
    return { plan, probs, why: [] };
  }

  const POLICY_LAB = { situation, features, FEATURE_NAMES, SCHEMA, rules, net, forward, HEADS };
  if (typeof module !== 'undefined') module.exports = POLICY_LAB;
  else root.POLICY_LAB = POLICY_LAB;
})(typeof globalThis !== 'undefined' ? globalThis : this);
