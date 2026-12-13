# Overmind policy and the micro-model

The Overmind decides; it never writes prose. This document describes the decision of one person facing one move: the situation, the features, the rules, the micro neural model, training and evaluation, and the lab where all of it runs.

Related documents:
- the place of the Overmind in the whole: [overmind-architecture.md](overmind-architecture.md);
- the full scope: [overmind-expansion.md](overmind-expansion.md);
- ids: [world-vocabulary.md](world-vocabulary.md);
- tactics and reactions: [tactics.md](tactics.md);
- casts: [cast-generator.md](cast-generator.md);
- the town around the decisions: [town-simulation.md](town-simulation.md).

## 1. Interface
```
POLICY_LAB.rules(situation)            -> { plan, probs, why }
POLICY_LAB.net(weights, situation)     -> { plan, probs } | null
POLICY_LAB.decide(situation, mode, w)  // mode: rules | net | compare
```

- **`net` returns `null`** when the weights are missing or were trained on another feature schema; the rules then decide.
- **In `compare` mode** the game follows the rules and records what the net would have done.
- **The engine validates every plan.** It clamps effects, refuses to reveal a fact the person does not have, and refuses a new fact on a topic the boundaries forbid.

## 2. The situation
One person receives one move. The `person` is an id of the test cast or a full person from a generated cast ([cast-generator.md](cast-generator.md)): params, reaction types, style, privacy per topic, needs, standing, group.

