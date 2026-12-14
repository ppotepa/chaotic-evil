# EGO, time and the guided week · coordinated repair plan

14 December 2026 · Chapter 1 · Desktop browser · Autumn 2006 · PL and EN · [Evidence and reproductions](ego-review.md) · [Earlier dependencies](repair-graph.md)

**Decision.** Protect player intent first. One click must have the advertised effect on the intended object, at most once. A navigation step, a fulfilled obligation and a hint in history carry different meanings. Apply that distinction throughout the first evening before shortening the week.

**Current position.** VR1–VR3 passed in the offline browser scope. The six golden weeks agree, but a separate accelerated PL tour missed the Sunday forum. WK1 and WK2 remain open. The isolated EN reading route took 42.4 simulated minutes. VR4 and K5 await both fixes.

## Execution graph

Every incoming edge is required. Green marks evidence in hand, amber marks the next assignment, blue marks pending work, and violet diamonds require a coordinator decision. Parallel branches have one writer per file. FX1 can unblock interaction repairs while independent fixture work continues.

```mermaid
flowchart TD
  EV0["EV0 · Evidence and review"]
  CT0["CT0 · Lock shared rules"]
  FX1["FX1 · Clicks and recipients"]
  FX2["FX2 · Matters and saves"]
  FX3["FX3 · Clock and story"]
  AC1["AC1 · Bind the visible choice"]
  AC2["AC2 · Guard each effect"]
  AC3["AC3 · Label the actual action"]
  VR1{"VR1 · Safe interactions"}
  ST1["ST1 · Resolve the right item"]
  ST2["ST2 · Promises and deadlines"]
  ST3["ST3 · Delivery and conflicts"]
  VR2{"VR2 · One reliable record"}
  UX1["UX1 · List and cleanup"]
  UX2["UX2 · Guide and capture"]
  UX3["UX3 · Wait and attention"]
  VR3{"VR3 · First evening"}
  WK1["WK1 · Lessons and return"]
  WK2["WK2 · Pace and legibility"]
  WK3["WK3 · Full week checks"]
  VR4{"VR4 · Offline demo decision"}
  EV0 --> CT0
  CT0 --> FX1
  CT0 --> FX2
  CT0 --> FX3
  FX1 --> AC1
  FX1 --> AC2
  FX1 --> AC3
  AC1 --> VR1
  AC2 --> VR1
  AC3 --> VR1
  VR1 --> ST1
  FX2 --> ST1
  VR1 --> ST2
  FX2 --> ST2
  VR1 --> ST3
  FX3 --> ST3
  ST1 --> VR2
  ST2 --> VR2
  ST3 --> VR2
  VR2 --> UX1
  VR2 --> UX2
  VR2 --> UX3
  UX1 --> VR3
  UX2 --> VR3
  UX3 --> VR3
  VR3 --> WK1
  VR3 --> WK2
  VR3 --> WK3
  WK1 --> VR4
  WK2 --> VR4
  WK3 --> VR4
  classDef checked fill:#d8f3dc,stroke:#277243,color:#123321
  classDef ready fill:#fff1b8,stroke:#92630b,color:#352906
  classDef planned fill:#f2f6fc,stroke:#7387a0,color:#152b45
  classDef review fill:#e9e3ff,stroke:#6553ac,color:#302855
  class EV0,CT0,FX1,FX2,FX3,AC1,AC2,AC3,VR1,ST1,ST2,ST3,VR2,UX1,UX2,UX3,VR3,WK3 checked
  class WK1,WK2 ready
  class VR4 review
```

The earliest usable repair is VR1. It blocks unrequested sends and misleading controls. VR2 makes status, actor and deadlines reliable. VR3 is the first point to judge the whole tutorial handoff. VR4 closes only the offline scope. A failed gate reopens the earliest responsible node and every dependent verification.

## Coordination

I own integration and the shared contract. I review each patch in the active workspace, run the combined scenarios and decide the diamonds. I assign up to three smaller agents one module each per wave. The three roles below match the independent reviews already performed.

