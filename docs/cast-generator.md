# Cast generator

**Status:** design plus implementation in the standalone lab (`prototype/overmind-lab/cast.js`, tests in `tests/overmind-lab/cast.test.cjs`). Vocabulary ids are those of [world-vocabulary.md](world-vocabulary.md).

## 1. Purpose
Every new game is a new timeline with its own seed, and the town's people differ from timeline to timeline. A random cast makes the game non-linear: the same move meets other minds, other groups and other relations. The nine character sheets ([characters/README.md](characters/README.md)) are the **test cast**: authored canon for tests and tuning, not the shape of every game.

## 2. Seed and timelines
- `makeCast(seed, { n = 9 })` is deterministic: same seed (string or number), same cast. The seed is hashed into `mulberry32`.
- A cast that fails validation is retried with the derived seed `seed#1`, `seed#2`, ... (max 20). The cast keeps the original `seed` and lists leftover `problems` (empty for a valid cast).
- Result: `{ seed, people: { id: person }, relations: { 'a|b': { trust, closeness } }, groups: { groupId: [ids] } }`. Ids are `p_1`..`p_n`; relation keys put the smaller id first.

A person is the vocabulary `PEOPLE` entry (name, params F T I A R Af, types, style, group, standing, privacy per topic) plus `id`, `archetype`, `age` (18-70, never a minor), `role` (PL/EN), `mood`, `needs`, `goals`, `hasFact`.

## 3. Archetypes
Fourteen fictional small-town types for 2006 Poland. Each fixes parameter ranges, an optional habit type, register, group weights, a standing range, an age range, privacy shifts (the base is `personal`; `place`, `forum`, `it` start `public`), need bias, a goal pool and the topics it tends to have facts for.

| Id | EN role | Habit | Style | Main groups | Standing |
|---|---|---|---|---|---|
| `club_treasurer` | club treasurer | | proper | club | 1.2-1.8 |
| `unemployed_technician` | unemployed technician | | casual | former_company, club, lipowa | 0.6-1.1 |
| `forum_moderator` | shift-working forum moderator | avoidant | casual | forum | 1.4-1.9 |
| `student_photographer` | student photographer | | casual | club, lipowa | 0.6-1.0 |
| `parts_collector` | parts collector | avoidant | casual | club, forum, lipowa | 0.6-1.0 |
| `hall_coordinator` | hall coordinator | | proper | culture_house | 1.5-2.0 |
| `shopkeeper` | shopkeeper | | casual | lipowa | 1.0-1.6 |
| `young_teacher` | young teacher | | proper | culture_house, club | 0.9-1.5 |
| `retired_clerk` | retired clerk | | proper | lipowa, culture_house | 1.1-1.8 |
| `local_journalist` | local journalist-wannabe | | casual | forum, culture_house | 0.8-1.4 |
| `it_repairman` | IT repairman | | casual | forum, club | 1.1-1.8 |
| `returning_emigrant` | returning emigrant | avoidant | casual | lipowa, former_company | 0.7-1.3 |
| `single_parent_shop` | single parent with a shop job | avoidant | casual | lipowa | 0.6-1.1 |
| `ambitious_newcomer` | ambitious newcomer | | proper | club, culture_house | 0.7-1.3 |

Group draw: the cast picks 3-4 groups (the club weighs more), seats two people in each, then fills the rest from those groups; an archetype is drawn by its weight for the seat's group.

## 4. The type rule
`typesFromParams([F,T,I,A,R,Af], habit)` gives one or two of the five reaction types.

| Type | Condition |
|---|---|
| `perceptive` | A >= 78 |
| `guarded` | I >= 85, or (Af <= 50 and I >= 78) |
| `trusting` | T >= 70 and A < 75 |
| `warm` | Af >= 58 |
| `avoidant` | R <= 62 |

The matching types are ordered by the margin of the deciding parameter (ties keep the table order); the archetype habit, if absent, is appended; the list is capped at 2. If nothing matches and there is no habit: `warm` when Af >= 50, else `guarded`.

**Check against the nine** (primary type, no habit): 7 of 9 agree with `vocab.js`. Mismatches: Piotr (rule: warm from Af 58; sheet: avoidant, which is a habit, R 68) and Tomek (rule: guarded by fallback; sheet: avoidant + guarded, avoidant is a habit, R 79). Both are the known "avoidant by habit" cases of the sheets; the rule is not forced to match them.

## 5. Needs and goals
- `needs`: five values 0..1 (`money`, `recognition`, `belonging`, `calm`, `truth`): a random base 0.2-0.6 plus the archetype bias, clamped.
- `goals`: 1-3 distinct ids from `GOALS`, drawn from the archetype pool (sometimes with one wild card).
- `hasFact`: per topic, whether authored facts exist. `person` and `it` never (attitudes only); `health` is authored rarely (about 12%, or when the archetype lists it); archetype topics 92%, others 35%.
- `mood`: `calm` in 60% of cases, else any mood.

## 6. Relations
Symmetric, `trust` and `closeness` 0..100. Same-group pairs always have a relation, base 45-80; other pairs only 40% of the time, base 12-50. Trust leans a little on the pair's mean `T` parameter. Absent pair means strangers.

## 7. Validation
`validateCast(cast)` returns problems: someone has no relation above 40 (trust or closeness); all people share one primary type; no perceptive person; a group with fewer than 2 members; fewer than 2 people with standing >= 1.5. Tests check 200 seeds.

## 8. The test cast
`testCast()` returns the nine of `vocab.js` in the full shape: needs, goals and `hasFact` follow the sheets roughly; relations map the pair table of [characters/README.md](characters/README.md) (trust: deep 85, solid 70, fair 55, cautious 35, low 20; closeness: close 80, friendly 62, acquainted 45, distant 20). Ids stay `adam`..`jacek`. It is not run through the group-size check (Tomek, Ewa and Jacek are alone in their groups by the sheets).

## 9. Assumptions
- Archetype ranges, group weights and name pool are proposals for owner review; names are first names only.
- Relation numbers are heuristics; the nine use the table's words mapped to numbers.
- Needs, goals and `hasFact` of the nine are rough readings of the sheets.
- Everyone is fictional; no minors, no sexual or identity facts (see [tactics.md](tactics.md#7-boundaries)).
