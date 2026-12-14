# Working context (read this first)

One page for agents and contributors. Read this, then only the roadmap node and the files you touch. Keep it current: the coordinator updates it after every wave.

**Start at [../ROADMAP.md](../ROADMAP.md)** (the plan for Chapter 1, the waves, ideas inbox, decisions log), then the model of record [game-model.md](game-model.md) and the audit [gap-review.md](gap-review.md) (every gap, with evidence). **State:** the prototype plays one week (Chapter 1): the clock and the week's events, the people and their presence, the world model and its frame language, EGO as the guide, the shell with its windows, the model client with the local server. The code is in four layers (kernel, game, shell, adapters) plus apps, data and dev files, and the restructuring of [architecture-review.md](architecture-review.md) is done (see its Status). The rules of a talk are in game-model 14b. Note: on this Node, `node --test <dir>/` fails; pass a file or a glob (`tests/world/*.test.cjs`).

## How to work cheaply
- **Find code with CodeGraph, not by reading files:** `codegraph explore "<symbols or question>"`, `codegraph callers <sym>`, `codegraph impact <sym>`. Run `codegraph sync` if `codegraph status` says the index is stale.
- **Shell output goes through RTK** (the hook rewrites commands such as `git status` to `rtk git status`). Use `rtk proxy <cmd>` only when you need raw output.
- **Tests, cheapest first:** `npm run test:one <files>` runs only your suites; `node tests/browser/run.mjs <scenario>` runs one browser scenario (names are the keys of `scenarios` in tests/browser/run.mjs). The full `npm test` takes about 15 s and `npm run test:browser` (four scenarios at once, `--jobs=N`, `--serial`) about 35 s; run them once per wave. The tiers are listed under "Tests" below.
- **QA tour:** `npm run qa:tour` plays two newcomer weeks in parallel (A: Polish, pressing "Zrób to"; B: English, autopilot) and a check for dead controls (D), prints warnings (hint loops, stalls, overlaps, raw keys, reckoning contradictions, the checks of director-review 10) and writes contact sheets to `tests/browser/out/tour/sheet-A.png` and `sheet-B.png`. It is configured by environment variables, not flags: `CHROME_PATH`, `TOUR_ONLY=R,D` (run only those), `TOUR_FULL=1` (add the second seeds A2 and B2), `TOUR_READ=0` (drop run R, the one at reading speed), `TOUR_BUDGET` (ms of play per run), `TOUR_PACE` (beats per real second, default 40), `TOUR_STALL` (beats before a stall is reported), `TOUR_DEBUG=1`. It exits 1 only on a crash. Look at the sheets instead of asking for a QA agent.
- **Do not** run `git stash`, `git commit`, `git push` or `git checkout -- <file>` in a shared tree. The coordinator commits.
- **Report** in at most 150 words: files, API changes, deviations, test totals. No questions back; record decisions in the docs.

## Art and assets

The [LPC walk studies](art/lpc-walk/) contain transparent 64×64-cell walk sheets for Marek and Marta, a looping preview, source-layer presets, and credits. The rows face up, left, down, and right. Column 0 is the standing frame, and columns 1–8 form the walk cycle. The samples were composed from upstream LPC layers for visual evaluation of a future city view.

The [avatar concept sheet](art/avatar-concept-v1.png) explores the messenger portraits for Marek, Marta, Robert and Ania in reading order. It is an art reference for the Autumn 2006 prototype.

`tools/avatar-genome` pins Avatar Genome for offline asset authoring. Initialize it with `git submodule update --init -- tools/avatar-genome`. The game can use exported PNGs directly. A future humanoid-only branch or fork can be adopted by pinning its commit here. Keep that commit available from the URL in `.gitmodules` so other contributors can fetch it.

Run `dart tools/generate-avatar-samples.dart` to regenerate the four 64×64 seeded portrait studies in [docs/art/avatar-genome](art/avatar-genome). The script records the seeds and presentation settings and is separate from the browser runtime. These are exploratory assets.

## Code map

All paths are under `prototype/js`. Scripts are classic: each file adds globals, and the order of the `<script>` tags in `prototype/index.html` is the order of dependence (`data-headless` marks the files the tests load). `npm run layers` prints every file with its layer and size; `tests/repo/layers.json` holds the layer of each file.

