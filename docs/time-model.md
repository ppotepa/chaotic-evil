# Time model

> The current plan is [ROADMAP.md](../ROADMAP.md). The current clock is `prototype/js/clock.js` (one game week, minute, hour and day ticks). Tables below that mention `MAX_DAY = 90` describe the earlier scaffolding.

Expands section 3 and 4 of [overmind-architecture.md](overmind-architecture.md). Time decides **when** things happen; the Overmind and the engine decide **what**. The graph it reads and writes is in [world-graph.md](world-graph.md). Design only; the phone is parked (section 12).

## 1. The clock

| Quantity | Today | Source |
|---|---|---|
| One game minute | 3 s of play (three beats of 1 s) | the clock increments `state.minute` and calls `PRESENCE.tick` |
| Live window of a day | 15:00 to 01:00 (`minute` counts from the day's midnight and runs to 1500) | `state.js` opens every day at 15:00; `kernel/session.js` ends the window at 01:00 |
| First day | starts at 19:42 | `initial()` in `state.js` |
| Day zero | 1 September 2006, `state.day` counts from 0 | `BASE` in `state.js` |
| Turn length | 90 days (`MAX_DAY`) | open decision in the architecture doc (turn 1 is 90 days or half a year) |
| Presence loop | every 1 s real time, independent of game minutes | `presenceLoop` calls `PRESENCE.pump` |

A game day is the **whole 24 hours** of the town, but the player lives only in the evening window. The hours outside the window are simulated offstage by the hour tick (section 3). Real time runs the clock only in the messenger and the phone; other windows (mail, forum, Courier, web) show the time stamped by the tick that produced the item and wait to be read.

## 2. The four ticks

| Tick | Runs | Granularity | Live or fast |
|---|---|---|---|
| **minute** | only in the messenger and the phone, while the clock runs | 1 game minute | live (30 s real) or fast inside a short skip (+30 min, +1 h) |
| **hour** | at each full hour of the 24-hour day | 1 game hour | on the clock in the live window; offstage at the other hours; fast in skips |
| **day** | once, at the day change | 1 game day | always fast (it is an offstage step) |
| **turn** | between turns | half a year | fast, coarse |

A **skip is the same ticks run fast**, never another code path (section 6).

## 3. Order of operations inside each tick

Notation: R = reads, W = writes (graph parts as named in [world-graph.md](world-graph.md)).

### 3.1 Minute tick

Runs in id order of the persons; every step for person P is done before the next person.

| # | Step | R | W |
|---|---|---|---|
| 1 | advance the clock, `state.minute++` (stops at 23:59 in the live window) | `state.minute` | `state.minute` |
| 2 | statuses: routine at this minute, `recentlyActive` rule, wary rule (`suspect >= 3` goes invisible), departed rule | `person.routine`, `suspect`, `left`, chats | `contacts[P].status` |
| 3 | due plans: every plan of P with `due <= now` and `state = frozen` becomes `due` | `plans` | `plans[].state` |
| 4 | notice: a due plan with status `online` or `invisible` gets a notice time (seconds, by closeness; seeded jitter) | `img.closeness`, seed | job state in memory |
| 5 | typing: at notice time "pisze..." starts and the words are asked from the language model (section 7) | frozen plan, subgraph | none |
| 6 | show: when words are ready and the typing time has passed, the line is delivered | words | chat, plan `shown`, then read effects (section 7.4) |

Minute tick steps 4 to 6 are driven by the 1-second presence loop in real time (they depend on real milliseconds for the visible waits), but their **decisions** do not: whether and when a plan is due was fixed by the plan.

### 3.2 Hour tick

At the minute that is a multiple of 60 (and for each crossed full hour in a skip), in this order:

| # | Step | R | W |
|---|---|---|---|
| 1 | places: each person's place from the routine slot of that hour | `routine` | `at` |
| 2 | meetings: persons at the same place with a `relation` edge: seeded pick of pairs who talk (at most one talk per person per hour) | `at`, `rel`, params | event `meet`, plan (channel `meet`) |
| 3 | rumour hops from those talks and from chat: the existing `SPREAD` rules (confidence 30+, adjacent, one hop per belief per day, a belief that did not arrive today) | `beliefs`, `groups`, `used` | `beliefs`, `beliefs2`, `knows`, log |
| 3a | **pair conversations**: for each pair that talks (from step 2 or by chat), the Overmind picks what they do: talk, `gossip`, compare notes, argue. Gossip passes a belief from one to the other with `via` set to the teller and a strength lowered by the hop. **Comparing notes**: when both hold claims from It on the same subject with different content, a seeded roll (chance grows with their relation and A) finds the contradiction; the result is `caught` for both and a likely `warn`. | `beliefs`, `claims`, `rel`, params | `beliefs`, `rel`, log, plans |
| 3b | **deeds** of the hour (`lend`, `borrow`, `return`, `attend`, `skip`, `organise`, `post`, `photo`, `vote` and the rest of the deed list): each deed is an event with a place and a list of witnesses (persons at the same place); witnesses form `witness` evidence, the log and the forum leave `trace` evidence; persons who saw or learned react (plan with a reaction) | `at`, `items`, `groups` | `items`, `evidence`, `beliefs`, log, `plans` |
| 4 | Overmind for all pairs: who writes to It, who writes to whom, who calls; each decision is a **frozen plan** with a due minute inside the next hours | everything via `decide()` | `plans` |
| 5 | status descriptions: plans for the buddy-list description line | mood, `life` | `plans` |
| 6 | trim: plans older than their expiry (section 7.5) change to `lapsed` | `plans` | `plans[].state` |

Daily counters (`used`, `hops`) are keyed by day, so an hour tick never raises a daily limit above its cap.

### 3.3 Day tick

Runs once at the day change. It closes day `d` and prepares day `d+1`. Order:

| # | Step | R | W |
|---|---|---|---|
| D1 | the evening of day `d` ends; plans still `frozen` stay frozen | `plans` | none |
| D2 | **memory capsules**: one job per person who spoke with It on day `d`, queued first in that person's LLM queue (section 8, 9). The day does not wait for it. | `said`, log, chats | `mems`, `mem` when the job returns |
| D3 | `WORLD.catchUp` to `d+1`: counters reset; decay of beliefs and second-order beliefs; domains advance (`lifeCheck`, `advanceDomain`, at most two changes per person); `autoReversal`; `ruined` then `depart` | `beliefs`, `domains`, `suspect` | the same, `left`, log |
| D3a | **agenda acts**: for each person in town, the Overmind may choose one act of their own (`write_it`, `write_other`, `post`, `gossip`, `confront`, `ask_help`, `organise`, `withdraw`, `seek`, `leave_town`), driven by their needs and goals; the act becomes a plan or an event | minds, `rel`, `grudge` | `plans`, log |
| D3b | **town truth**: claims held with strength 0.6 or more by at least 3 people, one with standing 1.5 or more, join `world.truth`; a town truth spreads on its own to more people and decays slower | `beliefs`, `standing` | `truth`, `beliefs` |
| D3c | **habituation decay**: `resist` falls by 0.1 per turn (applied as a daily share); grudges fade slowly unless fed | `resist`, `grudge` | `resist`, `grudge` |
| D3d | **It's picture and ego**: the picture is updated from what It observed today (answers, posts, statuses, who wrote first), with the optimism bias; ego grows with successes, falls when It is ignored, when lies are exposed and when people leave; true `influence`, `control`, `reputation`, `exposure` are recomputed | `it`, `beliefs`, observations | `it`, `picture` |
| D4 | consequence plans: posts and mail for the day (street, club, institutions), thread closings that expire | `threads`, log | `plans` |
| D5 | offstage hour ticks for the hours before the live window (00:00 to 18:00): steps 3.2 | as 3.2 | as 3.2 |
| D6 | the day's events: the story episode on its day, or a pick from the event pool by conditions | `STORY`, state | chats, mail, `plans` |
| D7 | day open: `state.day = d+1`, `minute = 18:15`, statuses | routine | `contacts[].status` |

Rule: D3 runs first, then the offstage hours (where the director's hops now happen), then the authored or pooled events (D6), so today's order (world tick, director's hops, authored episode) is kept.

### 3.4 Turn tick

| # | Step | R | W |
|---|---|---|---|
| T1 | last day tick of the turn | all | all |
| T2 | snapshot of the graph ([world-graph.md](world-graph.md#6-snapshot-per-turn-and-size-budget)) and compaction of the log | graph | `snapshots`, `log` |
| T2a | **goals**: each person gets 1 to 3 goals from their needs and the events of the turn; **drift**: params move slowly with experience (a person often lied to becomes more perceptive) | minds, log | minds |
| T2b | **newcomers and departures**: people who leave stay as nodes with `left`; newcomers come from the cast generator with the current town truth already in their heads; children of the background who have grown up arrive as new adults | graph | graph, `groups` |
| T2c | **the reckoning**: the engine shows the truth next to It's picture: who really believed what, where a lie came out, who warned whom, which board threads were false | `it`, `picture`, `beliefs` | the summary, the dataset labels |
| T3 | coarse simulation of the half year in steps of a week (no words): relations drift, households change, departures resolve | graph | graph |
| T4 | the summary for the next turn ("what changed") and new content from the pool | snapshots | `timeline.turn`, events |

## 4. What each tick reads and writes (overview)

| Graph part | minute | hour | day | turn |
|---|---|---|---|---|
| `at` | | W | | |
| `plans` | R, W (state) | W (create, lapse) | W (consequence plans) | |
| `knows`, `facts` | W (read effects) | W (spread) | | W (coarse) |
| `beliefs`, `claims` | | W (hops, gossip, compare notes) | W (decay, town truth) | W (newcomers) |
| `evidence`, `items` | | W (deeds, witnesses, traces) | | |
| minds (`needs`, `goals`, `grudge`, `resist`, `standing`, `drift`) | | | W (agenda, decay) | W (goals, drift) |
| `it`, `picture`, `truth` | | | W | W (reckoning) |
| `rel` | W (marks) | W (meets) | | W (drift) |
| `img`, `suspect` | W (effects of It's own message) | | | |
| `domains`, `left` | | | W | W |
| `mems`, `said` | W (`said`) | | W (capsules) | |
| `log` | W | W | W | compact |

## 5. Frozen plans

A **plan** is the Overmind's decision, stored as data. It is written by `decide()` on a tick and not changed afterwards.

```
plan: { id: "p_<day>_<n>", person, act, when, due: {day, minute}, channel, stance, topic, tactic,
        reveal: [fact ids, "new:<topic>"], effects: [...], voice, len, state, born: {day, minute},
        callId? }
state: frozen -> due -> shown | lapsed
```

- **Plan id** `p_<day>_<n>` where n counts plans born on that day.
- A plan keeps the **seed context**: its decisions are already fixed, so showing it later gives the same stance.
- **Words are not part of a plan.** They are written when the plan is shown (section 7).

## 6. Skips

A skip runs the same ticks fast: minute ticks for `+30 min` and `+1 h`; hour ticks and the day tick for day skips. No tick skips a step, so the world after a skip equals the world after stepping, except for the words, which are never written for plans nobody sees.

### Interrupts

A skip stops at the first of these. It stops **at the minute the cause happens**, then the live clock resumes.

| Id | Interrupt |
|---|---|
| I1 | a chat message or a call from a person to It becomes due and the person is at the computer; the interrupt is `reply-due` (a reply to It's message or an initiative: plan `act` is `answer`, `initiate` or `call` and its status allows it) |
| I2 | a mail, forum post or Courier item addressed to It, or marked important by its plan, arrives; ordinary ambient mail does not stop the skip (it is coalesced and announced when the skip ends, as today) |
| I3 | an event of the story or pool with `stop: true` (today: the next day in `STORY`) |
| I4 | a person in It's contact list leaves town (the day it happens) |
| I5 | an exposure of It (`exposed` log entry, BUSTED!) |
| I6 | the end of the turn |
| I7 | the player stops the skip |

**Not interrupts:** rumour hops, NPC to NPC talks, status changes, decay, domain changes, memory capsules, plans whose person is not able to write (offline).

A skip never **starts** blocked by an unanswered message. With a model on, the words of a reply cannot be written inside a tick. `CLOCK.wait` therefore stops at the minute a reply is due to a person who is at the computer (the interrupt `reply-due`, with 0 minutes when the reply is already overdue), and the session sets the `reply` hold ([messenger-presence.md](messenger-presence.md)). Under that hold the presence loop still runs (the person notices, types, the words arrive) but the clock does not move, and the time button shows "czekam…". The hold ends when nothing is owed. If the words do not come within 20 beats, the offline voice answers (`CLOCK.answerDue`), so the game never hangs. The reply is stamped with its due minute, not with the minute the words arrived. Without a model the reply is written offline inside the skip. A reply due while the person is away or offline is not I1; it lands when they are back.

## 7. Decide in the tick, words when shown

### 7.1 Principle

1. **The tick decides** (plan, due time, voice).
2. **The words are written when shown**: a language-model call, or the bank line, made from the frozen plan.
3. **A skip never writes words nobody reads.**

### 7.2 When the words are written

| Channel | Words written | Notes |
|---|---|---|
| chat | when "pisze..." starts (step 5 of the minute tick) | the model latency hides in the typing time; the bank line covers a failure |
| phone | when it rings (parked) | |
| mail | on arrival in the live window; for mail that arrived inside a skip: at the end of the skip for the five newest, the rest when opened (the list shows a bank subject until then) | |
| forum, Courier | when the page is opened | |
| status description | when the buddy list is next drawn after the plan is due | one short line, bank first |

### 7.3 Late wording

When words are written later than the due time, the call carries `late:<minutes>` and the number of unread messages (`@CHAN`, see [wcl.md](wcl.md#wcl-planned-records)), as `opts.presence` does today in `PRESENCE.startAnswer`. The plan is not recomputed. The model is told the world state of the moment (the subgraph is built at call time).

### 7.4 Which effects apply when

| Effect | Applied |
|---|---|
| `pried`, `close_thread`, `suspicion`, `image`, `relation`, `warn` | at the tick when the plan becomes due (they follow from what It did and the person's decision, not from reading) |
| `reveal_fact` (It learns a fact) | when the line is **shown** |
| `new_fact` (`BIO`) | when the line is shown, from the model's `BIO` op |
| capsule (`MEM`) | at the night job |

So the world never depends on whether the player opened a chat; what It *knows* does.

### 7.5 A frozen plan that is never opened

| Case | Result |
|---|---|
| chat plan not shown after 3 days | `lapsed`. The tick effects stay. No words, no `reveal_fact`, no `BIO`. The person's capsule records that Marek answered and It did not read it (an event `talk` with `read: false`). |
| mail or forum plan not opened until the end of the turn | `lapsed`, same rule. |
| the person left town before it was shown | `lapsed`; effects that were tick effects stay. |
| the thread was closed, or the fact was superseded, before it was shown | the plan is shown as frozen; the subgraph is built at call time, so the model sees the current state. The engine drops a `reveal` of a superseded fact. |

A lapsed plan is never worded later. The expiry is a tunable (assumption B3).

## 7a. Deadlines of content

A line may carry `until`, an absolute game minute, when it is about a moment: tonight, a break, an auction, a meeting hour. Weekly rows set it as an hour of the same day.

- After that minute the matter on EGO's list lapses ([game-model.md](game-model.md), EGO's list of matters). An answer is then an answer after the fact: the engine marks the reply plan `late:stale` and the person says once that it is too late.
- An ordinary line with no `until` goes stale for this purpose ten hours after it was seen.
- This is separate from a frozen plan that lapses because it was never shown (7.5).

## 8. One LLM queue per person

- Calls for one person run **in event order**: a capsule job first, then the person's plans in due order. Calls for different persons run in parallel, up to the provider limit of the server.
- Queue entry: `{call: speak|memory|classify|teach, plan?, person, queued at}`.
- A job that fails (timeout, limit, rejection) ends with the bank line of the **same plan**; the entry is marked `via:offline` in the dataset ([overmind-architecture.md](overmind-architecture.md#4-when-the-llm-is-called)).
- The Overmind's `voice` field and the daily call budget decide whether a plan is queued for the model at all (`voice:llm`) or goes straight to the bank (`voice:bank`).
- `classify` for a player message is not in the person's queue: it runs before the plan is made.

## 9. Determinism

Every random choice in the engine is a roll from `WORLD.rng`:

```
roll(key) = rng( seed | day | minute | kind | id1 | id2 | ... )()      // one fresh generator per decision
```

| Part | Meaning |
|---|---|
| `seed` | the timeline seed (`world.seed`) |
| `day`, `minute` | the tick's time; `minute` is `-1` for day-level decisions |
| `kind` | the purpose, such as `jitter`, `notice`, `meet`, `hop`, `status`, `pick` |
| ids | the persons, subject and predicate involved, in a fixed order |

Rules:
- Same seed and same inputs give the same plans and the same graph effects. Order of decisions never matters, because every roll builds its own generator (as `roll` does today).
- **Not deterministic:** the model's words, and so any `BIO` fact. The timeline's save is the source of truth for facts created in play. Replays and tests use recorded model outputs from the dataset, keyed by plan id.
- Real time (`Date.now`, the 1-second loop) changes **when** a thing becomes visible on the screen, never **what** the plan or the graph effect is.
- A skip and stepping give the same plans, because the roll keys use game time only.

## 10. Places in routines

Today a routine slot is `[from_minute, status]`. In this model it is `[from_minute, status, place]`.

| Slot field | Meaning |
|---|---|
| `from_minute` | minute of the day the slot starts (with the seeded jitter as today) |
| `status` | `online`, `away`, `offline` |
| `place` | a place id from [world-vocabulary.md](world-vocabulary.md) |

Rules:
- `home` with `online` means at the computer; with `away` at home but busy; `offline` can be at home (asleep) or elsewhere (`elektrobud`, `dom_kultury`, `outside`).
- The hour tick writes `at` from the slot of the hour. The minute tick uses only `status`.
- Meetings (section 3.2) use `at`: persons at the same place can talk face to face; this prepares the later **town view**, which is only a window on the hour tick and adds no logic.

## 11. Mapping today's code to this model

| Today | In this model | Change |
|---|---|---|
| `main.js` `setInterval` 30 s: `state.minute++`, `PRESENCE.tick`, `save()` | minute tick, step 1 and 2 | wrap as `TIME.minute`; no hour tick today |
| `PRESENCE.pump` (1 s), `startAnswer`, `typingMs`, `noticeSeconds` | minute tick steps 4 to 6 | the plan replaces the queue entry; words asked from the frozen plan |
| `PRESENCE.enqueue` (`state.presence.queue`, one entry per person) | `plans` with state | the queue becomes plans; saved in the graph |
| `ROUTINE` in `presence.js` (`[from, status]`) | routine with a place | add the place; move to the sheets later |
| `PRESENCE.routine` jitter `hash(id:day:i)` (own FNV hash, no seed) | roll keyed by seed | **change**: key by timeline seed |
| `PRESENCE.noticeSeconds` hash `id:day:minute:n` | roll keyed by seed | same change |
| `time-wait` +30 and +60 in `ui.js`: sets `state.minute` directly, then `PRESENCE.tick` | N minute ticks run fast, hour tick when an hour is crossed, interrupts | **change**: no step is skipped |
| `advancePlay` and `advanceTo` (day loop, stops at the next `STORY` day, blocked by pending replies) | day ticks plus offstage hour ticks, with interrupts I1 to I7 | **change**: add interrupts; remove the pending block |
| `dayOpen` (`day++`, 18:15, `PRESENCE.tick`) | step D7 | unchanged in effect |
| `PIPE.applyDay` = `tickDay` (`WORLD.catchUp`) then `OFFLINE.director` then `syncTraces` | D3 then hour ticks (director's work as `decide`) then presentation | the director's daily hops move to the hour tick; the daily cap stays |
| `WORLD.dayTick` (decay, domains, `autoReversal`, depart) | D3 | unchanged order |
| `dayClose` (episode or ambient, `advanceOvermind`, ladder, `townAmbient`) | D6 | event pool replaces the `STORY` calendar over time |
| `WORLD.autoSpread` (one seeded hop per thread per day) | hour tick step 3 | hops spread over the hours |
| `world.mem[npc]` (one string, a `MEM` op) | nightly capsule job D2, `mems` | new job; nothing writes a capsule every night today |
| `LLMHOOK.reply` asked at notice time | the words call at "pisze..." start | already close; the call is built from the plan |
| `MAX_DAY = 90` | turn length | becomes a per-turn constant; the turn tick is new |
| `initial()` first day 19:42 and `dayOpen` 18:15 | one window start | **inconsistency**: day 0 starts later than later days; pick one (assumption B1) |

## 12. Phone

Parked. When it returns it runs on the minute tick like the messenger and its words follow section 7.2 (the opening line is generated while it rings). The voice is a speech synthesis of the line; nothing in the time model depends on it.

## 13. Assumptions

| Id | Assumption |
|---|---|
| B1 | The live window opens at 18:15 on every day, including day 0; the 19:42 start of the first day is a scripted detail to keep or drop. |
| B2 | The hour tick also runs at the hours 00:00 to 18:00 of each day (offstage), so a person who is at work or asleep is simulated. |
| B3 | A chat plan lapses after 3 days, a mail or forum plan at the end of the turn. |
| B4 | At most one meeting talk per person per hour; the per-day hop limit stays one per belief. |
| B5 | Mail that arrives inside a skip is worded at the end of the skip for the five newest items only. |
| B6 | D2 (capsules) is requested before D3 so a capsule sees only the talk of day `d`; the order inside the per-person queue guarantees the capsule is written before the person's first call of day `d+1`. |
| B8 | Gossip lowers belief strength by 0.1 per hop; the compare-notes chance is `relation closeness / 100 x A / 100`, tuned later. |
| B9 | The reckoning reads the same state that the snapshot (T2) stored, so what the player is shown equals what is saved. |
| B7 | Interrupt I1 also stops a short skip (+30 min, +1 h), so the player never sees an answer scroll by during a skip. |
