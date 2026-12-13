# Overmind and the LLM

**Status:** specification. The browser prototype has a scripted Overmind (`OVERMIND` in `prototype/index.html`) and the opt-in Mark chat in [online/](../online/README.md). Everything else here is planned and will be built test-first, see [llm-roadmap.md](llm-roadmap.md).

## Idea

The game takes place in one fictional town, [Wierzbin](town.md). The player, It, mostly acts through out-of-context material: a cropped screenshot, a half-true remark, a word dropped in the right ear. The town then talks. Overmind is the layer that decides what the town believes, who tells whom, and what happens to people's lives as a result.

Overmind is split in two parts that must never be confused.

| Part | Owns | Never does |
|---|---|---|
| **Engine** (deterministic, tested) | world state, who knows what, the graph of who can talk to whom, rumour catalog, life domains, evidence provenance, limits, the save file, all validation | write prose |
| **LLM** (replaceable, fallible) | what NPCs say, classifying the player's free text into a catalog claim, proposing the day's events in the town, compressing memories | change state directly, invent people, topics or predicates, see anything an NPC does not know |

The LLM only *proposes* operations in [WCL](wcl.md). The engine validates each line and executes the allowed ones. A rejected line is dropped and logged. If a whole response is unusable the engine falls back to authored text.

## Why a context language

Free text between engine and model is expensive, unreliable and impossible to test. WCL is a compact line format used in both directions. It keeps prompts small (a few hundred tokens per call), makes output cheap to parse and lets tests replay recorded model output exactly.

## Calls

| Call | When | Input (WCL records) | Output (WCL ops) | Fallback |
|---|---|---|---|---|
| `reply` | the player sends a chat message or mail to an NPC | `@NPC @LIFE @KNOWS @BEL(that NPC's) @IMG @MEM @LAST @TASK reply` | `SAY`, optional `MEM`, `SUSPECT`, `IMG`, `SPREAD` | scripted reply (`freeReply`) |
| `classify` | free text or a mail with an attachment may contain a claim about someone | message, attachment provenance (`@CAP`) | `CLAIM` with a catalog predicate or `NONE` | keyword topic match (`topicOf`) |
| `director` | once per in-game day, after the scripted episode | town summary: active threads, beliefs above threshold, life domains, calendar | `SPREAD`, `LIFE`, `POST`, `MAIL`, `SAY` (NPC to It) | authored ladder content ([consequences.md](consequences.md)) |
| `memory` | when an NPC capsule grows past its limit | old capsule plus the last events | one `MEM` | truncate oldest |

Budget per in-game day: one `director` call, one `reply` or `classify` call per player message. The server enforces the limit, not the browser.

## Server endpoints and who validates what

The server holds no game state. The browser builds the WCL input with `WCL.encode` and posts it; the server wraps it with the task's system prompt (`ruin/prompts/`), calls the provider once, cleans the output and returns it. The browser runs `WCL.validate` with the full engine context and is the only authority.

| Endpoint | Tasks | Max tokens | Max lines kept |
|---|---|---|---|
| `POST /api/npc/reply` | `reply` (persona card of the addressed NPC added to the system prompt), `classify` (catalog ids added) | 220, 120 | 4, 2 |
| `POST /api/director/day` | `director` (catalog, circles rules, side pool, NPC voices added) | 600 | 12 |
| `POST /api/memory/compress` | `memory` | 160 | 1 |

Request: `{wcl, task, day?}`. Rejected with 400 and a `reason` before any provider call: task not allowed for the endpoint, `wcl` over 12,000 characters (`wcl_too_large`), text not starting with `@WCL 0` (`wcl_header`), `@TASK` record naming another task (`task_mismatch`).

| Layer | Checks |
|---|---|
| Server safety net (`cleanOutput`) | `WCL.parse`; keeps only op lines whose op is in `WCL.TASK_OPS[task]`; drops lines with excluded content (`WCL.excludedContent`); caps the line count; discards prose and code fences. Returns `{ok:true, raw, dropped}`. If no line survives: 502 `{fallback:true}`, like the Mark chat, and the browser plays scripted content. |
| Browser (authoritative) | `WCL.validate` with the live context: ids, names, language, catalog, beliefs, adjacency, stages, daily limits. Rejected lines are dropped and logged. |

The log holds counts only (`wclIn`, `wclOut`, `accepted` = lines kept, `rejected` = lines dropped); text only with `RUIN_LOG_WCL=1`.

## Knowledge boundary

