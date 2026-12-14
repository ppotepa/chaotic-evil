# Core review: what we are building and what the core needs

> The current plan is [ROADMAP.md](../ROADMAP.md). `@ASK` here is `@PLAN` in [game-model.md](game-model.md); `@BIO` and the `BIO` op are kept and extended by the canon ledger (game-model 5.4).

Review of 2026-12-13. It checks that the plan and the code match, lists what the core of the application still lacks, and fixes the storage and data-safety decisions. Sources for the storage research are at the end.

## 1. What we agreed (check this first)

1. **The game.** It is an unreliable villain who puts himself in the best light. Turn 1 runs in Wierzbin, autumn 2006, with nine people. The full game is 52 half-year turns ([game-structure.md](game-structure.md)). Inside a turn the town runs in real time.
2. **The messenger behaves like 2006 Gadu-Gadu.**
   - Statuses follow each person's day.
   - Replies come late or not at all.
   - Silence is ambiguous.
   - See [messenger-presence.md](messenger-presence.md).
3. **It's messages are tactics, not small talk.** "How is your mum" can be fake concern to extract a fact. Each person reacts according to their character, their relation to It and their history:
   - **open up:** share a fact;
   - **stay vague;**
   - **deflect;**
   - **shut the thread:** "a co cie moja mama obchodzi".

   Every reaction has consequences: It gains material, the person grows wary, people warn each other.
4. **Characters have facts.** Each person has a sheet of facts about their own life (family, home, work, habits).
   - **Missing facts are created on demand.** When It asks about something the sheet lacks and the person opens up, a new fact is created, checked by the engine and kept. From then on it is true.
   - **Closed doors create nothing.** A person who deflects or shuts the thread reveals nothing, so no fact is created.
5. **People talk to each other in real time** and groups share knowledge. A lie told to one club member can come back from another.
6. **Engine decides, model speaks.** The engine owns everything with consequences: tactics, stance, facts, beliefs, spread, life domains, departures. The language model only turns a decision into one or two lines in the person's voice. It may also propose a missing fact, which the engine checks.
7. **Online now, offline later.** The model is on by default. Every call is recorded with the engine's decision, so that a small offline model can later be trained on decision → line pairs.
8. **The boundaries stand:**
   - no identity, sexual or health accusations;
   - minors only as background;
   - no self-harm;
   - ruin means leaving town;
   - no visible meters.

**Decided 2026-12-13:**
- **Timelines.** Every new game is a new timeline with its own seed. Facts created in play live in that timeline's save; authored sheets are the shared starting canon. See [overmind-architecture.md](overmind-architecture.md#9-timelines).
- **Process.** Documents first; only the browser prototype is implemented.
- **Phone.** Parked; when it returns, it uses speech synthesis.

**Open decisions** (owner):
- **Range of years.** 52 half-year turns are 26 years; "20 years" are 40 turns.
- **Length of turn 1.** 90 days, or a half year.

## 2. What exists (verified 2026-12-13)

| Area | State | Evidence |
|---|---|---|
| Desktop prototype, PL/EN, capture, mail, web, phone | works | browser suite: capture, seasonPL, seasonEN |
| WCL language and validator | works | tests/wcl (72+) |
| World model: beliefs with source chains, spread, mutation, life domains, departure, It's image | works, tuning wrong (see F1) | tests/world (81) |
| PIPE: one path for model and offline ops | works | tests/world, tests/llm |
| Local server, providers (opencode, claude, codex, tokenharbor, stub), limits, logs | works | tests/server, live opencode runs |
| Model on by default, dataset recording, export | works | chatModel live run, tests/server/dataset |
| Overmind dev panel (`?dev`) | works | devPanel scenario |
| Presence (routines, delayed replies, typing time, batching, away) | waves 1–2 done | tests/presence, presenceAway |
| Character facts, tactics, stance matrix | missing | — |
| NPC↔NPC talk in real time, group knowledge | missing (spread runs once a day) | — |

Totals: `npm test` 300 tests, 297 pass, 3 live tests skipped; `npm run test:browser` 6 scenarios pass.

## 3. Findings

