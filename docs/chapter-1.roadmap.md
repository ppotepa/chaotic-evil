# Chapter 1 roadmap: Autumn 2006 in Wierzbin

> The current plan is [ROADMAP.md](../ROADMAP.md). Where this page differs, ROADMAP.md wins. Notably: Chapter 1 is now about a week, not 91 days; a model is required and the offline rules are only a fallback; the 14 authored episodes are no longer the calendar.

**Goal:** one complete, shippable chapter of the game. A player starts the launcher (or opens the file), plays 1 September to 30 November 2006 in Wierzbin, and every feature described in the design documents works in PL and EN, online with a model and fully offline.

This document is the plan to get there. The technical graph behind it is [llm-roadmap.md](llm-roadmap.md). Design: [game-design.md](game-design.md), [overmind-llm.md](overmind-llm.md), [world-model.md](world-model.md), [consequences.md](consequences.md), [rumour-catalog.md](rumour-catalog.md), [it-image.md](it-image.md), [town.md](town.md), [wcl.md](wcl.md), [run-local.md](run-local.md), and the season itself in [seasons/autumn-2006.md](seasons/autumn-2006.md).

## Definition of done

Chapter 1 is done when all of the following hold at the same commit:

1. **Playable end to end.** From the main menu to one of the three endings and the portrait of It, in PL and in EN, in Chrome and Firefox, without console errors.
2. **Three modes.** The same season completes with a live model through the local server, with the mock model (tests), and offline from `file://`. Offline is never a degraded or broken experience, only a less varied one.
3. **Every feature works** (list below), each with an automated test and a line in the manual playtest script.
4. **Content boundaries hold.** No accepted text anywhere in a season is flagged by the excluded-content filter; ruin always ends in departure; no meter, stage name or score is visible.
5. **Determinism.** Same choices and seed give the same state; save, reload and time skip give the same state as straight play.
6. **Balance.** The four reference playstyles (below) land in their target bands.
7. **Docs match the code.** Every design document has an *Implemented* note that is true, and the README explains how to play both ways.
8. **Green gate.** `npm test` green, Chrome suite green, playtest script signed off, tagged `chapter-1`.

## Feature list for Chapter 1

| # | Feature | State today | Needed for done |
|---|---|---|---|
| F1 | Desktop shell: windows, taskbar, tray, start menu, PL/EN, eras | done | regression tests only |
| F2 | Messenger with nine buddies, status lines, descriptions | done | model replies wired, typing indicator during model calls |
| F3 | Mail with attachments | done | sending a capture creates evidence and claims |
| F4 | Browser: portal, forum, Courier, auctions, services | partial (forum, Courier boxes) | auction comments, Courier issues per week, forum threads from the world |
| F5 | Phone | basic | calls from side characters, numbers that stop answering |
| F6 | Calendar, Next Day, Time Skip | done | director once per landing day, catch-up on skip |
| F7 | Screenshot: rectangle, window, Print Screen | done | provenance used by detection and by NPC reactions |
| F8 | My Documents, export PNG | done | provenance never shown to the player |
| F9 | Story skeleton: 13 episodes, three choices each | done | episodes produce claims through the world model |
| F10 | World model: beliefs, spread, mutation, accumulation, domains, departure, reversal, image | engine done, wiring in progress (G1) | single consequence engine for the whole season |
| F11 | Offline driver (authored content through the same ops) | in progress (G1) | complete, mapped to domains and predicates |
| F12 | Model replies, classify, director, memory | server, prompts, client done; game wiring in progress | wired into chat, mail and day advance |
| F13 | Providers: Token Harbor, OpenCode, Claude, Codex | adapters done, live unverified | each verified once live, documented |
| F14 | EGO: episode effects, styles (CLEAN HANDS, WHITE KNIGHT, DOUBLE AGENT, BUSTED, BACKFIRE, RUINED) | partial | styles fire from the world model, never more than one at a time |
| F15 | Endings and portrait of It | endings done, portrait data done | portrait screen |
| F16 | Tutorial | done | steps for PrtSc, mailing a capture, forum, optional model |
| F17 | Settings: language, audio, effects, model opt-in | done (model row new) | model status line verified in browser |
| F18 | Audio: score, desktop cues, EGO voice | done | cues for new events (letter, forum post, departure) |
| F19 | Save and load; older saves are reset | done | save size within browser limits over a full season |
| F20 | Launchers `ruin.ps1`, `ruin.sh`, local server | done | verified on Windows and Git Bash, macOS and Linux by reading |

