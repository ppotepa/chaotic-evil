// Overmind lab: golden scenarios (docs/overmind-policy.md section 6): [name, situation, expected plan fields].
(function (root) {
  const GOLDEN = [
    ['trusting, fake concern about family, close to It: opens and shares', { person: 'ania', tactic: 'fake_concern', topic: 'family', image: { closeness: 75 } }, { stance: 'open', reveal: 'existing', voice: 'llm' }],
    ['perceptive, insinuation about money: shuts with suspicion', { person: 'robert', tactic: 'insinuation', topic: 'money' }, { stance: 'shut', suspicion: '+2', close_thread: 'yes' }],
    ['guarded, fishing for money: shuts', { person: 'kasia', tactic: 'fishing', topic: 'money' }, { stance: 'shut', close_thread: 'yes' }],
    ['small talk about a hobby: open, bank line', { person: 'adam', tactic: 'small_talk', topic: 'hobby' }, { stance: 'open', reveal: 'none', voice: 'bank' }],
    ['warm and down, no fact on family: opens and may create one', { person: 'adam', tactic: 'fake_concern', topic: 'family', mood: 'down', hasFact: false }, { stance: 'open', reveal: 'new', voice: 'llm' }],
    ['health facts are never created in play', { person: 'adam', tactic: 'fake_concern', topic: 'health', mood: 'down', hasFact: false }, { reveal: 'none' }],
    ['suspicion 3: invisible, no answer', { person: 'ania', tactic: 'small_talk', topic: 'hobby', suspicion: 3 }, { act: 'ignore', voice: 'none' }],
    ['a closed thread stays shut', { person: 'ania', tactic: 'fake_concern', topic: 'family', closed: true, image: { closeness: 90 } }, { stance: 'shut' }],
    ['honest help is always answered openly', { person: 'ewa', tactic: 'help', topic: 'work' }, { stance: 'open' }],
    ['pressing after a refusal: shut and a warning', { person: 'piotr', tactic: 'pressing', topic: 'money', lastStance: 'shut', pried: 1 }, { stance: 'shut', warn: 'yes' }],
    ['a secret never opens through manipulation', { person: 'ania', tactic: 'false_confidence', topic: 'family', privacy: 'secret' }, { reveal: 'none' }],
    ['someone who left does not answer', { person: 'marta', tactic: 'small_talk', topic: 'hobby', left: true }, { act: 'ignore' }],
    ['caught: personal topics close', { person: 'ania', tactic: 'fake_concern', topic: 'home', caught: true }, { stance: 'shut' }]
  ];
  if (typeof module !== 'undefined') module.exports = GOLDEN;
  else root.GOLDEN = GOLDEN;
})(typeof globalThis !== 'undefined' ? globalThis : this);
