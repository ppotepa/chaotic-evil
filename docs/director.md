# The director and the agenda

`prototype/overmind-lab/director.js` (browser: `DIRECTOR`) adds two things on top of the town simulation (`town.js`, see `town-simulation.md`): people who act on their own initiative (overmind-expansion 6.3), and a director that moves the world to keep It under pressure (12.4). It uses `vocab.js`, `cast.js` and `town.js` through their public API and does not change them. It is deterministic: every draw comes from `mulberry32(seed|dir|day|...ids)`.

## API

| Call | Result |
|---|---|
| `agenda(town, personId, day)` | one act `{act, person, day, target?, claim?, goal?, group?}`, chosen by rules, with a seeded draw among the rules that fire |
| `applyAgenda(town, personId, act, day)` | changes the town through its API, appends `{type:'agenda', ...}` to `town.directorLog`, returns the entry |
| `EVENTS` | the pool: `{id, kind, cooldown, when(town, stats) -> weight, apply(town, rnd) -> details}` |
| `stats(town)` | pressure numbers (below) |
| `directorEvent(town)` | draws at most one event for the day and applies it |
| `runTurn(cast, seed, days, strategy)` | a whole turn; returns the town with `directorLog`, `series`, `dir` |
| `summary(town)` | `{ending, reputation:{true, picture}, influence, exposure, present, events, left, held, knowers}` |

`runTurn` works on a copy of the cast, so one cast can be reused. Each day: the strategy's moves at hour 10, 24 hour ticks (`town.hourTick`), the agenda of everyone present, one director event (often none), `town.dayTick`, then the daily drift. `town.series` holds `{day, trueRep, pictureRep, exposure, present}` per day. `town.dir` keeps the director's state (event cooldowns, the event list, rivals, base needs).

## Agenda

A high need is an unmet need (belonging 0.7 means lonely). The rules put candidate acts with weights into a list; `withdraw` is always there, heavier for tense, angry, wary and avoidant people. The draw is seeded by day and person.

| Rule | Act | Effect (`applyAgenda`) |
|---|---|---|
| truth need >= 0.5 and a belief from It in doubt (strength < 0.6, or the person knows better) | `confront` if they hold contrary knowledge, otherwise `seek` | confront: suspicion of It +1, grudge +1, the belief loses half, a suspicious person warns their closest friend. seek: a false claim loses 0.2 and suspicion +1, a true one gains 0.15. Truth need falls. |
| grudge >= 3 and suspicion >= 3 | `confront` | without contrary knowledge it only vents: grudge -1 |
| goal `find_source` and a friend (closeness >= 40) | `gossip` (compare notes) | `town.compareNotes` (a caught pair may follow), then one belief each way as in the town's gossip, closeness +1 |
| holds a belief of strength >= 0.6 and a friend | `gossip` (pass on) | the same pass, without the comparison |
| belonging need >= 0.5 | `write_other`, `organise` | write_other: closeness +1, trust +1. organise: every related pair in the group closeness +2, trust +1 (more talk, more chances to compare notes) |
| recognition need >= 0.5 | `post` | a few people hear it; with grudge >= 3 and suspicion >= 2 they get suspicion +1; recognition need falls |
| money need >= 0.55 or calm need >= 0.65, and a friend | `ask_help` | closeness +1, trust +2; a person with a grudge passes a suspicion +1 to the friend |
| image trust of It >= 55, grudge <= 2, a need >= 0.4 | `write_it` | image closeness +2 (capped at 50), image trust +1, a note in `town.inbox` |
| every goal | `seek` | by goal: money need down, a trust step with the member of the group or the least trusted friend (`make_up`), a small trust loss (`win_argument`), calm |
| grudge >= 8 and a smear about them held by someone at >= 0.6 | `leave_town` (weight 0.1) | `town.leave` with chance 0.5, only if more than 3 people are present |
| otherwise | `withdraw` | a non-calm mood returns to calm with chance 0.2 |

Every day, needs and moods drift back towards where the person started (0.02 per day, mood 0.15 chance), so acts spend a need and the world refills it. Nobody leaves unless a grudge towards It built up.

## Pressure

`stats(town)` reads `town.history` and `itState`:

- `growth7` = true reputation now minus 7 days ago; `rate` = `growth7 / (7 x total standing present)`.
- `fast` = `clamp(rate / 0.12, 0, 1)`.
- `share` = `clamp(reputation / (0.9 x total standing), 0, 1)`: how much of the town It holds.
- `stallDays` = how many of the last days show no growth over them (change <= 0.05); `stalled` when >= 7.
- `exposure`, `influence`, `attention`, `present` come straight from `itState` and the town.

Multipliers on an event's weight, by kind: resistance `0.15 + 4 x fast + 1.5 x share`; opportunity `1 + min(3, stallDays / 7)` when stalled, otherwise `0.3`; neutral `1`.

Chance of any event on a day: `0.10 + 0.25 x max(fast, min(1, stallDays / 21))`. So a quiet day has an event one time in ten, and a day of fast growth or a long stall about one in three. Among the events whose cooldown is over and whose `when` gives a weight above zero, one is drawn by weight. The numbers sit in `DIRECTOR.D`.

## Event pool

