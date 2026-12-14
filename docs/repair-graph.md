# Chapter 1 repair graph

**Active follow-up.** The [coordinated EGO repair graph](ego-repair-graph.md#second-coordinated-pass) records the G1 and K4 rechecks, and the [session review](ego-review.md) records the original failures. VR1–VR3 passed in the offline prototype. K5 remains open because [the accelerated PL tour missed the forum and the English reading sample exceeded 40 minutes](ego-repair-graph.md#reference-results). See the [remaining work by owner](ego-repair-graph.md#next-coordinated-pass).

**Coordinator:** Codex (parent agent) · **Scope:** Autumn 2006 browser desktop, PL and EN · **Plan opened:** 2026-12-14

**Current position:** The automated week passes in Polish and English. The reading simulation exceeds 40 minutes. K5 stays open for pace. Human comprehension is untested and the owner selected offline and simulated model testing only. The [chronology and interface review](chronology-review.md) contains the observations, screenshots and reproduction script. [Game model §14b](game-model.md#14b-the-demo-as-a-guided-tour-directors-review-accepted-2026-12-13-demo) governs gameplay.

The repair is complete when a newcomer can tell who needs an answer, what Wait will do and what changed afterwards. A delayed model must not reorder the story. Following the guide must give the player a fair chance to act before each timed choice expires.

## Offline demo

Use `npm run test:demo` for the short test and `npm run qa:tour` for full weeks. The short test selects only local Node fixtures and browser scenarios that open the game from disk. It never starts the game server. Delayed responses come from in-memory stubs. The game tab has network access disabled before loading. Browser control stays on loopback.

The distracted player reads selected instructions at 120 words per minute with three extra seconds to decide, closes a hint, recovers it from the tray, opens mail by mistake and presses Wait four times at the first timed choice. Both languages must reach an actual reply to Piotr before 19:00. This checks recovery. The [full reading simulation](chronology-review.md#retest-after-integration) estimates pace separately. H1 and H2 are outside the current demo.

## Dependencies

Every incoming arrow is required. Boxes on the same row can run together. Diamonds are coordinator reviews. Green means verified, yellow is active or ready, grey is pending. The table below defines the evidence needed to close each node.

```mermaid
flowchart TD
  A0["A0 · Audits and baseline"]
  B1["B1 · Existing failures"]
  B2["B2 · Timing fixtures"]
  B3["B3 · Visible UI tests"]
  K1{"K1 · Contracts agreed"}
  T1["T1 · Chat reservation"]
  T2["T2 · Mail reservation"]
  U1["U1 · Legibility"]
  K2{"K2 · One delivery timeline"}
  P1["P1 · Wait and model latency"]
  P2["P2 · Activity and pause UI"]
  P3["P3 · Town and NPC parity"]
  K3{"K3 · Time and UI agree"}
  G1["G1 · EGO action lifecycle"]
  G2["G2 · First conversation"]
  G3["G3 · Deadlines and Matters"]
  G4["G4 · Entry and controls"]
  K4{"K4 · First evening works"}
  L1["L1 · Weekly lesson credit"]
  L2["L2 · Diary and reckoning"]
  L3["L3 · Reading tour"]
  K5{"K5 · Full week verified"}
  H1["H1 · Newcomer playtest"]
  H2["H2 · Live model check"]
  F1["F1 · Tune and retest"]
  K6{"K6 · Chapter repair accepted"}
  A0 --> B1
  A0 --> B2
  A0 --> B3
  B1 --> K1
  B2 --> K1
  B3 --> K1
  K1 --> T1
  K1 --> T2
  K1 --> U1
  T1 --> K2
  T2 --> K2
  K2 --> P1
  K2 --> P2
  K2 --> P3
  U1 --> K3
  P1 --> K3
  P2 --> K3
  P3 --> K3
  K3 --> G1
  G1 --> G2
  G1 --> G3
  G1 --> G4
  G2 --> K4
  G3 --> K4
  G4 --> K4
  K4 --> L1
  K4 --> L2
  K4 --> L3
  L1 --> K5
  L2 --> K5
  L3 --> K5
  K5 --> H1
  K5 --> H2
  H1 --> F1
  H2 --> F1
  F1 --> K6
  classDef pending fill:#eef2f6,stroke:#64748b,color:#172033
  classDef done fill:#d1fae5,stroke:#047857,color:#064e3b
  classDef ready fill:#fef3c7,stroke:#b45309,color:#78350f
  class A0,B1,B2,B3,K1,T1,T2,U1,K2,P1,P2,P3,K3,G1,G2,G3,G4,K4,L1,L2,L3 done
  class K5 ready
  class H1,H2,F1,K6 pending
```

## Coordination

I maintain this graph, select the next ready nodes, own the shared contracts and integrate changes in the active workspace. Up to three smaller agents work alongside me. Each gets one module, its inputs and outputs, allowed files, fixtures and a stop condition. Smaller agents handle focused implementation, fixtures, copy and independent checks. I handle the shared timing and state changes, review diffs and run the combined tests.

* **Before dispatch** check the current diff and CodeGraph status. Preserve existing edits, especially the in-progress EGO offers, pledges, WCL, prompts and tests. Assign each file one writer. If work overlaps a current edit, isolate the test or specification first and integrate the shared file myself.
* **While running** mark a node active with its owner and paths. Keep each agent report under 150 words with changes, commands, results, risks and integration status. No agent stages, commits, pushes, resets or edits sibling repositories.
* **At each diamond** inspect both code and observed behavior. Record the seed, language, route, model mode, results and remaining exceptions in the log. Update the diagram, current position, [roadmap](../ROADMAP.md#demo-dynamic-hints-and-the-frame-c1-now) and [context](CONTEXT.md). Only verified nodes unlock their successors. On failure reopen the responsible node and invalidate downstream evidence that depends on it. Independent work continues.
* **Boundaries** keep the prototype playable from `file://`, use local stubs for automated tests, keep diagnostics out of player UI and preserve existing saves or specify a tested migration. Log generic engine gaps here. No new scheduler, NPC parameter, scene or Amigo change is part of this plan.

## Dispatch board

Paths under `prototype/js/` are relative to that directory. Listed module owners also own their focused tests. I coordinate shared files such as `pipeline.js`, `kernel/session.js`, `game/ego/ego.js` and the browser scenario registry. A smaller agent needing a shared change describes the required interface for integration.

### 1 · Make the failures observable

| ID | Owner and scope | Required evidence |
|---|---|---|
| A0 | Coordinator · [audit](chronology-review.md) and three independent planning reviews | Timing, guide and QA reviewed. Baseline below. |
| B1 | Smaller agent · regression triage, existing tests read-only | Separate fixture errors, repeat dialogue, hint loops and changed transcripts. Identify first divergent event for each seed. Give every failure an owner and preserve the original comparison. |
| B2 | Smaller agent · timing fixtures in `tests/clock/` | Drive the real send path, stall classification separately from reply generation and cross Wait, sleep and restore. Capture source, due, actual delivery and effects. Reproduce the negative mail minute. |
| B3 | Smaller agent · focused browser assertions in `tests/browser/` | Reproduce the stale evening balloon, false pause reason, stale typing and badge, and early lesson credit. Capture the visible text, enabled control, highlighted target and event that actually completed the step. Never force guide completion. |
| K1 | Coordinator · [time](time-model.md), [presence](messenger-presence.md), game model and fixtures | Lock the contracts below. Every reported defect has a deterministic failing example or documented manual probe. Old failures have a disposition. Keep new failing reproductions isolated until their fix lands. |

### 2 · Set time once and communicate it accurately

| ID | Owner and scope | Required evidence |
|---|---|---|
| T1 | Coordinator · chat path in `render-chat.js`, `presence.js`, `pipeline.js` | Store the obligation on accepted send, before classification yields. One source owns one classification and one reply. A late result cannot apply a second consequence. |
| T2 | Smaller agent · mail path in `render-mail.js` and mail functions of `clock.js` | Reserve the absolute due time before remote work. Preserve institution schedules, attachment outcomes and explicit no-reply cases. No future-looking label on a late letter. |
| U1 | Smaller agent · typography and layout in `prototype/css/` | At 100%, 115% and 130% measure chat, EGO, history, alerts, input and buttons at 1024×700 and 1366×800 in both languages. Text enlarges, wraps and stays usable. No critical line or target is covered. |
| K2 | Coordinator · session, clock, talk order, saves and morning restore | For identical actions, ordinary beats and Wait agree on delivery time and order. Sleep settles only work due in its interval. Test midnight, 01:00, day change, finale, two contacts, reload, old save, restored morning, new game and late callbacks. |
| P1 | Coordinator · Wait, model client and fallback | A skip starts useful work promptly, returns a specific interruption and cannot freeze indefinitely. Compare current and shorter bounded waits using stub delays. Preserve the planned outcome and record discarded and used results. |
| P2 | Smaller agent · shell time display in `shell/time.js` and `shell/page.js` | During a hold, show the real cause and what clears it. Clear stale typing on delivery and stale unread counts on reading. Title, contact, compose field, badge and clock agree after every route. |
| P3 | Smaller agent · `game/play/` and OVERMIND tests | Replay the same seeds with ordinary beats, skips and sleep. Compare hour events, NPC decisions, openers, facts, consequences and director calls. Categorize wording differences and wasted calls separately. No duplicate acts, missing hours or silent errors. |
| K3 | Coordinator · combined timing and display | Integrate the chat repaint and model interfaces. A refusal cannot consume a step. Recheck the 15:02 send, the 16:08 agenda line and the overnight letter. Verify graceful offline behavior and a clear return to control with delayed or failed hooks. |

### 3 · Give the player one coherent next action

| ID | Owner and scope | Required evidence |
|---|---|---|
| G1 | Coordinator · `game/ego/ego.js`, `runner.js`, `rules.js` | Validate the current target again on click. Spend a step on its observed result. Recompute on delivery, reading, expiry, guide exit, restore and manual action. Old balloons and highlights retire together. |
| G2 | Smaller agent · `game/ego/guide.js` | Guide Marek's opener, answer, actual reply, reading, full capture and inspection of that capture. Keep the source readable. An old screenshot or merely opening the archive does not complete the task. End the fixed sequence at inspection. |
| G3 | Smaller agent · `game/ego/matters.js` | Surface the first time-sensitive question with sender, deadline and a way back while unread. Reading, answering, deliberate deferral and expiry remain distinct. A guided Wait must stop before silently losing a choice. |
| G4 | Smaller agent · onboarding and guide controls in `shell/start.js`, `shell/balloon.js`, `llm-settings.js` | Name the app and meeting date. Show what Do it will do, distinguish close from Skip tutorial and allow immediate recovery. Keep offline setup simple. Use PL and EN. |
| K4 | Coordinator · guide priority, notices, control bindings and capture | Apply the deadline and credit rules to both routes. Across 12 seeds × 2 languages, zero silent losses when following the guide. On demo-3 compare manual Wait and Do it at handoff. No instruction to wait for the evening after it arrives. |

### 4 · Teach the week and measure it honestly

| ID | Owner and scope | Required evidence |
|---|---|---|
| L1 | Smaller agent · `game/ego/lessons.js` | Define a prerequisite and exact completion target per lesson. Profile, delivered dues letter, relevant date and forum item, Marek's file, EGO history, legend tab and meeting require the right object. Wrong-window and already-read cases pass. |
| L2 | Smaller agent · `day-summary.js` and ending presentation | Distinguish events, missed choices and EGO's opinion. One next priority survives the diary or the new interruption is explained. Thursday recaps an actual discovery. The meeting warns before the final skip. Outcome, cause and route back are findable. |
| L3 | Smaller agent · `tests/browser/tour.mjs` | Add an uninterrupted newcomer route. No forced guide exit, screenshot-driven window changes or hidden assistance. Budget chat, mail, alerts, hints, diary and decision time without charging repeated samples. Fail critical warnings explicitly. |
| K5 | Coordinator · integrated week | Bind lessons to actual targets in the shell and runner, sequence Sunday discoveries and verify credit. Resolve the baseline failures, review transcript differences, run the full automated matrix and inspect the screenshots. A completed bot week alone cannot pass this gate. |
| H1 | Coordinator with first-time players · moderated offline check | Five first-time players including infrequent players. At least four independently explain the clock, capture and re-find the excerpt, and locate the next request. Zero unwarned guided losses. Measure a separate unassisted full week against the existing under-40-minute target. |
| H2 | Coordinator · consented local-server playtest | With owner consent for a live provider, compare the same situations to stub and offline traces. Record delay, fallback, contradictory replies and missed decisions. Keep keys, private messages and personal data out of reports. Record as pending until actually run. |
| F1 | Coordinator · measured changes, one affected module per smaller agent | Tune only the demonstrated cause. Compare shorter prompts, fewer repeated hints, response delay or agenda density one variable at a time. Repeat affected automated cases and first-play checks with fresh participants after material changes. |
| K6 | Coordinator · final acceptance | Archive before/after counts, timing distributions, representative screenshots, remaining limitations and save compatibility. Re-run checks on the final tree. Separate browser, live-model and human results. No native release claim. |

## Working contracts for K1

Use the [event list](CONTEXT.md#events-on-the-bus) and the [time model](time-model.md) for runtime details.

1. **Send and classify.** Reserve a serializable obligation using the existing source id, contact, channel, absolute send time and due minute calculated from the send-time state. Store it before awaiting classification. A source may settle once. Classify and apply dependent operations only for a still-current obligation. Check identity before mutating the world, including inside asynchronous pipeline continuations. Replaying a fallback cannot repeat a pledge, claim or penalty.
2. **Prepare and deliver.** The same availability and ordering rules govern natural beats and skips. Never deliver early merely because words are ready. At a cutoff, settle any required classification first, then deliver or explicitly close the turn. Respect departures, an ended conversation and scheduled offline availability. Sleeping may deliver offstage. Convert absolute minutes to the proper evening label once, including 00:xx. Save pending data without promises, invalidate old callbacks on reset and rebuild outstanding work on reload.
3. **Wait and feedback.** Use the actual result of the time control. Refusal, waiting for words, delivery, another interrupt and day change are distinct. A zero-minute refusal earns no credit. A zero-minute delivery is real progress. Record the arrival only after a line is present or the turn has an explicit terminal outcome. Keep `line.seen` for visibility. For the files lesson require intentional inspection or the matching capture as evidence of progress.
4. **Guide and lessons.** The visible instruction, action, highlight and pause reason refer to the same current object. Revalidate it on use. A pending question may interrupt a lesson without completing it. Restore the next valid step after the interruption. Never show private NPC state. One jointly reviewed PL/EN text change follows each change of behavior.
5. **Town and model.** Preserve intentional differences between active play and offstage simulation. Compare facts for equivalent decisions and inputs, not exact prose across providers. Measure time to first useful feedback, time actually blocked, reply sources, late discarded calls and missed choices. Keep the existing 20-active-beat limit as the comparison case. Decide any new limit from measured latency and loss of usable replies.

## Verification matrix

| Review | Minimum run | Fail if |
|---|---|---|
| K1–K2 | Targeted `rtk npm run test:one -- "tests/clock/*.test.cjs" "tests/chat/*.test.cjs" "tests/presence/*.test.cjs" "tests/talk-order/*.test.cjs" "tests/kernel/*.test.cjs"` plus new fixtures | A reply arrives twice, changes its due time because of latency, silently disappears, crosses its own scripted line or changes restored state. |
| K3 | `rtk node tests/browser/run.mjs chatTurn chatModel skipWait presenceAway morningReturn` and new cases. Model off, enabled then disabled, immediate, delayed classification, delayed reply, failure, never resolves, late result and simultaneous contacts. | The clock stalls without a recovery action, the displayed cause is wrong, a late result changes a completed turn or a stale indicator survives. |
| K4 | [24-run check](chronology-review.md#verification-scope) with an assertion for **opportunity before expiry**. Browser PL/EN with manual input, Do it, minimize, close/reopen, Skip, slow reading and default speed. | The test exits at guide completion without following the first decision, a timed choice expires unnoticed, or visible and executable steps disagree. |
| K5 and K6 | Parse changed scripts with `rtk node --check`. Run `rtk npm run check`, `rtk npm run test:golden`, `rtk npm run qa:tour` and the uninterrupted reading route. Use `demo-3`, `seed-1` and `wierzbin` in PL/EN. Inspect warnings and screenshots. | Any unexplained failure, critical warning, false lesson credit, broken offline start, missing ending or unexplained transcript change. A successful process exit alone is insufficient. |
| H1–F1 | [Newcomer protocol](chronology-review.md#how-to-decide-whether-the-pace-works-for-newcomers), separate real-provider session and paired before/after runs | A bot is the only evidence of comprehension, a timed choice is lost without warning, or the live-model or human result is missing. Keep that result pending. |

## Coordinator log

| Date | Node | Evidence and next action |
|---|---|---|
| 2026-12-14 | A0 | Working tree based on `588f4cad` with pre-existing local changes. Three smaller agents reviewed timing, guide and QA independently. [First-evening audit](chronology-review.md) reproduced 24/24 lapsed questions and a stale taskbar handoff. No external provider or human participants. |
| 2026-12-14 | A0 | `rtk npm test` gave 926 tests, 913 passed, 10 failed and 3 skipped. `rtk npm run test:browser` passed 26/26 with local stubs. Preserve both results for comparison. |
| 2026-12-14 | B1–B3, K1 | PL/EN manual probes in the audit and Chrome's minimized chat reproduce the stale handoff and typing state. A delayed classifier and wording hook expose missing reservations. Test the actual presence queue separately from the story queue. Jacek needs a separate recent-activity fixture. Kasia repeats in the live wierzbin bot week. Baseline first divergences are day 1 at 16:00 (seed-1 and demo-3, Marek) and 15:17 (wierzbin, Marta before Piotr). Keep the old goldens until the week review. |
| 2026-12-14 | T1, T2, K2 | Targeted clock, chat, presence, talk order and kernel suites passed 110/110 including stalled classification, reset, overnight mail, next-day availability and simultaneous replies. Further save and browser checks at K3. |
| 2026-12-14 | P1 | Stub delay sweep at 0, 2, 5, 8, 19 and 25 held beats. Ordinary play used 5/6 model lines within 20 beats. Explicit Wait used 3/6 within six, with a bank reply for the rest and one discarded verdict per late callback. A prepared answer needs zero held beats. These delays are chosen probes, not a provider latency distribution. |
| 2026-12-14 | U1, P2, P3, K3 | Chrome text-size checks at 100%, 115% and 130% and PL/EN handoff checks. The time control reports the hold, typing clears at delivery and seen lines lose their badge. The OVERMIND play suite passed 19/19. In parity-2006 the director ran on days 1–7. The offstage day-1 opener lands at 15:10 instead of 15:16 when the active chat delays it. No duplicated NPC actions or missing hour events in that comparison. |
| 2026-12-14 | G1–G4, K4 | Previously 24/24 first questions lapsed. Now 24/24 got an answer before 19:00 (demo-1 through demo-12, PL/EN). Chrome followed the wait and assisted routes in both languages, including 130% text, then answered Piotr. The old archive step recovers with a fresh capture if needed. No save reset. |
| 2026-12-14 | L1–L3 | Calendar, letter, profile, briefcase, history, forum and meeting now check the opened target. The Sunday forum can feature Robert or Tomek. The diary requires earned lessons. Tour A and B reached 8/8 lessons after correcting the forum branch. A 16× reading trial estimated 51.1 minutes including 23.4 minutes of text at 200 words/min, above the 40-minute target. This is a simulation. |
| 2026-12-14 | K5 | Reviewed all six golden weeks against HEAD before accepting the new baseline. Seed-1 and wierzbin first diverge at the day-1 answer to Marek at 15:16 instead of 15:17. Demo-3 adds the existing pledge follow-up at 16:00. Both demo-3 endings changed from prorok to dziel_i_rzadz. Both are winning routes. Other endings stayed prorok. All retain 15 letters and 8 lessons. Clean comparison passed 6/6. |
| 2026-12-14 | H1, H2 | No human participants. The owner selected offline and simulated model testing only. No live call was made. Live-provider observations remain outside this run. |
| 2026-12-14 | K5 | Full check passed with 952 Node passes, 3 skips and 0 failures plus 33/33 browser scenarios. The final A/B tour reached dziel_i_rzadz and prorok, both with 8/8 lessons and no warnings. D probed 63 controls. The final archive feedback change passed five focused browser cases, 12 related Node tests and a separate four-case screenshot check. |
| 2026-12-14 | L3, K5 | [Retest and screenshots](chronology-review.md#retest-after-integration). At 12× and 200 words/min the uninterrupted PL simulation took 41.4 minutes including 25.0 minutes reading 4,994 words. First line after 3 beats. All 8 lessons. Pace still exceeds the goal. The simulation predates the last notice and meeting fixes. |
| 2026-12-14 | Offline demo | `npm run test:demo` passed 24 Node tests and 10 Chrome cases. All 32 file-based browser scenarios passed independently, including those ten. The offline PL and EN tours each reached prorok with 8/8 lessons and no warnings. The control probe exercised 63 controls. These accelerated runs check progression only. |

| Initial failure set for B1 | Count | Disposition before K5 |
|---|---:|---|
| Jacek at 16:00 in `tests/ego/back-online.test.cjs` | 1 | Separated the routine absence fixture from recent activity. Both cases pass. |
| Kasia repeats a late reply in the stored `wierzbin` weeks, PL/EN | 2 | Reproduced in the running offline bot. Late replies now avoid the just-used wording. PL/EN coherence checks pass. |
| Golden week transcript differences | 6 | Reviewed against the original tree and regenerated for the accepted timing and story changes above. |
| Repeated `zegar:matter:marta` hint in the US week | 1 | The open matter retains its identity across days. One-time notices and faded hints retain their history. The repetition check passes. |
