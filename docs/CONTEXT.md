# Working context (read this first)

One page for agents and contributors. Read this, then only the roadmap node and the files you touch. Keep it current: the coordinator updates it after every wave.

**Start at [../ROADMAP.md](../ROADMAP.md)** (the plan for Chapter 1, the waves, ideas inbox, decisions log), then the model of record [game-model.md](game-model.md) and the audit [gap-review.md](gap-review.md) (every gap, with evidence). **State (2026-12-13):** engine, WCL, world model, providers (incl. local llama.cpp), UI wave (settings, tutorial, profile, Aktówka, day summary, debug panels) are in the prototype. Chapter 1 is one week: `clock.js` (ticks, Czekaj, Idź spać), `data-week.js` (the week's events), `ending.js` (five outcomes, reckoning). Next: the rest of W0, W1 (the framed talk), W2 (lives, circles, the hour tick). Note: on this Node, `node --test <dir>/` fails; pass a file or a glob (`tests/world/*.test.cjs`).

## How to work cheaply
- **Find code with CodeGraph, not by reading files:** `codegraph explore "<symbols or question>"`, `codegraph callers <sym>`, `codegraph impact <sym>`. Run `codegraph sync` if `codegraph status` says the index is stale.
- **Shell output goes through RTK** (the hook rewrites commands such as `git status` to `rtk git status`). Use `rtk proxy <cmd>` only when you need raw output.
- **Tests, cheapest first:** `npm run test:one <files>` runs only your suites; `node tests/browser/run.mjs <scenario>` runs one browser scenario (names are the keys of `scenarios` in tests/browser/run.mjs). The coordinator runs the full `npm test` (about 15 s) and `npm run test:browser` (four at once, about 35 s) once per wave.
- **QA tour:** `npm run qa:tour` (about 60 s) plays a newcomer week with "Zrób to" and an autopilot run, prints warnings (hint loops, stalls, overlaps, raw keys, reckoning contradictions) and writes a contact sheet to `tests/browser/out/tour/sheet-A.png` and `sheet-B.png`. Look at the sheets instead of asking for a QA agent.
- **Do not** run `git stash`, `git commit`, `git push` or `git checkout -- <file>` in a shared tree. The coordinator commits.
- **Report** in at most 150 words: files, API changes, deviations, test totals. No questions back; record decisions in the docs.

## File map

The [LPC walk studies](art/lpc-walk/) contain transparent 64×64-cell walk sheets for Marek and Marta, a looping preview, source-layer presets, and credits. The rows face up, left, down, and right. Column 0 is the standing frame, and columns 1–8 form the walk cycle. The samples were composed from upstream LPC layers for visual evaluation of a future city view.

The [avatar concept sheet](art/avatar-concept-v1.png) explores the messenger portraits for Marek, Marta, Robert and Ania in reading order. It is an art reference for the Autumn 2006 prototype.

`tools/avatar-genome` pins Avatar Genome for offline asset authoring. Initialize it with `git submodule update --init -- tools/avatar-genome`. The game can use exported PNGs directly. A future humanoid-only branch or fork can be adopted by pinning its commit here. Keep that commit available from the URL in `.gitmodules` so other contributors can fetch it.

Run `dart tools/generate-avatar-samples.dart` to regenerate the four 64×64 seeded portrait studies in [docs/art/avatar-genome](art/avatar-genome). The script records the seeds and presentation settings and is separate from the browser runtime. These are exploratory assets.

| Area | Files | Role |
|---|---|---|
| Page | `prototype/index.html` | markup, CSS, `<script src>` order (`data-headless` = loaded by tests) |
| Data | `js/data-people.js` (`PEOPLE`), `data-week.js` (the week's events), `data-story.js` (`STORY`, `ORGS`, `AMBIENT`; data only) and `data-ladder-content.js` (authored PL/EN lines, `NAME_FORMS`, `TOWN`; data only), `data-catalog.js` (UMD `CATALOG`: predicates, domains), `data-driver.js` (`DRIVER`: episode → claim mapping) | |
| Core | `core.js` (`$`, `B`), `state.js` (`state`, `initial`, `save`, schema v5, `STORE`), `overmind.js` (topic relays, `addMessage`, `addMail`), `episode.js` (`injectEpisode`, `finale`), `story-flow.js` (`resolveChoice`, `freeReply`, `ego`), `flow.js` (`advanceTo`, `advanceToAsync`, `dayClose`) | |
| Engine | `wcl.js` (UMD `WCL`), `world.js` (`WORLD`), `offline.js` (`OFFLINE`, `LLMHOOK`), `pipeline.js` (`PIPE`) | headless, deterministic |
| UI | `windows.js`, `render-chat.js` (`chatHtml`, `sendChat`), `render-mail.js`, `render-apps.js` (web, phone, calendar), `capture.js` (PrtSc snip), `audio.js` (`soundscape`), `boot.js`, `launcher.js`, `ui.js` (listeners), `tutorial-settings.js`, `main.js` | |
| Model client | `llm-client.js` (`LLM`, `createLlmClient`, `LLM.traces()`), `llm-settings.js` (`LLMSettings`) | opt-in per tab, never on `file://` |
| Presence | `presence.js` (`PRESENCE`: routines, `status`/`shown`, `enqueue`, `tick`, `pump`), `render-chat.js` (`presenceLoop`, `presenceReply`) | replies are queued and come when the person notices; `PRESENCE.speed` for tests |
| Dataset | `ruin/lib/dataset.mjs`, `POST /api/dataset/verdict`, `LLMHOOK.done`, `npm run dataset:export` | on by default; `ruin/data/` git-ignored |
| Dev panel | `devpanel.js` (`DEVPANEL`), server `ruin/lib/dev-trace.mjs`, `GET /api/dev/trace?since=N` | off by default; `?dev` in the URL, `./ruin.ps1 -Dev` (`RUIN_DEV=1`) |
| Server | `ruin/server.mjs` (`createApp`), `ruin/lib/` (`config`, `limits`, `log`, `guard`, `static`, `dialogue`, `wcl-endpoints`), `ruin/providers/` (`tokenharbor`, `opencode`, `claude`, `codex`, `stub`, `cli`), `ruin/prompts/` (`personas`, `system`, `build`) | loopback only |
| Launch | `ruin.ps1`, `ruin.sh`, `.env.example` | |
| Tests | `tests/*.test.*` (older suites), `tests/world/`, `tests/wcl/`, `tests/llm/`, `tests/server/`, `tests/providers/`, `tests/prompts/`, `tests/browser/run.mjs`; loader `tests/helpers/load-game.cjs` | |

## Data flow

```
player action ─▶ PIPE ─▶ claims/beliefs (WORLD) ─▶ dayTick: spread, mutation, domains, departure
                 │                                      │
                 └▶ LLMHOOK.reply/classify/director ─▶ server /api/* ─▶ provider ─▶ raw WCL
                    (null ⇒ OFFLINE driver)              WCL.validate(raw, WORLD.buildCtx) ─▶ WORLD.applyOps
```

Model and offline ops take the same path: validate, then `WORLD.applyOps`, which re-checks engine rules. Authored text is trusted for wording only.

The model is on by default and every call is recorded with its verdict (`ruin/data/dataset/`): the training data for a future offline game model.

## Invariants (tests enforce them)
- Deterministic: no `Math.random`, no `Date.now` in the engine; seeds from day and ids.
- One domain stage per step, at most two changes per NPC per day; departure is the only final state.
- No meters, stage names or numbers in the UI. Excluded content never accepted (`WCL.excludedContent`).
- The browser works offline from `file://`; the model is optional.
- Save schema: older saves are reset.

## Where the specs are
Design: [overmind-llm.md](overmind-llm.md), [wcl.md](wcl.md), [world-model.md](world-model.md), [rumour-catalog.md](rumour-catalog.md), [consequences.md](consequences.md), [it-image.md](it-image.md), [town.md](town.md). Running: [run-local.md](run-local.md). Architecture: [overmind-architecture.md](overmind-architecture.md) (engine, Overmind policy, LLM, time, WCL, data loop), [world-vocabulary.md](world-vocabulary.md) (canonical ids), [overmind-policy.md](overmind-policy.md) (micro-model; lab in `prototype/overmind-lab/`), [overmind-expansion.md](overmind-expansion.md) (full scope: It moves, reactions, beliefs and lies, minds, ego and reputation, endings, director), [cast-generator.md](cast-generator.md) (random casts per timeline), [town-simulation.md](town-simulation.md) (beliefs, gossip, comparing notes, It state and picture), [todo-graph.md](todo-graph.md) (what is left, as a dependency graph), [town-map.md](town-map.md) (districts, streets, places, day plans), [profiles-and-status.md](profiles-and-status.md) (what the contact list shows), [stalking.md](stalking.md) (how It watches, informants), [interface-review.md](interface-review.md) (every screen against the genre: engine setup, tutorial, profiles, Aktówka, settings), [dialogue-review.md](dialogue-review.md) (why talks stall; plan, outcomes, inner life, arcade difficulty), [game-model.md](game-model.md) (THE MODEL OF RECORD: the whole game in one place, limits, the waves W0-W8 with done-when criteria), [living-world.md](living-world.md) (life first, the messenger is a keyhole: level of detail, a person's life in layers, the life brief, the waves W0-W8), [research.md](research.md) (full research: lessons from Façade, Prom Week, Generative Agents, CK3, Disco Elysium, Nemesis, Orwell, Emily is Away; the prophet economy, the sociopath skills, organic models, messenger gaps, strangers, tutorial arc, waves), [rpg-model.md](rpg-model.md) (trait matrix, levers and susceptibility, every utterance as a move, the contest, It's progression), [world-graph.md](world-graph.md), [time-model.md](time-model.md), [tactics.md](tactics.md), [characters/](characters/README.md). Plans: [core-review.md](core-review.md) (current: core waves C0–C6, storage, data safety), [chapter-1.roadmap.md](chapter-1.roadmap.md), [llm-roadmap.md](llm-roadmap.md), [game-structure.md](game-structure.md), [messenger-presence.md](messenger-presence.md).