An NPC prompt contains only that NPC's persona card, its capsule, its own beliefs and those of its direct neighbours in the graph, and the last messages with It. It cannot reveal what it has not been given. This gives the NPCs independent agency and uncertainty, as the project canon requires. The engine rejects a `SAY` that names a person, place or fact from outside the supplied context (a name list is checked).

## Content boundaries

Enforced by the validator, not only by prompts. See [rumour-catalog.md](rumour-catalog.md#excluded) for the list.

- Claims are drawn from a fixed catalog of predicates. The model may not coin new accusations.
- No accusations that target identity (orientation, health, origin, religion), no sexual offences, nothing involving minors, no instructions for harming a real person.
- Ruin ends in leaving town. The model never depicts or implies self-harm. Withdrawal and a low tone are allowed, escalation toward harm is not.
- Everything is fiction. Real organisations, brands and people are not actors.

## Providers

The model is configurable and the game works with none.

| `RUIN_LLM` | Backend | Notes |
|---|---|---|
| `tokenharbor` (default) | Token Harbor `chat/completions`, model `deepseek-v4.1-flash:free` | Key in `.env` as `TOKENHARBOR_API_KEY`. Free route only, never retries with a paid model. |
| `opencode` | local OpenCode (`opencode run`), preferably the same DeepSeek V4.1 Flash free model | no key stored in this repository |
| `claude` | local Claude Code (`claude -p`) | uses the user's own login |
| `codex` | local Codex (`codex exec`) | uses the user's own login |
| `off` | none | scripted play only |

`RUIN_MODEL` overrides the model where the backend allows it. CLI backends are spawned by the local server, one process per call, with a timeout. The exact flags of each CLI are verified when the adapter is written and recorded in [run-local.md](run-local.md). A hosted edition with a shared quota is possible later: the server already owns the key and the per-day limits, so hosting means putting the same server behind a rate limiter.

## Browser client

`prototype/js/llm-client.js` (UMD, headless-safe) and `prototype/js/llm-settings.js` (the Settings row). Tests: `tests/llm/`.

- **Opt-in per tab.** Off on every page load, never persisted, never in the save. Settings shows one checkbox and a neutral status line; no HUD, no meters. Never available on `file://` or when the page is not `http(s)`. The client probes `GET /api/health` once per tab and enables the option only if `configured` is `yes` and the provider is not `off`; it probes again only when the user toggles after a failure.
- **API.** `createLlmClient(deps)` (deps: `fetch`, `now`, `setTimeout`, `clearTimeout`, `WCL`, `WORLD`, `location`, `hook`, all optional) and the default instance `LLM`: `LLM.enable(bool)` (async, resolves to status), `LLM.status()` -> `{available, enabled, lastError, calls, fallbacks, busy, cooling, coolUntil, probed}`, `LLM.busy`, `LLM.install()` (sets `LLMHOOK.reply/classify/director`, also done by `enable(true)`), `LLM.reset()` (New Game or load: bumps the session token, aborts requests, clears the per-game budget; the opt-in stays).
- **Hooks.** `LLMHOOK.reply(state, npc, text?)`, `LLMHOOK.classify(state, npc, text)`, `LLMHOOK.director(state)`; each resolves to `{ops:[acceptedOp,...]}` or `null` (use the offline driver). Flow: `WORLD.buildView` -> `WCL.encode` -> `POST` `{task, wcl, day}` -> `raw` -> `WCL.validate(raw, WORLD.buildCtx(...))`. The body carries nothing else.
- **Budget.** `classify` runs only when a cheap offline gate sees a person's name or a claim-like word in the message; at most one `classify` and one `reply` per player message; `director` once for the landing day of a day advance (a time skip calls it once for the day you land on, earlier or repeated days and overlapping calls return `null`).
- **Failure.** 429, 502, 503, 204, timeout (25 s), network error, malformed output or a response in which every line is rejected return `null`. Three consecutive failures pause the model for 5 minutes of wall clock (`status().cooling`); the only surface is the Settings status line. A reply that arrives after `enable(false)`, `reset()` or a newer toggle is discarded.

## Privacy

Only fictional game text enters a prompt: never the player's name, files, e-mail address or system information. Logs stay on the developer's machine in `ruin/logs/` (ignored by Git) and contain WCL, not player identity.

## Failure handling

A call has a timeout and no retries. On timeout, HTTP error, invalid WCL, or a response in which every line is rejected, the engine uses the scripted fallback for that call and marks the turn in the log. The season is always completable without a model.