| id | kind | precondition (weight 0 otherwise) | effect |
|---|---|---|---|
| `rival` | resistance | no rival in the last 30 days; town under 14 people; weight rises with `fast` and `share` (x0.3 when both are low) | a newcomer: a manipulator (ambitious newcomer) or a popular one (standing >= 1.4); recognition need 0.9; the 3 most held people lose image closeness 6 and trust 4; for 25 days the rival erodes one held person daily (closeness -3, trust -2) with chance 0.5 |
| `nemesis_moves` | resistance | the most perceptive person (parameter A) with suspicion >= 2 exists | false claims from It held by the nemesis's friends (closeness >= 40) lose 0.3 strength; the nemesis's close friends (>= 50) get suspicion +1 and image trust -4 |
| `investigator` | resistance | a false claim from It is town truth or held at >= 0.6 by 2+ people (the town's truth smears someone); weight grows with exposure | the constable or the editor asks around: the claim loses town truth, holders lose 0.4, holders close to the subject get suspicion +1 |
| `too_good` | resistance | influence > 0.5 | two held people begin to doubt: suspicion +1, image trust -3, closeness -2 |
| `club_conflict` | opportunity | a pair in one group with closeness >= 45 | the pair falls out: closeness -25, trust -25, both tense, belonging need +0.1 |
| `crisis` | opportunity | always possible (weight 0.5) | the plant closes: about 60 percent of the town (all of the former company) money need +0.25, calm +0.1, half of them down |
| `newcomer` | opportunity | town under 14 people | a person from the cast archetypes joins with relations to the town, and inherits every town truth at strength 0.5 via `town` |
| `forum_drama` | opportunity | 2+ forum members present | two quarrel: closeness -15, trust -20, angry and tense; truth need +0.1 for the forum |
| `illness` | opportunity | more than 3 people present | one of the three with the highest standing falls ill (down); friends: calm and belonging need +0.1 |
| `holiday` | neutral | always (0.5) | moods calm or warm, belonging need -0.05, every related pair in a group closeness +4, trust +2 |
| `departure_wave` | neutral | someone has grudge >= 5 and more than 3 people are present | up to 2 people with the highest grudge leave (`town.leave`), but never below 3 people in town |
| `election` | neutral | always (0.3) | recognition need +0.15, truth need +0.1; closeness between groups -3 |
| `flood` | neutral | always (0.25) | calm need +0.2, money need +0.1 (+0.25 for lipowa); pairs with closeness >= 20 are closer (+5, trust +3) |
| `reconciliation` | neutral | a pair in a group with closeness 20 to 49 | closeness +22, trust +15, tense moods calm down (the pair talks again, so it may compare notes) |
| `job_offer` | neutral | someone has the goal `find_work` | the goal is gone, money need -0.3, mood warm |

Cooldowns (days) per event are in the pool: 6 to 45, so one event does not repeat itself.

## Endings (`summary`)

Checked in this order, from overmind-expansion 9 and decision 3:

| ending | condition |
|---|---|
| `empty_throne` | one person or none left in town |
| `exposed` | at least half of the people present caught It or have suspicion >= 5, and It holds (control > 0) fewer than half |
| `eminence` | every person present is held, nobody has suspicion >= 3 or has caught It, and the mask is >= 0.8 |
| `idol` | every person present has control >= 0.5, and nobody holds a false claim from It at strength >= 0.6 |
| `pretender` | everything else; the game goes on |

`summary` also gives reputation true and as It pictures it, the events in order, who left, and the counts `held` and `knowers`.

## Scenario tests (`tests/overmind-lab/director.test.cjs`)

1. The same seed gives the same log, series and summary; a different seed differs; the cast is not changed.
2. 90 days without It moves, on the nine and on 3 generated casts: the agenda log is non-empty, at least 60 percent of the people act (other than `withdraw`) in 10 of 13 weeks, nobody leaves, the town never drops under 3, true reputation stays 0.
3. Charm on the nine brings a resistance event within 90 days on at least 6 of 8 seeds.
4. A no-op It meets opportunity events on at least 7 of 8 seeds and no resistance event (nemesis, investigator, too_good).
5. The pool has the named events with valid kinds.
6. The smear on the nine ends `exposed` or `pretender`; all endings, for three strategies and four casts, are among the five ids.
7. A newcomer inherits town truth; a rival is marked; the departure wave never empties the town.
8. Agenda rules: truth need and a doubted belief give confront (and raise suspicion), `find_source` gives gossip, grudge and smears give `leave_town`.

## Assumptions

- Numbers (thresholds, weights, the 0.12 growth rate that counts as fast, the cooldowns) are lab choices, not tuned to data.
- A high need means an unmet need. "Low belonging" in the design reads as low satisfaction.
- The town has no hook for the director, so the director works around it: it wraps nothing, it calls `hourTick` and `dayTick` itself in the same order as `simulate`, and the agenda and the events run between them (after the hour ticks, before the day tick). It adds state to the town object (`dir`, `directorLog`, `series`, `inbox`) and new people to `people`, `obs`, `relations`, `groups`.
- With charm alone, reputation plateaus at about 9 to 11 on the nine; the director then sees a stall and brings opportunities, so growth resumes only if the player acts on them.
- Under the smear the true reputation stays at 0: the smeared people do not become held, so the ending is `pretender` unless half the town is suspicious while It holds few, and then it is `exposed`.
- `eminence` and `idol` need near-total control; the built-in strategies do not reach them.
- A rival erodes It's image in held people but does not take over their beliefs; a deeper rival (its own claims, its own tactics) is a later step.
