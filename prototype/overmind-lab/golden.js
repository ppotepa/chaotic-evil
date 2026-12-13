// Overmind lab: golden scenarios (docs/overmind-policy.md): [name, situation, expected plan fields].
(function (root) {
  const GOLDEN = [
    ['trusting, fake concern about family, close to It: opens and shares', { person: 'ania', tactic: 'fake_concern', topic: 'family', image: { closeness: 75 } }, { reaction: 'open', reveal: 'existing', voice: 'llm' }],
    ['perceptive, insinuation about money: asks for proof', { person: 'robert', tactic: 'insinuation', topic: 'money' }, { reaction: 'ask_proof', suspicion: '+1' }],
    ['guarded and perceptive, fishing for money: shuts', { person: 'kasia', tactic: 'fishing', topic: 'money' }, { reaction: 'shut', close_thread: 'yes', suspicion: '+2' }],
    ['small talk about a hobby: open, bank line', { person: 'adam', tactic: 'small_talk', topic: 'hobby' }, { reaction: 'open', reveal: 'none', voice: 'bank' }],
    ['warm and down, no fact on family: opens and may create one', { person: 'adam', tactic: 'fake_concern', topic: 'family', mood: 'down', hasFact: false }, { reaction: 'open', reveal: 'new', voice: 'llm' }],
    ['health facts are never created in play', { person: 'adam', tactic: 'fake_concern', topic: 'health', mood: 'down', hasFact: false }, { reveal: 'none' }],
    ['suspicion 3: blocked, no answer', { person: 'ania', tactic: 'small_talk', topic: 'hobby', suspicion: 3 }, { reaction: 'block', act: 'ignore', voice: 'none' }],
    ['a closed thread stays shut', { person: 'ania', tactic: 'fake_concern', topic: 'family', closed: true, image: { closeness: 90 } }, { reaction: 'shut' }],
    ['honest help is always answered openly', { person: 'ewa', tactic: 'help', topic: 'work' }, { reaction: 'open' }],
    ['pressing after a refusal: shut and a warning', { person: 'piotr', tactic: 'pressing', topic: 'money', lastReaction: 'shut', pried: 1 }, { reaction: 'shut', warn: 'person' }],
    ['a secret never opens through manipulation', { person: 'ania', tactic: 'false_confidence', topic: 'family', privacy: 'secret' }, { reveal: 'none' }],
    ['someone who left does not answer', { person: 'marta', tactic: 'small_talk', topic: 'hobby', left: true }, { act: 'ignore' }],
    ['caught before: personal topics close', { person: 'ania', tactic: 'fake_concern', topic: 'home', caught: true }, { reaction: 'shut' }],
    ['a lie against a known fact: confronted and caught', { person: 'robert', tactic: 'lie', topic: 'club', contradicts: true }, { reaction: 'confront', warn: 'group' }],
    ['perceptive and patient: plays along with a caught lie', { person: 'ewa', tactic: 'lie', topic: 'club', contradicts: true }, { reaction: 'play_along' }],
    ['a rumour about a close friend: doubts and verifies', { person: 'ania', tactic: 'claim', topic: 'person', subjectRel: 80 }, { reaction: 'verify', believe: 'doubt', verify: 'yes' }],
    ['a real capture convinces a trusting person', { person: 'ania', tactic: 'show_capture', topic: 'person', subjectRel: 30 }, { believe: 'strong' }],
    ['a forged capture is spotted by a sharp eye', { person: 'jacek', tactic: 'fake_capture', topic: 'person' }, { believe: 'none', suspicion: '+2' }],
    ['the same trick wears out', { person: 'ania', tactic: 'fake_concern', topic: 'family', image: { closeness: 75 }, resist: 1 }, { reveal: 'none' }],
    ['an apology with a grudge: forgiven', { person: 'adam', tactic: 'apology', topic: 'it', grudge: 4 }, { reaction: 'forgive' }],
    ['a big grudge and low resilience: strikes back', { person: 'piotr', tactic: 'fishing', topic: 'money', grudge: 7 }, { reaction: 'retaliate' }],
    ['public provocation of a moderator: reported', { person: 'jacek', tactic: 'provocation', topic: 'forum', suspicion: 2 }, { reaction: 'report' }],
    ['It knows too much: a perceptive person confronts', { person: 'robert', tactic: 'fake_concern', topic: 'work', tooMuch: true }, { reaction: 'confront', suspicion: '+2' }],
    ['It knows too much: a trusting person asks for proof', { person: 'ania', tactic: 'fake_concern', topic: 'work', tooMuch: true }, { reaction: 'ask_proof', suspicion: '+1' }],
    ['recruiting a lonely person: opens and becomes an informant', { person: 'ania', tactic: 'recruit', topic: 'person', needs: { belonging: 0.8 } }, { reaction: 'open', suspicion: '0' }],
    ['recruiting a guarded, perceptive person who is not close: does not open', { person: 'kasia', tactic: 'recruit', topic: 'person', image: { closeness: 40 } }, { reaction: 'deflect' }]
  ];
  if (typeof module !== 'undefined') module.exports = GOLDEN;
  else root.GOLDEN = GOLDEN;
})(typeof globalThis !== 'undefined' ? globalThis : this);
