# Architecture review: making the prototype predictable

Written on 2026-12-14 after two read-only audits of `prototype/js`, the interface, the tests and the last 40 commits. The owner asked whether the code should be restructured, perhaps around an internal message queue and a shell that imitates an operating system, because the demo has become hard to maintain. This document answers that. Nothing here is implemented. It proposes; [game-model.md](game-model.md) stays the model of record for the game's rules.

## 0. Verdict

Restructure, but do not rewrite. The simulation core is sound: the world, the clock, presence, the offline replies and the prompt encoder contain no page access at all, and the game is seeded and deterministic there. The trouble is in the seams between the core, the story, EGO and the page. Four things are missing, and each explains a class of defects the owner has seen:

| Missing | What it causes today |
|---|---|
| One record for "a line of talk", with its source and whether the player has seen it | delivered messages count as known; scripted, canned and model lines collide; a silent fall back to canned replies |
| One place where things happen in order (an event queue with one envelope) | ordering rules are scattered filters; a hint appears before the reply; one file wraps another's function to hook in |
| One layer that owns the page (a shell) | EGO, the clock driver and the story reach into the page; every popup is hand-made; the same facility exists twice |
| One clock for rules, separate from real time | rules run inside real timers and inside an animation callback; browser tests wait with fixed sleeps |

The owner's two ideas are both right, and they are two halves of one design: a queue is how the game's parts talk to each other, and a shell is the only part that talks to the page. The work can be done in stages that each leave the game working and the tests green.

## 1. What is true today

| Area | Fact |
|---|---|
| Size | about 49 scripts, 730 KB; `world.js` 100 KB, `hints.js` 72 KB, `wcl.js` 50 KB |
| Clean core | world, clock, presence, offline, overmind-play, wcl: no page access, no real timers, seeded randomness |
| Tangle | 41 of 49 files sit in one dependency cycle; 346 guards of the form `typeof X==='function'`; files hook in by reassigning other files' functions (`renderApp`, `refreshIcons`, `presenceToast`, `CLOCK.onHour`) |
| Lines of talk | built in 5 places with 4 shapes; the source is a stray key (`week`, `ladder`, `llm`, `offline`); no per-line "seen" mark, only a counter nobody reads |
| Queues that already exist | `state.queue` (scheduled events, already the right shape, 4 producers), `state.world.log` (a log of 26 kinds of fact, with no way to subscribe), `state.events`, the presence queue, the notice queue, the stamp queue, the hint log |
| Real time | a 3 s interval ticks the game, a 1 s loop answers messages, a 1 s loop runs EGO's autopilot; the day change runs inside the screen animation's callback |
| The page | no window manager: closing a window is written out 6 times; 7 hand-made modal patterns checked by id in 6 places; notices, the target highlight and "typing" each exist twice |
| EGO | `hints.js` holds rules, texts, the balloon, timers and about 35 direct page accesses; each act has two implementations, one for the page and one for tests |
| The day | the clock driver, Czekaj, the day change and the hold rules live in `tutorial-settings.js`, which tests cannot load without a browser |
| Duplicates | 9 HTML escapers, 8 conventions for two-language text, 7 ways to raise a notice, 5 ways for a test to build a game |
| Tests | 628 headless tests in about 21 s (good); 22 browser scenarios with about 116 fixed sleeps (about 72 s of waiting) that poll Polish phrases; 12 test files copy the same stubs |
| Process | 8 of the last 40 commits are waves of 35 to 130 files, each followed by a commit that repairs tests; the files touched most are the interface ones (`run.mjs` 19, `render-chat.js` 12, `index.html` 12, `tutorial-settings.js` 12, `hints.js` 11) |

## 2. The structure to move to

Four layers. A layer may use the ones below it, never the ones above.

```
adapters   model client · storage · audio · real-time driver
shell      windows · taskbar · tray · start menu · notices · dialogs · power · input · capture   (the only layer that touches the page)
game       story (week, agenda) · people (presence, replies) · world · EGO · ending · talk      (rules; no page, no real time)
kernel     state · game clock and schedule · queue and log · seeded chance                      (deterministic)
```

