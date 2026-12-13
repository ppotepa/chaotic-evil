// Overmind lab: the vocabulary (docs/world-vocabulary.md) and the test cast (docs/characters/*.md).
// Standalone: the game is not loaded.
(function (root) {
  // ---- moves of It ----
  const DIMS = {
    goal: ['learn', 'bond', 'hook', 'divide', 'smear', 'provoke', 'cover', 'none'],
    method: ['ask', 'state', 'lie', 'bluff', 'flatter', 'press', 'emote', 'favor', 'mock', 'silence', 'act'],
    target: ['addressee', 'third', 'group'],
    truth: ['true', 'half', 'false', 'bluff'],
    visibility: ['private', 'public', 'anon'],
    tone: ['plain', 'joke', 'irony', 'sarcasm']
  };
  // id: family, goal, method, target, truth[, visibility]
  const T = `
fishing learn learn ask addressee true
fake_concern learn learn emote addressee false
false_confidence learn learn state addressee half
presumption learn learn bluff addressee bluff
pretext learn learn lie addressee false
cross_check learn learn ask third true
pressing learn learn press addressee true
insinuation divide smear ask third false
lie lies hook lie addressee false
bluff lies learn bluff addressee bluff
half_truth lies smear state third half
exaggeration lies smear state third half
false_promise lies hook lie addressee false
denial lies cover lie addressee false
rewriting lies hook lie addressee false
incitement divide divide press third half
triangulation divide divide state third false
claim divide smear state third false
leak divide smear state third true
provocation divide provoke mock addressee true public
discrediting divide divide state third false
sock_puppet divide smear state third false anon
guilt_trip emotion hook emote addressee half
victim_play emotion hook emote addressee false
hooked_compliment emotion hook flatter addressee half
love_bombing emotion bond flatter addressee false
cold_shoulder emotion hook silence addressee true
mockery emotion provoke mock addressee true
intimidation emotion cover press addressee true
con play hook lie addressee false
setup play provoke act third false
bait play provoke act third true
fake_help play hook favor addressee false
favor_debt play hook favor addressee true
fake_mediation play divide act group false
isolating control hook state group false
exclusion control divide act addressee true
monopolizing control hook emote addressee true
recruit control hook favor addressee true
ask_watch control learn ask third true
blame_shift cover cover lie third false
alibi cover cover lie addressee false
timing cover cover act addressee true
delete cover cover act group true public
show_capture cover smear act third true
fake_capture cover smear act third false
small_talk sincere none ask addressee true
help sincere bond favor addressee true
apology sincere bond emote addressee true
joke sincere bond mock addressee true
agreement sincere bond state addressee true
keep_secret sincere bond silence addressee true
defend sincere bond state third true
gift sincere bond favor addressee true
silence sincere none silence addressee true`;
  const TACTIC = {};
  for (const line of T.trim().split('\n')) {
    const [id, family, goal, method, target, truth, visibility] = line.trim().split(/\s+/);
    TACTIC[id] = { family, goal, method, target, truth, visibility: visibility || 'private', tone: 'plain' };
  }
  const TACTICS = Object.keys(TACTIC);
  const FAMILIES = [...new Set(TACTICS.map((t) => TACTIC[t].family))];
  const isManipulation = (dims) => dims.truth !== 'true' || (dims.family && dims.family !== 'sincere');

  const TOPICS = ['family', 'home', 'work', 'money', 'health', 'love', 'hobby', 'past', 'plans',
    'place', 'person', 'it', 'club', 'forum'];
  const PRIVACY = ['public', 'personal', 'private', 'secret'];
  const TYPES = ['trusting', 'guarded', 'perceptive', 'avoidant', 'warm'];
  const MOODS = ['calm', 'tense', 'down', 'wary', 'warm', 'angry', 'puzzled'];
  const STATUSES = ['online', 'away', 'offline', 'invisible'];

  // ---- reactions ----
  const REACTIONS = ['open', 'vague', 'deflect', 'shut', 'boundary', 'ask_proof', 'verify', 'confront',
    'warn', 'block', 'report', 'play_along', 'forgive', 'retaliate'];
  const OPENNESS = { open: 3, vague: 2, deflect: 1, shut: 0, boundary: 0, ask_proof: 1, verify: 1, confront: 0,
    warn: 0, block: 0, report: 0, play_along: 2, forgive: 3, retaliate: 0 };
  const STANCES = ['shut', 'deflect', 'vague', 'open']; // the openness scale, index = openness
  const BELIEFS = ['none', 'doubt', 'some', 'strong'];
  const BELIEF_STRENGTH = { none: 0, doubt: 0.3, some: 0.6, strong: 0.9 };

  // ---- minds ----
  const NEEDS = ['money', 'recognition', 'belonging', 'calm', 'truth'];
  const GOALS = ['find_work', 'keep_club', 'win_argument', 'move_away', 'make_up', 'find_source', 'protect', 'get_ahead'];
  const AGENDA = ['write_it', 'write_other', 'post', 'gossip', 'confront', 'ask_help', 'organise', 'withdraw', 'seek', 'leave_town', 'watch'];

  // ---- base openness (docs/tactics.md): explicit rows for the first fifteen tactics,
  // otherwise method by type plus a goal shift. Letters: O 3, V 2, D 1, S 0; types in TYPES order.
  const L = { O: 3, V: 2, D: 1, S: 0 };
  const row = (s) => Object.fromEntries(TYPES.map((ty, i) => [ty, L[s[i]]]));
  const MATRIX = Object.fromEntries(Object.entries({
    fake_concern: 'ODDVO', fishing: 'VSSDD', triangulation: 'ODDVD', false_confidence: 'OVDVO',
    hooked_compliment: 'ODDVV', guilt_trip: 'ODDVO', rewriting: 'ODSVV', insinuation: 'VSDDD',
    victim_play: 'OVDVO', pressing: 'VSSDD', small_talk: 'OVVOO', help: 'OOOOO',
    apology: 'OVVOO', claim: 'ODDVV', show_capture: 'OVDVV'
  }).map(([k, v]) => [k, row(v)]));
  const METHOD_BASE = Object.fromEntries(Object.entries({
    ask: 'OVVVO', state: 'OVDVV', lie: 'OVDVV', bluff: 'VDSDV', flatter: 'OVDVO', press: 'VSSDD',
    emote: 'ODDVO', favor: 'OVVOO', mock: 'DSDDD', silence: 'VVVVV', act: 'OVDVV'
  }).map(([k, v]) => [k, row(v)]));
  const GOAL_SHIFT = { none: 0.5, bond: 0.5, learn: 0, hook: 0, cover: 0, divide: -0.3, smear: -0.3, provoke: -0.7 };

  // ---- the test cast: the nine sheets. Topic privacy in TOPICS order: u public, p personal, r private, s secret.
  const P = { u: 'public', p: 'personal', r: 'private', s: 'secret' };
  const priv = (s) => Object.fromEntries(TOPICS.map((t, i) => [t, P[s[i]]]));
  const PEOPLE = {
    adam:   { name: 'Marek',  params: [76, 66, 79, 63, 67, 65], types: ['warm', 'guarded'],         style: 'casual', group: 'club', standing: 1,   privacy: priv('pprrprurpuppuu') },
    marta:  { name: 'Marta',  params: [82, 72, 84, 76, 71, 55], types: ['warm', 'perceptive'],      style: 'proper', group: 'club', standing: 1.8, privacy: priv('ppupprurpurpuu') },
    robert: { name: 'Robert', params: [50, 48, 80, 83, 74, 45], types: ['perceptive'],              style: 'casual', group: 'club', standing: 1.3, privacy: priv('rpprprurpurpuu') },
    ania:   { name: 'Ania',   params: [86, 78, 81, 66, 64, 61], types: ['trusting', 'warm'],        style: 'casual', group: 'club', standing: 0.8, privacy: priv('rpurpruppuppuu') },
    piotr:  { name: 'Piotr',  params: [67, 60, 74, 61, 68, 58], types: ['avoidant'],                style: 'casual', group: 'club', standing: 0.8, privacy: priv('ppprprupuuppuu') },
    kasia:  { name: 'Kasia',  params: [72, 63, 88, 77, 73, 53], types: ['guarded', 'perceptive'],   style: 'proper', group: 'club', standing: 1.5, privacy: priv('rrprrrprpurrpu') },
    tomek:  { name: 'Tomek',  params: [58, 48, 71, 72, 79, 49], types: ['avoidant', 'guarded'],     style: 'casual', group: 'former_company', standing: 0.8, privacy: priv('pprrprurrurppu') },
    ewa:    { name: 'Ewa',    params: [81, 70, 91, 85, 80, 47], types: ['perceptive', 'guarded'],   style: 'proper', group: 'culture_house', standing: 1.6, privacy: priv('rruprrprpurrpp') },
    jacek:  { name: 'Jacek',  params: [64, 57, 79, 80, 75, 51], types: ['perceptive', 'avoidant'],  style: 'casual', group: 'forum', standing: 1.7, privacy: priv('ppppprurpurppu') }
  };

  // ---- plan heads (docs/overmind-policy.md) ----
  const HEADS = {
    reaction: REACTIONS,
    believe: BELIEFS,
    act: ['answer', 'ignore'],
    when: ['now', 'seconds', 'minutes', 'later', 'tomorrow'],
    reveal: ['none', 'existing', 'new'],
    suspicion: ['-2', '-1', '0', '+1', '+2'],
    close_thread: ['no', 'yes'],
    warn: ['none', 'person', 'group'],
    verify: ['no', 'yes'],
    voice: ['llm', 'bank', 'none']
  };

  const VOCAB = { DIMS, TACTIC, TACTICS, FAMILIES, isManipulation, TOPICS, PRIVACY, TYPES, MOODS, STATUSES,
    REACTIONS, OPENNESS, STANCES, BELIEFS, BELIEF_STRENGTH, NEEDS, GOALS, AGENDA,
    MATRIX, METHOD_BASE, GOAL_SHIFT, PEOPLE, HEADS };
  if (typeof module !== 'undefined') module.exports = VOCAB;
  else root.VOCAB = VOCAB;
})(typeof globalThis !== 'undefined' ? globalThis : this);