| # | Finding | Impact | Fix |
|---|---|---|---|
| **F1** | **Rumours evaporate.** A season where It doubts at every choice ends with **0 beliefs and no departure**. Beliefs drop under the forget threshold (`decayBelow: 30`) within about two weeks unless refreshed. | The core promise (consequences accumulate) does not hold without the model's help. | Retune durability per predicate. Add belief **residue**: a forgotten rumour leaves a weak trace that the next claim on the same person revives. Add a season test: the adversarial run must end with at least one person ruined. |
| **F2** | **No street traces.** Forum and Courier posts are no longer generated since the ladder left the default path (`street 0` in both browser seasons). | The world feels silent. | The offline director produces POST ops from log events; the model writes them when online. |
| **F3** | **Old paths (removed since).** The ladder engine (`ladder.js`, `state.engine==='ladder'`), the hosted Mark chat (`marekChat`, `ruin/client/marek.client.js`, `/api/npc-dialogue`) and the `online/` leftovers still exist. | Two ways of doing the same thing; agents read dead code. | Keep the ladder only as the offline fallback. Remove the hosted Mark path once the WCL reply path covers it (it does now). Resolved 2026-12-13: hosted Mark path removed from state.js, ui.js and the settings screen (ladder engine kept as offline fallback). |
| **F4** | **No character facts.** The prompt's knowledge rule ("use only what the input contains") with an empty biography makes Mark answer that he knows nothing about his own mother. | Replies feel hollow. | Character sheets, the `@BIO` record and the `BIO` op (section 4). |
| **F5** | **Understanding is a keyword gate for claims only.** Nothing recognises tactics (fake concern, triangulation, insinuation) or topics (family, money, work). | No stance, no consequences for prying. | Tactic and topic recognition: rules first, the model only when the rules are unsure (section 4). |
| **F6** | **The dataset records prompts and answers but not the engine's decision.** | An offline model could not learn decision → line. | Record tactic, topic, stance, facts used and facts created with every call. |
| **F7** | **Relations are one-way.** It's image of each person is kept; person↔person relations are a fixed friendship list (`FRIEND_EDGES`). | People cannot fall out or grow close. | Relation edges between people, changed by events (section 4). |
| **F8** | **Save size.** One season is about 64 KB in localStorage (world 23 KB, chats 22 KB, mail 11 KB). 52 turns at this rate is about 3.3 MB, close to the usual ~5 MB localStorage limit, before facts and group knowledge. | The save will not fit by mid-game. | A snapshot per turn and IndexedDB for the run (section 5). |
| **F9** | **Call limits** of 12 per game day and 500 per server run were set for a paid provider. | Data gathering stops early. | Make 60/day and 5000/run the defaults for free providers. Resolved 2026-12-13: defaults are 60 per day and 5000 per run (ruin/lib/limits.mjs, config.mjs). |
| **F10** | **Fixed: the validator rejected good replies over a mood** (a210eea). | — | Done. |
| **F12** | **One timeline for every game.** `world.seed` is always `wierzbin`, and presence jitter hashes `id:day` without a seed. | Every new game plays the same. | A seed per new game (T1), used by every roll, including presence. Resolved 2026-12-13: newGame sets a random base36 world.seed (fixed seed can be passed); presence jitter hashes seed, id and day. |
| **F13** | **Skips block on a pending reply.** `advancePlay` refuses to skip while a reply is pending, while messenger-presence.md says skips never block. | Waiting for an away person stalls time controls. | Skips run the ticks and resolve due replies (T1). Resolved 2026-12-13: skips no longer refuse; queued replies stay queued until the person is reachable. |
| **F14** | **Day 0 starts at 19:42; later days at 18:15.** | Routines see a different evening on day 0. | One opening time, or document day 0 as the exception (T1). Resolved 2026-12-13: documented as the intro exception: day 0 opens at 19:42, comment at initial() in state.js. |
| **F15** | **Robert "runs the forum"** in `PEOPLE` and the personas, while the vocabulary and the sheets make Jacek the moderator and Robert the technical admin. | The model hears two versions. | Align `PEOPLE` and personas with the sheets (C2). Resolved 2026-12-13: Robert is the technical admin, Jacek the moderator in PEOPLE and personas. |
| **F16** | **Tomek's routine** (offline 20:00–21:30) clashes with his sheet (shift work), and the story later gives him a new job. | Presence and facts disagree. | Routines move into the character sheets as their single source (C2). Resolved 2026-12-13: Tomek works plant shifts; his routine follows evening/night shift weeks. |
| **F11** | `LLM.reset()` and `PRESENCE.reset()` are now called on New Game. Load from a save does not call them yet. | A late reply of the old game could land in the new one. | Call them in the load path too. Resolved 2026-12-13: Continue calls LLM.reset() and PRESENCE.reset() like New Game. |

