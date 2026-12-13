# World graph

The data model of one timeline: what exists in the world, how it is linked, how it is saved and what the engine guarantees. Design only. Canonical ids are in [world-vocabulary.md](world-vocabulary.md); the roles are in [overmind-architecture.md](overmind-architecture.md); the plan for the work is wave C1 of [core-review.md](core-review.md). The speaking side (time) is in [time-model.md](time-model.md) and the language in [wcl.md](wcl.md).

Scope: the game world only. Nothing here describes the player's computer, the model or the server.

## 1. Timeline and seed

- **One game is one timeline.** A new game creates a new timeline with its own seed. Facts created in play, beliefs, relations and memories belong to that timeline and live in its save.
- **Within a timeline the engine is deterministic.** The same seed and the same inputs give the same plans and the same graph. **Across timelines the games diverge**, because the seed differs.
- **The seed is a short lowercase string** (8 characters, `a-z0-9`), drawn once in the UI when a new game starts (the only place a random source is allowed) and never changed. Tests pass fixed seeds.
- **Timeline id** is `t_<seed>`, for example `t_k3f9q2xa`. It is stored in the save and written into every dataset line.
- **Canon is shared.** Authored character sheets are the starting canon: they are the same in every timeline for now (the nine stay the same, see [overmind-architecture.md](overmind-architecture.md#9-timelines)). Later the starting conditions vary per timeline (which facts a person starts with, who knows whom, routines); this only changes how the starting graph is built from the pools, not the graph itself.
- **Rolls.** Every random choice is a seeded roll keyed by timeline seed, day, minute and the ids involved, with one fresh generator per decision (so the order of decisions never changes a result). Exact key format: [time-model.md](time-model.md#9-determinism).

## 2. Node types

Ids are lowercase ASCII, digits, `_` and `.`. A node has exactly one type; an id is unique within its type. Several types may share a word (`home` is a topic and a place; `lipowa` is a group and a place): the position in a record says which type is meant (`topic:home` and `at:home`, `member:lipowa` and `at:lipowa`).

### person

| Field | Type | Meaning |
|---|---|---|
| `id` | id | `adam`, `marta`, ..., `neighbour_halina`, `mother_teresa`, and `it` (the player) |
| `kind` | `nine` or `side` or `player` | which pool the person comes from |
| `names` | forms | inflected name forms for the name check (exists: `NAME_FORMS`) |
| `params` | six integers 0..100 | F faith, T trust, I integrity, A awareness, R resilience, Af affinity |
| `style` | `casual` or `proper` | speech style |
| `priv` | `{topic: privacy}` | how guarded the person is per topic (new, from the character sheet) |
| `routine` | slots | `[from_minute, status, place]` per weekday kind (see time-model) |
| `mood` | id | derived from the world (`deriveMood`), saved per day when a `SAY` sets it |
| `life` | `{domain: stage}` | the eight life domains, stages 0..final (exists: `domains`) |
| `left` | `{day}` or absent | departure, the only final state (exists: `departed`) |
| `suspect` | 0..10 | suspicion of It (exists) |

`it` has no params, no facts and no routine. Persons are never deleted; a person who left stays as a node with `left` set.

### group

| Field | Meaning |
|---|---|
| `id` | `club`, `forum`, `former_company`, `culture_house`, `lipowa`, `household.<person>` |
| `members` | person ids, sorted; the group knowledge is the union of the members' `knows` |
| `since` | day the group was created (engine-made households start at day 0) |

In WCL a household id is written with a dot, `household.adam`, because the colon in `household.adam` would read as an attribute (assumption A1). `it` is never a member.

### fact

A fact is a piece of knowledge about a person: where they live, what their mother does. Facts are small and immutable.

| Field | Meaning |
|---|---|
| `id` | `f_<person>_<n>`: the person the fact is about, then a per-person counter starting at 1. Counters never reuse a number. Example `f_adam_2`, `f_neighbour_halina_1`. |
| `about` | the person the fact is about (equals the person in the id) |
| `topic` | one of the topics in the vocabulary, never `person` or `it` |
| `text` | one short sentence, at most 160 characters, in `lang` |
| `lang` | `pl` or `en`. Canon facts carry both (`text` is then `{pl, en}`); a fact created in play has the language of its creation only. |
| `priv` | `public`, `personal`, `private` or `secret` |
| `status` | `canon` (authored) or `new` (created in play) |
| `origin` | `sheet` for canon, otherwise the dataset call id that created it (`c_<n>`) |
| `slot` | optional id from the sheet (`lives_with`, `job`, `mother_work`): one value per person and slot, used for the contradiction check |
| `day` | day created (0 for canon) |

A fact is never edited and never deleted. A change in the world is a new fact with the same `slot`; the old one stays and is marked `superseded_by` the new id.

### belief

Exists today (`state.world.beliefs`), unchanged: a holder believes that a subject has a predicate from the rumour catalog, with a confidence. It is a claim about a person that may be false, unlike a fact, which is about what is true in the fiction. Beliefs and facts stay separate: a belief can mention a fact's subject but never points at a fact id.

| Field | Meaning |
|---|---|
| key | `(holder, subject, pred)`, unique; no stored id. A derived id for logs: `b_<holder>_<subject>_<pred>` |
| `c` | confidence 0..100; under 30 it is forgotten |
| `via` | source chain, nearest first (`['piotr','it']`) |
| `ev` | capture id or null |
| `day`, `arr`, `frozen` | last refresh, arrival day by a hop, never decays |

`beliefs2` (what a holder believes another holds) stays as it is.

### event

An entry in the world log (`state.world.log`, exists). New: an id and a place.

| Field | Meaning |
|---|---|
| `id` | `e_<day>_<n>`, n is the order inside the day starting at 1 |
| `day`, `minute` | when (`minute` is new; ticks before the live window use the hour) |
| `type` | the existing log types (claim, spread, mutation, question, merge, life, check, reversal, defend, exposed, traced, departure, post, mail) plus `talk`, `meet`, `capsule`, `fact_new` |
| `actors` | person ids, in order |
| `at` | place id or absent |
| other fields | as today per type |

The log is append-only. At the end of a turn it is compacted (see section 6).

### capture

Exists (`state.world.caps`): `{id, day, app, npc, shown, omitted, partial, owners}`. Id format `cap_<n>` as the snip archive writes it (kept). Unchanged.

### place

A place is data, not state.

| Field | Meaning |
|---|---|
| `id` | `home`, `rynek`, `lipowa`, `dom_kultury`, `net_serwis`, `elektrobud`, `piksel`, `shop`, `church`, `school`, `outside` |
| `kind` | `home` (a person's own home; one place id for all, resolved to the person), `public`, `work`, `out` |
| `at_computer` | true only for `home` with status `online` (the messenger works there) |

Persons stand at one place at a time (see the `at` edge).

### tactic

The tactics catalog (ids in the vocabulary, signals, default stances) is data in the repo, not part of a timeline's save.

## 3. Edge types

| Edge | Direction | Fields | Stored in |
|---|---|---|---|
| `knows` | person to fact | `src` (`self`, `canon`, or the person who told), `day` | `world.knows` list of `{p, f, src, day}`, unique per `(p, f)` |
| `believes` | holder to subject | the belief record above | `world.beliefs` |
| `relation` | person and person | `a`, `b` (sorted, `a < b`), `trust` 0..100, `closeness` 0..100, `marks` list of `{kind, by, day}` with `kind` in `lied`, `pried`, `saw_through` | `world.rel` keyed `a\|b` |
| `image` | person to `it` | `trust`, `clean_hands`, `usefulness`, `closeness`, each 0..100 | `world.img` (exists) |
| `member` | person to group | none | `world.groups[g].members` |
| `remembers` | person to event | the memory capsule: `{day, text}` text at most 240 characters; the newest is also kept in `world.mem` | `world.mems[p]` (last 5), `world.mem` (exists) |
| `at` | person to place | the place now; derived from the routine on the hour tick | `world.at` |
| `said` | person to topic | what the person told It: `{p, topic, f, text, day}`, capped at 12 per person, newest kept | `world.said` |

Notes:
- `knows(it, fact)` means It has learned the fact. The `src` is the person who told It. It is the only way It's knowledge grows.
- `relation` is symmetric in its values and keeps directed marks (`by` says who did it: `pried` by `it`). Relations to `it` do not exist; the `image` edge is that relation.
- `said` is the cheap form of "what I already said on this topic" for WCL (`@SAID`). It is derived from the chat but kept so that a topic is not re-read from the whole chat.

## 4. What exists today and what is new

| Graph part | Today in `state` (save v5) | Status | Change in v6 |
|---|---|---|---|
| person params | `state.contacts[id].params`, `SIDE_BY[id].params` (read by `paramsOf`) | exists | unchanged; `priv` and `routine` come from the sheets |
| person routine | `PRESENCE.ROUTINE` (code constant, `[from, status]`) | exists | slots get a place; later move into the sheets |
| life domains | `world.domains` | exists | unchanged |
| left | `world.departed` | exists | unchanged |
| suspect | `world.suspect` | exists | unchanged |
| mood | `world.moods`, `deriveMood` | exists | unchanged |
| group | `data-catalog.js` `TOWN_GRAPH` (adjacency of people), the vocabulary table | partly | `world.groups` with members |
| fact | none (`@KNOWS` carries topic keys only; `DRIVER.claims` maps episodes to claims) | new | `world.facts`, `world.knows`, counters `world.nextFact` |
| belief | `world.beliefs` | exists | unchanged |
| second-order belief | `world.beliefs2` | exists | unchanged |
| event | `world.log` (no id, no minute) | exists | add `id`, `minute`, `at` on new entries |
| capture | `world.caps` | exists | unchanged |
| image | `world.img` | exists | unchanged |
| relation | none (only `TOWN_GRAPH` adjacency; the `marks` field of `world.marks` holds trust at the first stage 2, a different thing) | new | `world.rel` |
| remembers | `world.mem[npc]` (one string, 240) | partly | `world.mems`: last 5 capsules per person |
| at | none | new | `world.at` |
| said | none (the chat holds it) | new | `world.said` |
| plans | none (`PRESENCE` `queue` holds messages awaiting an answer) | new | `world.plans`, see time-model |
| place | `CATALOG_DATA.PLACES`: display names allowed in quoted text (`Rynek`, `Dom Kultury`, ...), not place nodes | partly | place table with the ids of the vocabulary; `PLACES` stays as the name list |
| timeline, seed | `world.seed`, default `wierzbin` for every game | partly | `state.timeline`, a new seed per game |

Do not confuse: `world.marks` today is the trust remembered at the first stage 2 of a domain. The new relation marks live in `world.rel`, so no name clash.

## 5. Save v6

`state.version` becomes 6 (the storage key stays `ce-desktop-v04-campaign`). `state.world.v` becomes 2.

```
state: {
  version: 6,
  timeline: { id: "t_k3f9q2xa", turn: 1 },       // seed lives in world.seed, id is "t_" + seed
  day, minute, ...                                 // as in v5
  world: {
    v: 2, seed: "k3f9q2xa", tick: <last day ticked>,
    beliefs, beliefs2, img, domains, caps, suspect, departed,
    log: [{id:"e_34_1", day, minute, type, actors:[...], at, ...}],
    mem: {adam: "..."}, mems: {adam: [{day, text}]},       // newest 5
    moods, reversed, seen, compared, exposed, checked, marks, ego, egoDone, used, hops,   // as in v5
    facts:  { f_adam_1: {id, about, topic, text, lang, priv, status, origin, slot?, day, superseded_by?} },
    nextFact: { adam: 3 },
    knows:  [ {p:"adam", f:"f_adam_1", src:"self", day:0}, ... ],
    rel:    { "adam|mother_teresa": {a, b, trust, closeness, marks:[{kind, by, day}]} },
    groups: { club: {members:[...], since:0}, "household.adam": {...} },
    at:     { adam: "home", ... },
    said:   [ {p, topic, f, text, day} ],
    plans:  [ ... ]                                  // frozen plans, see time-model
  },
  snapshots: { "1": {...slim world of the end of turn 1...} }
}
```

### Migration v5 to v6

`WORLD.migrate` stays idempotent and runs on load. Steps, in order:

1. Keep `world.seed` as it is (old saves are the timeline `t_wierzbin`). Set `state.timeline = {id: 't_' + seed, turn: 1}` if absent.
2. Create `facts`, `knows`, `nextFact` from the compiled canon bundle (empty until C2 delivers the sheets; the engine runs with no facts).
3. Build `groups` from the vocabulary table (the nine and the side pool; one `household.<id>` for each person with a household in the sheets).
4. Build `rel` from `TOWN_GRAPH`: one record per adjacent pair, `trust` = mean of the two Trust params, `closeness` = mean of the two Affinity params (assumption A2), no marks.
5. `mems[p] = [{day: world.tick, text: mem[p]}]` for every person with a capsule.
6. `at` from the routine at the current day and minute.
7. `said = []`, `plans = []`, `snapshots = {}`.
8. Add `id` to existing log entries: `e_<day>_<n>`; `minute` stays absent for old entries.
9. Set `world.v = 2`, `state.version = 6`.

A v4 save runs the existing v4 to v5 steps first. The loader gate in `state.js` (`state.version!==4&&state.version!==5` resets the game) changes to accept 6. Fixtures: the existing `tests/world/fixtures/save-v4.json` and a new `save-v5.json`; the migration test checks that beliefs, domains, departures and the log are unchanged and that running `migrate` twice changes nothing.

## 6. Snapshot per turn and size budget

- **Snapshot.** When a turn ends, the engine stores `state.snapshots[turn]`: a slim copy of the graph: persons' mutable fields, `facts`, `knows`, `rel`, `groups`, `beliefs` (confidence 30 or more), `img`, `domains`, `departed`, `mems`, and a log summary (counts per type plus the events that changed a life domain or a departure). It leaves out `log` entries, `used`, `hops`, `ego`, chats and mail.
- **Why.** The turn view ("what changed"), the dataset (a line can name the snapshot it came from) and tests that compare two turns.
- **After the snapshot** the live log is compacted: entries of finished turns are dropped, and chats keep the last 30 messages per person.

| Quantity | Value | Source |
|---|---|---|
| One season (90 days) of today's save | about 64 KB | measured by the owner, today's whole save |
| Canon graph added by C1/C2 (about 12 facts per person for nine people, edges, relations) | about 35 KB | estimate, to be measured in C1 |
| Target for one slim snapshot | at most 25 KB | design target |
| 52 snapshots | at most 1.3 MB | 52 times 25 KB |
| Target for the whole save | at most 2.5 MB | half of the 5 MB origin quota of `localStorage` |

- **Trigger.** `save()` already measures what it writes. When the JSON passes 2.5 million characters, or when a turn passes 20, the save moves to IndexedDB (no library) with the same JSON as value. The key and the `file://` behaviour stay. `localStorage` counts in characters in some browsers, so the 2.5 MB target keeps a margin.
- **Test.** A synthetic 52-turn fixture (generated by a script) must stay under the target.

## 7. Invariants the engine enforces

Every change to the graph goes through `WORLD.applyOps` (or the tick code), which re-checks these. A violating change is dropped and logged with a reason; the state is never changed by a dropped op. Tests exist for each.

| Id | Invariant |
|---|---|
| G1 | Ids are unique within a type, have the formats above and every edge endpoint exists. |
| G2 | A fact is immutable; a correction is a new fact with the same `slot`, and the old one gets `superseded_by`. At most one non-superseded fact per person and slot. |
| G3 | `knows` is only added, never removed. `src` is `self`, `canon`, or a person who already knows the fact on that day or earlier. |
| G4 | It learns a fact only when a person tells It: a `knows(it, f)` edge needs a delivered message (shown to the player) from a person who knows `f`, and the fact's privacy is within what the plan allows (`reveal`). |
| G5 | A person tells a fact to another person only if the relation closeness is at least 20 (`personal`), 50 (`private`), 80 (`secret`); `public` has no limit (assumption A3). |
| G6 | New facts: only through the `BIO` op, only when the plan has `reveal:new:<topic>`, only for the speaker, at most 1 per call, 3 per person per day, 40 per person per timeline. Topic not `person`, `it`, `health`, `forum` (assumption A4). |
| G7 | No contradiction: no second fact with the same `slot`; no near duplicate (the same words after normalising, or 80 percent of the words shared with an existing fact of that person and topic). |
| G8 | Text of a fact passes the content boundary: no identity accusations, no sexual or health detail, minors only as background, no self-harm, no instructions to harm, no URL, no markup, correct language, only known names. The same checks as `WCL.excludedContent`. |
| G9 | A new fact is no more public than the person's `priv` for that topic (the model may only choose the same level or a more private one). |
| G10 | Relation values stay 0..100 and change by at most 10 per day per pair. Marks are only added; one mark per kind, `by` and day. Relations to `it` do not exist. |
| G11 | A person who has left: no new beliefs, facts, `knows` as a teller, or relation changes; the nodes stay; `at` is `outside`; membership stays but is flagged. |
| G12 | Beliefs keep their rules (merge key, 0..100, forgotten under 30, one hop per belief per day, accumulation). |
| G13 | Groups only contain persons, never `it`; a group has at least one member who is still in town. |
| G14 | The log is append-only inside a turn; `id` is `e_<day>_<n>` with n gapless inside the day. |
| G15 | Caps: at most 60 facts per person, 600 beliefs, 5 capsules of 240 characters per person, 12 `said` entries per person. When a cap is reached, new additions are rejected (never silent deletion), except `said` and `mems`, which keep the newest. |
| G16 | Departure is the only final state; "ruin" means leaving town, never self-harm. |
| G17 | Determinism: no `Math.random`, no `Date.now`; every roll comes from `WORLD.rng` keyed by seed. |

## 8. The subgraph for one speaker (WCL)

A model call never sees the graph. For a `speak` task about person S, the engine builds a **subgraph** and encodes it as WCL ([wcl.md](wcl.md#wcl-v1-proposed)).

Inputs: the speaker `S`, the plan `P` (topic, tactic, reveal), the recognised mentions `M` (people named in It's message) and the channel.

| Part | Selection | Cap per call |
|---|---|---|
| Speaker | params, style, mood, `priv` per topic, relation values to the people in `M` | 1 `@NPC` line |
| Image | `img[S]` four dimensions | 1 line |
| Facts (`@BIO`) | facts `S` knows, whose `about` is `S`, a member of `S`'s household, or someone in `M`. Ranked: ids in `P.reveal`; facts of `P.topic`; facts about people in `M`; then newest. Superseded facts excluded. | 8 lines, text up to 160 characters each |
| Said (`@SAID`) | the last entries of `world.said[S]` on `P.topic`, newest first | 4 lines |
| Beliefs (`@BEL`) | beliefs whose holder is `S` or a neighbour of `S` in `TOWN_GRAPH`, and whose subject is in `{S, it} union M`; highest confidence first | 6 lines (2 `@BEL2` extra) |
| Capsule (`@MEM`) | `mems[S]` newest | 240 characters |
| Last messages (`@LAST`) | the thread with It, oldest first | 6 messages, 1000 characters in total |
| Captures, threads | only when the tactic is `show_capture` or `claim` or the plan acts `spread` | 2 `@CAP`, 2 `@THREAD` |
| Group context | only when the plan acts `spread` or has `warn:<group>`, or the tactic is `triangulation`: the union of the group's facts on the topic | 3 lines |

Always excluded:
- facts `S` does not know, and facts about people outside `M`, household and `S`;
- the private facts of `S` that the plan does not list in `reveal` stay in `@BIO` as background (so the model stays consistent) and the system prompt forbids disclosing them;
- other people's beliefs outside the neighbourhood (the knowledge boundary `WCL.boundary` and the throw in `encode` stay);
- anything about other timelines, the future, or the model and the game itself.

The set of names allowed in the quoted text is the ids of the subgraph plus the household and the place names of the plan. Anything else fails `unknown_name`.

Order of selection is deterministic: sort keys are confidence, day, id.

## 9. Worked example: Marek, his mother, It asking

Marek is `adam`. His mother is `mother_teresa` (a side person). It has asked about her twice on different days.

### The graph around Marek (turn 1, day 12)

```
person adam            params F76 T66 I79 A63 R67 Af65  style casual  priv family:private home:personal
person mother_teresa   kind side                                     (params default 50)
group  household.adam  members adam, mother_teresa
group  club            members marta kasia ania piotr robert adam
fact   f_adam_1  about adam  topic home    priv personal  canon  slot lives_with
       "mieszka z matka w bloku na Lipowej"
fact   f_adam_2  about adam  topic family  priv private   canon  slot mother_state
       "mama od zimy gorzej chodzi, wiec Marek robi jej zakupy"
knows  adam -> f_adam_1  src self   d0        knows mother_teresa -> f_adam_1  src canon d0
knows  adam -> f_adam_2  src self   d0        knows mother_teresa -> f_adam_2  src canon d0
rel    adam|mother_teresa  trust 85 closeness 90 marks []
img    adam>it  trust 72 clean_hands 90 usefulness 55 closeness 60
at     adam home (online)
```

### Day 12, 19:55: It asks "jak mama? martwie sie o nia"

1. Understand (rules): tactic `fake_concern`, topic `family`, mentions `mother_teresa`.
2. Decide: the topic is `private` for Marek, so the stance depends on closeness and history. Two runs of the same message, in two situations:

| Run | History | Plan | Graph effect at the tick | Graph effect when shown |
|---|---|---|---|---|
| A | It pried about the mother on day 9 (relation mark `pried by it d9`) | `stance:shut`, thread `family` closed 3 days, `pried` mark added | `rel` mark, `close_thread` | none: It learns nothing |
| B | no marks, image closeness 60 | `stance:open`, `reveal:f_adam_2,new:family` | none | `knows(it, f_adam_2, src adam, d12)`; new fact `f_adam_3` created |

3. Subgraph selection for the call (run B): `@NPC adam`, `@BIO adam family f_adam_2`, `@BIO adam home f_adam_1` (household and topic), `@IMG adam>it`, `@MEM adam`, `@SAID` (none yet), `@LAST` of the thread. No belief lines (nobody mentioned). The full WCL for run B is in [wcl.md](wcl.md#worked-call-2-chat-reply-stance-open-new-fact).
4. The model proposes, in run B, a new fact `BIO adam family "matka dorabia po poludniu w sklepie na rogu" priv:private slot:mother_work`. The engine checks G6 to G9: the plan allows `new:family`, the topic is allowed, no `mother_work` slot exists, no duplicate, text clean. It accepts, creates `f_adam_3` (counter `nextFact.adam = 3`), adds `knows(adam, f_adam_3, self, d12)` and, because Marek said it, `knows(it, f_adam_3, src adam, d12)`, plus a `said` entry.
5. Result: the next day's capsule says that Marek mentioned his mother's job; a new game (another timeline) has no `f_adam_3`.

## 10. Assumptions

| Id | Assumption |
|---|---|
| A1 | In WCL a colon in an id is not allowed (`ID_RE` is lowercase letters, digits, `_`, `.`), so `household.adam` is written `household.adam`. The vocabulary keeps the colon form for documents; the code ids use the dot. |
| A2 | Starting relation values come from the params; a person pair exists in `rel` only if `TOWN_GRAPH` has the edge. Authored values in the sheets override them later. |
| A3 | Closeness thresholds for telling a fact (20, 50, 80) are starting values for tuning in C3. |
| A4 | `health` is not a creatable topic for `BIO` in v1. A canon fact on health may exist in general words, as the vocabulary allows. |
| A5 | The 64 KB figure is the whole save of one season today; the 35 KB and 25 KB figures are estimates to be replaced by measurements in C1. |
| A6 | Fact text is not shown to the player, so a fact created in one language needs no translation; if the player switches the game language, facts of the other language are still passed to the model as they are. |
| A7 | The seed is drawn in the UI with the browser's random source once per new game. |

## 11. Inconsistencies found while writing

- [overmind-architecture.md](overmind-architecture.md) shows `@BIO adam family f12 ...` and a mother called Halina; the vocabulary names Marek's mother `mother_teresa` and `neighbour_halina` is a neighbour. This document uses `f_<person>_<n>` and `mother_teresa`.
- `world.seed` is always `wierzbin` today, so all games are the same timeline; the per-game seed is new work.
- The vocabulary uses `household.<id>` and `new:<topic>` with colons, which the WCL id rule does not allow as ids.
- `home` and `lipowa` each name two node types (topic and place, group and place).
