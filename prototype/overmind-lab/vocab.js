// Overmind lab: the vocabulary and the people, copied from docs/world-vocabulary.md,
// docs/tactics.md (section 3) and docs/characters/*.md. Standalone: the game is not loaded.
(function (root) {
  const TACTICS = ['fake_concern', 'fishing', 'triangulation', 'false_confidence', 'hooked_compliment',
    'guilt_trip', 'rewriting', 'insinuation', 'victim_play', 'pressing',
    'small_talk', 'help', 'apology', 'claim', 'show_capture'];
  const MANIPULATION = TACTICS.slice(0, 10);
  const TOPICS = ['family', 'home', 'work', 'money', 'health', 'love', 'hobby', 'past', 'plans',
    'place', 'person', 'it', 'club', 'forum'];
  const PRIVACY = ['public', 'personal', 'private', 'secret'];
  const STANCES = ['shut', 'deflect', 'vague', 'open']; // index = openness
  const TYPES = ['trusting', 'guarded', 'perceptive', 'avoidant', 'warm'];
  const MOODS = ['calm', 'tense', 'down', 'wary', 'warm', 'angry', 'puzzled'];
  const STATUSES = ['online', 'away', 'offline', 'invisible'];

  // Default stance by reaction type, personal topic, neutral relation (tactics.md section 3).
  const M = { O: 3, V: 2, D: 1, S: 0 };
  const MATRIX_ROWS = {
    fake_concern: 'ODDVO', fishing: 'VSSDD', triangulation: 'ODDVD', false_confidence: 'OVDVO',
    hooked_compliment: 'ODDVV', guilt_trip: 'ODDVO', rewriting: 'ODSVV', insinuation: 'VSDDD',
    victim_play: 'OVDVO', pressing: 'VSSDD', small_talk: 'OVVOO', help: 'OOOOO',
    apology: 'OVVOO', claim: 'ODDVV', show_capture: 'OVDVV'
  };
  const MATRIX = {};
  for (const t of TACTICS) {
    MATRIX[t] = {};
    TYPES.forEach((ty, i) => { MATRIX[t][ty] = M[MATRIX_ROWS[t][i]]; });
  }

  // Topic privacy per person, in TOPICS order: u public, p personal, r private, s secret.
  const P = { u: 'public', p: 'personal', r: 'private', s: 'secret' };
  const priv = (s) => Object.fromEntries(TOPICS.map((t, i) => [t, P[s[i]]]));
  //                          fa ho wo mo he lo hb pa pl pc pe it cl fo
  const PEOPLE = {
    adam:   { name: 'Marek',  params: [76, 66, 79, 63, 67, 65], types: ['warm', 'guarded'],       style: 'casual', privacy: priv('pprrprurpuppuu') },
    marta:  { name: 'Marta',  params: [82, 72, 84, 76, 71, 55], types: ['warm', 'perceptive'],    style: 'proper', privacy: priv('ppupprurpurpuu') },
    robert: { name: 'Robert', params: [50, 48, 80, 83, 74, 45], types: ['perceptive'],            style: 'casual', privacy: priv('rpprprurpurpuu') },
    ania:   { name: 'Ania',   params: [86, 78, 81, 66, 64, 61], types: ['trusting', 'warm'],      style: 'casual', privacy: priv('rpurpruppuppuu') },
    piotr:  { name: 'Piotr',  params: [67, 60, 74, 61, 68, 58], types: ['avoidant'],              style: 'casual', privacy: priv('ppprprupuuppuu') },
    kasia:  { name: 'Kasia',  params: [72, 63, 88, 77, 73, 53], types: ['guarded', 'perceptive'], style: 'proper', privacy: priv('rrprrrprpurrpu') },
    tomek:  { name: 'Tomek',  params: [58, 48, 71, 72, 79, 49], types: ['avoidant', 'guarded'],   style: 'casual', privacy: priv('pprrprurrurppu') },
    ewa:    { name: 'Ewa',    params: [81, 70, 91, 85, 80, 47], types: ['perceptive', 'guarded'], style: 'proper', privacy: priv('rruprrprpurrpp') },
    jacek:  { name: 'Jacek',  params: [64, 57, 79, 80, 75, 51], types: ['perceptive', 'avoidant'], style: 'casual', privacy: priv('ppppprurpurppu') }
  };

  // Plan heads (docs/overmind-policy.md section 3).
  const HEADS = {
    stance: STANCES,
    act: ['answer', 'ignore'],
    when: ['now', 'seconds', 'minutes', 'later', 'tomorrow'],
    reveal: ['none', 'existing', 'new'],
    suspicion: ['-2', '-1', '0', '+1', '+2'],
    warn: ['no', 'yes'],
    close_thread: ['no', 'yes'],
    voice: ['llm', 'bank', 'none']
  };

  const VOCAB = { TACTICS, MANIPULATION, TOPICS, PRIVACY, STANCES, TYPES, MOODS, STATUSES, MATRIX, PEOPLE, HEADS };
  if (typeof module !== 'undefined') module.exports = VOCAB;
  else root.VOCAB = VOCAB;
})(typeof globalThis !== 'undefined' ? globalThis : this);