## Milestones

```mermaid
flowchart TD
  M0[M0 Engine wired<br/>wave 3: G1 offline driver and pipeline, G2 client]:::now
  M1[M1 One consequence engine<br/>ladder retired from the default path]
  M2[M2 Model in the loop<br/>chat, mail, day advance call the hooks]
  M3[M3 Traces and screens<br/>forum, Courier, auctions, phone, portrait]
  M4[M4 Content pass<br/>episodes, side characters, authored fallbacks]
  M5[M5 Balance<br/>four playstyles in their bands]
  M6[M6 Live verification<br/>each provider once, latency measured]
  M7[M7 Polish and accessibility<br/>tutorial, audio cues, keyboard, PL/EN review]
  M8[M8 Release candidate<br/>full gate, tag chapter-1]
  M0 --> M1 --> M2
  M1 --> M3
  M1 --> M4
  M2 --> M6
  M3 --> M5
  M4 --> M5
  M5 --> M7
  M6 --> M7
  M7 --> M8
  classDef now fill:#fff3c4,stroke:#b39b2e
```

### M0: engine wired (in progress)
Agent G1 wires the world model into the game with the offline driver (`OFFLINE`, `PIPE`, `LLMHOOK`). Agent G2 delivered the browser client and the Settings row. Exit: season tests (all-context, all-doubt without captures, adversarial with captures, mixed), mock-model equivalence, determinism, Chrome smoke.

### M1: one consequence engine
- The world model is the only engine on the default path; the old ladder remains only as the offline fallback and in its own tests.
- Finale `RUINED!!` comes from departures; epilogues per departed NPC.
- Exit: the four season tests green; the old ladder is not called during a new game (asserted).

### M2: model in the loop
- `sendChat` calls `LLMHOOK.classify` (gated) and `LLMHOOK.reply`; mail send calls `classify`; day advance calls `director` once for the landing day.
- The typing indicator is shown while `LLM.busy`; late replies after New Game or toggle are discarded.
- Mark's old opt-in chat path is folded into the general client (one toggle, not two).
- Exit: browser test through the local server with the stub provider: a message gets a model reply, a model reply with an excluded line is dropped and falls back, a 429 falls back silently.

### M3: traces and screens
- Forum: threads generated from world events (`POST forum`) plus authored ones, with replies over days.
- Courier: one issue per week (Fridays), a few notes, the matter never stated as proven.
- Auctions: comments on listings of NPCs whose `digital` domain moved.
- Phone: side characters call (voicemail text), numbers of departed NPCs stop answering.
- Status lines and descriptions follow domains.
- Portrait screen after the ending text: how the town remembers It, from `WORLD.portrait`.
- NPC reaction to a cropped capture in dialogue (detection path), visible as text only.
- Exit: Chrome suite covers each trace in PL and EN.

### M4: content pass
- Each of the 13 episodes maps to a predicate and subject; review in both languages.
- Side characters (10, [town.md](town.md)) each get authored fallback lines for the moments they appear in.
- Authored fallback coverage: every domain transition that can occur offline has at least three variants in each register.
- Courier and forum fallback templates.
- Exit: a coverage test lists every reachable transition and asserts authored text exists for it; excluded-content scan over all content.

### M5: balance
Four reference playstyles run as automated seasons and as manual playtests:

