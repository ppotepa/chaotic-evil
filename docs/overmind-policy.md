# Overmind policy and the micro-model

The Overmind decides; it never writes prose. This document specifies the decision interface, the rules implementation, the micro neural model that will replace or blend with it, its training, and the prototype that tests it before it enters the game. Ids come from [world-vocabulary.md](world-vocabulary.md); the place in the architecture is [overmind-architecture.md](overmind-architecture.md#2-the-overmind-contract).

## 1. Interface

```
POLICY.decide(state, event) -> plan
```

The global is `POLICY`, because `OVERMIND` is already the legacy topic-relay table in `overmind.js`.

**Events**

| Kind | When | Subject |
|---|---|---|
| `message` | It wrote to a person (chat or mail) | that person |
| `pair` | hour tick, for each pair of people who can reach each other (online or same place) | the pair |
| `self` | day tick, for each person | that person: write to It, post, change status description |

**Plan**: the fields in world-vocabulary.md (`act`, `when`, `stance`, `reveal`, `effects`, `voice`, `len`), plus:
- `probs`: the probability of every option, per head;
- `why`: the top features behind the choice, for the dev panel.

Two implementations share the interface: `rules` and `net`. A setting chooses `rules`, `net` or `compare`. In `compare` the game follows the rules and records what the net would have done.

**The engine validates every plan.** It clamps effects to its limits, refuses a `reveal` of a fact the person does not have, and refuses `new_fact` on topics the boundaries forbid. A plan never bypasses the engine.

## 2. Features
One fixed-order vector of numbers in 0..1, built from the graph. The order and meaning are versioned: a **feature schema hash** is stored with the weights. If the hash does not match, the net is not used and the rules decide.

| Group | Features | Count |
|---|---|---|
| person | F, T, I, A, R, Af (÷100) | 6 |
| reaction types | one bit per type in the person's sheet (trusting, guarded, perceptive, avoidant, warm), so the net generalises to new characters | 5 |
| tactic | one-hot over the 15 tactic ids | 15 |
| topic | one-hot over the 14 topic ids | 14 |
| topic privacy for this person | one-hot over public, personal, private, secret | 4 |
| facts | has any fact on the topic; share of those facts It already knows | 2 |
| image of It | trust, clean_hands, usefulness, closeness (÷100) | 4 |
| suspicion | suspicion of It (÷10) | 1 |
| history with It | pried count (cap 3, ÷3), caught lying (0/1), thread on this topic closed (0/1), last stance on this topic (one-hot, 4 + none) | 8 |
| mood | one-hot over the 7 moods | 7 |
| life | worst stage among the life domains touched by the topic (÷ final stage); has the person left (0/1) | 2 |
| presence | status one-hot (online, away, offline, invisible) | 4 |
| time | hour of the evening (÷ evening length); days since last contact with It (cap 14, ÷14); messages from It today (cap 10, ÷10) | 3 |
| **total** | | **75** |

`pair` and `self` events use the same vector with the tactic set to none and the topic taken from the strongest open thread. They also add the relation between the two people.

## 3. Network

**Size.** A small multilayer perceptron, 75 → 64 → 64 (ReLU) → heads, 10,714 weights. Stored as JSON with 4 decimals, that is under 100 KB.

**Heads** (softmax each):

| Head | Options | Count |
|---|---|---|
| stance | open, vague, deflect, shut | 4 |
| act | answer, ignore | 2 |
| when | now, seconds, minutes, later, tomorrow | 5 |
| reveal | none, existing, new | 3 |
| suspicion | −2, −1, 0, +1, +2 | 5 |
| warn | no, yes | 2 |
| close_thread | no, yes | 2 |
| voice | llm, bank, none | 3 |

**Inference.** Plain JavaScript (matrix times vector), deterministic, under a millisecond. It loads from a `<script>` (`prototype/js/overmind-weights.js`), so it works from `file://`.

**From probabilities to a plan**

| Heads | Choice | Why |
|---|---|---|
| stance, when | **sampled** with the timeline's seeded random (seed + day + minute + person + message index) | this gives each timeline its own course, while one timeline replays exactly |
| act, reveal, suspicion, warn, close_thread | **argmax** | consequential, so the most likely option |
| voice | argmax, then the daily model budget | when the budget is spent, `llm` becomes `bank` |

## 4. The rules implementation (teacher number one)
The rules are the reference and the first teacher.

- **Stance.**
  1. Start from the default stance of the tactic for the person's reaction type (the matrix in [tactics.md](tactics.md)).
  2. Shift towards closed for: topic privacy, low image, high suspicion, an earlier pry, a closed thread, a bad mood, a bad life situation.
  3. Shift towards open for: high closeness, a good mood, `small_talk`, `help`.
- **Reveal:**
  - `existing` when the stance is open and a fact on the topic is personal or public;
  - `new` when the stance is open and no fact exists on an allowed topic;
  - otherwise `none`.
- **Effects:**
  - `pried` and a closed thread after `shut`;
  - suspicion +1 for a manipulation tactic recognised by a `perceptive` person;
  - `warn` after a second `shut` on the same topic.
- **When and act.** From presence (status, notice time) and the stance: a shut door may answer late or not at all.
- **Voice:**
  - `bank` for small talk and for a shut stance;
  - `llm` for an open stance, a new fact, a confrontation, or the first message of the day;
  - `none` when `act` is `ignore`.

The rules live in `prototype/js/overmind-policy.js`. They are pure functions with headless tests.

## 5. Training

All training runs in Node with no dependencies (`tools/overmind/train.mjs`): a hand-written Adam optimiser, cross-entropy per head, and early stopping on a validation split.

| Source | How | Weight |
|---|---|---|
| **Rules** | a situation generator samples feature vectors over the whole space (every person, tactic, topic, privacy and history combination, with noise) and labels them with the rules | the base |
| **LLM teacher** | the `teach` task labels recorded situations ("how would Kasia react?") with `LABEL` lines | corrections where the rules are crude |
| **Play** | outcomes from the dataset (the thread was closed, the person warned others, It was caught) | later |

Run outputs go to `ruin/data/overmind/`, which is git-ignored. The **chosen weights** are small and reproducible from a seed, so they are committed together with the training report.

## 6. Evaluation (before the net decides anything)
- **Agreement with the rules**, per head and per reaction type, with confusion matrices.
- **Golden scenarios.** A fixed list such as "Ania, fake concern, family, close to It → open" and "Robert, insinuation, money → shut or deflect". The net must match them exactly.
- **No collapse.** The stance distribution over the generated situations must keep its entropy above a threshold, so the net does not slide into "everyone deflects".
- **Calibration.** Predicted probabilities against observed frequencies.
- **Explainability.** For one decision, gradient × input names the features that pushed the choice. The dev panel shows them.

## 7. Safety
- The net only outputs choices among fixed options; it has no text output.
- The content boundaries are enforced by the engine, not learned by the net.
- If the weights fail to load or the feature schema hash does not match, the rules decide.
- Within a timeline everything is deterministic; tests snapshot plans for fixed seeds.

## 8. The prototype (next)

A **lab page** first, separate from the game, then the game itself:

| Step | Content | Done when |
|---|---|---|
| **status** | P0–P2 built as a standalone lab (see below) | |
| **P0** | `prototype/overmind-lab.html`: pick a person, a tactic, a topic, set relation and history with sliders, see the **rules plan** and the **net plan** side by side, with probabilities and `why`. Loads the same `world-vocabulary` data, `overmind-policy.js` and `overmind-weights.js` as the game. Runs from `file://`. | you can try any combination by hand |
| **P1** | features and the rules policy as pure functions; tests for every golden scenario | `npm test` green |
| **P2** | situation generator and trainer in Node; first weights; training report (agreement, entropy, calibration) | the net matches the golden scenarios and agrees with the rules on most cases |
| **P3** | the net in the browser; the `rules` / `net` / `compare` switch; dev panel tab with both plans | `compare` runs during play without changing it |
| **P4** | the plan drives the chat: stance, reveal, effects, voice (`@PLAN` in WCL v1) | a browser scenario: prying twice closes the thread, an open answer can create a fact |

P0–P2 do not touch the game. P3 only observes. Only P4 changes how people answer.

### The lab (built 2026-12-13)
Standalone: it does not load the game, so working on the policy reads only these files.

| File | Content |
|---|---|
| `prototype/overmind-lab/vocab.js` | ids, the default matrix, the nine people (params, reaction types, topic privacy from the sheets) |
| `prototype/overmind-lab/policy.js` | `situation`, `features` (75), `SCHEMA`, `rules` (plan, probabilities, why), `net` (forward pass) |
| `prototype/overmind-lab/golden.js` | the golden scenarios |
| `prototype/overmind-lab/index.html` | the lab page: situation form, rules plan and net plan side by side, the person × tactic matrix, golden scenarios |
| `prototype/overmind-lab/weights.js`, `report.json` | trained weights (about 80 KB) and the training report |
| `tools/overmind/train.mjs` | `npm run overmind:train`: generator, Adam, early stopping, learning-rate halving, golden copies (about 1% of the data) |
| `tests/overmind-lab/policy.test.cjs` | golden scenarios, the matrix, features, and the net on the golden scenarios |

First training (seed 1, 120,000 situations, about 100 s): agreement with the rules on the validation set is stance 0.91, act 1.00, when 0.99, reveal 0.99, suspicion 0.97, warn 0.99, close_thread 0.98, voice 0.96. Golden scenarios: 13/13. Stance entropy 1.7 bits. Over the uniformly sampled space, 54% of the answers are shut, because most tactics are manipulation; ordinary play will be more open.

## Assumptions
- The 75 features and 8 heads are a first cut; the schema hash makes changing them safe.
- 64-unit hidden layers are enough to imitate the rules. If agreement stays low, widen them before adding data.