| Layer | Folder or files | What it holds |
|---|---|---|
| kernel | `kernel/bus.js`, `kernel/session.js`, `kernel/settings.js`; `clock.js`, `state.js`, `core.js` | No page, no real timer. The bus, game time, the settings table; the clock of the week, the saved state, the HTML escaper |
| game | `game/` (`talk.js`, `talk-order.js`, `notice-plan.js`, `schedule.js`, `tactics.js`, `ending.js`, `mornings.js`, `world/`, `wcl/`, `replies/`, `ego/`); `presence.js`, `pipeline.js`, `offline.js`, `overmind.js`, `overmind-play.js`, `flow.js` | The rules of the game, pure or driven by events. No page access (a layer test counts it) |
| shell | `shell/` (`os.js`, `page.js`, `recording.js`, `dialogs.js`, `notices.js`, `balloon.js`, `figure.js`, `power.js`, `snap.js`, `programs.js`, `controls.js`, `start.js`, `time.js`, `reckoning.js`, `mixer.js`, `mornings-view.js`, `dom.js`); `boot.js`, `capture.js`, `launcher.js`, `ui.js`, `ui-config.js`, `windows.js`, `sky.js`, `story-flow.js`, `day-summary.js` | The desktop: windows, controls, dialogs, notices, power, capture. The game reaches the page only through `OS` |
| apps | `render-chat.js`, `render-mail.js`, `render-apps.js`, `briefcase.js`, `profile.js`, `settings-screen.js`, `llm-settings.js` | What each program draws |
| adapters | `adapters/driver.js`, `adapters/storage.js`, `llm-client.js`, `audio.js`, `main.js` | The edges: the one real timer, local storage, the model client, sound, the start of the live game |
| data | `data-people.js`, `data-week.js`, `data-story.js`, `data-ladder-content.js`, `data-catalog.js`, `data-driver.js`, `data-names.js`, `data-past.js`, `data-irl.js` | Authored content and tables |
| dev | `devpanel.js`, `debug-panels.js`, `overmind-bridge.js` | Panels for developers (`?dev` in the URL) |

### Globals and what each owns

| Global | File | Owns |
|---|---|---|
| `BUS` | `kernel/bus.js` | Events: `emit`, `on`, `declare`, `log`. One envelope `{seq, at, kind, source, data}`; the saved log `state.log` |
| `SESSION` | `kernel/session.js` | Game time by beats: the hold reasons (`not-started`, `reckoning`, `boot`, `night`, a dialog id, `guide`, and `reply`: the clock waits for the words of a due reply, at most 20 beats), `beat`, `advance`, `closeDay`, `night`, `morning`, `fresh` (a new game), `onBeat` |
| `SETTINGS` | `kernel/settings.js` | Every player choice in one table; `get`, `set`, `onChange` |
| `CLOCK` | `clock.js` | The week as a queue of scheduled events in `state.queue`; `tick`, `wait`, `sleep`, `deliverDue`, the finale |
| `TALK` | `game/talk.js` | The one place that adds a line to a chat (`add`), the source of every line, and "seen" (the dwell rule) |
| `TALK_ORDER` | `game/talk-order.js` | When a person's line may appear: `mayDeliver`, `say`, `flush`, `form` (see "How a line travels") |
| `PRESENCE` | `presence.js` | Who is at the computer, status routines, the queue of replies owed and their due minute (`dueFor`) |
| `SCHEDULE` | `game/schedule.js` | The routine as the player may see it: online ranges per day kind (`ranges`, `kindOf`, `today`) and the profile line (`line`) |
| `TACTICS` | `game/tactics.js` | The rule table of tactics and `read(text)` -> `{tactic, score, side}`; feeds the two figures, EGO's sides and the reckoning |
| `WORLD` | `game/world/` | The world model, assembled in `api.js` from the parts below; `WORLD_KIT` is the helpers they share inside the folder |
| `WCL`, `WCL_KIT` | `game/wcl/` | The frame language: parse, encode (the frame), validate, excluded content (see [wcl.md](wcl.md)) |
| `REPLY_ACTS`, `REPLIES`, `REPLY_BANK`, `REPLY_ANSWERS`, `ACQUAINT` | `game/replies/` | The offline voice: the act of a line, the choice of a reply, the banks of lines, replies to answers, who knows whom |
| `HINTS`, `EGO` | `game/ego/` | EGO: facts, offers, warnings, steps, rules, lessons, guide, texts, verdicts, endorse, the list of matters (`matters.js`: what people left with It, with states open, unread, done, done for you, lapsed), and the runner that performs a step |
| `ENDING`, `MORNINGS` | `game/ending.js`, `game/mornings.js` | The five outcomes and the reckoning text; the saved mornings |
| `PIPE`, `OFFLINE`, `LLMHOOK` | `pipeline.js`, `offline.js` | The one path of every consequence; the offline driver; the hook where a model plugs in |
| `OVERMIND_PLAY` | `overmind-play.js` | The town's own acts, once per game hour |
| `OS` | `shell/os.js` and the other `shell/` files | Windows, programs, named controls, `dialog`, `notify`, `power`, `capture`, `balloon`, `highlight`, `figure` (the devil or angel at the window being typed in), `input`. The page view is `shell/page.js`; tests use `shell/recording.js` |
| `PULSE` | `adapters/driver.js` | The one real timer: once a second it calls `SESSION.beat` |
| `STORAGE` | `adapters/storage.js` | The one reach to the browser's local storage |
| `LLM`, `createLlmClient`, `LLMSettings` | `llm-client.js`, `llm-settings.js` | The model client (opt-in per tab, never on `file://`) and its settings rows |
| `PEOPLE`, `WEEK`, `STORY`, `NAME_FORMS`, `TOWN`, `CATALOG` and others | `data-*.js` | Data only |