| Playstyle | Choices | Captures | Target |
|---|---|---|---|
| **Friend** | all context | none | no domain above 1, nobody departs, ending `reconnect` or `distance` |
| **Gossip** | mostly doubt | none | some domains at 1 to 2, nobody departs |
| **Operator** | doubt, cropped captures mailed to several people | yes | one or two departures between day 55 and 85, at least one reversal, risk of `BUSTED!` real |
| **Careless** | doubt, captures mailed to the people who own the originals | yes | `BUSTED!` and `BACKFIRE!` before any departure |

Exit: automated playstyle tests in the bands; one manual playthrough of each in PL and one in EN, notes recorded in `docs/playtests/`.

### M6: live verification
- Run the opt-in live tests once per provider (`RUIN_LIVE=1`): Token Harbor, OpenCode (preferred: DeepSeek V4.1 Flash free), Claude, Codex. Record versions, flags, latency and failure modes in [run-local.md](run-local.md).
- Play one week of the season with each of the two main backends (Token Harbor, OpenCode) and record rejected-line statistics from `ruin/logs/`.
- Tune prompts where rejection rates are high (target: under 20 percent of lines rejected, under 5 percent of calls falling back).
- Exit: documented results; prompt golden files updated.

### M7: polish and accessibility
- Tutorial steps for PrtSc, mailing a capture, the forum and the optional model.
- Audio cues for letters, forum posts and departures; EGO queue never overlaps.
- Keyboard: every action reachable, capture overlay usable with keyboard (Enter for the active window, Esc to cancel).
- PL and EN text review by a native reader of each; casual registers without diacritics.
- Save size measured over a full operator season (target under 1 MB) and pruning of old logs in the save if needed.
- Exit: accessibility checklist, review notes, save-size test.

### M8: release candidate
- Full gate (definition of done above), docs updated, README *Play* section covers file and launcher, `chapter-1` tag, changelog.

## Test gates

| Gate | Runs | Blocks |
|---|---|---|
| Unit and engine (`npm test`) | every change | merge |
| Season tests (four playstyles, determinism, mock-model equivalence) | every change to `prototype/js/` | merge |
| Chrome suite (PL and EN, file and server) | every milestone | milestone exit |
| Live provider smoke (opt-in) | M6 and before the tag | tag |
| Manual playtest script | M5, M7, M8 | tag |

The Chrome suite grows from the scratchpad scripts used so far (`snip_e2e`, `ladder_ui`) into `tests/browser/` with a runner that is skipped when no Chrome is found.

## Agent plan

| Wave | Work | Parallel |
|---|---|---|
| 3 (running) | M0: G1 engine wiring, G2 client (done) | 2 |
| 4 | M1 + M2 (one agent, same files), M4 content (separate data files) | 2 |
| 5 | M3 traces (UI files), Chrome suite into `tests/browser/` | 2 |
| 6 | M5 balance (engine thresholds only), M6 live verification (with the user present, since it spends real calls) | 2 |
| 7 | M7 polish, M8 gate | 1 to 2 |

After each wave: merge, `npm test`, Chrome suite, commit. Live calls only with the user's consent.

## Risks

| Risk | Mitigation |
|---|---|
| Model latency makes chat feel slow | typing indicator, 20 s timeout, scripted fallback; prefer the faster backend |
| Free provider limits during play | per-day cap, cooldown, offline fallback |
| Balance drifts as content grows | playstyle tests in the gate |
| Save grows too large | belief decay, capped capsules, pruned logs, size test |
| Content quality uneven between PL and EN | native review in M7, authored coverage test |
| Scope creep (districts, outside world, more NPCs) | explicitly out of scope for Chapter 1 |

## Out of scope for Chapter 1

Districts and the outside world, chapters after November 2006, a native desktop runtime, public hosting, new named NPCs beyond the nine and the side pool, voice for NPCs.
