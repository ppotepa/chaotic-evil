# EGO and the first evening · follow-up review

14 December 2026 · Current browser prototype · [Coordinated repair graph](ego-repair-graph.md) · [Earlier week and pacing review](chronology-review.md)

The most important defect is that the player can choose one action and the game can send a different message or send to a different person. The next issue is whether an action actually resolved the question. A shorter queue alone would leave both failures in place.

## Scope of the evidence

- **Session** means the most recent local server-backed English session found at review time, 14 December, 12:29:41–12:37:05 Warsaw time. This covers the first recorded call through the last verdict. The two local daily logs contain a partial timeline. A disconnected or entirely offline run would be absent. There is no matching complete save, pointer trace, popup snapshot or reading trace. Player and EGO authorship cannot be reconstructed reliably from those frames.
- **Replay** means re-inserting accepted chat lines locally using the current game. **Probe** means an independent synthetic setup. Both ran offline. No provider, server or player save was used to perform the experiments. The examples below can be exercised with fictional fixtures. Keep session files, prompts, identifiers and transcripts out of fixtures and source control.
- **Inspection** means a reachable code path or documented shortcut. The following reproductions establish behavior on this working tree. None establishes how often a player hit it.

## What the session shows

All 22 requests completed and have verdicts. There were 6 classifications, 1 director request and 15 replies, of which 3 were mail and 12 were chat. Eleven chat turns used model lines. A rejected name led to a neutral fallback for Ania at 18:28. A limit rejected a separate operation on Piotr's 20:21 turn while his spoken line survived. A successful request can produce only part of its proposed result.

| Evidence | Game time | Finding and limit |
|---|---|---|
| S1 | Fri 15:01–15:48 | Marek opens at 15:01, gets a reply at 15:03 and speaks at 15:11. His first response puts the job loss on the current day. The 15:40 story beat places it on Thursday. The opener can reveal a later event early and contradict its date. The guide still needs the specific story line. |
| S2 | Fri 15:40 | Two capture IDs for Marek, 4.512 seconds apart by ID timestamp. Both show four lines with zero partial and zero omitted, one attributed to the player and one to the guide. Missing geometry and full-window flags prevent an equality or eligibility finding. |
| S3 | Fri 17:30–17:33 | Piotr receives an answer ahead of 19:00. This is a successful timed handoff. The log does not identify which control produced it. |
| S4 | Fri 17:48–18:40 | Marek asks for a company name. The 18:23 outgoing line changes subject. At 18:31 the next question and an accepted END occur together. Another outgoing line at 18:40 has no further recorded model request for him that day. A question mark can survive the end of availability. |
| S5 | Fri 19:00–20:37 | Ania has three lines and two questions on one turn. Piotr's 19:08 follow-up and Marta's request about Friday add choices. Marta's response contains AGREE. An NPC agreement does not establish that the player kept a promise. |
| S6 | Fri 23:10 to Sat 15:12 | The next day's context refers to Tomek's late line. Saturday has a director turn at 15:00, another opening beat at 15:10 and a player message at 15:12. One director sample cannot establish the quality of autonomous play or the remainder of the week. |

Times above distinguish the game timestamps of known lines from request times. The recorded 19:00 and 20:37 requests alone cannot identify the precise instant the player saw each result.

### Where the waiting time goes

Across the 12 chat calls the recorded service duration was 1.508–2.701 s, median 2.134 s. The interval from the call record to its verdict was 1.698–24.952 s, median 15.939 s rounded. Eight intervals were at least 10 s. These measurements overlap. Neither measures the duration of a blocked Wait button.

