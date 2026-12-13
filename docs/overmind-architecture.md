# Overmind architecture: engine, micro-model, language model, WCL

Summary of the design agreed on 2026-12-13.

**Scope for now.** Documents first, then only the browser prototype is implemented. WCL (the project's context language, called MCL in discussion) describes **only the game world and its universe**: people, places, facts, beliefs, events, plans. It is not a general-purpose format and carries nothing outside the fiction. It supersedes the "who does what" parts of [overmind-llm.md](overmind-llm.md) and builds on [core-review.md](core-review.md), [messenger-presence.md](messenger-presence.md) and [game-structure.md](game-structure.md).

## 1. Four roles

| Role | What it is | Owns | Never does |
|---|---|---|---|
| **Engine** | deterministic code: the world graph, rules, validation | state, hard rules (content boundaries, one life step a day, departure as the only end), applying every change | write prose |
| **Overmind** | a decision **policy**: first rules, later a **micro neural model** (tens of thousands of weights, runs in the browser in under a millisecond) | every decision: stance, whether and when to answer, what to reveal, consequences, who talks to whom on a tick, **whether the language model is used and how** | write prose; break an engine rule (the engine clamps it) |
| **Language model (LLM)** | a provider through the local server | the **words** of a decision (chat, phone, mail, posts), proposals of missing facts, nightly memory capsules, and **teacher labels** for the Overmind | decide anything with consequences |
| **Time** | ticks and presence | **when** things happen | decide what happens |

The line between them is the **plan**: the Overmind emits a plan, the engine checks and applies it, and the LLM (or the offline bank) turns it into words.

## 2. The Overmind contract

`decide(state, event) -> plan`. Rules and the micro-model implement the same interface. A flag switches between them, and the dev panel shows both side by side with probabilities.

**Input features**, all numbers and ids taken from the graph:
- the person: 6 parameters, style, topic privacy;
- the relation: It's image, the relation to It, history marks (pried, lied, saw through);
- the event: the recognised tactic and topic, the people mentioned;
- the context: mood, life domains, the time, the person's status and place.

**Plan** (output):

| Field | Values |
|---|---|
| `act` | answer · ignore · initiate · call · post · spread |
| `when` | delay bucket (now, seconds, minutes, later today, tomorrow) |
| `stance` | open · vague · deflect · shut |
| `reveal` | fact ids allowed, or `new:<topic>` (a missing fact may be created) |
| `effects` | suspicion ±, thread closed, pried mark, warn group, image deltas |
| `voice` | `llm` (needs the model) · `bank` (offline line is enough) · `none` |
| `length` | short · normal |

The **`voice` field is how the Overmind controls the use of the LLM**. Greetings, small acknowledgements and shut doors can come from the bank. Moments that matter call the model:
- an open answer;
- a new fact;
- a confrontation;
- the first message of the day;
- a call.

The field also carries a daily budget, so the Overmind spends model calls where they count.

**Safety net.** The engine validates every plan exactly as it validates WCL ops today. A plan that breaks a rule is clamped, never applied as is.

## 3. Time

| Tick | Runs | Does |
|---|---|---|
| **minute** | live, only in the **messenger and phone** | statuses, notice delay, typing, ringing; due plans become visible |
| **hour** | on the clock and during skips | Overmind for all pairs: who writes to whom, who meets whom (same place), rumour hops, status descriptions, who decides to contact It |
| **day** (night) | at the day change | decay and rumour residue, life domains, departures, posts and mail plans, **memory capsules** (LLM, one call per person who spoke with It) |
| **turn** (half a year) | between turns | coarse simulation, summary, new content |

- **A skip is the same ticks run fast**, never another code path, and it stops at interrupts: a message to It, a call, an important event.
- **Real time stays in the messenger and the phone.** Mail, forum, Courier and web pages carry the time of their tick and wait to be read.
- **Routines get places** (culture house, home at the computer, shop). The hour tick uses them for offline meetings, and a later **town view** is only a window on the hour tick.

## 4. When the LLM is called

1. **The decision is frozen in the tick; the words are written when shown.**
   - **Chat:** when "pisze..." starts.
   - **Mail:** on arrival.
   - **Forum and Courier:** when opened.
   - **Skips:** never generate words nobody reads; they are written later from the same frozen plan.
2. **One queue per person.** Calls for one person run in event order, so memory never runs ahead of the talk.
3. **Every call is the same shape:** the plan, then the facts about the speaker, then the memory capsule, then "what I already said on this topic", then the last messages. The stable parts come first, so a provider's prompt cache can reuse them.
4. **Memory capsules are written nightly.** This is the main glue between days.
5. **Classification by the LLM only when the rules and the small text classifier are unsure.**
6. **A failure costs nothing.** Timeout, limit or rejection gives the bank line of the **same plan**. The world never depends on the model.

### Phone (real time, parked: section 10)
- **Ringing.** The Overmind decides whether the person answers, rings back or lets it ring.
- **Opening line.** It is generated while the phone rings, which hides the latency. If the line is not ready, a filler from the bank ("halo? … no czesc") buys a few seconds.
- **The call.** The call is short and turn-based: It picks or types, the person answers.
- **Voice.** Speech synthesis reads the line (decided; the phone itself is parked, section 10).
- **The plan sets the length:** a shut stance is one line and the person hangs up.

## 5. WCL: the project's own context language

WCL exists today as line-based records in, ops out, validated ([wcl.md](wcl.md)). The planned records make it decision-first and cheaper.

**Principles**
- **Ids and fixed vocabularies everywhere.** Prose appears only inside quotes: chat lines, fact texts. One record per line, a fixed order, no JSON.
- **The plan leads the variable part.** After the stable prefix (system, persona, facts), `@PLAN` is the first record of the variable suffix: the model reads what to do before the context of this call, so it does not infer decisions ([wcl.md](wcl.md#wcl-planned-records)).
- **Only the subgraph the speaker needs:** their facts on the topic, beliefs about the people mentioned, the capsule and the last messages. Nothing else.
- **Stable prefix, variable suffix.** System, persona and facts change rarely and come first; the plan and messages change per call and come last.
- **The same language both ways.** The output ops are the ones the engine applies; the dataset stores input and output in WCL. The future offline model reads and writes WCL too.

**New input records**

| Record | Example | Purpose |
|---|---|---|
| `@PLAN` | `@PLAN adam act:answer stance:shut topic:family tactic:fake_concern len:short` | the Overmind decision to voice |
| `@BIO` | `@BIO adam family f12 "mieszka z matka na osiedlu"` | facts the speaker may use (ids for consistency) |
| `@SAID` | `@SAID adam family "mama ok, kregoslup dalej boli" d3` | what they already said on the topic |
| `@CHAN` | `@CHAN phone` / `@CHAN chat` / `@CHAN mail` | channel and its form |

**New output ops**

| Op | Example | Checked by the engine |
|---|---|---|
| `BIO` | `BIO adam family "matka Teresa, emerytowana pielegniarka"` | allowed only when the plan says `reveal:new:<topic>`; topic list, exclusions, no contradiction, no new town people |
| `LABEL` (teacher task) | `LABEL kasia stance:deflect why:money_private` | the teacher's opinion of what a person would do; never applied to the world, only recorded |

**Tasks:** `speak` (chat, phone, mail, post), `classify` (tactic, topic, mentions), `memory` (nightly capsule), `teach` (offline labelling, see section 6). Every task has a character budget and a golden prompt test, as today.

## 6. The LLM as a data source

Every call becomes training data. The dataset line holds the WCL in and out, the **plan**, the verdict and the outcome. Three teachers feed the Overmind and the offline voice.

| Teacher | Gives | Used for |
|---|---|---|
| **Rules** | a plan for every situation, from day one | first training of the micro Overmind (it imitates the rules) |
| **LLM teacher** (`teach` task, offline batches over recorded situations) | "how would Kasia react to this?" as `LABEL` | correcting the micro-model where the rules are crude |
| **Play** | what happened next: the thread closed, the person warned others, It was BUSTED | later tuning and evaluation |

The same recordings also give:
- **Offline voice:** plan + facts → line pairs, for a small local language model or a larger line bank.
- **Text classifier:** a small model for tactic and topic, trained on the `classify` answers.

## 7. Offline mode (later)

The pieces stay the same:
- the **micro Overmind** (already offline);
- the **text classifier** for tactic and topic;
- the **offline voice:** a small local model, or the bank with paraphrases harvested from recordings.

The game runs from `file://` with the same plans, only with simpler words.

## 8. Build order

| Wave | Content |
|---|---|
| C0 | rumours accumulate (residue, durability), street posts, call limits, reset on load, remove old paths |
| T1 | time model in code: hour tick, skips as the same ticks with interrupts, places in routines |
| C1 | world graph: facts, relations, groups, the graph in the save, snapshot per turn |
| C2 | character sheets for the nine (owner review), `@BIO` |
| C3 | tactics and topics recognised by rules; **`decide()` with the rules implementation**; `@PLAN`; bank lines per stance × topic; the `voice` field |
| C3b | **micro Overmind**: trained in Node on the rules (no dependencies, weights as JSON), switch and comparison in the dev panel |
| C4 | `BIO` op: facts created in play live in the timeline's save; also recorded on the server (SQLite) for review and training; good ones can be promoted to the starting canon |
| C5 | dataset (plan + outcome), `teach` task, export of the three kinds of pairs |
| C6 | NPC↔NPC talk on the hour tick, group knowledge; presence waves 3–5; phone calls in real time |

## 9. Timelines

Decided 2026-12-13.

- **Every new game is a new timeline.** Facts created in play (`BIO`), beliefs, relations and memories belong to that timeline and live in its save. Authored character sheets are the shared starting canon.
- **Each new game gets its own seed.** The engine stays deterministic *within* a timeline: the same seed and the same inputs give the same result, so tests, replays and dataset lines remain reproducible. Different games diverge.
- **For now the nine characters stay the same** in every timeline, because we are testing. Later, starting conditions vary per timeline:
  - which facts each person starts with (drawn from pools);
  - who knows whom and how well;
  - routines and secrets.
- **Goal: as little linearity as possible.** The fixed story schedule of turn 1 (`STORY`, 13 episodes on fixed days) is a prototype scaffold. The direction is event pools with conditions: the Overmind picks what happens from the state of the timeline, not from a calendar.
- **The dataset records the timeline seed** with every line, so training data from many timelines can be told apart.

## 10. Phone

Parked: its role in the game is not decided. When it comes back, it uses **speech synthesis** (the synthesised voice reads the lines), with the real-time rules of section 4.

## 11. Open decisions (owner)
- **Range of years.** "52 turns of half a year" is 26 years (2006–2032). "20 years" is 40 turns (2006–2026, matching the canon in PROJECT.md). One of the two numbers has to change.
- **Turn 1:** 90 days or half a year.