### 2.1 Kernel: one queue, one log, one clock

Everything that happens is an **event** with one envelope:

```
{ seq, at:{day,minute}, kind, source, data }
```

- **The schedule** holds events that will happen (`state.queue` already does this).
- **The log** holds events that happened (today's `world.log` and `state.events`, merged).
- **Dispatch** is synchronous and in order. Parts of the game subscribe by kind at load time. No part calls another part's function to announce something; it emits.
- **Game time is the only time the rules know.** The kernel has `advance(minutes)`. In the browser a small driver calls it from a real timer; in tests the test calls it. Nothing else in `kernel` or `game` may use a real timer or the wall clock.
- The log is saved with the game. A saved log can be replayed, which gives exact reproduction of a player's session and tests that compare transcripts.

The natural events are few (the audit found about twenty): minute and hour passed; a scheduled item is due; **a line was added**; **a line was seen**; the player sent a line; a reply was queued, typed and delivered; mail sent and received; a status changed; a capture was taken; a fact was logged in the world; a strike or an exposure; a hint was offered, taken or dismissed; a notice was raised; the day closed, the night ran, the morning came; the finale; the session was reset.

### 2.2 Talk: one record for a line

One service owns every chat and letter. A line has one shape:

```
{ id, chat, who, text, source, at, seenAt }
source: player | ego | week | agenda | followup | reply.model | reply.bank | reply.fallback | trace
```

- Every producer asks the service to add a line. The service decides **when** it may appear (a reply first, spacing between a person's lines, nothing while the player types, no greeting into an open talk). Ordering lives in this one place.
- `seenAt` is set when the shell reports that the line was on screen in an open window. That event, "a line was seen", is what updates what Artur knows.
- Because the source is on the line, a canned line under a running model is visible in the log and in tests.

### 2.3 Shell: the part that imitates an operating system

The shell owns the page. The game sends it **commands** and receives **events**.

| Service | Commands | Events back |
|---|---|---|
| Windows | open, focus, minimize, restore, close, refresh, set title and badge | opened, focused, closed, **content visible** |
| Programs | each app registers a manifest: id, title, icon, how to draw from state, its named controls | control activated, input changed |
| Taskbar, tray, start menu | set an item, enable or disable with a reason | item activated |
| Notices | raise (text, rank, about whom); the shell queues, merges and drops by rank | shown, dismissed |
| Dialogs | open one of a fixed set (card, diary, full screen, menu), close | closed; "a dialog is open" is one question, asked in one place |
| EGO's balloon and highlight | show a step, highlight a named control | button pressed, dismissed |
| Input | type into a named control, activate a named control | done |
| Power | shut down, boot (the screen animation) | finished |
| Capture | capture a window or a region | captured |
| Sound, storage, timers | cue, get and set, every and after | |

Two shells implement the same commands: the **page shell** for the browser, and a **recording shell** for tests, which draws nothing and records every command. EGO's "Zrób to", the autopilot, the guided evening, the tests and the tour then all drive the interface the same way: by commands to the shell, waiting for its events. The two implementations of every act, the fixed sleeps and the polling of phrases go away.

How far the imitation goes (recommended): windows, a taskbar, a tray, a start menu, a notification centre, dialogs, power, programs with manifests, and a small file store for "Moje dokumenty". No processes, no clipboard, no real file system.

### 2.4 Game: rules that read state and emit events

| Part | Becomes |
|---|---|
| Story | week rows and agenda lines are scheduled events; a row may carry forms (with and without a greeting) chosen by the talk service |
| People | presence and replies subscribe to "the player sent a line" and emit the reply's stages |
| World | unchanged inside; its `note()` becomes an emit to the log |
| EGO | a function from state to an offer (pure, testable), plus a small runner that turns a taken offer into shell commands and waits for events; texts, rules, lessons and the guide are separate files |
| The day | a session object in the kernel: tick, wait, sleep, night, morning; no page |
| Ending | computes the outcome; showing it is a dialog command |

### 2.5 What this fixes

| Defect seen | Fixed by |
|---|---|
| Unread messages treated as known | "a line was seen" comes from the shell; EGO and the briefcase subscribe to it |
| Scripted, canned and model lines collide | one talk service orders every line |
| The same line twice; no premise | EGO reads the talk's records, which hold what was sent and seen |
| A silent canned reply under a model | the line's source is recorded and checked |
| A hint before the reply | EGO's runner waits for the reply and its "seen" event |
| Notices as spam | one notification centre with ranks |
| Popups in eleven styles | a fixed set of dialog kinds |
| A change breaks far-away tests | parts meet only at events and commands; tests assert events |
| Slow, fragile browser tests | they wait for shell events instead of sleeping |

## 3. Practices

One way for each thing. Each rule gets a check in `tests/repo`, so it holds without anyone remembering it.

| Rule | Check |
|---|---|
| `kernel` and `game` never touch the page or a real timer | a test scans those folders for `document`, `window.`, `setTimeout`, `setInterval`, `Date.now`, `Math.random` |
| One helper each for two-language text, escaping, names, dates | a test fails on a second definition |
| A line is added only through the talk service; a notice only through the shell; a window only through the shell | a test scans for the old calls |
| No file reassigns another file's function; no `typeof X==='function'` guard for a part that always exists | a count that may only go down |
| A file has one job and a size limit (say 25 KB for code; data files excepted) | a test on sizes, with a list of known exceptions that may only shrink |
| Tests assert events, ids and state, not wording; wording lives in a few text tests | review; browser scenarios use `waitFor(event)` and no sleep |
| One way to build a game in a test, with the recording shell | one helper; the copied stubs are deleted |
| A wave touches one layer, or one part and its events | review; the layer checks make cross-layer edits fail |

Folders follow the layers: `prototype/js/kernel`, `game`, `shell`, `apps`, `adapters`, `data`.

## 4. The order of work

Each stage ends with every suite green and the game playable. Stages 1 to 4 change no behaviour; a transcript check proves it.

| Stage | Work | Proves itself by | Size |
|---|---|---|---|
| 0. Safety net | Record whole "Zrób to" weeks (three seeds, both languages) as transcripts and event lists; add the layer checks as counts that may only go down | the recorded weeks replay identically | small |
| 1. Queue and line | The envelope, the log, subscribe and emit; one talk service with the line record (source, `seenAt`); the five places that build lines call it; old calls keep working beside the events | transcripts identical; every line has a source | medium |
| 2. The day without a page | The clock driver, Czekaj, sleep, the night and the morning move from `tutorial-settings.js` into a session object driven by `advance`; real timers only in the driver | the day change is tested headless; transcripts identical | medium |
| 3. The shell | Window manager, notification centre, dialogs, tray and taskbar, power, input, capture; apps register manifests; `ui.js` delegation becomes named controls; the recording shell | browser suite green with `waitFor`; no page access outside `shell` and `apps` | large |
| 4. EGO on the shell | `hints.js` split into rules, texts, lessons, guide and runner; one implementation of each act, through shell commands; the balloon is a shell service | the bot's weeks identical; the hint tests need no page | large |
| 5. Coherent talks | The rules of game-model 14b items 11 to 17 (read before known, EGO's memory, premises, waiting for the answer, replies by what the line does, `@PEOPLE`, scripted forms), now each in its one place | the transcript check of director-review 13 finds no break | medium |
| 6. Clearing | Split `world.js` by its parts; delete dead code and keys; one set of helpers; settings in one list | the counts of section 3 at zero | medium |

Stage 5 is the feature work that was stopped; it comes after the structure because each rule then has one obvious home and a cheap test.

## 5. Decisions for the owner

| # | Decision | Recommendation |
|---|---|---|
| A1 | Restructure in stages, with new features frozen until stage 5 | Yes. The last three waves show that each feature now costs a repair commit. |
| A2 | Queue first or shell first | Queue and line first (stages 1 and 2). The defects that hurt most (read, order, sources) live there, and the shell is easier to build once events exist. |
| A3 | How far the shell imitates an operating system | As in 2.3: windows, taskbar, tray, start menu, notices, dialogs, power, programs, a small file store. No processes or real file system. |
| A4 | Classic scripts or JavaScript modules | Keep classic scripts through stage 4, each layer under one global name (`KERNEL`, `TALK`, `OS`). Decide on modules at stage 6, when the cycle is cut and the change is mechanical. |
| A5 | Saved games from before the change | Not kept. The demo is a week long; a new save format is simpler than a converter. |
| A6 | The half-done coherence work (saved as a patch outside the repository) | Dropped. Its rules stay in game-model 14b and are built in stage 5. |

## 6. Status

All stages are built. Sections 1 to 5 are the review as it was written: the files they name (`world.js`, `hints.js`, `wcl.js`, `tutorial-settings.js`) are the files it found, and the table below says where their work lives now. The table says what each one made, where it lives and how it is checked. Folder names are under `prototype/js`; test folders are under `tests`. `npm run layers` prints every file with its layer and the counts of section 3.

| Stage | What was built | Where it lives (folders, global names) | How it is checked |
|---|---|---|---|
| 0. Safety net | Whole "Zrób to" weeks recorded as golden transcripts (three seeds, both languages). The layer checks as counts that may only go down. | `tests/golden/weeks/`; `tests/repo/layers.json` (the layer of every file) and `layers-baseline.json` (the counts) | `npm run test:golden` replays the weeks (`UPDATE_GOLDEN=1` rewrites them); `tests/repo/layers.test.cjs`, `pages.test.cjs` |
| 1. Queue and line | The bus with a fixed list of event kinds and a saved log. One talk service: every line has a source and a `seenAt`; the order of lines is decided in one place. | `kernel/bus.js` (`BUS`); `game/talk.js` (`TALK`); `game/talk-order.js` (`TALK_ORDER`) | `tests/kernel/bus.test.cjs`, `tests/talk/`, `tests/talk-order/`; `tests/repo/talk.test.cjs` fails on a line pushed outside `TALK` |
| 2. The day without a page | The day is a session driven by beats: hold reasons, Czekaj, sleep, the night and the morning. The only real timer is the pulse. Settings are one table. | `kernel/session.js` (`SESSION`); `kernel/settings.js` (`SETTINGS`); `adapters/driver.js` (`PULSE`); `adapters/storage.js` (`STORAGE`); `clock.js` (`CLOCK`) and `state.js` stay at the top level in the kernel layer | `tests/kernel/session.test.cjs`, `tests/clock/`; the layer test counts page access and real time in `kernel` and `game` (both zero) |
| 3. The shell | One OS object: windows, programs, named controls, dialogs, notices with ranks, power, capture, taskbar and tray. A page shell draws it; a recording shell has the same commands and draws nothing. | `shell/` (`OS`, with `shell/os.js` as the headless core, `page.js` as the page view, `recording.js` as the recording view); `game/notice-plan.js` (the order of notices) | `tests/shell/` (run against the recording shell); `tests/repo/shell.test.cjs`, `shell-calls.test.cjs`; `npm run test:browser` |
| 4. EGO on the shell | EGO split into facts, offers, warnings, steps, rules, lessons, guide, texts, verdicts and a runner that acts only through shell commands and waits for bus events. The balloon is a shell service. | `game/ego/` (`HINTS`, `EGO` with `EGO.T`, `F`, `S`, `O`, `W`, `V`, `rules`, `runner`, `lessons`); `shell/balloon.js` | `tests/ego/`, `tests/hints/`; the runner's wait has a deadline of 90 beats |
| 5. Coherent talks | The rules of game-model 14b items 9 to 17, each in its one place: reading as an event, the order and spacing of lines, follow-ups, replies by the act of the line, replies to answers, EGO's questions and verdicts, scripted forms and conditions. | `game/replies/` (`REPLY_ACTS`, `REPLIES`, `REPLY_BANK`, `REPLY_ANSWERS`, `ACQUAINT`); `game/world/followups.js`, `game/world/reply.js`; `presence.js` (`PRESENCE`, the due minute); `data-week.js` (`WEEK`, rows with `forms`, `if`, `asks`) | `tests/replies/`, `tests/presence/`, `tests/talk-order/`, `tests/ego/`; `tests/golden/coherence.test.cjs` counts 25 kinds of break and requires every one to be zero |
| 6. Clearing | The world model split by its parts; the frame language split by job; the last glue files dissolved; dead code removed; one escaper, one name table, settings in one list. | `game/world/` (`WORLD_KIT` shared inside the folder, `WORLD` assembled in `api.js`); `game/wcl/` (`WCL_KIT`, `WCL`); `flow.js` keeps two skips | `tests/world/`, `tests/wcl/`; the counts of section 3 may only fall (see below for what is left) |

### Decision A4, taken

Classic scripts stay. The game must open from `file://` (docs/CONTEXT.md: the browser works offline from `file://`), and JavaScript modules do not load from `file://`. Each layer keeps its global names (`BUS`, `SESSION`, `SETTINGS`, `TALK`, `TALK_ORDER`, `OS`, `WORLD`, `EGO` and the rest); there is no single `KERNEL` object. The order of the `<script>` tags in `prototype/index.html` is the dependency order. It is guarded in three ways:

- the headless loader (`tests/helpers/load-game.cjs`) concatenates the files marked `data-headless` in page order, so a file that uses a later global fails in every suite;
- `tests/repo/pages.test.cjs` fails when the page loads a file that does not exist or has no layer, or when a file in `prototype/js` is not loaded;
- `tests/repo/layers.test.cjs` fails when a file has no layer in `layers.json`, and when a count of section 3 goes up.

### Deliberately left

The counts below are the totals `npm run layers` prints now. They are baselines that may only fall.

| What is left | Count or place | Why it stays |
|---|---|---|
| Guards for optional parts (`typeof X==='function'` or `typeof X!=='undefined'`) | 173 in all; most in `llm-settings.js`, `clock.js`, `devpanel.js`, `overmind-play.js`, `render-chat.js`, `briefcase.js` | Some parts are optional by design (the model, the dev panels, the lab bridge); the rest are a backlog |
| Second HTML escapers | 5, in `briefcase.js`, `day-summary.js`, `devpanel.js`, `debug-panels.js`, `llm-settings.js` | Not yet moved to `esc` in `core.js` |
| Second two-language helpers | 3, in `briefcase.js`, `debug-panels.js`, `llm-settings.js` | Not yet merged into the one helper |
| Files over the size limit (25 KB, data files excepted) | 4: `audio.js` (57 KB of encoded sound), `overmind-play.js`, `briefcase.js`, `game/ending.js` | Kept as listed exceptions that may only shrink |
| Files in the `apps` and `data` layers are flat | `briefcase.js`, `profile.js`, `render-*.js`, `settings-screen.js`, `llm-settings.js`, `data-*.js` sit directly in `prototype/js` | The layer is set in `layers.json`, not by a folder |
| Questions the bot leaves unanswered | The coherence check prints `question-unanswered` per week (2 to 5 in the six weeks now) and does not fail on it | EGO offers an answer to such a question; the bot may still pass it by, and a person's question can wait a day |
| Names of the ladder content tables | `data-ladder-content.js` and the `LADDER_*` tables; the `ladder` key on a line | The authored lines and the register table still live there |
| Reply to a model that never answers | A reply stuck 90 minutes past its due minute holds nothing back | The real-time pump of a model that does not answer; the neutral line is sent when the model fails |
