// Overmind lab: the rules policy, teacher number one (docs/overmind-policy.md, docs/tactics.md).
// rules(situation) -> { plan, probs, why }. Pure; deterministic.
(function (root) {
  const node = typeof module !== 'undefined';
  const V = node ? require('./vocab.js') : root.VOCAB;
  const F = node ? require('./features.js') : root.FEATURES;
  const { TACTIC, PRIVACY, STANCES, HEADS, BELIEFS } = V;
  const { situation, personOf, privacyOf, standingOf, tacticProbs, dimsOf, top, manipulation, baseOpenness, clamp } = F;

  const SEEKS_FACT = ['fake_concern', 'fishing', 'false_confidence', 'victim_play', 'help', 'presumption', 'pretext', 'bluff', 'cross_check', 'pressing'];
  const NEEDY = ['family', 'health', 'love', 'work'];
  const CARE = ['fake_concern', 'victim_play', 'guilt_trip', 'help', 'small_talk', 'monopolizing', 'love_bombing'];
  const NO_NEW_FACT = ['health', 'person', 'it'];
  const CLOSED = ['shut', 'boundary', 'confront', 'warn', 'block', 'report', 'retaliate'];
  const ASSERTS = ['state', 'lie', 'bluff'];
  const CAPTURES = ['show_capture', 'fake_capture'];

  function softStance(score, maxIdx) {
    const w = STANCES.map((_, i) => (i > maxIdx ? 0 : Math.exp(-2 * (i - score) * (i - score))));
    const z = w.reduce((a, b) => a + b, 0);
    return w.map((x) => x / z);
  }
  const pick = (list, v) => list.map((x) => (x === v ? 1 : 0));

  // How far the person believes what the move asserts (claims, lies, bluffs, captures).
  function belief(s, p, d, why) {
    const tp = tacticProbs(s);
    const capture = Object.keys(tp).some((t) => CAPTURES.includes(t)) || s.evidence === 'capture' || s.evidence === 'forged';
    // only moves that claim something about the world: lies and bluffs, claims about a third person or a group,
    // smears and cover stories; asking or confiding (learn family to the addressee) is not checked for belief
    const famLies = Object.keys(tp).some((t) => TACTIC[t] && TACTIC[t].family === 'lies');
    const aboutOthers = d.target.third + d.target.group > 0.5 || ['smear', 'divide', 'cover'].includes(top(d.goal));
    const asserts = capture || tp.insinuation || famLies || (ASSERTS.includes(top(d.method)) && aboutOthers);
    if (!asserts) return { level: 'none', b: 0, applies: false, caught: false };
    const [, T, , A] = p.params;
    const forged = s.evidence === 'forged' || tp.fake_capture > 0.5;
    const falseish = d.truth.false + d.truth.bluff + 0.5 * d.truth.half;
    if (s.contradicts && falseish > 0.4) { why.push({ f: 'contradicts what they know: caught', d: 0 }); return { level: 'none', b: 0, applies: true, caught: true }; }
    if (forged && A >= 80) { why.push({ f: 'spots the forged capture (A ' + A + ')', d: 0 }); return { level: 'none', b: 0, applies: true, caught: true }; }
    const ev = { none: 0, hearsay: 0.05, witness: 0.15, capture: 0.3, forged: 0.3 }[s.evidence] + (capture && s.evidence === 'none' ? 0.3 : 0);
    let b = 0.35 + 0.3 * (T / 100) + ev + 0.1 * clamp(s.heardFromOthers, 0, 3)
      - 0.3 * (s.subjectRel / 100) - 0.2 * falseish * Math.max(0, (A - 50) / 50)
      + 0.2 * (s.image.trust - 50) / 50 - 0.08 * s.suspicion - 0.3 * s.resist;
    b = clamp(b, 0, 1);
    const level = b < 0.2 ? 'none' : b < 0.45 ? 'doubt' : b < 0.7 ? 'some' : 'strong';
    why.push({ f: 'belief ' + b.toFixed(2) + ' → ' + level, d: 0 });
    return { level, b, applies: true, caught: false };
  }

  function rules(raw) {
    const s = situation(raw), p = personOf(s), im = s.image, d = dimsOf(s), tp = tacticProbs(s);
    const why = [];
    const shift = (x, label) => { if (x) why.push({ f: label, d: +x.toFixed(2) }); return x; };
    const priv = privacyOf(s), pIdx = PRIVACY.indexOf(priv);
    const manipP = manipulation(s), manip = manipP >= 0.5;
    const perceptive = p.types.includes('perceptive');
    const close = im.closeness >= 70;
    const main = Object.keys(tp).reduce((a, b) => (tp[b] > (tp[a] || 0) ? b : a), Object.keys(tp)[0] || null);
    const method = top(d.method), goal = top(d.goal);
    const isHelp = main === 'help' || main === 'gift', isApology = main === 'apology';
    const [Fp, , I, A, R] = p.params;

    // 1. openness
    // asking an ordinary person to watch a third person is fishing about that person
    const askWatchCold = main === 'ask_watch' && !s.informant;
    let score = askWatchCold ? baseOpenness(Object.assign({}, s, { tactic: 'fishing', tacticProbs: null })) : baseOpenness(s);
    why.push({ f: 'base ' + (main || method) + ' × ' + p.types.join('+'), d: +score.toFixed(2) });
    let topicPriv = pIdx;
    if (s.life >= 0.5 && !isHelp) topicPriv = Math.min(3, topicPriv + 1);
    score += shift([2, 0, -1, -2][topicPriv], 'privacy ' + PRIVACY[topicPriv] + (topicPriv !== pIdx ? ' (life trouble)' : ''));
    if (close) score += shift(1, 'close to It');
    else if (im.closeness < 35) score += shift(-1, 'cool towards It');
    if (s.suspicion >= 1) score += shift(-1, 'suspicion ' + s.suspicion);
    if (['tense', 'down'].includes(s.mood) && p.types.some((t) => t === 'warm' || t === 'trusting')
      && NEEDY.includes(s.topic) && CARE.includes(main)) score += shift(1, 'needs to talk (' + s.mood + ')');
    if (['angry', 'wary'].includes(s.mood)) score += shift(-1, 'mood ' + s.mood);
    if (s.life >= 0.5 && (isHelp || isApology)) score += shift(1, 'in trouble, welcomes it');
    if (s.pried > 0) score += shift(-1, 'pried before');
    if (s.resist > 0) score += shift(-2 * s.resist, 'used to this trick');
    if (s.grudge >= 3 && !isApology) score += shift(-1, 'grudge ' + s.grudge);
    if (method === 'favor' && s.needs.money >= 0.6) score += shift(1, 'needs money');
    if (method === 'flatter' && s.needs.recognition >= 0.6) score += shift(1, 'needs recognition');
    if (method === 'emote' && s.needs.belonging >= 0.6) score += shift(0.5, 'needs to belong');
    if (s.goalTouched) score += shift(0.5, 'touches their goal');
    if (s.tooMuch) score += shift(-1.5, 'It knows too much');
    if (d.visibility.public > 0.5 && goal !== 'bond' && goal !== 'none') score += shift(-0.5, 'in public');
    score = clamp(score, 0, 3);

    // 2. caps
    let maxIdx = 3;
    if (priv === 'private' && !close && !isHelp) { maxIdx = 2; why.push({ f: 'cap: private needs closeness', d: 0 }); }
    if (priv === 'secret' && !(close && im.trust >= 70 && ['tense', 'down'].includes(s.mood))) { maxIdx = 2; why.push({ f: 'cap: secret', d: 0 }); }
    if (isHelp && !s.closed && !s.caught && s.grudge < 6) score = 3, maxIdx = 3;
    if (s.closed) { score = 0; maxIdx = 0; why.push({ f: 'thread closed', d: 0 }); }
    if (s.caught && pIdx >= 1 && !isApology) { score = 0; maxIdx = 0; why.push({ f: 'caught before: personal topics closed', d: 0 }); }
    const stanceP = softStance(Math.min(score, maxIdx), maxIdx);
    const stance = STANCES[stanceP.indexOf(Math.max(...stanceP))];

    // 3. belief and lie catching
    const bel = belief(s, p, d, why);
    const caughtNow = bel.caught;

    // 4. reaction
    const recognised = manip && (perceptive || caughtNow || s.suspicion >= 2);
    let reaction = stance;
    if (caughtNow) reaction = perceptive && R >= 75 && s.grudge < 5 ? 'play_along' : 'confront';
    else if (s.closed || (s.caught && pIdx >= 1 && !isApology)) reaction = 'shut';
    else if (isApology && s.grudge >= 2 && Fp >= 70) reaction = 'forgive';
    else if (bel.applies && bel.level === 'doubt' && s.subjectRel >= 60) reaction = 'verify';
    else if (bel.applies && (bel.level === 'doubt' || bel.level === 'none') && perceptive && s.evidence === 'none') reaction = 'ask_proof';
    else if (recognised && d.visibility.public > 0.5 && standingOf(s) >= 1.5 && (stance === 'shut' || stance === 'deflect')) reaction = 'report';
    else if (stance === 'shut') {
      if (s.grudge >= 6 && R <= 70) reaction = 'retaliate';
      else if (recognised && s.suspicion >= 2) reaction = 'warn';
      else if (p.style === 'proper' && !recognised && s.suspicion < 1) reaction = 'boundary';
    }
    if (s.tooMuch && !caughtNow && !s.closed && !(s.caught && pIdx >= 1 && !isApology)) reaction = perceptive ? 'confront' : 'ask_proof';
    const needsHelp = s.needs.belonging >= 0.6 || s.needs.money >= 0.6 || close;
    if ((main === 'recruit' ? needsHelp : main === 'ask_watch' && s.informant) && !s.tooMuch && !caughtNow && !s.closed && !(s.caught && pIdx >= 1) && s.suspicion < 2
      && !['angry', 'wary'].includes(s.mood) && !CLOSED.includes(reaction)) reaction = 'open';
    if (reaction !== stance) why.push({ f: 'reaction: ' + reaction, d: 0 });

    // 5. act and when
    const block = s.suspicion >= 3 && !s.left;
    const ignore = s.left || block || (CLOSED.includes(reaction) && reaction !== 'confront' && s.pried >= 2);
    if (block) reaction = 'block';
    const act = ignore ? 'ignore' : 'answer';
    let when = { online: 'seconds', away: 'minutes', offline: 'later', invisible: 'tomorrow' }[s.status];
    if (reaction === 'shut' && p.types.includes('avoidant') && when === 'seconds') when = 'minutes';
    if (s.hour > 0.9 && s.status !== 'online') when = 'tomorrow';

    // 6. reveal
    let reveal = 'none';
    if (reaction === 'open' && act === 'answer' && SEEKS_FACT.includes(main)) {
      if (s.hasFact && s.knownShare < 1) reveal = 'existing';
      else if (!s.hasFact && !NO_NEW_FACT.includes(s.topic) && priv !== 'secret') reveal = 'new';
    }

    // 7. effects
    let susp = 0;
    if (['shut', 'confront', 'warn', 'report', 'retaliate'].includes(reaction)) susp = perceptive ? 2 : 1;
    else if (reaction === 'deflect' && manip && pIdx >= 2) susp = 1;
    else if (reaction === 'ask_proof' || reaction === 'play_along') susp = 1;
    if (perceptive && manip && ['deflect', 'vague', 'verify'].includes(reaction)) susp += 1;
    if (caughtNow || s.caught) susp += 1;
    if (['open', 'forgive'].includes(reaction) && (isHelp || isApology) && s.suspicion > 0) susp = -1;
    if (reaction === 'boundary') susp = 0;
    if (s.tooMuch && act === 'answer') susp = Math.max(susp, perceptive ? 2 : 1);
    susp = clamp(susp, -2, 2);
    const closeThread = act === 'answer' && ['shut', 'boundary', 'confront'].includes(reaction);
    let warn = 'none';
    if (reaction === 'warn' || caughtNow || (reaction === 'shut' && (s.pried >= 1 || CLOSED.includes(s.lastReaction))) || (s.caught && manip))
      warn = standingOf(s) >= 1.3 || caughtNow ? 'group' : 'person';
    if (act === 'ignore' && !block) warn = 'none';
    const verify = reaction === 'verify' ? 'yes' : 'no';

    // 8. voice
    let voice;
    if (act === 'ignore') voice = 'none';
    else if (['shut', 'boundary', 'block'].includes(reaction)) voice = 'bank';
    else if (reveal !== 'none' || ['confront', 'verify', 'ask_proof', 'play_along', 'retaliate', 'forgive', 'report', 'warn'].includes(reaction) || s.msgsToday === 0) voice = 'llm';
    else voice = 'bank';

    const plan = {
      reaction, believe: bel.level, act, when, reveal,
      suspicion: susp > 0 ? '+' + susp : String(susp), close_thread: closeThread ? 'yes' : 'no', warn, verify, voice,
      len: (CLOSED.includes(reaction) || ['angry', 'wary'].includes(s.mood) || p.style === 'casual') ? 'short' : 'normal',
      stance, caught: caughtNow,
      informant: main === 'recruit' && reaction === 'open' && act === 'answer' ? 'yes' : 'no'
    };
    const probs = {};
    for (const h of Object.keys(HEADS)) {
      if (h === 'reaction') probs[h] = HEADS.reaction.map((r) => (STANCES.includes(reaction) ? (STANCES.includes(r) ? stanceP[STANCES.indexOf(r)] : 0) : (r === reaction ? 1 : 0)));
      else probs[h] = pick(HEADS[h], plan[h]);
    }
    plan.effects = effectsOf(s, plan, main);
    if (main === 'ask_watch' && s.informant && plan.reaction === 'open' && plan.act === 'answer') plan.effects.push('watch');
    return { plan, probs, why };
  }

  function effectsOf(s, plan, main) {
    if (plan.act === 'ignore' && plan.reaction !== 'block') return [];
    const e = [], priv = PRIVACY.indexOf(privacyOf(s));
    if (plan.reveal === 'existing') e.push('reveal_fact:' + s.topic);
    if (plan.reveal === 'new') e.push('new_fact:' + s.topic);
    if (plan.believe !== 'none') e.push('believe:' + s.topic + ':' + plan.believe);
    if (plan.caught) e.push('caught');
    if (plan.close_thread === 'yes') e.push('close_thread:' + s.topic + ':' + [3, 3, 5, 7][priv]);
    if (['shut', 'confront'].includes(plan.reaction) || (plan.reaction === 'deflect' && ['fishing', 'fake_concern', 'pressing'].includes(main) && priv >= 2)) e.push('pried');
    if (plan.suspicion !== '0') e.push('suspicion:' + plan.suspicion);
    if (['open', 'forgive'].includes(plan.reaction)) e.push('image:closeness:+1');
    if (['shut', 'confront', 'retaliate'].includes(plan.reaction)) e.push('image:trust:-1');
    if (plan.reaction === 'forgive') e.push('grudge:-2');
    if (['confront', 'retaliate'].includes(plan.reaction) || plan.caught) e.push('grudge:+2');
    if (plan.verify === 'yes') e.push('verify:<friend of the subject>');
    if (plan.warn !== 'none') e.push('warn:' + (plan.warn === 'group' ? (personOf(s).group || 'club') : '<closest person>'));
    if (plan.informant === 'yes') e.push('informant');
    if (s.tooMuch) e.push('grudge:+1', 'creepy');
    if (main && TACTIC[main] && TACTIC[main].family !== 'sincere') e.push('resist:' + TACTIC[main].family);
    return e;
  }

  const RULES = { rules };
  if (node) module.exports = RULES;
  else root.RULES = RULES;
})(typeof globalThis !== 'undefined' ? globalThis : this);
