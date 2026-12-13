# The town simulation

`prototype/overmind-lab/town.js` (browser: `TOWN`) lets the cast live on between It's moves. It uses `vocab.js`, `rules.js` and `cast.js`, has no other dependencies, and is deterministic: every random draw comes from `mulberry32(seed|day|hour|ids)`.

## What it simulates

- Each person from the cast gets a mind: image of It (trust, clean_hands, usefulness, closeness; start 50/50/50/30), suspicion 0-10, grudge 0-10, resist per tactic family 0..1, pried per topic, closed per topic (until a day), caughtIt, left, last reaction.
- Beliefs `{holder, claim, strength, origin, via, since, evidence}` and claims `{id: about:text, about, text, truth: true|false|half, origin}`.
- Talk between close people: gossip, comparing notes, a town truth, decay, and leaving town.
- It's true state and It's biased picture of itself, and a reckoning that sets them side by side.

## API

| Call | Result |
|---|---|
| `createTown(cast, seed)` | state: `people`, `beliefs`, `claims`, `day`, `hour`, `log`, `warns`, `history` |
| `itMove(town, {to, tactic, topic, claim?, about?, truth?, evidence?, public?})` | `{plan, why}` from `RULES.rules`, effects applied |
| `hourTick(town)` | pairs talk, notes are compared, gossip passes; hour + 1 |
| `dayTick(town)` | decay, resist decay, town truth, leaving; day + 1; history row |
| `itState(town)` | `{control{id}, reputation, influence, mask, exposure, attention}` (true) |
| `itPicture(town)` | the same as It believes it, plus `ego` |
| `reckoning(town)` | rows: id, trueControl, pictured, believes (claims from It), caught, warnedBy, warned |
| `simulate(cast, seed, strategy, days)` | per day: moves at hour 10, 24 hour ticks, day tick |
| `strategies.smear(target)`, `strategies.charm()` | `(town, day) -> moves` |
| `giveBelief`, `leave`, `claimId`, `controlOf`, `N` | helpers and the number table |

## Rules and numbers

- **Move to situation.** image, suspicion, grudge, `resist[family]`, `pried[topic]`, `closed` (until day > now), hour/24, days since the last move, messages today. `contradicts` is true when the person knows the truth (the claim is about them, or about someone at closeness >= 80, and the claim is not true) or holds a belief on the same subject with different text. `heardFromOthers` counts other believers with closeness >= 50 (max 3). `subjectRel` is the closeness to the subject (100 for self, 0 without a relation).
- **Effects.** `believe` creates a belief (origin and via `it`, strength by level: doubt 0.3, some 0.6, strong 0.9); suspicion and grudge as given; `pried`; `close_thread` closes the topic for the given days; `resist` +0.2 for the family; image changes count 3 points per unit; `caught` sets caughtIt (the rules add grudge +2); `warn:group` gives each other group member suspicion +1, `warn:<closest person>` the closest person; `verify` asks a friend of the subject, a false claim loses 0.3 strength (removed under 0.1), a true one gains 0.2.
- **Talk.** Every hour from 8 to 22, each pair with closeness >= 50 talks with chance 0.07. They compare notes first, then each side passes one belief of strength >= 0.6 to the other (new belief, strength x (0.6 + 0.4 x trust/100), origin kept, via = teller). Nobody is told a claim that contradicts what they know.
- **Comparing notes.** Both hold claims with origin `it` on the same subject with different text, or one holds a false claim from It and the other knows the truth: both get caughtIt, suspicion +3, grudge +3, their groups get suspicion +1 (logged as warns), and the beliefs lose 70 percent of their strength.
- **Day.** Beliefs under 0.6 lose 0.03 (dropped under 0.1). Resist falls 0.1 per 30 days. A claim held at >= 0.6 by >= 3 people, one with standing >= 1.5, becomes town truth; every person without a contrary belief and without knowledge of the truth gets it at 0.5 (via `town`); town truth beliefs do not decay. Leaving: pressure = grudge/10 + 0.5 (image trust <= 20) + 0.15 per strong smear about them + 0.3 (suspicion >= 5); at >= 1.2 the person leaves with chance 0.05 per day.
- **True control.** 0 for people who left or caught It. Otherwise the best of: strength of a belief that came from It directly (origin `it`, via `it`, strength >= 0.6), and 0.8 x closeness/100 when the image closeness >= 70. Reputation = sum of standing x control over people still in town. Influence = sum of control. Mask = share of people with suspicion < 2. Exposure = people who caught It + total suspicion/10. Attention = mean suspicion/10.
- **It's picture.** Built only from what It saw: answers, reactions and open reactions. A claim answered with open, vague, play_along or forgive counts as believed (0.9); closeness is estimated as 30 + 3 x opens; hostile reactions (confront, block, report, retaliate, warn) zero the person. It never sees gossip or comparing notes. Everything is multiplied by 1 + ego, ego drawn once per town in 0.15 to 0.30.
- **Strategies.** `smear(target)`: day 1 a false claim "took the club money" to the two people with the highest trust parameter (evidence hearsay); day 2 fake concern to the target; day 3 a forged capture of the claim to the third. `charm()`: every person gets help and small talk daily, a hooked compliment every third day.

## Scenario tests (`tests/overmind-lab/town.test.cjs`)

1. Same seed, same reckoning and log.
2. Two contradicting lies to marta and ania are caught within 3 days.
3. Three holders (one with standing >= 1.5) make a town truth that reaches the others, but not the subject.
4. The same trick four times on one person: the fourth reaction is less open and resist is at least 0.4.
5. Charm on the nine: reputation and influence above zero and growing.
6. After the smear, It's picture of control is higher than the truth (three seeds, two targets).
7. A person who left town no longer counts in reputation.

## Assumptions

- The test cast's group and standing values come straight from the nine; a generated cast works the same.
- The 3-point image step and the 0.7 loss at comparing notes are lab choices, not tuned to data.
- Strategies repeat the same trick on a person; the rules answer with `ignore` for a person who has shut off, so resist grows slower than 0.2 per attempt then.
- The picture is overestimated mainly because It cannot see what the town does without It, and because ego inflates what it sees.
