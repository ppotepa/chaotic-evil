# World model (the engine)

**Status:** implemented in `prototype/js/data-catalog.js` and `prototype/js/game/world/`, headless and tested in `tests/world/` (step T4 of [llm-roadmap.md](llm-roadmap.md)). Not wired to the UI or the network yet. The existing ladder still runs as the offline scaffold.

## Flow of ops

```
model text -> WCL.validate(text, WORLD.buildCtx(state, task, addressed)) -> accepted records
           -> WORLD.applyOps(state, accepted, {addressed, org}) -> {applied, dropped}
```

`validate` is the first gate. `applyOps` re-checks every rule against the live state, so a ctx that went stale, or a record built by hand, cannot corrupt the state. The engine is stricter than the validator in places (thresholds and circles below); extra reason codes: `engine_threshold`, `engine_circle`, `departed`, `too_fresh`, `engine_error`, `no_ally`, `already_exposed`. A dropped op never changes state. `buildView(state, npc, task)` produces the WCL view for `WCL.encode`; for an NPC it contains only its own beliefs and its neighbours' (`WCL.boundary` is applied on top).

## State

`state.version` carries the save schema (the storage key `ce-desktop-v04-campaign` is unchanged). `state.world`:

| Field | Meaning |
|---|---|
| `v`, `seed`, `tick` | schema, seed string for every roll (default `wierzbin`), last day ticked |
| `beliefs` | `{holder, subject, pred, c, via, ev, day, frozen?, arr?}`. `via` is the source chain nearest first (`['piotr','it']`), `ev` a capture id or null, `day` the last refresh, `arr` the day it arrived by a hop |
| `beliefs2` | second-order: `{holder, other, subject, pred, c, day}` (written on every hop) |
| `img` | per NPC `{trust, clean_hands, usefulness, closeness}`, start `Trust param`, 90, 50, `Affinity param` |
| `domains` | per NPC `{domain: stage}` for the eight domains |
| `caps` | `{id, day, app, npc, shown, omitted, partial, owners}` from the snip archives (`capture.js` now writes `owners`, `shown`, `appKey`) |
| `suspect`, `departed`, `log` | suspicion 0..10 per NPC, `{npc:{day}}`, event log (claim, spread, mutation, question, merge, life, check, reversal, defend, exposed, traced, departure, post, mail) |
| `mem`, `moods`, `reversed`, `seen`, `compared`, `exposed`, `checked`, `marks`, `ego`, `egoDone`, `used`, `hops` | NPC capsule (240), mood from `SAY`, domains lowered by a reversal (no `LIFE` there afterwards), captures shown, captures compared, who exposed which capture, auto-check days, trust at the first stage 2, EGO queue and earned labels, per-day limit counters, per-day hops |

A save written before the world model existed is reset: the loader gives a new game with a default world (`ensure`, run on load by `game/world/base.js`, idempotent).

## Functions (all in the global `WORLD`)

Randomness: `rng(seed)`, `roll(state, day, subject, pred, from, to, purpose)`. State: `ensure(state)`, `catchUp(state, toDay?)` (runs every missed `dayTick`, so a time skip equals daily stepping), `dayTick(state, day?)`. Beliefs: `createBelief`, `addBelief`, `holds`, `claimConf`, `claim(state, from, to, subject, pred, {ev, day})`, `spread(state, subject, pred, a, b, {day})`, `autoSpread(state, {day})` (an offline helper: one seeded hop per thread, to be replaced by the T5 driver), `trace`, `threads`. Captures: `registerCapture`, `detect`, `compare`, `showCapture`, `expose`, `canDetect`. Domains: `lifeCheck`, `advanceDomain`, `reverse`, `defend(state, npc, kind, {ally, day})` with kinds `conversation witness document public trace`, `ruined`, `depart`, `stageOf`, `maxStage`. Image: `imgDelta(state, npc, dim, delta, day)`, `egoStyles`, `earnEgo`, `portrait`. Model I/O: `buildView`, `buildCtx`, `applyOps`, `deriveMood`.

## Thresholds

| Rule | Value |
|---|---|
| spread | needs the teller's confidence 30 or more, an edge in `TOWN_GRAPH`, one hop per subject and predicate per day, a belief that did not arrive today, and age by speed (slow 2 days, medium 1, fast 0) |
| arrival confidence | `0.9 * source - 5 + (listener Faith - 50) / 10`, minus 10 if the listener questions |
| direct claim by It | `0.5 * Trust + 0.3 * Faith` (for It, Trust is averaged with the image trust), +20 with a supporting, unexposed capture |
| mutation | 15 + 15 (teller Integrity under 60) + 15 (listener Faith over 75) + 10 (stake) percent, one step along the path, never beyond it; listener Awareness over 80 logs a `question` instead |
| decay | a belief not refreshed that day loses 5 / 3 / 2 / 1 (short / medium / long / permanent); forgotten under 30; `frozen` beliefs do not decay |
| accumulation | both labels held by one listener at 40 or more; product keeps the stronger confidence and only the nearest tellers in `via` |
| domain stage rules | see [consequences.md](consequences.md#implemented-in-the-world-model) |
| image | at most 10 per day per dimension, values 0..100 |
| detection | the capture is cropped (`omitted > 0` or `partial > 0`), the NPC is in `owners`, Awareness 60 or more. Effect: `exposed` log entry, suspect +2, trust -10 and clean_hands -10 for the finder, closeness -10 for the person framed, beliefs of the finder resting on the capture -30 |
| comparison | two captures of one NPC on different days, each cited as evidence for a claim of the same category, both shown to one NPC: both exposed for that NPC |
| defences | conversation 30 against money, theft, work, 5 against competence, 15 else; document 35 against money, theft, work, 0 else; witness 30 (ally Trust 60 or more, else 10) against character and relationships, a third elsewhere; public 30 at Resilience 70 or more, 10 from 50, a backfire (+10 confidence) below; trace never lowers beliefs but exposes It when a chain ends at It. A defence of 25 or more also calls `reverse`. Permanent labels are never pushed below 35. One use per kind per day |
| ruin | see consequences.md; the result is `departed[npc]`. A departed NPC originates no belief and receives none |

## Deviations from the specification

- Predicate id `waste_of_time` replaces `a_waste_of_everyone's_time` (ids are lowercase ASCII, `_` and `.`).
- `digital` ends at stage 4 (the doc table and `WCL.DOMAIN_FINAL` agree; the task text said 3).
- The second hop per day of fast labels is not implemented; speed controls the age needed before a hop.
- The example in [wcl.md](wcl.md) labels day 34 as 2006-10-04; day 0 is 1 September, so day 34 is 2006-10-05 (a Thursday). The doc example is a number illustration only.