## 4. Target core

### 4.1 World graph
A single in-memory graph per game. The engine owns it, it is deterministic and it is serialised in the save.

| Node | Fields | Notes |
|---|---|---|
| `person` | id, name forms, 6 parameters, style, privacy per topic, routine | the nine plus the side pool |
| `group` | id, members | club, forum, former company, families, neighbours |
| `fact` | id, about (person), topic, text PL/EN, privacy, status `canon` or `new`, origin (authored or call id) | the character sheets |
| `belief` | holder, subject, predicate, confidence, source chain, evidence | exists today |
| `event` | day, minute, kind, actors | exists as the world log |
| `capture` | provenance | exists |
| `tactic` | id, signals, default stances | catalog, data only |

| Edge | Meaning |
|---|---|
| `knows(person → fact)` | who knows it, from whom, since when (a fact told to It is known to It) |
| `relation(person ↔ person)` | trust, closeness, history marks (lied, pried, saw through) |
| `image(person → It)` | the four image dimensions (exists) |
| `member(person → group)` | group knowledge = union of members' `knows` with source chains |
| `remembers(person → event)` | memory capsule (exists as `mem`) |

### 4.2 One message, end to end
1. **Understand.** Tactic, topic, mentioned people. Rules and keyword patterns first, at no cost. The model's `classify` task runs only when the rules are unsure. Later a small classifier trained on the dataset replaces it.
2. **Decide (engine).** The stance comes from a matrix of:
   - tactic;
   - topic privacy for this person;
   - relation and image;
   - mood and life situation;
   - history: pried before, caught lying.

   The engine also decides which facts may be revealed and the consequences:
   - It learns a fact;
   - suspicion moves;
   - the thread closes;
   - a warning to the group is queued.
3. **Retrieve.** The subgraph this person needs: the facts on the topic, beliefs about the people mentioned and recent messages. It is encoded as WCL: `@ASK tactic topic stance`, `@BIO` facts, and the existing records.
4. **Speak.**
   - **Online:** one model call writes one or two lines. If the stance is open and a fact is missing, the model may add a `BIO` op that proposes it.
   - **Offline:** a per-person line bank keyed by stance × topic, in the person's style, filled from their facts.
5. **Validate and apply.** WCL validation, then `WORLD.applyOps`. A new fact is checked against:
   - the allowed topics;
   - the excluded content;
   - contradictions with existing facts;
   - other town people it might name.
6. **Record.** The dataset line carries the decision (tactic, topic, stance, facts used and created) next to the prompt, the answer and the verdict.

### 4.3 Real time
Presence decides **when** things happen; the engine decides **what**.
- **Inside a turn.** A scheduler runs NPC↔NPC exchanges on the clock (a spread hop becomes a conversation at a time when both are online). It sees only traces: a status description, a post, a forwarded capture, someone quoting someone.
- **Between turns.** The engine advances the half year in coarse steps, and the next turn opens with what changed.

### 4.4 Model use (cost)

| Task | Who | Calls |
|---|---|---|
| words of a person in chat and mail | model | one per answered message |
| a missing fact | model proposes, engine checks | inside the same call |
| tactic or topic when rules are unsure | model | rare |
| forum, Courier, status descriptions | model | at most one per game day |
| stance, beliefs, spread, consequences, departures, presence | engine | none |

On the free DeepSeek Flash through OpenCode this costs nothing. The prompt stays short because it carries only the subgraph the person needs.

## 5. Storage

Sizes decide this. Turn 1 has 9 people and a few hundred beliefs and log entries. Fifty-two turns may reach tens of people, a few thousand facts and tens of thousands of events. That is a small graph: it fits in memory and needs no graph database.

| Data | Where | Why |
|---|---|---|
| **Canon** (people, routines, facts with status canon, tactics, line banks) | Markdown sheets in the repo (`docs/characters/<id>.md` for people to read and edit), compiled by a script to one JSON bundle the browser loads | works from `file://`, reviewable in git, no runtime dependency |
| **A game run** (the world graph, chats, mail) | in memory in the browser; saved as JSON, one snapshot per turn plus the current turn. When it outgrows localStorage, move to IndexedDB (built into every browser, no library). | offline-first, deterministic, the headless tests keep working |
| **Server data** (dataset, facts awaiting review, presence and outcome statistics) | **SQLite through `node:sqlite`**, built into Node: tables `node(id, kind, json)`, `edge(src, kind, dst, json)`, `call`, `verdict`, `fact_pending`, with FTS5 for searching facts and recursive queries for graph walks. The JSONL files stay as the append-only raw log. | No dependency. Verified locally: Node 24.19, SQLite 3.53, FTS5, JSON functions, recursive CTE. `node:sqlite` is a release candidate (stability 1.2) since Node 24.15. |