| Owner | Scope and handoff |
|---|---|
| Coordinator | Own `game/ego/ego.js`, `rules.js`, `render-chat.js`, `render-mail.js`, `pipeline.js`, shared event bindings, `tests/browser/run.mjs`, saves and documentation. Integrate guard checks at actual mutation points. |
| Guide | Follow one specified gameplay module at a time, starting with matter fixtures, then the runner, derived statuses, first evening and lessons. Hand back public inputs, expected events and tested edge cases. |
| Timing | Own clock and conflict fixtures, then world and presence checks. Hand back the order of reservation, hold, delivery, discard and resulting story actions. |
| QA | Reproduce and independently verify effects from the player interface. Own isolated browser cases and the assigned view work. The coordinator reviews each change and reruns the evidence without relying on the author's report. |

For each dispatch record node, author, allowed paths, expected input, success event, fixture and stop condition. Check Git status and CodeGraph first. Existing edits remain in place. Only the coordinator edits shared files, even when a branch supplies the test or contract. Serialize two nodes for the same owner. No staging, commits, pushes or sibling changes. Report each handoff in at most 150 words with tests actually run and residual risks.

At each gate record revision and working-tree scope, seed, language, route, speed, model stub, before/after, expected and actual effects, next owner and remaining exceptions. Update this graph, [context](CONTEXT.md), [roadmap](../ROADMAP.md) and changed canonical behavior together. A graph change alone cannot pass a gate.

## CT0 · Contract to freeze before coding

Use the existing matter projection, hint runner, event bus and world records. The following are proposed rules for new actions. Keep the existing public boolean results for callers until their tests migrate. Do not introduce a second scheduler, an AI classifier, or a new saved task queue.

| Question | Authority | Proposed invariant |
|---|---|---|
| Which item? | Original chat line ID and contact, mail ID or world pledge ID | Retain `m:<who>:<id>`, `m:mail:<id>` and `m:pledge:<id>`. Keep the original target through grouping, translation, rerender and restore. New IDs must survive chronological insertion. |
| What did the player choose? | The specific offer as displayed | Bind item, action kind, target, visible payload and attachment to one attempt in this session. Keep the reference in memory. An ID alone never authorizes a newly generated action. |
| What changed? | Matched event and resulting object | Differentiate opened, read, sent, already there, deferred, blocked, superseded and failed. A stale choice cannot escalate. A busy runner cannot spend or silently discard the choice. One matched effect earns at most one appropriate credit. |
| Who answered? | The actual outgoing chat line or sent letter | Save the optional link to the original question and the actor. Join `player.sent` to `line.added` by contact and ID. Verify `mail.sent` against the stored sent item. Keep the same link on EGO history for explanation. Trimming history must leave attribution intact. |
| Is the matter settled? | Linked outgoing record or actual world fulfillment | Track reading, response and deadline separately. Keep late answers identifiable. Opening a chat or capturing an image leaves its underlying question open. A promise closes only on an identified fulfillment event. |
| Where does it appear? | Derived active list, deferral and recoverable history | Active, Later and History are views. Closing a balloon changes presentation. Deferring suppresses interruptions for one item. Hiding completed items only changes visibility. |
| What is the NPC doing? | Presence, delivery queue and world outcome | A contact may be absent, typing, done for today or gone. Offer the contact's actual available next step. Keep internal state and numeric values out of the player UI. |

**Before the first mutation** compare the original choice with the current session, day, object, availability, inbox and draft. Repeat after any awaited highlight or typing that can change the target, and at Send itself before clearing the field, emitting events or reserving a reply. Cancel on changed contact, unexpected incoming line, edit, closure, deadline, attachment change or reset. Keep user drafts intact. Release only this attempt's locks and listeners. An already committed send remains committed even if the UI is interrupted immediately afterwards.

