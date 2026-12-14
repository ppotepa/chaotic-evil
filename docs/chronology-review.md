# Chronology and the first evening

Browser prototype, 2026-12-14. The original findings and scripts below describe the **pre-repair baseline**. The reference rules are [game-model §14b](game-model.md#14b-the-demo-as-a-guided-tour-directors-review-accepted-2026-12-13-demo) and [time-model §6](time-model.md). All times in the examples are game time unless marked otherwise.

## Retest after integration

The [repair graph](repair-graph.md) tracks the work and exceptions. The first timed question changed from 24 missed opportunities to 24 timely replies in the scripted PL/EN sample. See the [opening card](qa/first-evening/after-goal.png), [Polish handoff at 130%](qa/first-evening/after-choice.png), [English handoff](qa/first-evening/after-choice-en.png) and [diary](qa/first-evening/after-diary.png). Reproduce with `rtk node tests/browser/run.mjs handoffWaitPL handoffDoPL handoffWaitEN handoffDoEN sundayLessonMail` and `rtk npm run test:one -- tests/ego/first-evening.test.cjs`.

The uninterrupted PL demo-3 reading simulation at 12× and 200 words per minute reached all eight lessons, with the first line three pulses after the card. It counted 4,994 words, including 1,367 in chat, 1,265 in hints and 823 in notices. The estimated 41.4 minutes include 25.0 minutes reading and 132 decisions. A separate 16× trial took 51.1 minutes. These runs differ in speed, timing and code revision. Both exceed the 40-minute target. They do not measure comprehension or provide a controlled before-and-after comparison. The last notification cleanup and instant Friday warning were verified separately in Chrome.

Reproduce the 12× route in PowerShell with `$env:TOUR_ONLY='R'`, `$env:TOUR_READ_PACE='12'` and `rtk npm run qa:tour` in a fresh shell. Next compare the same seed and pace with fewer routine confirmation messages. Retain the deadlines and the visible reason for a hold. Check whether a newcomer can name the next person and deadline without opening history.

## Original observations

**The guide can teach a player to miss a deadline.** This happens offline. A separate timing problem makes the result of pressing Wait depend on whether classification has finished. Changing the model or the volume of town activity alone would leave both problems in place.

The [interface and pacing review](#interface-and-pacing) follows the visible controls through the morning handoff and checks the rest of the teaching week. It includes screenshots, reading budgets and a first-time player test.

## What a new player experiences

Following EGO's actions on seed `demo-3`, Polish, offline, using the recording shell. Marek's internal id is `adam`.

| Time | What happened | What EGO does next |
|---|---|---|
| 15:01–15:02 | Marek asks if he can talk. The player replies. | Wait. |
| 15:10 | Marek replies that he is fine and the day has been long. | Wait again. The guide is looking for a specific scripted message. |
| 15:40–15:41 | Marek reports losing his job and still having some files. The player captures the conversation and the runner opens the archive. | Wait until evening. |
| 16:08 | Ania writes through the town agenda. | Wait until evening. |
| 17:30 | Piotr asks about a purchase. His deadline is 19:00. | Wait until evening. |
| 18:50 | The club sends mail. Piotr has ten minutes left. | Wait until evening. |
| 19:10 | Marta invites the player. Piotr's matter has lapsed. | Wait until evening. |
| 20:15 | Ania writes again. Three chats have unread lines. | The ordinary hints take over. In this run the first one evaluates the early exchange with Marek. |

Across seeds `demo-1` through `demo-12`, in both PL and EN, **24 of 24** guided runs left Piotr's matter unread past its deadline. Each language had seven runs with four evening waits and five runs with five. Eleven runs per language ended the guide with three unread conversations, one with four. This measures the path that follows every suggestion. Players can intervene manually.

The [week](../prototype/js/data-week.js#L7) supplies Piotr and Marta even on seeds with no agenda action before the handoff. The [guide](../prototype/js/game/ego/guide.js#L17) tests for the scripted files line by id and keeps its final step until 20:00. [Hint selection](../prototype/js/game/ego/rules.js#L129) returns the guide before evaluating reads, answers or lessons. Wait stops correctly on individual messages. The next instruction ignores **why** it stopped. The only lesson-specific [skip limit](../prototype/js/game/ego/rules.js#L124) protects the final meeting.

## Where chronology diverges

| Reproduction on a fresh game with seed `demo-3` | Observed result | Cause |
|---|---|---|
| At 15:02 send a message to Marek, delay classification, press Wait, then resolve classification. | Predicted due time at send was 15:10. Wait reached Ania at 16:08. The actual due time became 16:16, 66 minutes later than predicted. | [sendChat](../prototype/js/render-chat.js#L48) sets the chat lock immediately but awaits classification before [enqueue](../prototype/js/presence.js#L133) computes the due time. Only some messages pass the [classifier gate](../prototype/js/llm-client.js#L243). |
| Repeat, choosing Sleep during classification. | The files line arrived at 17:11 before the reply. Classification finished on day 1 and queued the reply for 15:08 that day. | [TALK_ORDER](../prototype/js/game/talk-order.js#L31) sees the chat lock but has no scheduled reply. After 90 minutes overdue the scripted line can pass it. Sleep does not replace the session token. |
| Send “hej” at 15:02 offline. Compare ordinary beats with Wait, letting promises settle after each beat. | Same words, different timestamps. Ordinary play gave 15:07, Wait gave 15:10. | [Presence](../prototype/js/presence.js#L120) estimates typing for 70 characters. The [pump](../prototype/js/presence.js#L202) can finish early on a separate timer. A skip follows the due minute. |
| Use the guide with a pending model reply. Take Wait twice at the due minute. | The second action recorded another successful `hint.taken` at 15:10 with zero progress and no reply. | The [runner](../prototype/js/game/ego/runner.js#L129) treats activation as success. [OS.activate](../prototype/js/shell/os.js#L178) emits before the handler, which can refuse. The page disables Wait but EGO has its own action. |
| Ask for a mail reply from Marek at 15:00, delay its words across sleep, then advance one minute. | The letter due on day 0 at 17:46 appeared on day 1 at 15:01 with day 1, display time 17:46 and `min = -374`. | [answerMail](../prototype/js/clock.js#L343) remembers the initial time but schedules after awaiting the words. [Delivery](../prototype/js/clock.js#L83) combines an old timestamp with today's label. |

### Why Wait feels ineffective

[Wait](../prototype/js/clock.js#L225) runs minutes synchronously up to the next interrupt or 120 minutes. It cannot accelerate network work. If pressed before the first presence beat, it can reach the due minute **before the reply request even starts**. Then [SESSION](../prototype/js/kernel/session.js#L71) holds the whole clock. Only presence runs under the reply hold alone. A dialog or guide hold alongside it also suspends that work. At normal speed the limit is 20 active one-second pulses. The [client timeout](../prototype/js/llm-client.js#L16) is 25 seconds.

In the delayed-reply probe the first held beat started the request, beat 20 delivered a bank line, and the late result added no duplicate. A model failure reported earlier takes a different path, a [neutral reply](../prototype/js/pipeline.js#L213). Sleep forces due chat replies through the bank offstage and can then wait separately for the day director. These are three distinct player experiences.

### What OVERMIND and the other actors actually do

* The [hourly agenda](../prototype/js/game/play/hour.js#L67) runs during ordinary time, Wait and sleep. Its limits of two acts and one `write_it` per hour apply to its own choices. Scheduled rows, incoming replies and mail have their own rules. [Talk order](../prototype/js/game/talk-order.js#L55) spaces one sender's messages. Neither rule limits concurrent demands on the player.
* [Agenda wording](../prototype/js/game/play/base.js#L192) may replace an already queued line. With an immediately resolved stub, ordinary beats used the model wording for Ania at 16:08. A single skip crossing 16:00 and 16:08 delivered the bank wording and discarded the result as `delivered`. The promise could only run after the skip returned. The agenda decision survived both ways.
* The [day director](../prototype/js/pipeline.js#L165) runs during [morning](../prototype/js/kernel/session.js#L164) with a rules fallback. A forced model-path probe with a null director, waits until the first evening handoff time and sleep through the rest of the week recorded 19 agenda actions, seven director calls and zero `hour_error` events. This establishes that the paths ran. It says nothing about a particular provider's dialogue quality.

## What the tutorial should teach

Keep the first evening focused on one skill at a time. Use the existing guide, matters, bus and seen rules. The player should be able to answer “who needs me, why now, and what can wait?” at each transition.

| Moment | Suggested instruction or choice | Evidence that advances the guide |
|---|---|---|
| Marek opens | Read his question, then reply in your own words or take EGO's suggestion. | His opener was seen and the player's line was accepted in that chat. |
| Reply pending | Show who is answering. Offer Wait only when it can advance time. | The reply was applied, the conversation ended, or a different actionable event interrupted. A typing indicator alone completes nothing. |
| Marek mentions the files | Read the actual message, then inspect the captured excerpt in context. The excerpt records what he said. It cannot establish wrongdoing. | The relevant line was seen and the selected capture includes it. An unrelated older capture of Marek is insufficient. |
| Archive inspected | Hand back control here. Explain the next interruption as it happens. | The first incoming question teaches the matters list. If Ania writes first, allow reading or deferral. |
| Piotr asks at 17:30 | Give the player a choice to answer before 19:00 or consciously let it go. | Read, reply or explicit deferral. Preserve consequences and resume any unfinished step. Never direct a player past a deadline without warning. |
| Marta invites the player | Connect her invitation to the club meeting and distinguish it from the optional purchase question. | The invitation was seen. Leave other matters available in the tray. |

Later lessons have the same issue. On day 2 after two sleeps, advancing to 16:00 and taking the offered reads, EGO credited the mail lesson at **16:05**. The dues letter arrived at **17:00**. [Lessons](../prototype/js/game/ego/lessons.js#L22) check the day and [window visibility](../prototype/js/game/ego/ego.js#L167) can credit the entire app. The [mail selector](../prototype/js/shell/programs.js#L30) searches fields absent from this scheduled letter. Select the delivered letter by its stable week id and credit its specific [line.seen](../prototype/js/game/talk.js#L61) event. If the player already read it, acknowledge that and skip the lesson.

## Interface and pacing

**Verdict for a first-time player.** The opening is easy to follow while one person, one instruction and one highlighted control agree. It breaks down as soon as the player has to choose between reading and skipping. The guide moves on from the most important sentence too early, then stays on a completed instruction too long. Keep the desktop and its familiar controls. Fix the transitions before adjusting the global speed.

### Walkthrough from the player's side

These are observations of the browser UI and judgments about the likely difficulty of each step. No human participants were tested.

| Step | What works and what can mislead | Proposed change and check |
|---|---|---|
| New game → setup → name | The primary buttons are prominent. The offline route asks a newcomer to consider a server and `npm start` before meeting a character. | Lead with the playable choice and keep server instructions under setup details. Starting offline should require no technical knowledge. Keep model use optional. |
| Goal → desktop | The goal fits on one card. Both the opening day and the meeting are Fridays. The guide points across the desktop to the right icon but calls it “komunikator” while the icon says “Gadu-Gadu”. | Put **8 September, 18:00** on the goal. Name the visible app and the immediate reason to open it. Keep the highlight. |
| First contact → reply | Earlier chats are separated by a date. In both runs the first notification disappeared while the player was still reading EGO. On opening the chat a transient hint said Marek would write soon even though his line was already visible. | Distinguish an absent message from an unread one. Point to his visible words. Explain that typing is allowed and what accepting the suggested reply actually sends. |
| Reply → Wait | The locked input names Marek. After Wait delivered his answer, the window title, contact and typing row still said he was typing. The red unread badge showed 1 while the count in state was 0. | Clear typing, title, badge and compose lock together on delivery and reading. A new hint should explain what the player is waiting for if the last answer has already arrived. |
| Read → capture | The frame picks out the new line. The guide asks the player to open an already open chat, then switches to capture almost immediately. [The message dims and the typing indicator persists](qa/first-evening/capture.png). | Keep the relevant words legible until the player indicates readiness or takes the action. Never require re-opening a visible chat. Keep context about what Marek is waiting to learn from the firm. |
| Capture → archive | Manual capture highlights My Documents. In capture mode the tool also advertises dragging while the lesson says to avoid it. “Do it” opens the archive itself, produces **two** success notices and moves straight to waiting. | Give one instruction in capture mode. Both routes should end on the same inspected card, with one saved confirmation. Explain what the excerpt preserves and where to find it again. |
| Archive → incoming requests | [Piotr's question](qa/first-evening/piotr.png) has no visible deadline in the notification. EGO highlights Wait under it. A status notice about Marta arrives alongside her invitation. | Give a time-sensitive question priority over routine status. Show the deadline in the chat and in Matters even if unread. Keep routine news in the tray. |
| Guide → free play | [At 20:19 the highlight is gone but EGO still says to wait until evening](qa/first-evening/handoff.png). [Opening the tray reveals a crossed-out question](qa/first-evening/matters.png). The guide has never explained this list. | Retire the hint and highlight together. Introduce Matters on the first interruption, show who needs an answer and give an explicit way back to the current task. |
| Sleep → diary → next day | The diary pauses for reading and records the capture. In the PL run it suggested Tomek or Robert and omitted the missed question. After OK the first instruction concerned Marta. | Carry one reason across the transition. Label a new priority, e.g. an invitation waiting since yesterday, and leave the profile lesson accessible afterwards. Distinguish EGO's opinion from the factual list of events. |

### Four UI failures to reproduce first

1. **A completed instruction blocks the next one.** With seed `demo-3`, take the capture with Do it, then use the taskbar Wait at each interruption. At 20:15 the guide was off, the next candidate was Marta and the old evening instruction remained visible even after 60 additional simulated pulses at 20:35. Repeat using EGO's Do it for the same waits and the Marta instruction appears at 20:15. [Guide synchronization](../prototype/js/game/ego/guide.js#L62) can finish before the [balloon loop](../prototype/js/game/ego/ego.js#L101) sees the transition. A guide balloon has no expiry. Check the visible text and action after both routes, including a natural clock crossing.
2. **The reason for a pause can be false.** With the guide waiting for a typed answer and no dialog open, Wait's tooltip tells the player to close a card or diary. Closing EGO with × leaves the pause active and hides the instruction for 30 pulses. “Skip” ends the entire guide. [Taskbar reflection](../prototype/js/shell/page.js#L94) also rewrites disabled button titles. Show the actual blocking action beside the clock and let the player reopen the instruction immediately. Label Skip with its scope.
3. **Displayed activity outlives the reply.** Type a reply, wait for the typing indicator, then press Wait offline. After 40 pulses on the files step, the typing animation and unread badge were still present with no outstanding job or unread line. [Due delivery](../prototype/js/presence.js#L234) removes the job while [page rendering](../prototype/js/render-chat.js#L103) reads a separate pending set updated by [beat output](../prototype/js/shell/time.js#L53). Check all three indicators and the badge after Wait, natural delivery, timeout and sleep.
4. **Text enlargement misses the reading surfaces.** At 1366×800 changing text size from 100% to 130% increased the compose field from 12 to 15.6 CSS px. Chat copy stayed at 12, EGO and Wait at 11. At 1024×700 the fitted frame rendered EGO at about 10.3 px, chat at 11.3 px and the PrtSc target at 36×15 px. Test actual rendered size and clipping at all [three settings](../prototype/js/kernel/settings.js#L24), including notices and the history. Preserve space for the focused line and the action.

### How much time is there to read?

Two fresh offline browser runs used normal pulses and reply speed, the actual setup and the same seed. The PL run used 1366×800 and 200 words/min, the EN run 1024×700 and 150 words/min. These are **test assumptions**, not population averages. The script allowed reading time for selected prompts, chat lines and notifications plus 1.6 seconds per decision. It opened chat manually, took the suggested reply and capture, and clicked taskbar Wait. It did not simulate learning the controls, reading all history or composing original replies. The cases vary several factors, so their times cannot isolate a language effect.

| From closing the goal card | PL run | EN run |
|---|---:|---:|
| First message arrives | 2.5 s | 2.8 s |
| First reply sent for the player | 26.3 s | 37.2 s |
| Files message arrives | 39.3 s | 54.3 s |
| Capture instruction appears | 41.5 s | 56.8 s |
| Capture saved | 60.8 s | 84.3 s |
| Five evening waits reach 20:15 | 94.2 s | 129.1 s |

* **Reading is the bottleneck at the reveal.** The PL message contains 29 words, about 8.7 seconds at the assumed speed. The EN message contains 32, about 12.8 seconds. The guide moved on in 2.2 and 2.6 seconds respectively. The old message is still available and the clock is held during capture, but the spotlight has already moved. The [two-pulse rule](../prototype/js/game/talk.js#L49) establishes visibility only.
* **Notifications work as alerts.** The first previews contained 18 and 24 words including the name, requiring 5.4 and 9.6 seconds. They disappeared after about 4.5 seconds. Marta's 15-word Polish invitation takes the entire 4.5 seconds even before looking away from the archive. Keep the question and deadline recoverable after the preview goes away.
* **Waiting is the opposite problem.** Without skips, 15:40 to 20:00 takes 13 minutes at three seconds per game minute, before any pauses. With skips, five clicks passed all the afternoon interruptions in roughly 31 seconds in PL. The same instruction covered both extremes. Stop on the first decision and teach what to do with it.
* **Do not lengthen everything.** Ordinary hints start fading after 11 pulses and lessons after 44. Most short hints fit their window in isolation. Keep the current decision available while the player reads its source, changes windows or types. Remove a stale instruction immediately when its premise changes.

### The rest of the teaching week

Six offline runs followed the guide and then the available actions through the reckoning using the recording shell. Seeds were `demo-3`, `seed-1` and `wierzbin` in PL and EN. The loop followed [the transcript test](../tests/ego/transcript.test.cjs#L29) with guide start and synchronization enabled, a 60-minute fallback wait capped at the meeting lesson, and no simulated reading delay. Counts include repeated hints and every chat line from the week. They measure text offered, not unique information or actual time spent.

| Language | EGO offers per week | EGO words | NPC and player chat words | Reading hints and chat at 200 words/min | At 150 words/min |
|---|---:|---:|---:|---:|---:|
| PL | 218–251 | 2,302–2,613 | 1,349–1,651 | 18.3–21.3 min | 24.3–28.4 min |
| EN | 215–245 | 2,754–3,084 | 1,675–1,989 | 22.1–25.3 min | 29.5–33.7 min |

EGO supplied more words than all the chats combined in every run. The totals exclude mail, the forum, profiles, diaries, the ending, navigation, decisions and typing. A player may skim repetitions. The [under-40-minute goal](director-review.md#10-definition-of-done) remains unverified. The first editing priority is repeated guidance.

| Day | What to keep or change |
|---|---|
| Saturday · profile | Explain why this contact matters before opening the profile. In the PL demo-3 trace this day alone produced 47 offers and 22 incoming lines. Give returning conversations priority over a fresh app tour. |
| Sunday · mail, calendar, forum | All six traces offered all three lessons in the same game minute, 16:00 or 16:01. The recording shell can act instantly. There is no prerequisite making the player use the first discovery before moving on. Anchor mail to the delivered letter, calendar to its date and forum to an actual development. |
| Monday · briefcase | Point to one change involving Marek. Ask the player to locate its source, then let them return to the conversation. |
| Tuesday · EGO | Explain how to find Matters on Friday. Reserve Tuesday for recognizing the difference between advice and evidence. |
| Wednesday · legend | Direct the player to the exact profile tab and a statement already made. Opening a generic profile should not complete this lesson. |
| Thursday · who heard what | The diary names this topic but the [lesson table](../prototype/js/game/ego/lessons.js#L9) has no day-6 entry. Use a changed conversation as a recap, or omit the claim that it was learned. |
| Friday · meeting and ending | The 17:30 stop leaves 90 seconds of uninterrupted normal play until 18:00. Explain that another skip can end the week. Keep the cause of the outcome and the way back easy to find before the detailed table. |

### Suggested interface copy for the first playtest

| Situation | PL | EN |
|---|---|---|
| First task | Marek napisał. Otwórz Gadu-Gadu. | Marek sent a message. Open AIM. |
| Guide pause | Czas stoi. Napisz do Marka albo skorzystaj z podpowiedzi EGO. | Time is paused. Write to Marek or use EGO’s suggestion. |
| Reply in progress | Marek odpisuje. Nie musisz klikać ponownie. | Marek is replying. No need to click again. |
| Files | Przeczytaj, na co Marek czeka. Gdy skończysz, kliknij PrtSc, a potem okno rozmowy. | Read what Marek is waiting for. When you’re ready, click PrtSc, then the chat window. |
| First deadline | Piotr czeka na odpowiedź do 19:00. Otwórz Sprawy, żeby wrócić do jego pytania. | Piotr needs an answer by 19:00. Open Matters to return to his question. |
| Leaving the guide | Pomiń samouczek | Skip tutorial |

### How to decide whether the pace works for newcomers

The existing [reading tour](../tests/browser/tour.mjs#L136) ends the last guided step early on non-autopilot paths. It budgets reading for hints and diaries but omits normal chat reading and directly opens or removes windows for screenshots. [guidedEvening](../tests/browser/run.mjs#L275) checks the completion flag and then dismisses a balloon. Both checks can pass while a player still sees the wrong instruction.

1. **Automated regression.** Keep the final guide step active in a separate run. Compare taskbar Wait, Do it, manual typing, a minimized chat, dismiss and reopen, and a delayed local stub. At every transition compare the visible wording, highlighted target, actual action and pause reason. Fail if a stale action remains, a guided skip silently loses a deadline or the wrong object earns lesson credit.
2. **Moderated first play.** Recruit five first-time players for an initial usability pass, including people who rarely play games. Let them choose their normal language and text size. Give no click directions. Observe through the first diary and the next desktop, then test the rest of the week independently. Use anonymous counts and elapsed times only.
3. **Ask at natural pauses.** Who needs you now? What will Wait do? What did Marek actually say and what is still uncertain? Where can you return to Piotr's question? What changed overnight? Record wrong predictions, repeated clicks, requests for help and missed decisions. Count a deliberate deferral separately from an unnoticed expiry.
4. **Proposed release check.** At least four of five should complete the first capture, locate it again, explain the clock and find the next request without coaching. No participant following the guide should lose a timed choice without warning. Test the 40-minute target separately with a complete unassisted week. Five sessions identify problems, they cannot establish a population average.

## Recommended implementation order

Include the [visible UI failures](#four-ui-failures-to-reproduce-first) in the first two steps. Run the [newcomer check](#how-to-decide-whether-the-pace-works-for-newcomers) before changing town frequency.

1. **Chat and mail timing.** Reserve the reply and its timestamp at send, before asynchronous work. Bind results to the originating message and session. Resolve classification once before applying dependent consequences, with a deterministic offline path at the cutoff. Sleep, restore, late results and a second send must never create a second settlement. Test crossing a day boundary and restoring a pending save.
2. **Wait and EGO.** Use a single due minute for ordinary play and skips. Prepare words early when presence permits. For an explicit skip, prototype a short bounded wait followed by the same planned response in offline wording. Measure visible delay and the proportion of model replies actually used before changing the current 20-beat policy. Keep the intended outcome consistent across both voices. Do not spend or count a refused action. Suppress redundant Wait prompts while a reply is already in progress.
3. **Guide and lessons.** Replace the final wait-until-evening loop with the handoff above. Re-evaluate the current instruction on delivery, reading, time change and expiry. Keep one primary instruction and pending secondary matters. Track a specific target and completion event for each lesson. Preserve free play, manual answers and Skip.
4. **Reassess town pacing after these fixes.** Compare identical seeds with ordinary beats, Wait and sleep. Compare factual events, order, deadlines and consequences separately from wording. Measure how many time-sensitive requests were missed while following every hint. Keep diagnostics in tests or developer mode.

## Verification scope

The controlled probes used the repository's headless loader, recording shell and real game functions. Delayed hooks supplied promises resolved by the probe. No external model was queried. To repeat the first-evening check from the repository root in PowerShell, run the following without writing a save.

```powershell
@'
const {newGame} = require('./tests/helpers/game.cjs')
;(async () => {
  for (const lang of ['PL', 'EN']) for (let i = 1; i <= 12; i++) {
    const seed = 'demo-' + i
    const {g, s} = newGame({seed, lang})
    const H = g.HINTS
    H.guideStart(s)
    let waits = 0
    for (let step = 0; step < 20; step++) {
      H.guideSync(s)
      const hint = H.next(s)
      if (!hint?.guide) break
      if (hint.id === 'guide:evening') waits++
      H.mark(s, hint)
      if (!await H.perform(s, hint)) throw Error(hint.id)
      await new Promise(resolve => setImmediate(resolve))
    }
    const q = H.matters(s).find(m => m.who === 'piotr' && m.until === 1140)
    console.log(lang, seed, waits, g.CLOCK.hhmm(s.minute), q?.state,
      Object.keys(s.unread).filter(k => s.unread[k]))
  }
})()
'@ | rtk proxy node -
```

* Targeted Node suites for clock, OVERMIND play, EGO, kernel, chat, presence and talk order passed 181 of 182 tests. The existing working-tree test `tests/ego/back-online.test.cjs:27` inserts a message from Jacek at the current minute and expects him offline. [Recent activity](../prototype/js/presence.js#L53) makes him online for 20 minutes. Move the fixture earlier to isolate the routine.
* Browser scenarios `guidedEvening`, `skipWait` and `chatModel` passed. The skip test checks an already queued reply with a delayed local stub. It does not cover classification in flight.
* Accelerated offline tours A (PL) and B (EN) reached the ending and recorded 8/8 lessons each. Lesson counts cannot establish that the intended content was available. The reading-speed run R reached day 1 within a deliberately limited 135-second budget. Its remaining week was untested.
