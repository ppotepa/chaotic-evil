/* WCL, the tables: ids, domains, task and op lists, limits, reason codes and the small regular expressions the parts share. The shared kit WCL_KIT is made here; every part adds its members to it and game/wcl/wcl.js assembles the public WCL. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WCL_KIT = factory();
})(this, function () {
  'use strict';
  const K = {};

const VERSION = 0;
const NPC_IDS = ['adam', 'marta', 'robert', 'ania', 'piotr', 'kasia', 'tomek', 'ewa', 'jacek'];
const DOMAIN_FINAL = { work: 4, money: 4, home: 4, friends: 4, club: 3, institutions: 3, digital: 4, street: 3 };
const DOMAINS = Object.keys(DOMAIN_FINAL);
const DIMENSIONS = ['trust', 'clean_hands', 'usefulness', 'closeness'];
const TASKS = ['reply', 'classify', 'director', 'memory'];
const OPS = ['SAY', 'CLAIM', 'SPREAD', 'LIFE', 'SUSPECT', 'IMG', 'EXPOSE', 'MEM', 'POST', 'MAIL', 'AGREE', 'GIVE', 'PROMISE', 'END', 'BOAST', 'NONE'];
// Which ops each task may produce (docs/overmind-llm.md call table). Unset task: all ops.
  const TASK_OPS = {
    reply: ['SAY', 'LIFE', 'SUSPECT', 'IMG', 'EXPOSE', 'MEM', 'AGREE', 'GIVE', 'PROMISE', 'END'],
    classify: ['CLAIM', 'BOAST', 'NONE'],
    director: ['SAY', 'SPREAD', 'LIFE', 'POST', 'MAIL', 'SUSPECT', 'IMG'],
    memory: ['MEM']
  };
const LIM = {
    say: 220, mem: 240, boast: 40, boastClaim: 80, boastsPerLine: 2, outcome: 120, promiseDays: 7, postTitle: 80, postBody: 280, mailSubject: 80, mailBody: 400, frame: 220,
    perDay: { LIFE: 2, SUSPECT: 1, POST: 2, MAIL: 2, IMG: 10 },
    minSpreadConf: 30, minAwareness: 60, maxOps: 40,
    maxInput: 100000, maxLines: 1000, maxLine: 2000,
    // encode: total input budget (= WCL_MAX_CHARS of ruin/lib/wcl-endpoints.mjs, tested), @WHO line, @OPEN why, the
    // @LAST lines never dropped by the budget, and the shortest normalised line the repeat check compares.
    budget: 12000, who: 210, why: 90, keepLast: 2, repeatMin: 8,
    // a SAY over LIM.say is cut at its last sentence end that keeps at least this many characters
    sayCutMin: 40
  };
// The engine's plan for a reply (@PLAN, docs/dialogue-review.md 3.1). Outcome ops are gated by it.
  const STANCES = ['open', 'vague', 'deflect', 'shut'];
const CONCEDES = ['none', 'part', 'yes'];
const EXITS = ['none', 'soon', 'now'];
const END_REASONS = ['busy', 'bored', 'offended', 'tired', 'done'];
const GIVE_KINDS = ['fact', 'file'];
// Over budget, encode drops whole lines, least important first: kinds in this order; within a kind the last line
  // first, except @LAST, which loses its oldest lines and keeps the newest LIM.keepLast. Never dropped:
  // @WCL @D @TASK @NPC @LIFE @IMG @MEM @OPEN @GAP @PLAN @TOWN. @IGNORED goes after @BEL and @CAP and before @LAST; @CAP before @NEWS and @LEGEND; @PEOPLE goes after @CAP and before @BEL.
  const DROP_ORDER = ['@NEWS', '@LEGEND', '@THREAD', '@BEL2', '@KNOWS', '@CAP', '@PEOPLE', '@BEL', '@IGNORED', '@LAST', '@CHAN', '@NOW', '@WHO'];
// The legend (docs/game-model.md 8.3a): the slots of It's past a BOAST fills, its sizes, and a listener's take in @LEGEND.
  const BOAST_SLOTS = ['employer', 'city', 'role', 'money', 'famous_contact', 'project', 'adventure'];
const BOAST_SIZES = ['small', 'big', 'absurd', 'humble'];
const LEGEND_TAKES = ['impressed', 'doubtful', 'laughs'];
// A boast is never about health, identity, crimes or sexual matters (folded text).
  const BOAST_BANNED = /chor|lekarz|szpital|lekow|terapi|zdrow|religi|gej|orientac|narodow|ukradl|krad|wlam|przemyt|dilowal|narkot|zabil|pobil|wiezien|seks|\bsex|kochank|uwiodl|health|doctor|hospital|therap|religio|\bgay\b|stole|steal|smuggl|drug|prison|jail|killed|beat up|lover|slept with/;
const ENERGY = ['low', 'mid', 'high'];
const CHANNELS = ['chat', 'mail'];
const REASONS = [
    'unknown_op', 'op_not_allowed', 'too_many_ops', 'unknown_id', 'bad_attr', 'too_long', 'control_chars',
    'markup_or_url', 'wrong_lang', 'unknown_name', 'excluded_content', 'claims_proof', 'wrong_addressee',
    'unknown_predicate', 'holder_lacks_belief', 'low_confidence', 'not_adjacent', 'hop_limit', 'no_such_capture',
    'capture_mismatch', 'capture_not_manipulated', 'cannot_reach_original', 'domain_mismatch', 'weight_too_low',
    'no_supporting_belief', 'stage_skip', 'stage_not_increase', 'stage_beyond_final', 'reversed_domain',
    'daily_limit', 'delta_range', 'awareness_too_low', 'no_open_thread', 'repeated_line', 'not_in_plan',
    // parser errors, surfaced as rejections by validate
    'unterminated_string', 'bad_token', 'duplicate_attr', 'line_too_long', 'input_too_large', 'too_many_lines'
  ];
const ID_RE = /^[a-z][a-z0-9_.]*$/;
const KIND_RE = /^(?:@[A-Z][A-Z0-9]*|[A-Z]{2,}[A-Z0-9]*)$/;
// "I think" is prose, "OK" is an (unknown) op
  const ATTR_KEY_RE = /^[a-z_][a-z0-9_]*$/;
const isWs = (ch) => ch === ' ' || ch === '\t';

  Object.assign(K, { VERSION, NPC_IDS, DOMAIN_FINAL, DOMAINS, DIMENSIONS, TASKS, OPS, TASK_OPS, LIM, STANCES, CONCEDES, EXITS, END_REASONS, GIVE_KINDS, DROP_ORDER, BOAST_SLOTS, BOAST_SIZES, LEGEND_TAKES, BOAST_BANNED, ENERGY, CHANNELS, REASONS, ID_RE, KIND_RE, isWs });
  return K;
});
