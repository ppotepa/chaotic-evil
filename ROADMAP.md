# ROADMAP

**The single entry point for the plan.** Any agent or contributor reads this first, then [docs/CONTEXT.md](docs/CONTEXT.md) (how to work), then the model of record [docs/game-model.md](docs/game-model.md), then only the documents for the task at hand.

**Rule: write everything down.**
- A new idea goes to **Ideas inbox** (section 9), with the date.
- A decision goes to the **Decisions log** (section 10).
- A finished task is ticked here and noted in CONTEXT.
- A bad talk found in play becomes a case in [dialogue-review.md](docs/dialogue-review.md) and a bench scenario.
- A newly found gap goes into [gap-review.md](docs/gap-review.md) with its evidence.
- Nothing lives only in a chat.

State on 2026-12-13.

---

## 1. What we are building

CHAOTIC EVIL is a **prototype of an LLM RPG**: an LLM-driven social RPG on a 2006 desktop.
- The player is **Artur** ("It" in design docs), a manipulator who always inflates his own past (D1, decided).
- It feeds on other people's falls in the small fictional town of Wierzbin to rise as its prophet.
- People are simulated lives; the messenger is a keyhole onto them.
- **The engine and the Overmind decide; the language model voices.**
- Play is arcade (talks resolve in a few exchanges, Normal by default) and organic (no rota, no visible dice, every surprise has a findable cause).

**The demo: neural-rpg.** Chapter 1 is the project's demo of the **neural-rpg** concept: a role-playing game where people are simulated by an engine (the Overmind: plans, beliefs, consequences) and voiced by a neural language model. The whole demo, with dynamic hints, is played in one game week (game-model 7.7).

**Scope now: Chapter 1 only.**
- It lasts about a week of game time: Friday 1 September to the club meeting on Friday 8 September 2006.
- It must be **completable**: a start, events inside every day, an ending that comes from the world.
- Its spine is the Marek arc (It ruins Marek, he returns for help, the town forms its first opinion of It).

Only the **browser prototype** is built (`prototype/`). It is a living prototype: no version labels. The native engine (Amigo) is not in scope now.

## 2. Documents: what is current

| Role | Document |
|---|---|
| **Plan (this file)** | `ROADMAP.md` |
| **How to work** | [docs/CONTEXT.md](docs/CONTEXT.md) |
| **Current Chapter 1 repair graph** | [Dependencies, owners and acceptance checks](docs/repair-graph.md) · [chronology and interface evidence](docs/chronology-review.md) |
| **Model of record** (wins over every other design doc) | [docs/game-model.md](docs/game-model.md) |
| **The audit: every gap, with evidence** | [docs/gap-review.md](docs/gap-review.md) |
| Detail: talks, cases | [docs/dialogue-review.md](docs/dialogue-review.md) |
| Detail: traits, levers, contest | [docs/rpg-model.md](docs/rpg-model.md) |
| Detail: research, prophet, sociopath, messenger, strangers | [docs/research.md](docs/research.md) |
| Detail: life first, level of detail, the life brief | [docs/living-world.md](docs/living-world.md) |
| Detail: ticks | [docs/time-model.md](docs/time-model.md) |
| Detail: screens | [docs/interface-review.md](docs/interface-review.md), [docs/briefcase.md](docs/briefcase.md), [docs/debug-panels.md](docs/debug-panels.md) |
| Detail: engine and language | [docs/wcl.md](docs/wcl.md), [docs/world-model.md](docs/world-model.md), [docs/world-graph.md](docs/world-graph.md), [docs/overmind-architecture.md](docs/overmind-architecture.md), [docs/overmind-expansion.md](docs/overmind-expansion.md), [docs/tactics.md](docs/tactics.md), [docs/world-vocabulary.md](docs/world-vocabulary.md), [docs/rumour-catalog.md](docs/rumour-catalog.md), [docs/consequences.md](docs/consequences.md), [docs/it-image.md](docs/it-image.md) |
| Detail: town and people | [docs/town-map.md](docs/town-map.md), [docs/town.md](docs/town.md), [docs/town-simulation.md](docs/town-simulation.md), [docs/messenger-presence.md](docs/messenger-presence.md), [docs/profiles-and-status.md](docs/profiles-and-status.md), [docs/stalking.md](docs/stalking.md), [docs/director.md](docs/director.md), [docs/cast-generator.md](docs/cast-generator.md), [docs/characters/](docs/characters/README.md) |
| Canon of It | [docs/story.md](docs/story.md) (with D1 below) |
| Running | [docs/run-local.md](docs/run-local.md) |

**Earlier plans.** They keep useful detail, but where they differ from this file, this file wins:

| Document | What still holds | What changed |
|---|---|---|
| [docs/roadmap.md](docs/roadmap.md) | nothing current | it planned the native Amigo mod; "no new numeric NPC dimensions" is replaced by the trait matrix |
| [docs/chapter-1.roadmap.md](docs/chapter-1.roadmap.md) | ideas for the definition of done: determinism, boundaries, test gates | Chapter 1 is **a week, not 91 days**; **a model is required**; the 14 authored episodes are no longer the calendar (D10) |
| [docs/game-structure.md](docs/game-structure.md) | turns, timelines, shared group knowledge | the length of turn 1 is answered: about a week |
| [docs/llm-roadmap.md](docs/llm-roadmap.md) | node detail of the WCL and Overmind work done so far | the order of work is section 5 here |
| [docs/todo-graph.md](docs/todo-graph.md) | the record of A, B, C0 and C1 (done) | C2 → W1; C3 → WT, W0 and W2; C4 → W0 and W2; C5 → WE and W4; C6 → W3 |
| [docs/core-review.md](docs/core-review.md) | the fault list F1–F6; `@BIO` and the `BIO` op | `@ASK` becomes `@PLAN` |