The parts of `game/world/`: `base.js` (constants, the world record), `beliefs.js` (beliefs, spreading, claims), `boasts.js` and `legend.js` (what It says about its past and who heard it), `captures.js` (captures, strikes, exposure), `domains.js` (life domains, departure, defences), `followups.js` (being ignored), `image.js` (It's image, the portrait), `lines.js` (mood and the clock of a line), `night.js` (suspicion, the day tick), `ops.js` (executing validated ops), `reply.js` (the frame, `@PEOPLE`, `@PLAN`), `view.js` (the view for the model), `api.js` (the public `WORLD`). The frame language is in [wcl.md](wcl.md); the folder `game/wcl/` has `base`, `parser`, `encoder`, `excluded`, `text`, `checks`, `handlers`, `validate`, assembled by `wcl.js`.

### Events on the bus

A kind outside the list is an error in tests and a warning in the page. A part declares its own kinds with `BUS.declare`; kinds marked "not saved" are dispatched but not written to `state.log`.

| Kind | Meaning |
|---|---|
| `line.added` | A line entered a chat (`TALK.add`): `{chat, id, who}`; the source names the sender |
| `line.seen` | The player read lines or a letter (after the dwell on screen, or when they send a line there) |
| `line.held` | A person's line is waiting and why (`reply`, `spacing`, `draft`, `closing`, `order`); not saved |
| `player.sent` | The player (or EGO for them) sent a line: `{chat, id, by}` |
| `reply.queued` | A person now owes a reply; the due minute is set |
| `reply.typing` | The person is typing (real-time part) |
| `reply.delivered` | The reply was written |
| `mail.sent`, `mail.received` | A letter left or arrived |
| `status.changed` | A contact's status changed: `{id, from, to, why}` |
| `capture.taken` | The player took a capture |
| `world.fact` | The world recorded a fact in its log; not saved (the world log keeps it) |
| `strike.taken` | The first exposing move was counted as a strike |
| `hint.offered`, `hint.taken`, `hint.dismissed` | EGO showed a step, the player (or the autopilot) took it, or it was dismissed |
| `ego.step.failed` | A step's awaited event did not come within 90 beats |
| `model.failed` | A model call failed; the person sent the neutral line; the tray's model icon shows it (`llm-settings.js`) |
| `notice.raised` | A notice was asked for (with a rank 1 to 5) |
| `notice.shown`, `notice.dismissed` | The shell showed or removed a notice; not saved |
| `scheduled.due` | A queued event of the week reached its time |
| `minute.ticked` | A game minute passed; not saved |
| `hour.struck` | A full game hour; the town acts (`OVERMIND_PLAY`) |
| `day.closing`, `night.ran`, `morning.reached` | The three steps of the day change |
| `finale.reached` | The meeting on day 7 at 18:00 |
| `session.reset` | A new game or a restored morning: `{cause: 'newgame'|'restore'}` |
| `window.opened`, `window.focused`, `window.minimized`, `window.restored`, `window.closed`, `window.visible` | The shell's window events; `window.visible` says which chat or letter is on screen; not saved |
| `control.activated`, `input.done` | A named control was activated; a typed value was entered; not saved |
| `capture.started`, `capture.done` | The selection mode began; a capture was made through the shell; not saved |
| `dialog.opened`, `dialog.closed` | A dialog of the fixed set; not saved |
| `balloon.shown`, `balloon.hidden`, `highlight.done` | EGO's balloon and the highlight; not saved |
| `power.down`, `power.up` | Shutdown and boot; not saved |

### How a line travels

1. The player sends a line (`sendChat` in `render-chat.js`). `player.sent` is emitted, `TALK.add` writes the line and marks that chat as read, and the follow-up for being ignored becomes moot.
2. The words are classified (`PIPE.turn`, model or offline) and the message joins the presence queue (`PRESENCE.enqueue`): `reply.queued`, with a due game minute from the person's presence (`PRESENCE.dueFor`, game-model 14b item 18).
3. The reply is made at the due minute: by the pump when a model is on, or by `CLOCK.deliverDue` on every way of moving time (a beat, Czekaj, the day's close, the night). `PIPE.turn` asks the model or the offline voice; the result goes through `WORLD.applyOps` and the line is added by `TALK_ORDER.say`.
4. Other lines of that person (rows of the week, agenda lines, follow-ups) go through `TALK_ORDER.mayDeliver`: they wait for the reply, then for the spacing, and not while the player is typing to that person. A held line is announced once as `line.held`.
5. A delivered line has `seenAt: null`. It is seen when its chat stands visible in a focused window for two beats (`line.seen`); EGO and the briefcase read only seen lines.
6. A skip with a model on stops at the minute a reply is due (`CLOCK.wait` returns the interrupt `reply-due`), the `reply` hold keeps the clock there while presence runs, and the reply is stamped with its due minute; after 20 beats without words the offline voice answers.

### Tests

| Tier | Command | What it covers |
|---|---|---|
| All headless suites | `npm test` | Every `tests/**/*.test.{cjs,mjs}`: kernel, talk, shell (recording shell), EGO, replies, world, WCL, server, providers, prompts, repo checks |
| One or a few files | `npm run test:one <files>` | Only the files given |
| Golden weeks and coherence | `npm run test:golden` | The "Zrób to" week on three seeds in both languages against `tests/golden/weeks/`; `UPDATE_GOLDEN=1` rewrites the transcripts. `tests/golden/coherence.test.cjs` (in `npm test`) reads the same weeks as talks and fails on any of 25 kinds of break |
| Repo checks | `npm run layers`, `tests/repo/` | A table of files by layer and the counts that may only fall (page access in kernel and game, real time, typeof guards, second helpers, size); `UPDATE_BASELINE=1` lowers the baseline |
| Browser | `npm run test:browser` | Scenarios in headless Chrome or Edge, each with its own profile; they wait for bus events |
| QA tour | `npm run qa:tour` | Two whole weeks and the dead-control check, see above |
| Both | `npm run check` | `npm test` then `npm run test:browser` |

The loader `tests/helpers/load-game.cjs` builds a game from the `data-headless` scripts in page order, with the recording shell; `tests/helpers/game.cjs` makes a game for a test.

## Other parts

| Area | Files | Role |
|---|---|---|
| Page | `prototype/index.html` | markup, CSS, `<script src>` order (`data-headless` = loaded by tests) |
| Dataset | `ruin/lib/dataset.mjs`, `POST /api/dataset/verdict`, `LLMHOOK.done`, `npm run dataset:export` | on by default; `ruin/data/` git-ignored |
| Dev panel | `devpanel.js` (`DEVPANEL`), server `ruin/lib/dev-trace.mjs`, `GET /api/dev/trace?since=N` | off by default; `?dev` in the URL, `./ruin.ps1 -Dev` (`RUIN_DEV=1`) |
| Server | `ruin/server.mjs` (`createApp`), `ruin/lib/` (`config`, `limits`, `log`, `guard`, `static`, `dialogue`, `wcl-endpoints`, `engine-admin`), `ruin/providers/` (`tokenharbor`, `opencode`, `claude`, `codex`, `local`, `stub`, `cli`), `ruin/prompts/` (`personas`, `system`, `build`) | loopback only |
| Launch | `ruin.ps1`, `ruin.sh`, `.env.example` | |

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