| Group | Fields |
|---|---|
| move | `tactic`, or `tacticProbs` (the classifier's distribution); `dims` to give dimensions directly; `topic`; `privacy` (overrides the sheet) |
| knowledge | `hasFact`, `knownShare` (share It already knows), `contradicts` (the person knows something that contradicts the move), `evidence` (`none`, `hearsay`, `witness`, `capture`, `forged`), `heardFromOthers` (0–3), `subjectRel` (relation to the person the move is about) |
| relation to It | `image` {trust, clean_hands, usefulness, closeness}, `suspicion` 0–10, `grudge` 0–10 |
| history | `pried`, `caught`, `closed`, `lastReaction`, `resist` (habituation to this tactic family, 0..1) |
| mind | `needs`, `goalTouched`, `mood`, `life` (trouble in a life domain), `left` |
| presence and time | `status`, `hour`, `daysSince`, `msgsToday` |

## 3. Features
There are **121 numbers in 0..1** in a fixed order. The schema hash covers the feature names and the heads. Weights with another hash are not used.

| Group | Count |
|---|---|
| person: F T I A R Af, five reaction-type bits, style | 12 |
| move: tactic family mix (8), goal (8), method (11), target (3), truth (4), visibility (3), tone (4) | 41 |
| derived: base openness, probability of manipulation | 2 |
| topic (14), privacy (4) | 18 |
| knowledge: has fact, known share, contradicts, evidence (5), heard from others, subject relation | 10 |
| image (4), suspicion | 5 |
| history: pried, caught, closed, last reaction as openness bucket (5) | 8 |
| grudge, resist, needs (5), goal touched, standing | 9 |
| mood (7), life, left, status (4), hour, days since, messages today | 16 |

There is no person id. The net learns rules about kinds of people, so it works for casts it has never seen.

## 4. The rules (teacher number one)
1. **Base openness (0..3).**
   - Each tactic's base comes from the matrix in [tactics.md](tactics.md) for the first fifteen tactics, and otherwise from the method × reaction-type table plus a shift for the goal.
   - The primary type weighs twice the secondary.
   - A move given as a distribution averages the bases of its tactics.
2. **Shifts:**
   - topic privacy: public +2, personal 0, private −1, secret −2; trouble in life raises the privacy one level;
   - closeness to It: ±1;
   - suspicion: −1;
   - mood: needing to talk +1, irritated −1;
   - earlier prying: −1;
   - habituation: −2 × resist;
   - grudge of 3 or more: −1;
   - needs matched by the method: money with favour +1, recognition with flattery +1, belonging with emotion +0.5;
   - the move touches a goal: +0.5;
   - a hostile move in public: −0.5.
3. **Caps:**
   - a private topic cannot open without closeness;
   - a secret opens only for a close, trusting person in need;
   - honest help always opens;
   - a closed thread, or an earlier catch on a personal topic, gives openness 0.
4. **Belief.** It applies to moves that assert something: claims, lies, bluffs, insinuations, captures.
   - **Caught at once:** a falsehood that contradicts what the person knows, or a forged capture shown to someone with A ≥ 80.
   - **Otherwise belief rises with:** trust, evidence, what others already said, trust in It.
   - **It falls with:** closeness to the subject, awareness against falsehoods, suspicion, habituation.
   - **Levels:** none, doubt, some, strong.
5. **The reaction**, from the first rule that matches:

   | Condition | Reaction |
   |---|---|
   | caught now: perceptive, resilient and without a big grudge | `play_along` |
   | caught now: otherwise | `confront` |
   | the thread is closed, or It was caught before on a personal topic | `shut` |
   | an apology meets a grudge and enough faith | `forgive` |
   | doubt about someone the person likes | `verify` |
   | doubt or disbelief, perceptive, no evidence | `ask_proof` |
   | a recognised manipulation in public, and the person has standing ≥ 1.5 | `report` |
   | when shut: a grudge of 6 or more and low resilience | `retaliate` |
   | when shut: recognised manipulation and suspicion of 2 or more | `warn` |
   | when shut: a polite person, nothing recognised | `boundary` |
   | otherwise | the openness stance |

   Suspicion of 3 or more blocks It (`block`, no answer).
6. **The other heads:**
   - `when`: from presence;
   - `reveal`: existing or new fact on an open answer to a fact-seeking move; never a new health fact;
   - `suspicion`: −2..+2;
   - `close_thread`;
   - `warn`: none, person or group;
   - `verify`;
   - `voice`: `none` when ignoring, `bank` for closed answers, `llm` for revealing, confronting and other answers that carry meaning.
7. **Effects** are listed in the plan with the ids of the vocabulary: `believe`, `caught`, `grudge`, `resist`, `verify`, `warn` and the rest.

The rules are in `prototype/overmind-lab/rules.js`; every branch is covered by a golden scenario.

## 5. The micro-net
- **Shape.** A multilayer perceptron, 121 → 96 → 96 (ReLU) → 10 softmax heads: reaction 14, believe 4, act 2, when 5, reveal 3, suspicion 5, close_thread 2, warn 3, verify 2, voice 3.
- **Inference.** Plain JavaScript, deterministic, under a millisecond. It loads from `weights.js` through a `<script>`, so it works from `file://`.
- **From probabilities to a plan.** In the game, `reaction` and `when` are sampled with the timeline's seeded random (seed, day, minute, person, message index), so each timeline goes its own way and one timeline replays exactly. The other heads take the most probable option. The lab shows the most probable option everywhere.

## 6. Training
`npm run overmind:train` runs `tools/overmind/train.mjs` in Node, with no dependencies and a seed.

- **People:**
  - **training:** 300 generated casts, plus the nine at 15%;
  - **validation:** 60 casts the training never saw.
- **Moves:** every tactic; one in five is a mix of two tactics, as the classifier would give.
- **Situations:** the other fields are drawn across their whole range.
- **Labels:** the rules' probabilities.
- **Golden copies:** the golden scenarios are added as about 1% of the data.
- **Optimiser:** Adam, cross-entropy per head, the learning rate halves when validation stops improving, early stop after 5 bad epochs.
- **Outputs:**
  - `prototype/overmind-lab/weights.js` and `report.json`, committed;
  - a copy of the report in `ruin/data/overmind/`, which is ignored.

Later teachers: the language model labels situations (`teach`, `LABEL`), and play outcomes come from the dataset.

## 7. Evaluation
- **Agreement with the rules per head,** on unseen casts and on the nine separately. A gap between the two means the net memorised the nine.
- **Golden scenarios:** the net must match them on reaction and act.
- **Reaction entropy:** the net must not collapse into a single reaction.
- **The town scenarios** ([town-simulation.md](town-simulation.md)): lies are caught by comparing notes, town truth forms, tricks wear out, reputation grows with control.

**Current result** (seed 1, 200,000 situations, 96 × 96, 25,195 weights, about 6 minutes):

| Head | Unseen casts | The nine |
|---|---|---|
| reaction | 0.88 | 0.90 |
| believe | 0.97 | — |
| act, when, reveal, verify | 0.99 | — |
| warn | 0.97 | — |
| close_thread | 0.96 | — |
| suspicion, voice | 0.95 | — |

- Golden scenarios: 22/22.
- Reaction entropy: 3.2 bits.
- The small gap between unseen casts and the nine shows that the net learned rules about kinds of people.

## 8. Safety
- The net outputs choices among fixed options; it has no text.
- The content boundaries are enforced by the engine, not learned.
- If the weights fail to load or the schema does not match, the rules decide.
- Within a timeline everything is deterministic.

## 9. The lab
`prototype/overmind-lab/` is standalone: it does not load the game, so work on the Overmind reads only these files.

| File | Content |
|---|---|
| `vocab.js` | ids, tactics with dimensions, reactions, base tables, the test cast |
| `cast.js` | cast generator and the test cast in full shape |
| `features.js` | the situation, move dimensions, base openness, the 121 features, the schema hash |
| `rules.js` | the rules |
| `net.js` | the forward pass |
| `policy.js` | one entry point: rules, net, compare |
| `town.js` | the town: beliefs, gossip, comparing notes, town truth, It's state and picture, reckoning |
| `golden.js` | the golden scenarios |
| `index.html` | the lab page |
| `weights.js`, `report.json` | the trained net and its report |

Tests are in `tests/overmind-lab/`.

## 10. Into the game
1. **The game observes.** The game builds situations from its world, runs `compare`, and the dev panel shows both plans. Play does not change.
2. **The plan drives the chat:** reaction, belief, reveal, effects and voice; `@PLAN` in WCL.
3. **The town runs in the game ticks:** beliefs with origin, gossip, comparing notes, town truth. The scripted topic relay in `overmind.js` and the rumour ladder are removed.
4. **The board, the diary and the reckoning** show It's picture and the truth.