**Manual play.** Preserve ordinary typing. Show which question a reply addresses and let the player change or clear that link. In a single clear context preselect that visible target. In ambiguous contexts offer the exact question, including through the list. An independent message has no implicit bulk effect. Provide an explicit, reversible way to file an item as handled manually without claiming an NPC outcome. Never mark a world promise kept this way. Reserve semantic answer detection for the separate [WCL proposal](wcl.md#L259).

**Existing saves.** Preserve legacy index-based references and existing deferrals. Resolve old data with the legacy rule only for old records. Distinguish an unlinked new message from legacy data. Freeze the migration boundary on first load, preserve established outcomes and prefer neutral attribution for ambiguity. Test mixed old/new records, insertion before a legacy line, identical timestamps, second reload, the next day and morning restore. Avoid rewriting the original save on a failed migration.

## Dispatch and acceptance

Paths under `prototype/js/` are relative to that directory. The evidence codes refer to [the review](ego-review.md). The dependencies here match the graph exactly.

### Evidence and regression fixtures

| Node | After | Owner and scope | Exit evidence |
|---|---|---|---|
| EV0 | — | Coordinator and three read-only reviews | Completed. Session S1–S6, timing T1, replay R1, browser B1–B5, state M1–M6 and existing passing checks are separated. |
| CT0 | EV0 | Coordinator · action and save contract | Trace every entry point to its last mutation. Freeze the table above, the actor and target fields, the migration boundary and expected PL/EN actions with one example each. Resolve the pledge deadline discrepancy against the game model. |
| FX1 | CT0 | QA · isolated browser cases | Make B1–B5 fail on the current effects in both languages. Check every recipient and the stored draft, actor, attached file, credit, popup and retry. Replace the `me` count with `it` in the shared test through the coordinator. |
| FX2 | CT0 | Guide · `tests/ego/` | Freeze M1–M4 and M6 with new and legacy saves. Include manual input, repeated text in one minute, clipping, reopening, an unrelated reply and a mixed chat/mail history. |
| FX3 | CT0 | Timing · `tests/clock/` | Keep T1 as a passing control. Add controlled model questions, a question with END, rejection, delayed classification, a duplicate opener and a return next day. Assert the visible outcome and emitted order separately. |

New failing cases remain isolated from the default green path until the corresponding implementation lands. Each must fail on the intended mismatch. No fixed sleeps or passing on popup closure alone.

### Priority 0 · Make each action safe

| Node | After | Owner and scope | Exit evidence |
|---|---|---|---|
| AC1 | FX1 | Coordinator · popup, balloon and controls | Bind the action at display. Revalidate on click, including pointer down before a refresh. Refresh stale content without moving focus onto a more powerful control. A busy or declined action leaves an explanation and a retry path. |
| AC2 | FX1 | Guide · `game/ego/runner.js` | Carry the attempt through navigation, highlight, typing and commit. Coordinate final checks with the send functions. Stop on changed recipient, text or file. Reject an absent attachment without a chat fallback. Clear failed attempt state, including speculative last-action metadata. |
| AC3 | FX1 | QA · `shell/balloon.js` | Render the actual effect using the same presentation in list and balloon. Preview recipient, complete outgoing words and any attachment before a send. Manual questions lead to the relevant editor. Repeated navigation never earns repeated completion. |
| VR1 | AC1, AC2, AC3 | Coordinator · expanded G1 | Reproduce B1–B5 in PL and EN plus double activation, keyboard, normal typing, zero-delay typing, new incoming line, input edit, minimize, save/reset and post-send interruption. Zero unrequested messages, lost drafts, wrong contacts, wrong attachments, duplicate reservations or false credit. One valid send still creates one line and one reservation. |

**Proposed player copy**

| Actual effect | PL | EN | Proof |
|---|---|---|---|
| Navigate to unseen chat | Przeczytaj | Read | Intended lines become visible and register as seen. Never send. |
| Manual answer | Napisz odpowiedź | Write a reply | Show the question and focus its editor even when already open. |
| Exact approved text | Wyślij do Piotra | Send to Piotr | Preview matches the exact saved words and target. |
| Open a specific letter | Otwórz list | Open letter | The intended letter is visible. |
| Review a promise | Zobacz obietnicę | Review promise | Show the commitment, deadline and available action. |
| Handle changed context | Rozmowa się zmieniła. Sprawdź odpowiedź. | The conversation changed. Review your reply. | No side effect from the obsolete choice. |

Use the game's actual names and grammatical forms. Preserve one-click assistance where the text is known and previewed. Unscripted model and bank follow-ups can remain manual. Show a reason if a conversation has ended for the day.

### Priority 1 · Give each outcome one source

| Node | After | Owner and scope | Exit evidence |
|---|---|---|---|
| ST1 | VR1, FX2 | Guide · `game/ego/matters.js` | Use exact chat and mail links. Keep existing deadline and late outcome separately. Use the same unresolved items for suggestions, list, count and skip guard. Coordinator integrates composer links, sent records and attribution. M1 and M2 pass after reload and log trimming. |
| ST2 | VR1, FX2 | Timing · `game/world/pledges.js` | Test all four kinds, deadline minus one, exact deadline and plus one, including overnight, final meeting and reminders. Bind tell to an explicit update. Keep word, fix and come as tracked commitments until a verified event exists. No fulfillment from text length, AGREE or merely opening a window. Check world retention at its own cap. |
| ST3 | VR1, FX3 | Coordinator · `presence.js` and application of world outcomes | Reconcile scheduled lines, autonomous actions, director and model output. Ended contact plus question gives no promise of an immediate reply. Re-evaluate on return. Keep rejected operations out of the story and valid operations intact. Verify ordered delivery, unlock and terminal verdict for prepared, dropped and superseded attempts. |
| VR2 | ST1, ST2, ST3 | Coordinator · record and save review | Demonstrate one read then manual answer, one assisted answer, two same-person questions, two letters, unrelated text, four promises, expiry, deferral, restore and rollback. No credit changes after 201 hints. Unanswered work, actor, day and late status survive a round trip. |

For M5 compare the prototype's next 01:00 deadline with the wording in the game model before changing any world consequences. The demo can show an unverified commitment with an honest description. An action the game cannot verify must never receive a completion button.

### Priority 1 · Make the first evening understandable

| Node | After | Owner and scope | Exit evidence |
|---|---|---|---|
| UX1 | VR2 | QA · `shell/balloon.js` and associated styles | Active work first. Group unread by person with the earliest actionable deadline and expandable items. Make Later, return, hide completed, show history and undo discoverable. Count active groups once, expose deferred totals separately. Preserve focus and scroll on changes. |
| UX2 | VR2 | Guide · `game/ego/guide.js` | Follow Marek through a real answer, the relevant story line, reading, a qualifying capture and inspection of that exact item. Reuse an eligible capture. Explain why a crop fails. Hand off to the first actual timed contact without repeating a completed action. |
| UX3 | VR2 | Timing · `shell/time.js` | Give Wait, assisted Wait and day advance one visible reason for stopping. Retain the deadline guard and explain a deliberate deferral. Prevent repeated clicks from queuing extra skips. Restore the next action after an interruption, diary or return online. |
| VR3 | UX1, UX2, UX3 | Coordinator · expanded K4 | Run 12 seeds × PL/EN with zero silent timed losses on the guided route. Repeat `demo-3` manually and assisted, distracted and at default speed. Prove a timely answer, an intentional Later, an explained expiry and recovery after closing the popup. |

The coordinator groups before limiting the view. A limit may paginate the list but cannot remove active work from the count or guard. Test 39, 40, 41 and 42 items, plus the 200-entry hint limit. With M3 the earliest remaining deadline must agree in the group, balloon and Wait stop. Later keeps that item's original due time. Another urgent item must still surface.

**Attention and recovery.** Keep one actionable instruction and one matching highlight. A pending send or authored draft stays attached to its original target. While a blocking hold is active, show its reason and preserve the pending choice. On release, check the earliest actionable deadline, then the guide, required lesson and optional suggestion in that order. Recompute on delivery, reading, completion, contact return, expiry and restore. Coalesce routine notices from the same thread. Preserve the actual messages and their chronological order. Each return from a detour must answer who, what, by when and what changed.

**Collision fixture.** Mix one scheduled story line, an OVERMIND action, a two-question response, a letter and Piotr's deadline while a draft is open. Run with normal hints, rare hints, hints off and tutorial skipped. Repeat from a saved morning. Assert every underlying event once, no focus theft, no silent expiry while following the guide, one intelligible priority and a reachable path back to each item. Closing a hint, selecting Later and skipping the tutorial must have distinguishable results.

**Narrative checks.** Reproduce S1 with contradictory early wording, a harmless opener, a repeated story fact and a scripted line while a model answer is in flight. Keep a single authoritative event date and a coherent next objective. For S2 compare equal full captures, changed geometry, an old file, an unrelated full window and a crop missing a line. For S4–S6 include the same-minute call order, multiple questions, contact return, rejected operations, simultaneous contacts and an autonomous action while another topic is active. Preserve NPC agency and consequences.

### Priority 2 · Validate the week and its pace

| Node | After | Owner and scope | Exit evidence |
|---|---|---|---|
| WK1 | VR3 | Guide · `game/ego/lessons.js` | Require actual visibility of the intended profile, dues letter, calendar date, forum item, Marek's file, EGO history, legend tab and meeting. Previously inspected targets count once. Verify Sunday sequencing and Friday's warning before a skip. |
| WK2 | VR3 | QA · `tests/browser/tour.mjs` | Compare like-for-like PL/EN reading runs with identical seed, speed and route. Count new words, decisions, holds, missed prompts and repeated interruptions separately. Inspect screenshots at 100% and 130% including long labels, full list, focus, overlap, diary and ending. |
| WK3 | VR3 | Timing · week fixtures and regression log | Cross `demo-3`, `seed-1` and `wierzbin` with both languages. Compare offline, instant, delayed, rejected, late and never-resolving local responses in targeted cases. Audit the daily handoff, final cause and replay. Explain every transcript change. |
| VR4 | WK1, WK2, WK3 | Coordinator · K5 offline decision | Eight correct lesson targets, zero critical warnings, no unexplained golden differences, usable diary and ending, no network attempt and an uninterrupted simulated week below 40 minutes in both languages on the reference route. Publish exceptions and leave the gate open if any threshold fails. |

**Pace protocol.** Start by repeating the [earlier reading route](chronology-review.md#retest-after-integration) at 12× and 200 words per minute. Include actual chat, mail, notice, hint, diary and choice reading. Add the 120 words per minute plus three-second decision stress route for the first evening. Treat default-speed play as a separate sample. The previous PL estimates of 41.4 and 51.1 minutes used different settings. Reduce repeated confirmations and competing instructions first. Keep deadlines, consequences and the next required action readable. Rerun the same scenario after each change. These simulations cannot establish human comprehension.

## Verification and release

- **Always offline.** Use the [network barrier](../tests/browser/offline.mjs) before navigation, disposable profiles, a local file and in-memory model hooks. No live flags, external service, account access or private transcripts. Keep instrumentation local to tests. For every transition record displayed action, actual target, before/after, pulse, game minute, trigger, hold reason, observable event and visible result.
- **Clock matrix.** Check ordinary beats, Wait, zero-minute overdue Wait, assisted skip, next day, minimize and restore. Include immediate, ready early, held at due, just before and after the current 6/20-beat limits, timeout, model off, day close, rejected line and late completion. Verify one reservation, at most one applied reply, a matching terminal outcome, stable due time and a clear next step. Count visible blocked time independently of service time.
- **Per wave.** Run `rtk node --check` on each changed script, the new targeted tests, [the current regression selection](ego-review.md#regression-baseline) and `rtk npm run test:demo`. Promote green fixtures into the normal offline suites. Check new failures against the same starting tree. Keep unrelated work untouched.
- **Before VR4.** Run the offline game tests, explicitly selected file-based Chrome scenarios for both languages, `rtk npm run test:golden` and `rtk npm run qa:tour`. Inspect the outputs and warning counts even on exit code zero. Verify the reading route actually runs in both languages. Record pending live-only checks separately. The demo decision covers the browser only.

## Dispatch log

| Date | Node | State | Next |
|---|---|---|---|
| 2026-12-14 | EV0 | Reviewed the session, replayed accepted lines and reproduced both unintended sends in PL/EN. Existing demo 24 Node and 10 Chrome checks passed. Additional selection 51 Node and 2 Chrome checks passed. | Coordinator freezes CT0, then dispatches FX1 to QA, FX2 to Guide and FX3 to Timing. |
| 2026-12-14 | CT0 | Every new outgoing chat and sent letter carries `matterId` with the full source key or explicit null and `source` with the actual actor. An absent key identifies a legacy record. Preserve its resolution with neutral attribution when uncertain. Preserve existing pledge due times, normally the next 01:00 and the meeting for attendance. | QA owns browser action fixtures, Guide owns link fixtures and Timing owns conflict fixtures. |
| 2026-12-14 | FX1–FX3 | PL/EN browser snapshots reproduce B1–B5. Twelve mutation probes and six link probes fail on the original effects. Five clock controls pass. A missing terminal fallback verdict was fixed and all six clock cases now pass. | Verify VR1 against normal typing and zero-delay fixtures. |
| 2026-12-14 | Pace baseline | Same seed demo-3 at 12× and 200 wpm on the pre-fix snapshot. PL 45.7 min, 29.5 reading, 177 choices. EN 50.4 min, 34.0 reading, 164 choices. Both reached eight lessons. | Recheck both after repairs. |
| 2026-12-14 | AC1–AC3, VR1 | B1–B5 pass in PL and EN. Chrome held a mouse button across a Read refresh and used Space on Review. The newly available send stays unfocused. Fifteen runner checks include changes at commit, a switched capture window, invalid mail, double activation and a post-commit interruption. An ordinary send still creates one reservation. | Monitor the integrated run. |
| 2026-12-14 | ST1–ST3 | Chat and mail carry exact links and actor. Two old saves with positional links are simulated, including index zero before an earlier insertion. Only a linked update keeps a tell promise. Clock tests cover delayed and rejected answers, END, close and a late verdict. A Friday guard handles sampled conflicting Polish and English job-loss claims at delivery, with a neutral fallback. | VR2 stays open for a combined same-minute collision and morning rollback. The wording check is limited to known expressions. |
| 2026-12-14 | UX1–UX3 | Active work, Later, History, expand, restore, file, undo and hide completed pass in both languages. Chrome checks keyboard focus and layout at 130% text. Guide fixtures answer Piotr before 19:00 for 12 seeds in PL and EN. Manual Wait, assisted and distracted browser handoffs pass. | Verify recovery under slower reading, interruptions and rollback before confirming VR3. |
| 2026-12-14 | WK1–WK3 | Six deterministic weeks retain all eight lesson targets, every outgoing and incoming line, actor, mail, ending, cause and world count. Reviewed timestamps and Read/clock instructions changed when redundant prompts were removed. The six checked transcripts now reflect that route. | Compare the accelerated reading routes separately. |
| 2026-12-14 | Reading recheck | Before compact chat notices, PL took 40.5 simulated minutes with 27.0 reading and 164 decisions. EN took 43.3 with 30.6 reading and 144 decisions. Both completed eight lessons, but EN ended in cien. | VR4 remains open. |
| 2026-12-14 | Latest R and E | Compact background alerts retain the sender, count and earliest reply deadline. At 12× and 200 wpm on demo-3, PL took 38.0 min with 22.7 reading and 146 decisions. EN took 40.9 min with 26.5 reading and 130 decisions. Both reached prorok and eight lessons. Notice text fell from 688 to 190 words in PL and 780 to 235 in EN across these two runs. | EN exceeds the limit by 54 simulated seconds. Keep VR4 open. |
| 2026-12-14 | Slow reader | The offline first-evening driver runs at 120 wpm plus three seconds per choice in PL and EN. It counts hints, outgoing previews and newly visible current chat lines. Both demo-3 runs reached the right source and answered Piotr before 19:00. | Verify the full distracted path from a restored morning. |

The previous standard tour reached all eight lessons in each language, checked 63 controls and reported zero warnings. Earlier attempts to run the larger concurrent Chrome suite stalled. The second pass repeated those scenarios with isolated profiles and ports.

### Second coordinated pass

| Branch | Evidence from the integrated browser and game tests | Decision |
|---|---|---|
| ST1 and VR2 | Guide preserved two questions to the same contact, two letters, four pledges and the original actor across a restored morning and 201 history entries. Browser tests reproduced a draft moving to another question and a draft leaking across restore. The composer now keeps the original selection and drops obsolete drafts on reset. | Closed for new saves. Old records without an explicit link still use the legacy fallback. |
| ST2 | A real chat update through TALK and PIPE keeps only the linked tell. An ordinary message leaves it open. The natural 01:00 boundary and reload preserve kept, broken and reminded records. Kept history leaves the 40-row store first. The synthetic 41st simultaneous open pledge still evicts the oldest if none are kept. | The normal nine contacts and four distinct open kinds per contact fit inside the bound. The all-active overflow is documented for imported or extended contact lists. |
| ST3 | Timing combined a scheduled message, an OVERMIND event, a club letter, a two-question response, a second delayed contact and Piotr at 19:00. Normal, rare, off and skipped routes replayed after morning restore. Old and duplicate callbacks made no second delivery. Ten additional checks cover 5/6/7 and 19/20/21 beats, no answer, zero-minute Wait and model-off recovery. | The deadline minute remains actionable. NPC sign-off cancels an assisted chat even at the last Send event. At 01:00 a pending reply due at 01:06 no longer prevents autopilot from starting the night. |
| UX1 | QA verified new arrivals while a draft and the EGO list are open. Focus, pending selection, badge, history, Later and return are checked in both languages. Deliberate deferral keeps the due minute and explains expiry after a detour via Mail. | No history row can trigger a replacement send. |
| UX2 | Guide exposes a separate reason for a crop or missing source. The browser now drags a real crop before retrying the whole chat and inspecting the exact card. A failed crop is saved quietly without a success stamp over the recovery instructions. | The exact source remains mandatory. |
| UX3 | Immediate interruption of all unguided conversations changed six week transcripts and produced a repeated reply in both languages. Outside the guided handoff, the reminder now takes priority in the last ten game minutes. Earlier Wait stops at that boundary. Sleep requires a decision. A four-click Wait probe reproduced identical-looking replacement buttons in PL and EN, then passed with the same live offer. | The player may explicitly defer. Skipping the tutorial keeps reminders, while turning hints off suppresses them. |
| VR3 | Twelve seeds in each language, manual and assisted handoffs, distractions and restore. The separate default-speed Chrome test counted the visible goal, new chat lines, instructions and previews at 120 wpm plus three seconds per choice. PL took 187 s for 256 words and 15 decisions, EN 222 s for 320 words and 16 decisions. Piotr received one manual linked answer at 17:39 and 17:41 respectively. Four PL and five EN replacements led to a new read instead of a stale click. | The first timed decision had over an hour of game time left on both routes. This is a scripted observation. |
| WK1 and WK3 | One reviewed transcript, wierzbin EN, reads Robert at his 00:30 deadline instead of the next day. Six other timestamps move one minute earlier. All seven changed lines were compared before accepting the fixture. The remaining five reference transcripts were unchanged in this pass. | No changed sentence, sender, cause, ending or world count. |
| WK2 | The first isolated English sample after the pacing change took 40.3 simulated minutes, 27.3 for reading. It reached all eight lessons but ended in cien. Long offers now allow two words per second plus decision time. Shorter recurring evaluations preserve the subject. The diary groups repeated contact counts. | Keep every sample, including failures. Compare PL and EN with the same seed and clock. |

### Reference results

**Decision.** VR1 through VR3 passed in the offline prototype. VR4 and K5 stay open. The timing goal applies independently to both languages. These are reading simulations. They include browser and scheduler overhead. The same seed can produce a different number of choices when a message arrives during reading.

| Reading sample | Minutes | Reading | Decisions | Wait clicks | Balloons | Same-day repeats | Changed before click | Lessons | Ending |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| EN intermediate | 40.3 | 27.3 | 165 | 102 | 220 | 14 | 7 | 8/8 | cien |
| EN isolated | 42.4 | 28.2 | 183 | 114 | 235 | 7 | 3 | 8/8 | dziel_i_rzadz |
| PL isolated | 35.8 | 22.8 | 162 | 106 | 212 | 7 | 4 | 8/8 | dziel_i_rzadz |

PL finished without warnings. EN emitted a timing warning despite returning exit code zero. Of the 6.6-minute difference, about 5.4 minutes came from the reading allocation. The driver sampled 2,199 chat words in EN and 1,741 in PL. It saw 1,380 hint words in EN and 1,132 in PL. It took 178 actions in EN and 156 in PL. The routes diverged, so attributing the full gap to translation alone would be unsound.

Both isolated routes use demo-3, 12 beats per real second and 200 words per minute. A repeat is another display of an offer ID on the same day. A changed control makes the driver read again. It cannot authorize the next action. The EN observer missed ten short-lived offers between foreground samples. This does not imply ten lost messages. The busiest English day generated 36 balloons, including 16 reading requests. The simulation recorded no blocking model beats on the offline route. The separate delayed fixtures exercised the waiting state.

**Reproduction.** Run each language alone with the settings in [the working context](CONTEXT.md). The optional real-time first-evening driver runs without a pace override. The in-memory model fixtures use controlled replies. The browser bars HTTP and WebSocket traffic before navigating to the local game. The test runner checks both attempted traffic and the model call count. No user save or real provider is needed.

**Final regression evidence.** The offline game selection passed 899/899 Node checks. All 54 file-based browser scenarios passed in one run. After the last display changes, the guided crop and ordinary crop passed again. The focused demo passed 33 Node and ten browser checks including both deadline highlights and the repeated Wait guard. The two optional real-time first evenings and six golden week comparisons are separate evidence. The 54-case run preceded the final highlight refresh. The offline profiles reported no external game traffic.

**WK1 reopened.** The last standard accelerated tour returned failure. PL A ended in prorok with 173 actions and seven lessons. It missed the Sunday forum. EN B ended in prorok with 142 actions and all eight lessons. D probed 63 controls with no dead-control warning. Both separate reading samples had eight lessons. Preserve the faster failure alongside those passes. The effect of machine load on this difference is unproven.

Guide should reproduce the Sunday sequence from the dues letter through the 8 September calendar entry and the actual forum thread. Timing should trace the first visible forum post, the eligibility of the lesson, competing deadlines and the day-close command. QA should replay explicit Wait, assisted Wait and sleep on that trace. The coordinator accepts WK1 after both accelerated and reading routes demonstrate the correct thread on day 2. Opening an unrelated web page earns no credit.

**Ending review.** On the EN reference route, the split-club explanation listed Ania on both sides. The cause in `prototype/js/game/ending-outcome.js` is separate sets for each predicate. A person can hold both, and the explanation describes the sets as opposing groups. Preserve mixed beliefs. Add a fixture for one shared member, two identical lists and two distinct lists. Describe overlap explicitly in PL and EN. Recheck the outcome rule before treating overlapping evidence as a division into two camps. This is a separate narrative decision from the timing fix.

The top Return to a morning control also appeared pale on a light button. Check the actual foreground and background on `.end-return button` and the lower controls at 100% and 130% in both languages. Require readable idle, focus and pressed states and a successful keyboard restore. The current cause-box contrast test does not cover the button.

### Next coordinated pass

**WK2 runs alongside the Sunday investigation.** More than a third of the 235 English balloons asked the player to read. Shortening a sentence can change which action gets taken before the next event. In the later sample the bot followed more offers. The extra actions outweighed the reduction in repeat prompts. A faster simulation is insufficient evidence of comprehension.

| Order | Owner | Change to test | Evidence required before merging |
|---|---|---|---|
| 1 | QA | Group attention records by day, conversation and action. Separate a newly arrived question, reading the visible chat and opening another conversation. | Compare fresh, repeated, replaced and skipped notices. Distinguish the foreground chat from background arrivals. Identify whether the next action is visible before a Wait click. |
| 1 | Guide | Keep the current contact and the explicit next objective in view while optional reading accumulates. Test a single summary for background messages with a direct route to each original line. | A reader can return from Mail to the correct person and message. A timed decision and due lesson must still interrupt. The active draft, exact question and unread accounting stay intact. |
| 1 | Timing | Explain each idle Wait using the existing clock events and reply reservations. Compare explicit Wait, assisted Wait and ordinary arrival at the same due minute. | No extra reservation or silent advance. Preserve the 6/20-beat limits, the 01:00 transition and the in-flight response when the player changes windows. |
| 2 | Coordinator | Reconcile the three traces on the same saved starting state. Change one source of interruptions at a time. | Repeat the 12-seed handoff, the PL/EN wall-clock first evening, six golden weeks, full offline tests and the independent R then E samples. Keep all failed runs. |
| 3 | Coordinator | Review VR4 and K5. | Each reading route completes all eight targets under 40 simulated minutes, with intelligible endings, zero critical warnings, no unexplained transcript changes and zero network attempts. Report human comprehension separately. |

Do not raise the limit or discard dialogue to turn the test green. Keep the offline model as the reference for this demo.

Human newcomer sessions and live-provider evaluation stay deferred under the [earlier scope](repair-graph.md#offline-demo).