Options considered and rejected for now:

| Option | Why not |
|---|---|
| **Neo4j** | a separate JVM server, far more than a graph of this size needs |
| **Kùzu** (embedded graph DB) | the project was archived in October 2025; only forks remain |
| **DuckDB + DuckPGQ** | a community extension, still under development and tied to specific DuckDB versions |
| **SQLite WASM in the browser** (OPFS) | works only in a worker, the full VFS needs COOP/COEP headers, and it would not run from `file://`. Worth revisiting for the offline mode if IndexedDB is not enough. |

## 6. Data safety

- **Everything recorded lives under `ruin/data/`**:
  - `dataset/`;
  - `train.jsonl`;
  - the future `world.sqlite`;
  - `facts-pending`.

  The folder is git-ignored, and so are `*.sqlite`, `*.db`, their WAL and SHM files, and `*.jsonl` outside test fixtures.
- **Keys never leave `.env`.** `.env` and `.dev.vars` are git-ignored and their values are never logged; providers never see them in prompts, and the dataset never holds headers.
- **`tests/repo/ignore.test.mjs` fails the suite** when any of these paths stops being ignored, or when a sensitive file is tracked.
- **Agents never run `git add -A`, stash, commit or push** in the shared tree (AGENTS.md). The coordinator stages named paths.
- **The dataset holds the player's own messages.** Read it before sharing it with anyone.

## 7. Plan for the core (waves)

| Wave | Content | Done when |
|---|---|---|
| **C0** | Fix F1 (residue, durability), F2 (street posts from the offline director), F9 (limits), F11 (reset on load); remove the hosted Mark path (F3) | the adversarial season ends with a departure and street posts; browser seasons show street > 0 |
| **C1** | Graph schema in code: fact and relation edges, group membership, the graph in the save (older saves are reset), snapshot per turn; `docs/world-graph.md` | world tests on the new edges; older saves are reset |
| **C2** | Character sheets for the nine (owner review), compiled bundle, `@BIO` in WCL | the model answers about family and home from the sheet; a test checks consistency over repeated questions |
| **C3** | Tactics catalog and recognition (rules), stance matrix, consequences (thread closed, pried mark, warning), `@ASK` in WCL; offline line banks per stance × topic | unit tests per tactic × person type; a browser scenario where prying twice closes the thread |
| **C4** | `BIO` op: facts created in play, checked, kept in the timeline's save; on the server they are also recorded (SQLite) for review and for training; `npm run characters:review` can promote good ones into the shared starting canon | a new fact is reused in the next answer in the same timeline; a new game does not know it |
| **C5** | Dataset with the engine's decision (plan and outcome); dev panel shows tactic → stance → facts → line | export yields decision → line pairs |
| **C6** | NPC↔NPC conversations on the clock and group knowledge; presence waves 3–5 | a lie told to one member comes back from another within a turn |

Each wave adds tests first, runs `npm run check`, updates [CONTEXT.md](CONTEXT.md), and is committed by the coordinator.

## Sources
- `node:sqlite` stability: [Node.js docs (v26.3)](https://r2.nodejs.org/api/sqlite.html), [Node.js docs (v25.8)](https://nodejs.org/download/release/v25.8.0/docs/api/sqlite.html), [node:sqlite overview](https://flaviocopes.com/node-sqlite)
- Kùzu archived: [The Register, 2025-10-14](https://www.theregister.com/2025/10/14/kuzudb_abandoned/), [kuzudb/kuzu on GitHub](https://github.com/kuzudb/kuzu), [PuppyGraph: What is KuzuDB](https://www.puppygraph.com/blog/what-is-kuzudb)
- DuckPGQ status: [DuckDB community extension page](https://duckdb.org/community_extensions/extensions/duckpgq.html), [DuckDB graph queries guide](https://duckdb.org/docs/preview/guides/sql_features/graph_queries)
- SQLite WASM persistence: [sqlite.org persistence notes](https://sqlite.org/wasm/doc/trunk/persistence.md), [Chrome for Developers: SQLite Wasm with OPFS](https://developer.chrome.com/blog/sqlite-wasm-in-the-browser-backed-by-the-origin-private-file-system)