[Presence](../prototype/js/presence.js#L191) can prepare a reply before its scheduled minute. [Delivery](../prototype/js/presence.js#L230) passes it to [the session](../prototype/js/kernel/session.js#L51) and [the pipeline](../prototype/js/pipeline.js#L246), which [reports the verdict](../prototype/js/llm-client.js#L180). The report can legitimately come much later. Record the click, remaining hold, first visible outcome and reason for stopping separately to diagnose the player's wait.

**T1 · Offline timing probes.** Using the delayed hook from [reply-due](../tests/clock/reply-due.test.cjs#L10), seed `ready`, day 3, 19:00, enqueue Marek and advance one beat. Early resolution produced zero lines and verdicts before due. Wait delivered one model line and one verdict at 19:08. A separate close with the hook pending produced one bank line at 19:08. Resolving late produced one dropped verdict and no extra line. In a third case ending the conversation before Wait discarded the prepared result and cleared the queue. Repeating with the [four exchanges that permit END](../tests/world/outcomes.test.cjs#L79) applied SAY and END once on the ready path. On close the bank had already ended the conversation. The late result was dropped without a second change. Forcing an independent END before ordinary delivery or during an existing hold also dropped the prepared result. The actual session contains no Wait click trace.

### OVERMIND and the competing sources of work

The [hourly agenda](../prototype/js/game/play/hour.js#L67), scheduled story, ordinary replies, mail and [morning director](../prototype/js/pipeline.js#L165) have different responsibilities. A limit on autonomous writing leaves the other arrivals untouched. The [offline parity test](../tests/overmind-play/play.test.cjs#L144) passed again for ordinary beats, Wait and sleep. Its checks cover decisions, facts, openers and director calls. It does not check whether the player can follow three incoming requests or whether the answer text contradicts the story.

The current [reply hold](../prototype/js/kernel/session.js#L71) primes a due job and budgets six active pulses for explicit skipping and twenty for ordinary progression. These are counts of active beats. Other holds may suspend progress. Compare the time on the clock, the next promised contact and the visible reason for a stop at each boundary. An agenda line reaching the inbox during an unrelated wait must not steal an unfinished reply or its guide target.

## Browser reproductions

Use [the tour session](../tests/browser/tour.mjs#L35) with [offline checks](../tests/browser/offline.mjs), a fresh profile, 1366 × 800 and a local file. Use the goal card's skip action to isolate the list. Stop regular pulses and feed them explicitly for reproducibility. Use seed `demo-3`, day 0, tick to 17:30, open Piotr, refresh chat. Locate his line by `until === 1140`. For B1–B3 use ordinary typing speed after boot. Click visible controls at their center after hit testing. Observe every contact's `player.sent` and outgoing lines, plus the active conversation, matter status, draft and EGO tally.

| ID | Interaction | Observed on this build | Required regression assertion |
|---|---|---|---|
| B1 · PL/EN | Open the tray while Piotr is unread. Leave history open for three pulses. Click the still visible Read button. | Dwell changes the computed action to `say`. Read is still visible. One EGO message goes out, the matter becomes `done_for_you` and the tally increases. | The original Read can send zero messages. Refresh the row and require a separate explicit choice to send. Include a press before refresh and release afterwards. |
| B2 · PL/EN | Advance the same three pulses first. Open the list, choose Piotr's offered reply and click Ania about 320 ms later while the runner highlights the UI. | The game sends Piotr's answer to Ania with actor `ego`. Zero sends to Piotr. His matter stays open. No credit. | Intent is cancelled after changing recipient. Zero sends anywhere, drafts preserved, no reservation, credit or lock. Retry after choosing the correct recipient succeeds once. |
| B3 · EN | Before the same action put an unfinished test draft in Piotr's input. Stay in that conversation. | The EGO text replaces the existing draft, goes out, and leaves the field empty. | Keep the draft and focus it. Require an explicit replacement choice before overwriting it. Check the stored draft after changing tabs. |
| B4 · EN | Separate fixture at 19:10 with the chat already frontmost. Add a seen 19:08 `reply.model` question. Open the list and click Do it twice, reopening between clicks. | No send. Row remains open. EGO's accepted-action tally goes 0 → 1 → 2. | Focus the precise question and editor. Reopening an existing target never grants repeat credit or resolves the question. |
| B5 · EN | Same synthetic fixture with a deadline at 19:11. Open at 19:10 and advance 12 pulses to 19:14. Click the old action. | The popup still promises one minute. The matter has lapsed. The popup closes without an explanation. | Reflect expiry while open. A stale activation preserves position and explains the change without effects. |

B4 and B5 used DOM button activation. B1 and B2 also reproduced with ordinary typing and pointer events after fast boot. Use a runner event or visible highlight as the synchronization point in permanent tests. Avoid a fixed sleep as the acceptance condition.

### Why these controls disagree

1. [History](../prototype/js/shell/balloon.js#L74) renders one snapshot. [Dwell](../prototype/js/game/talk.js#L43) can still read lines. The [popup handler](../prototype/js/game/ego/ego.js#L237) closes the list and passes only the matter ID to [doMatter](../prototype/js/game/ego/ego.js#L190). The recomputed action may now have a different effect. The balloon has [a separate validity check](../prototype/js/game/ego/ego.js#L33).
2. [The runner](../prototype/js/game/ego/runner.js#L90) highlights, types and presses Send asynchronously. [Typing](../prototype/js/shell/os.js#L193) looks up the current field. [sendChat](../prototype/js/render-chat.js#L39) reads the active contact when invoked. Checking the expected recipient in the subsequent event happens too late. [Capture sending](../prototype/js/game/ego/runner.js#L111) also needs a bound attachment and recipient. A missing capture currently allows [a chat fallback](../prototype/js/game/ego/runner.js#L153) by inspection.
3. [Matters](../prototype/js/game/ego/matters.js#L29) admits model and bank questions. [Answer selection](../prototype/js/game/ego/facts.js#L92) skips reply lines to avoid endless exchanges. [The fallback action](../prototype/js/game/ego/matters.js#L44) opens chat. Mail and promises also open windows. A single boolean drives the label. [Success](../prototype/js/game/ego/runner.js#L165) can mean only that the app is on top. Repeated credit feeds the [subjective EGO summary](../prototype/js/game/ending.js#L47).
4. **R1 · Replay.** Insert the 13 accepted SAY lines of the 11 model chat turns into fresh, isolated scenes grouped by turn, as seen lines at the frame minute. Ten turns yielded 11 question rows, all with `open` as their action. This demonstrates that B4 is relevant to the session. It gives no count of failed clicks, simultaneously open rows or time spent reading.

## Why a backlog can grow or disappear

These are independent state probes using the [game harness](../tests/helpers/game.cjs). They intentionally separate repeatable mechanics from session claims.

| ID | Setup and result | Implication |
|---|---|---|
| M1 | Let EGO perform a read hint on an unread question. A later manual reply is labelled `done_for_you`. Add 201 ordinary history entries. The retained log has 200 entries and the label changes to `done`. | [Attribution](../prototype/js/game/ego/matters.js#L42) uses person and time. [History](../prototype/js/game/ego/rules.js#L231) matches day and text. Neither identifies the actual outgoing line. |
| M2 | Two open questions to one person both become done after one unrelated greeting. A separate lapsed question becomes done after a late message. Two letters from one sender both become done after one unrelated sent item. | [Chat](../prototype/js/game/ego/matters.js#L94) and [mail](../prototype/js/game/ego/matters.js#L60) implement [the documented approximation](game-model.md#L458). Replace it deliberately. Preserve that a deadline passed even when an answer follows later. |
| M3 | Two unread questions from Piotr are due at 20:30 and 20:50. The guard selects 20:30 while the grouped row shows 20:50. After deferring both, the guard clears and the badge remains 1. | [Grouping and Later](../prototype/js/game/ego/matters.js#L113) use different selections. Later suppresses a skip interruption and leaves an active-looking row. Opening history only [marks hint history seen](../prototype/js/game/ego/rules.js#L252). |
| M4 | With 41 synthetic unread questions for one person and a further question for another at the same default due time, one group with +39 and badge 1 survives. | [The 40-item cut](../prototype/js/game/ego/matters.js#L109) runs before grouping. A stress boundary, with no evidence of overflow in this session. |
| M5 | Create each of the four promise kinds. A long unrelated sentence keeps `tell`. The others offer navigation. | [The world](../prototype/js/game/world/pledges.js#L24) owns fulfillment. `word` and `fix` lack a gameplay caller to mark them kept, and `come` lacks recorded attendance. The sampled `tell` due at next 01:00 also warrants checking against [the documented deadline](game-model.md#L475). |
| M6 | **Inspection.** Completed and expired rows share a scrollable list with active work and hint history. There is no row dismissal. | The missing cleanup control is a design gap. Removing the underlying conversation would also remove evidence. |

The [selector](../prototype/js/game/ego/rules.js#L138) suppresses ordinary selection during a reply hold, then considers a deadline, guide, cooldown and other candidates. Ordinary cooldown is 20 game minutes or 60 in rare mode. [The overlay](../prototype/js/game/ego/ego.js#L85) has different lifetimes in pulses, with ordinary hints at 12, lessons at 45, and guide or deadline hints persistent. Closing a persistent hint briefly suppresses it. Visibility, deliberate deferral, cooldown and completion need distinct evidence.

## Regression baseline

Rechecked with model access off. `rtk npm run test:demo` passed 24 Node tests and 10 local browser scenarios. The six-file selection below passed 51 tests. The two additional browser cases also passed. B1–B5 were separate diagnostic runs.

```powershell
rtk npm run test:one -- tests/ego/matters.test.cjs tests/ego/runner.test.cjs tests/ego/seen.test.cjs tests/world/pledges.test.cjs tests/overmind-play/play.test.cjs tests/presence/presence.test.cjs
rtk node tests/browser/run.mjs matters egoDoIt
```

[The existing browser case](../tests/browser/run.mjs#L548) counts `who === 'me'` where the game stores `'it'`. It prints two snapshots and asserts popup closure. It never asserts the chosen item's effect. The [week simulation](chronology-review.md#retest-after-integration) remains above target and has no human comprehension measure. The new [graph](ego-repair-graph.md) requires effect checks before another pace pass.