## 3. Where we are

**In the game (`prototype/`):**
- the desktop, the messenger, mail, the web, the phone ("Brak środków na koncie"), the calendar;
- the WCL language and validator, the world model (beliefs, captures, It's image, life domains), the pipeline;
- presence with fixed evening routines; the model client and engine choice (CLI, API, local) with loading states;
- settings, the tutorial (cards, virtual typing), the profile (Profil and Archiwum IT), the Aktówka, the day summary, the debug panels;
- the dataset of every call; `npm run llm:bench` (16 cases).

**In the lab (`prototype/overmind-lab/`, not yet in the game):**
- the town map and day plans; profiles and status texts;
- the town simulation (talk, gossip, compare notes, warnings, town truth);
- needs, goals and agenda acts; the director; stalking and informants;
- the person policy (rules and a trained net, 122 features), which the game only observes in `?dev`.

**What the audit found** ([gap-review.md](docs/gap-review.md)): the prototype cannot be finished as a game yet.
1. The ending ignores play, and there is no end screen.
2. All content and pacing are built for 91 days; a week of it is almost empty, and no action of the player can make anyone fall.
3. Nothing happens inside a day: no ticks, a clock too slow to matter.
4. People are six numbers and a sentence; the model gets no biography or situation.
5. The Overmind only watches the game; the model's director is never called in play.

**Built on 2026-12-13 (local commits from `c077b8c`, not pushed):**
- the week: `clock.js` (minute, hour and day ticks; "Czekaj", "Idź spać"; window 15:00–01:00; a game minute in 3 s), `data-week.js` (76 events with motives, gated on the world);
- the ending: `game/ending.js` (five outcomes from world state, the reckoning screen);
- profiles with number, home, work, interests, about, how they know It; presence notices, "Obserwuj";
- consequences that land in days; spam and contradictions raise suspicion, circles pass warnings;
- the framed talk: `@WHO`, `@NOW`, `@CHAN`, `@OPEN`, `@GAP`, day marks, `@PLAN`; outcome ops; mail replies in game time; the model's director at the day tick; strangers.

**Built on 2026-12-14 (playtest of the day, see section 8):** EGO's list of matters behind the tray icon (five states, mail on it, a step for each); deadlines on lines and the remark after the fact; the two figures (devil, angel) on the typed field, with EGO's sides and the reckoning read from one tactic table; routines visible in the profile, Jacek a night owl, rows and follow-ups inside online hours; a skip that stops at a due reply and waits for its words (the `reply` hold); on the model path: the player's name known, long lines cut at a sentence, typed names resolved, a verdict for every call. Open: promises as matters, answers read by a classifier, actions that cost game time, the night through the model.

**Still open inside WT:** the hour tick is a hook only (gossip and decisions by the hour come with W2).

Never commit `.env` or `tools/generate-avatar-samples.dart`.

**Tests at last run:** `npm test` 539 pass, 0 fail, 3 skip; browser suite green (one-week runs reach the ending). A headless week gives: passive → Cień, determined → Prorok, spammer → Zdemaskowany.

## 4. Principles and limits (short; full text in game-model.md 2 and 15)

1. **Life first;** the messenger is a keyhole.
2. **The engine decides, the model voices.** The model never owns stance, concession, ending, truth or memory locks.
3. **Organic:** continuous state, soft curves, seeded hidden chance, graded results, momentum, weather, drift.
4. **Talks resolve:** a hand-over, an agreement, a promise, a refusal, an exit, or cooling.
5. **The prophet fantasy:** ruin reputations with true captures out of context; rise on the falls.
6. **The collective mind:** circles know things together, with no telepathy.
7. **Not 3000 people.** The cast of nine is full and the side cast medium. Everyone else is minted on demand. Small facts grow on demand into a canon ledger.
8. **Content limits:**
   - no identity, health or sexual-offence accusations;
   - minors only as background;
   - no self-harm (ruin means leaving town);
   - intimidation and hooks are social only;
   - the cult arc stays social;
   - brands are placeholders.
9. **Design limits:**
   - deterministic from the seed;
   - numbers only in dev panels;
   - budgets on model calls;
   - the rules fallback always works;
   - docs before code;
   - no version labels.

## 5. Chapter 1: definition of done

1. **Start to end without a dead end:** new game, the week, the Friday meeting, the reckoning screen, the portrait of It, the menu.
2. **The ending comes from the world:** Marek's fate, what the circles believe about It, followers and enemies, traces. Five outcomes, one of them exposure.
3. **Something can be lost;** the game still reaches an ending.
4. **Every day has events inside it:** people come and go, write first with a motive, mail arrives live.
5. **Talks resolve:** the Marek and Robert cases pass in the bench.
6. **People are whole:** a profile with home district, occupation, interests and a number; biography and situation in the model's input; facts that hold.
7. **Works with each recommended engine;** the rules fallback finishes the week too.
8. **One evening is 20–30 minutes of play;** the chapter is about 3 hours.
9. **Dynamic hints** (game-model 7.7) carry a first-time player through the week to an outcome without a manual; the goal is stated at the start.
10. **The demo frame:** the title screen names the neural-rpg demo; the calendar shows the week and the Friday meeting; the day summary says what was won and lost; the reckoning offers "play again".
11. `npm test` and the browser suite are green; a scripted full-week run reaches each outcome.

## 6. The waves

Each wave lists its tasks, the gaps it closes ([gap-review.md](docs/gap-review.md) ids), the done-when check and what it needs. Tick `[x]` when done and add the commit. **C1** marks what Chapter 1 needs; the rest waits.

**Order for Chapter 1:** WT → WE → W0 → W1 → W2 → W3 → W4 (cut) → W6 → balance. W5, W7 and W8 are after Chapter 1, except the cuts named below.

### WT: the week and the ticks (C1)
Needs: none. Closes: A4, A7, A9, T1–T8. Docs first: [time-model.md](docs/time-model.md), [game-model.md](docs/game-model.md) 4.
- [x] (`1195b50`) Chapter length: seven days plus the finale; remove `MAX_DAY=90` assumptions (title screen dates, skip buttons, day-keyed forum posts, day thresholds in scripted answers, topic windows).
- [x] The minute tick delivers what is due (a message, a mail, a status change).
- [ ] The hour tick: places, meetings, gossip, decisions about who writes to whom; runs offstage for the night and the morning.
- [x] The day tick: decay, plans for the next day; the morning shows what arrived overnight.
- [x] The clock: a long live window (proposal 15:00–01:00), one game minute in 3 real seconds, a speed setting.
- [x] "Czekaj" (run ticks fast to the next interrupt) and "Idź spać" (end the day); interrupts as in the time model.
- [x] Remove the second engine and the choice handler; retire the 14-episode calendar (D10). Kept: `data-ladder-content.js` (authored lines the offline driver still uses); `episode.js` is gone.
- [x] Rewrite the tests that encode 91 days.
- **Done when:** a week can be played from the first minute to the last day with things arriving inside each day, and waiting gives the same world as stepping.

### WE: the ending (C1)
Needs: WT. Closes: A1, A2, A3, A5. Docs first: [game-model.md](docs/game-model.md) 9.
- [x] (`1195b50`) The finale event: the club meeting on Friday 18:00, offscreen, with live results.
- [x] Outcomes from world state: Prorok, Dobry kolega, Dziel i rządź, Cień, Zdemaskowany (D12).
- [x] The reckoning screen: the truth beside It's picture; the portrait of It; then the menu.
- [ ] Exposure as a real loss: a circle's stance turns, people block It, doors close.
- [ ] A stated goal at the start (in It's voice), without meters.
- **Done when:** every game reaches one outcome and the screen shows why; a scripted run reaches each outcome.

### W0: the world in the game (C1)
Needs: WT. Closes: C1–C4, C7, C9, C10, P2, R1–R3, R5. Docs: [game-model.md](docs/game-model.md) 4–5, [town-map.md](docs/town-map.md).
- [ ] One source per person: compile the nine character sheets into game data (identity, home, work, family, facts by topic, how they know It); the server's persona cards and `PEOPLE` read from it.
- [ ] Places, buildings and units from the lab map; the cast and side-cast anchors. No background residents.
- [ ] Day plans for the cast and side cast replace the fixed `ROUTINE`; presence and `lastSeen` come from the plan.
- [ ] Status texts from the plan and the day's events (first pass).
- [x] (`1195b50`, written from the sheets, not the lab generator) The public profile: number, town and district, age shown, occupation, interests, an "about" line, status history. Self-presentation may boast or hide.
- [x] Accounts: a seeded number (PL) or screen name (EN) for every cast and side-cast person; It's own profile.
- [ ] The starting state reflects the story (Marek out of work and worried).
- [ ] Minting people on demand: data shape and deterministic ids and names.
- **Done when:** Robert is at the stall by day and home in the evening; his profile says where he lives and what he does; a person asked about their family answers from their sheet.

### W1: the framed talk (C1)
Needs: W0. Closes: W1–W13, A8, G2, G3, G5, P7, R4, C8. Docs: [game-model.md](docs/game-model.md) 3, 7, 10, 11; [dialogue-review.md](docs/dialogue-review.md); [wcl.md](docs/wcl.md) first.
- [x] (part) `@WHO`, `@NOW` (places guessed from status until W0 day plans), `@CHAN`, `@OPEN` (with the opener's motive), `@GAP`, day marks on `@LAST`; a budget drop order; the validator rejects a repeated own line.
- [ ] The rest of the layered language: `@BIO`, `@TODAY`, `@STATE`, `@REL`, `@PLAN`; the mail channel passed by the caller.
- [ ] The move reader: every line of It is read as a move (tactic, intent, levers, specificity, truth, pressure), not only as an accusation. Bring the lab's recogniser into the game.
- [x] `@PLAN` from the engine (`WORLD.planOf`) drives every reply: stance, concede, want, steps_left, exit. The lab's full rules policy is still to be wired.
- [x] Outcome ops `GIVE`, `AGREE`, `PROMISE`, `END`, gated by the plan; a given fact enters "Archiwum IT". `END` closes the talk for the day (the person shows away).
- [ ] `STATUS`, `REVEAL`.
- [x] (first cut) The contest: line features (specificity, need fit, kindness, pressure, repeats), the logistic draw with seeded chance, graded concessions, momentum.
- [ ] The twelve levers and Normal tuning on the bench.
- [ ] Endings from life (the slot ends) and from interest; cooling; the brush-off; gossip about It after the talk.
- [ ] Hygiene: no repeated question, react to It's actual words, register, emoticon budget, consistency with `@NOW`; short bursts of two or three lines. Prompt and validator both.
- [x] `MEM` standing orders are stripped; the engine owns stance.
- [ ] Suspicion and resistance decay overnight.
- [ ] Openers come from the person's agenda with a reason and a want. Remove the `AMBIENT` rota; its lines become status texts.
- [x] The model's director runs at the day tick when the model is on (rules fallback).
- [ ] The director at the hour tick.
- [ ] The fallback line banks: per reaction and outcome, not keyword tables.
- [ ] Classifier fix: It's frustration is not a claim.
- [ ] Bench: the cases Marek and Robert, persuasion against plans, the organic checks.
- **Done when:**
  - Marek is won with one concrete detail in about four exchanges;
  - Marek exits after vague pushing instead of looping;
  - Robert's opener has a reason, and he never asks "need something?" after writing first;
  - all on DeepSeek and one CLI engine.

### W2: lives and the collective mind (C1)
Needs: W1. Closes: C5, C6, P4, section 11 of the audit. Docs: [game-model.md](docs/game-model.md) 5.
- [ ] The day journal per person (seeded).
- [ ] Life threads: 2–3 per cast member, authored from the sheets and from the retired episodes' material; templates per archetype for the side cast.
- [ ] Keyboard habits and voice cards.
- [ ] The start trait set (trust split, vanity, greed, fear, loyalty, impulsiveness), values, secrets, needs, streak, worry, energy; mood from the day.
- [ ] Relations: affinity, trust, respect, fear, rivalry, debt; family, coworkers, neighbours; offscreen meetings by plan.
- [ ] **Circles and the collective mind:** circle knowledge and its four levels; speed by channel; the pull; the circle's stance toward It; warnings; town truth; `@CIRCLE`.
- [ ] The memory stream with importance; nightly reflection (model task, budgeted; rules fallback).
- [ ] The canon ledger: `@BIO` retrieval, the `BIO` op for low-stakes slots, minting people named in facts, contradiction checks.
- **Done when:**
  - statuses and openers come from threads;
  - a claim planted in one club member reaches the club by the channel rules, and two versions inside one circle collide within a day;
  - a fact invented in one talk (the hamster) holds in every later talk.

### W3: the messenger, live (C1 except where marked)
Needs: W1 (W2 for strangers' lives). Closes: P1, P3, P5, P6, M1–M5, G1, G4. Docs: [game-model.md](docs/game-model.md) 6.
- [x] (`1195b50`) Visible presence: a sound and a short notice when a contact comes online or leaves; "watch this contact"; the list reorders.
- [ ] No script may force a status (week events set statuses through presence for ~60 minutes; review).
- [x] A reply to It's mail comes in the person's voice (the model, channel mail) 30–180 game minutes later or when they are next online; institutions answer the next working day; a notice on new mail.
- [ ] People and institutions write first from the agenda (today: week events with motives).
- [ ] Captures sent in the messenger (file transfer out); files received into Documents (D2).
- [ ] It's own status and status text as a broadcast; invisible mode.
- [ ] Accounts and numbers: It needs a number to write; sources (forum signature, profile, card, a friend, group chat); wrong numbers.
- [ ] Contact requests and authorisation, both ways; blocking.
- [x] (two of three) Strangers who write first become contacts (`STRANGERS`): a friend of a friend, someone who heard the rumour.
- [ ] The third kind (a person in need); contact requests.
- [ ] Offline messages; nudge; away auto-replies; history search.
- [ ] Later: the public directory search; group chats; the remaining stranger kinds.
- **Done when:**
  - the player sees and hears people come and go during an evening;
  - a mail arrives in the middle of an evening for a reason the log can show;
  - a stranger can become a contact; a hand-over lands in Documents.

### W4: the prophet (C1 cut: aura, prophecy, hooks)
Needs: W1, W2. Closes: A6, F1–F3. Docs: [game-model.md](docs/game-model.md) 8.2.
- [x] (`1195b50`) **Consequences that land in a week:** pacing by hours and circles instead of the stalled stage gates; a fall the player can cause in days (Marek's job offer, his standing in the club).
- [ ] Aura as a belief; prophecy capture (timestamped) and fulfilment; told-you-so; the private warning; the helping hand.
- [ ] Hooks: weak ones are spent, strong ones cool; calling a hook as a move.
- [ ] Tells of interest and resistance; EGO labels that follow the new events.
- [ ] Later: standing flow per circle in full; confessions; followers and breaking; the tiers above "advisor".
- **Done when:** a prophecy that comes true raises aura in its witnesses, people ask It "heard anything?", and Marek can fall within the week.

### Demo: dynamic hints and the frame (C1, now)
Needs: W1 plan, WE. Docs: [game-model.md](docs/game-model.md) 7.7.
- [x] EV0 · [Review the latest recorded session and reproduce EGO failures offline](docs/ego-review.md). Earlier G1 and K4 results cover their original routes.
- [x] CT0–VR1 · [Coordinate the repair](docs/ego-repair-graph.md). G1 rechecked for stale Read, recipient changes, draft preservation, keyboard review, attachment identity and single-effect credit.
- [x] VR2 · Confirm exact reply links, pledges, source attribution and message ordering through [combined delivery and morning rollback](docs/ego-repair-graph.md#second-coordinated-pass).
- [x] VR3 · Check Later, reversible filing, capture retry and first timed handoff in both languages, including default-speed reading and skipped-guide routes.
- [ ] VR4 · [Sunday lesson delivery and week pace](docs/ego-repair-graph.md#reference-results) still block K5. Accelerated PL missed the forum. The isolated EN reading sample reached all eight lessons in 42.4 simulated minutes. Keep the 40-minute limit and verify both languages after reducing interruptions.
- [x] A0 · Record the chronology and usability baseline and [coordinated repair graph](docs/repair-graph.md). Earlier bot checks below cover completion only.
- [x] K1–K3 · Reserve chat and mail at send, verify Wait, saves, town actions and the visible clock offline and with controlled model delays.
- [x] K4 · Keep the first evening coherent across manual and EGO actions. Surface timed choices before they expire.
- [x] Demo · Run offline first-evening simulations with `npm run test:demo` and full weeks with `npm run qa:tour`.
- [ ] K5 · Verify actual lesson targets, reading pace, the diary and the ending in both languages. The simulated pace remains above target.
- [ ] H1–K6 · Deferred beyond the offline demo. Revisit human playtests and separately authorized provider checks before final acceptance.
- [x] `game/ego/`: the hint engine (kinds, priority, cooldown, settings) and the EGO line in the UI.
- [x] Day 0–1: suggested lines through virtual typing; from day 2 the voice only.
- [x] The goal card at a new game; the title screen names the neural-rpg demo.
- [x] The calendar shows the week and the Friday meeting; the day summary says won and lost and gives "Jutro: …".
- [x] The reckoning offers "Zagraj jeszcze raz".
- [x] The hint balloon fixed in the bottom right corner with a devil or angel icon (game-model 7.7).
- [x] The screen is alive: typing indicators, the model icon, flashing taskbar, unread counts (game-model 12.1).
- [x] The calendar as a diary: past days, plans ahead, real events of 1–8 Sep 2006 with sources; `@NEWS` for small talk (game-model 12.2).
- [x] EGO history: a tray icon opens the log of hints (game-model 7.7 item 4).
- [x] EGO follows the game: losing and winning tones, a way back after mistakes (game-model 7.7 item 5).
- [x] The Overmind in play: hourly agenda acts, reactions to It, director pressure, budget (game-model 10).
- [x] A new day is a new boot: shutdown, boot, fresh desktop, summary, one overnight notice, then EGO (game-model 12.1a); chronological chats and mail; no notice bursts at the start of a day.
- [x] "Zrób to" / "Do it": an executable step on hints (say, capture, send a capture, wait, sleep, open) performed visibly; optional "Autopilot EGO" (game-model 7.7 item 6).
- [x] Newcomer week (game-model 14a): model setup with detection and the name first; one move each (1:1); tutorial and EGO as one guide; "Zrób to" played out with its result; hint life; arcade escalation; memory of being ignored (@IGNORED); captures with why and meaning; the briefcase shows change.
- [x] Guided tour (game-model 14b, docs/director-review.md): EGO as the one guide and a character, a lesson a day, no empty start, fair losing, one interface. The closing checks of director-review 10 run in `npm run qa:tour` (checks 1, 2, 3, 9, 10, 12, 13) and in the tests (the rest); the status table is at the end of director-review.md. Open: the owner's call on the real brand names on screen (D2 there), and a human playtest.
- [x] The desktop sky follows the hour (afternoon, sunset, dusk, night); every notice in one column above the EGO balloon.
- [x] QA round 1: clock locked during the boot, start order goal → tutorial → EGO, plain diary and reckoning, legend as sentences, warnings repeat only when worse.
- [x] The legend: It always inflates its past; the boast ledger, effects, gossip about It, `@LEGEND`, EGO suggestions, the reckoning (game-model 8.3a).
- **Done when:** a scripted first-time run guided only by the hints reaches an outcome other than Cień. **Met:** the hint-guided bot ends as Prorok on four seeds, PL and EN; Marek falls on day 3 (`tests/hints/hints.test.cjs`).
- [ ] A human playtest of the demo with a real model; tune hint wording and frequency.
- [ ] The reckoning's "nietknięty(a)": gendered forms per person.

### Structure of the code (done; features were frozen until it ended)
Docs: [docs/architecture-review.md](docs/architecture-review.md) (the review and its Status table), [docs/CONTEXT.md](docs/CONTEXT.md) (the code map).
- [x] Stage 0: golden weeks and the layer counts (`tests/golden/`, `tests/repo/`).
- [x] Stage 1: the bus and the one talk service (`kernel/bus.js`, `game/talk.js`, `game/talk-order.js`).
- [x] Stage 2: the day without a page (`kernel/session.js`, `adapters/driver.js`).
- [x] Stage 3: the shell (`shell/`, the recording shell for tests).
- [x] Stage 4: EGO on the shell (`game/ego/`).
- [x] Stage 5: coherent talks (game-model 14b items 9 to 27; `tests/golden/coherence.test.cjs`).
- [x] Stage 6: clearing (`game/world/`, `game/wcl/`, `game/replies/`).
- [x] Decision A4: classic scripts stay, because the game opens from `file://`.
- [ ] Guards for optional parts: 173 `typeof` guards remain (the count may only fall).
- [ ] Second HTML escapers (5 files) and second two-language helpers (3 files).
- [ ] Four files over the size limit: `audio.js`, `overmind-play.js`, `briefcase.js`, `game/ending.js`.
- [ ] Questions the bot leaves unanswered: the coherence check counts 2 to 5 a week and does not fail on it.
- [ ] The `apps` and `data` layers sit flat in `prototype/js`; only their layer in `tests/repo/layers.json` marks them.

### W6: the spine of Chapter 1 (C1)
Needs: W1, W3, W4. Closes: O4, O7, O8. Docs: [game-model.md](docs/game-model.md) 13.
- [ ] The Marek arc as director openings across the week (not a script).
- [ ] Tutorial cards for the first days, then EGO voices (D3).
- [ ] The calendar shows the Friday meeting and what It knows of people's plans.
- [ ] The day summary says what was won and lost.
- **Done when:** a new player finishes the week and can name the loop: need, hook, concrete detail, prophecy.

### Balance and release of Chapter 1 (C1)
Needs: all C1 waves. Closes: X1–X4, G5, O1–O3, O5, O6.
- [ ] The call budget for a dense week; the cheap and strong model split.
- [ ] Scripted full-week runs for each outcome; the bench across engines.
- [ ] A playtest script; a human review of recorded talks.
- [ ] The forum as threads people post in (the C1 cut of W7): the meeting's thread, signatures with numbers.
- [ ] Documents: received files and notes. Aktówka: circles as hulls; "Aktualizuj wszystko" does something or goes.
- [ ] Save export; leftovers of section 8.

### W5: It the sociopath (after Chapter 1; C1 cut: five EGO voices)
Needs: W4. Docs: [game-model.md](docs/game-model.md) 8.3.
- [ ] C1 cut: five EGO voices as hints (Czytanie ludzi, Legenda, Prorok, Haki, Zimna krew), without growth.
- [ ] 15 skills in three branches; growth by use, slow decay; numbers in the Pip-Boy only.
- [ ] Mask strain from live versions; its tells.
- [ ] It's beliefs (the thought cabinet).
- **Done when:** skills grow by use and change hints; juggling versions in a group chat raises strain.

### W7: the town (after Chapter 1)
Needs: W2, W4.
- [ ] The calendar of a season; institutions decide (votes, hires, bans, the paper).
- [ ] The full forum; the local paper.
- [ ] NPC social exchanges among themselves; nemesis returns; the truth-teller (D6).
- [ ] The director as drama manager.
- [ ] Groups: norms, factions, votes; deeds and objects.
- **Done when:** the club vote can be steered, a burned person returns, and the truth-teller can turn the town.

### W8: depth (after Chapter 1)
Needs: W5, W7.
- [ ] A second account (D4) with style-detection risk.
- [ ] Forged documents and detection.
- [ ] Followers breaking under evidence.
- [ ] Stalking and informants from the lab.
- [ ] The net retrained on the full features.
- **Done when:** a sockpuppet can be caught by style, and the net beats the rules on the bench.

## 7. Content to produce (alongside the waves)

| Item | Wave |
|---|---|
| the nine sheets compiled; how each person knows It (owner review O5) | W0 |
| profiles: about lines, interests, numbers | W0 |
| the outcome texts and the reckoning | WE |
| life threads, values, secrets, habits and voice cards of the nine | W2 |
| thread templates per archetype; daily-life events; place scenes | W2 |
| status-text banks by thread and stage (replacing `AMBIENT`) | W1–W2 |
| circles: members, standing, norms, rhythm | W2 |
| the low-stakes slot list for the canon ledger | W2 |
| mail motives and templates for institutions | W3 |
| stranger seeds; number and screen-name generators | W3 |
| prophecy and told-you-so patterns | W4 |
| the Marek arc: openings, cards, the meeting | W6 |
| EGO voice lines | W5 (cut in C1) |
| fallback line banks per reaction and outcome | W1 onward |

## 8. Leftovers and known faults

- [ ] F2 street posts.
- [ ] Hosted Marek remnants on the server (`ruin/lib/static.mjs` injection, `ruin/client/marek.client.js`).
- [x] The phone code in `flow.js` is removed; `flow.js` keeps two skips.
- [ ] Aktówka "Aktualizuj wszystko" only explains.
- [ ] Text size works only partly (fixed pixel sizes).
- [ ] The Pip-Boy OBRAZ tab is mostly empty.
- [ ] Prompt quality: Marta too long, "Pan" in formal voices, diacritics in casual Polish, the director's format (W1 hygiene).
- [x] The sheets, `PEOPLE` and the persona cards agree on jobs (Robert: his own stall; Tomek: Net-SERWIS desk). [docs/town-map.md](docs/town-map.md) still places Robert at Net-SERWIS and Tomek at the plant, and some districts differ from the sheets: the sheets win; fix the map in W0.
- [x] CONTEXT's state line and the README wording follow this file (2026-12-13).

### Playtest of 2026-12-14 (owner's review and log analysis)

Status after the commit of 2026-12-14: 14 fixed, 3 partly fixed (4, 17, 20), 3 open (11, 13, 15).

1. EGO offers an answer only to a line with a question mark; in the golden week 26 of 53 lines of people get no answer. Fixed: every seen line that asks, announces or pleads is a matter on EGO's list, with a step.
2. Only a person's last line counts; an earlier one is lost. Fixed: each line is its own matter; unread lines of one person show as the newest with a count.
3. A question asked in reply to It's line is tracked nowhere. Fixed: a question in a person's reply is a matter.
4. Nobody holds It to its promises. Partly fixed: what It promises (to come, to put in a word, to let someone know, to arrange something) is recorded and stands on EGO's list until its day passes; no person reminds It yet, and only "let you know" is ever marked kept.
5. Mail is outside EGO. Fixed: a letter that asks for an answer is a matter (unread, open, done, lapsed).
6. The history has no button and no states; an unused hint is erased. Fixed: the history has a list with five states, and a hint behind a matter is not erased.
7. The tray icon shows 0 or 1. Fixed: the tray icon counts open and unread matters.
8. The side of a hint shows only as a title colour; the player's own typing is never read before sending. Fixed: the side comes from the tactic table, and the two figures read the typed draft.
9. The reckoning counts only EGO's steps. Fixed: the player's own devil lines are counted in the reckoning.
10. A routine is only online/away/offline and the player never sees hours. Fixed: the profile prints the usual hours for weekdays and weekend.
11. At the weekend six of nine people are online from 15:00. Fixed: Jacek is a night owl, and the weekend has three more shapes (Ewa in the afternoon, Robert from the evening, Tomek comes and goes).
12. Scripted lines arrive at hours the routine says the person is away. Fixed: weekly rows and follow-ups lie inside their author's online hours (a test checks it).
13. An action costs no game time (eight boasts in one game minute). Open: an action still costs no game time (in the ideas inbox).
14. "Czekaj" jumps over a reply in progress; the reply then gets the wrong hour and a scripted line overtakes it. Fixed: a skip stops at the minute a reply is due and waits for its words.
15. At night the bank answers, never the model. Open: the night still runs offstage and the bank answers, never the model.
16. The model's director: 39 lines, 1 accepted; when all are rejected the rules director did not run. Fixed: the director frame and prompt are fixed, and the rules director runs when the model gives nothing.
17. Lines have no deadline; nine answers in the golden week come ten or more hours late with no reaction. Partly fixed: deadlines (`until`) and the remark after the fact work, with the model as with the bank (the gain is halved on both paths); eight weekly rows and the town's requests for help carry a deadline, the rest of the week's content does not yet.
18. @IGNORED names the first line of a run, cut to 60 characters, and any line of It's closes it. Fixed: `@IGNORED` names the latest asking line, up to 120 characters, and only a line of It written after it closes it.
19. The player's name and long lines were rejected by the validator; a typed English name ("mark") was not resolved. Fixed: the player's name is a known name, long lines are cut at a sentence, typed names resolve to ids.
20. Boasts cost nothing: eight legends to eight people in a minute, everyone impressed; EGO repeats the same sentence seven times in a week. Partly fixed: EGO no longer repeats a sentence to the same person and the strike pays for the earlier claims; boasts still cost no game time (see 13).

## 9. Ideas inbox

Add new ideas at the top with a date. Move them into a wave when agreed.

| Date | Idea | Where it goes |
|---|---|---|
| 2026-12-14 | A morning window (people who are only reachable before noon) | W3 |
| 2026-12-14 | Actions cost game time | WT |
| 2026-12-13 | It always lies about its experience to inflate its skills; people gossip about it | Demo |
| 2026-12-13 | Dynamic hints as It's inner voice, from the live state | Demo |
| 2026-12-13 | The collective mind: circles know things together | W2 |
| 2026-12-13 | Chapter 1 is a week; ticks inside the day | WT |
| 2026-12-13 | Live mail: people who exist may write to It, with a motive | W3 |
| 2026-12-13 | People come online and leave live, visibly | W3 |
| 2026-12-13 | The profile says where someone lives and what they do | W0 |
| 2026-12-13 | The club meeting as the finale where the circle pools what it knows | WE, W6 |
| 2026-12-13 | "Watch this contact": a notice when a chosen person comes online | W3 |
| 2026-12-13 | Facts grow on demand: pets, tastes, names of acquaintances; canon from then on | W2 |
| 2026-12-13 | Messenger accounts have numbers (GG) or screen names (AIM); the public directory; wrong numbers | W3 |
| 2026-12-13 | Not modelling the whole population; mint people on demand | W0, W2 |
| 2026-12-13 | People end talks by life ("zmiana o 22"), brush It off while online, gossip about It | W1 |
| 2026-12-13 | Typing then deleting ("pisze…" that stops) as a hesitation signal | W1 |
| 2026-12-13 | Mask strain: juggling many versions costs; typos when strained | W5 |
| 2026-12-13 | It's beliefs as a thought cabinet | W5 |
| 2026-12-13 | The local newspaper as a target for leaks | W7 |
| 2026-12-13 | Chain messages that carry a rumour | W3 later |
| 2026-12-13 | A rival manipulator who plays It | W7 |
| 2026-12-13 | Borrowed computer: someone sees It's chat history | later |
| earlier | Town view (walking city, LPC walk sheets in `docs/art/lpc-walk/`) | later |
| earlier | Avatar portraits from Avatar Genome (`tools/avatar-genome`) | later |
| earlier | Phone with speech synthesis | later |
| earlier | Eras and channels to 2032; seasons to the 2026 finale | later (O1) |
| earlier | An offline game model trained from the dataset | later |

## 10. Decisions log

**Decided:**

| Date | Decision |
|---|---|
| 2026-12-13 | The genre is "LLM-driven social RPG". A model is required. CLI (Claude Code, Codex) and API are recommended; a local model is a hardware requirement, with an immersion warning. |
| 2026-12-13 | Real brands stay as placeholders for now. |
| 2026-12-13 | Debug panels: IT-BOY on the left, the Overmind live view on the right, dev only. |
| 2026-12-13 | Quick replies only in the tutorial, as virtual typing sent as a normal message. |
| 2026-12-13 | The phone says "Brak środków na koncie". |
| 2026-12-13 | The Aktówka is It's crime map of people, relations and knowledge. |
| 2026-12-13 | Arcade immersion, not too hard; Normal is the default. |
| 2026-12-13 | Organic, fluid models; hidden chance is fine; no D&D (no visible rolls or numbers). |
| 2026-12-13 | It's skills are a sociopath profile (more than five), shown as EGO voices; numbers only in the Pip-Boy. |
| 2026-12-13 | No difficulty tiers on people; difficulty is felt from the talk. |
| 2026-12-13 | The core fantasy: destroy reputations, feed on the falls, rise as god or prophet. |
| 2026-12-13 | The tutorial: It ruins Marek, he comes to It for work, It already has something on him. |
| 2026-12-13 | Stalled talks may end (brush-off, going online elsewhere, gossip) or cool. People interact with each other. |
| 2026-12-13 | Everyone lives and works somewhere; the messenger shows a fragment. Life first. |
| 2026-12-13 | Keep a ROADMAP and write all ideas down. Facts grow on demand. Not 3000 people. Accounts have numbers. |
| 2026-12-13 | **Only Chapter 1 for now. It may last about a week. The game must be completable.** (answers O2) |
| 2026-12-13 | People may contact It by mail live, but only with a motive. People come and go online live. Profiles show home and occupation. |
| 2026-12-13 | People have a collective consciousness: circles share knowledge. |
| 2026-12-13 | Accepted the audit's proposals (D10–D12): the 14 club episodes are retired as the calendar and reused as threads; Chapter 1 runs Fri 1 Sep to the club meeting on Fri 8 Sep 2006, live window 15:00–01:00, one game minute in 3 real seconds, "Czekaj" and "Idź spać"; five outcomes (Prorok, Dobry kolega, Dziel i rządź, Cień, Zdemaskowany). |
| 2026-12-13 | The docs call this a **prototype of an LLM RPG**. |
| 2026-12-13 | D1: the main character is officially **Artur** ("It" in design docs). First name only; no surname or real-life details. |
| 2026-12-13 | It's fixed trait: it always talks nonsense about its own experience to inflate its skills, consistently, even in the demo; the town gossips about it. |
| 2026-12-13 | Chapter 1 is the project demo of the **neural-rpg** concept; the whole play, with dynamic hints, fits one game week. |
| 2026-12-14 | EGO keeps a list of matters (seen lines that expect an answer), each with a state: open, unread, done, done for you, lapsed. The tray icon counts the open ones. See game-model 7.8. (coordinator's decision, to be confirmed by the owner) |
| 2026-12-14 | Lines about a moment carry a deadline; an answer after it, or many hours late, is an answer after the fact: the person says so, the gain is halved; a lapsed invitation costs a little closeness. See game-model 7.9. (coordinator's decision, to be confirmed by the owner) |
| 2026-12-14 | Two figures: a devil at the edge of the window before a move that works on a person, an angel before a plain kind act; read from the draft by the tactic recogniser; the player's own harmful moves count in the reckoning. See game-model 7.10. (coordinator's decision, to be confirmed by the owner) |
| 2026-12-14 | A time skip stops at the minute a reply is due and waits, visibly, for its words; it no longer jumps over a pending reply. (coordinator's decision, to be confirmed by the owner) |
| 2026-12-14 | Codex coordinates the [Chapter 1 repair graph](docs/repair-graph.md) with smaller agents on separate modules. Timing, on-screen guidance, and human comprehension have separate acceptance checks. |

**Open:**

| # | Question | Proposal |
|---|---|---|
| D2 | Real hand-overs | yes: files arrive in Documents |
| D3 | Hints | tutorial cards, then EGO skill voices only |
| D4 | A second account | yes, in W8, with style-detection risk |
| D5 | It's daily life | light: time slots, a background job, phone credit |
| D6 | The truth-teller | Ewa by default; the director may promote another |
| D7 | Account format | PL: GG-style numbers (4–8 digits); EN: AIM-style screen names; the same mechanic |
| D8 | What the model may invent | only low-stakes slots through `BIO`; secrets and anything rumour-worthy only from the engine and sheets |
| D9 | Side-cast size | about a dozen people with medium detail; more only when the director needs them |
| O1 | Years | 52 turns = 26 years, or 40 turns |
| O3 | The club | Piksel or Pixel; 6 or 9 members |
| O4 | Who is `nick_bartek_w` | |
| O5 | Review of the nine character sheets | needed for W0 |

## 11. How to work (summary; detail in CONTEXT)

1. Docs first: change the model of record or the detail doc, then the prototype, then tests. Fixed: every seen line that asks, announces or pleads is a matter on EGO's list, with a step.
2. Use CodeGraph before reading files and RTK for shell output. Fixed: each line is its own matter; unread lines of one person show as the newest with a count.
3. Run `npm test` and `npm run test:browser` before any commit. Fixed: a question in a person's reply is a matter.
4. Agents never commit, stash or push in the shared tree; the coordinator stages named paths.
5. No real provider calls in tests; live runs only with the owner's consent. Fixed: a letter that asks for an answer is a matter (unread, open, done, lapsed).
6. Never read or print keys (`.env`, `online/.dev.vars`). Fixed: the history has a list with five states, and a hint behind a matter is not erased.
7. Push only when the owner asks. Fixed: the tray icon counts open and unread matters.
