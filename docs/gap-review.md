# Gap review: what stops Chapter 1 from being a complete game

State on 2026-12-13. A full audit of the prototype's code against the model of record ([game-model.md](game-model.md)). The plan that follows from it is in [../ROADMAP.md](../ROADMAP.md).

The file names in the evidence columns are those of the day of the audit (for example `world.js`, `hints.js`, `tutorial-settings.js`, `episode.js`, `ladder.js`). The code has since been split into layers; [CONTEXT.md](CONTEXT.md) has the present map and [architecture-review.md](architecture-review.md) its Status says where each file's work went.

**The owner's brief for this review:**
- the game must be completable;
- we build only Chapter 1 now, and it may last about a week of game time, so missing ticks are gaps too;
- examples given: no live mail (a person who exists may try to reach It, but needs a motive); people do not come online and leave live; the messenger profile is almost empty (no home, no job); the character model and the model-context language are too thin for this title;
- added during the review: check that the Overmind has all its functions; people have something like a collective consciousness, and that needs design.

**How this was checked:** by reading the code, and by two headless runs of the whole game (scripts in the session scratch, engine without a model):

| Run | What the player does | Result |
|---|---|---|
| Passive | never writes, ends 90 days | ending `distance`, 0 choices, 0 beliefs, 0 log entries, no EGO label. Week 1 brings 11 messages (9 of them on day 0) and 2 mails. |
| Aggressive | tells all eight others a strong claim about Marek, every day for 14 days | 112 claims accepted, 48 spreads. Marek's life domains stop at stage 2 on day 5 and never move again. Nobody leaves. Suspicion of It stays 0 for everyone. No EGO label is earned. |

Severity: **B** blocks a completable Chapter 1; **C** breaks the core loop; **I** breaks immersion; **P** polish.

---

## 1. Verdict

The prototype is a desktop with working parts, not yet a game that can be finished:

1. **It has no ending that depends on play.** The ending is computed from quick-reply choices that no longer exist on screen, so every game ends the same way, and there is no end screen.
2. **It has no arc that fits a week.** All content and all pacing are built for 91 days with one authored scene a week. In seven days almost nothing arrives and nothing the player does can produce a fall.
3. **Nothing happens inside a day.** The clock moves one game minute per 30 real seconds and triggers nothing. Everything arrives at the day change.
4. **People are fragments.** The game knows six numbers, a nick and one role sentence per person. The model is told to use only its input, and the input holds no biography.
5. **The Overmind does not play.** In the game it only watches; the language model's director task is never called.

Fixing 1–3 makes the game completable. Fixing 4–5 makes it the game in the model of record.

## 2. Completion and structure

| # | Sev | Gap | Evidence |
|---|---|---|---|
| A1 | B | **No end screen.** On the last day the game posts two farewell messages and a mail, shows one EGO overlay and disables the day button ("KONIEC SEZONU"). No summary, no reckoning, no portrait of It, no way forward except the main menu. `WORLD.portrait` computes the data, but no screen shows it. | `episode.js` `finale`; `tutorial-settings.js` `refreshTimeControls`; `world.js` `portrait` |
| A2 | B | **The ending ignores play.** It is `reconnect`, `fracture` or `distance` by counting `state.choices`. Choices were the quick replies; those buttons are gone, and a choice now registers only if the player types an option's text exactly. In practice every game ends in `distance`. | `episode.js` `finale`; `render-chat.js` `sendChat` (exact match); passive run |
| A3 | B | **The endings belong to another game.** "Reconnect" rewards the player for asking fair questions and keeping the club together. The fantasy now is ruin and the prophet's rise. | `episode.js` texts; `story-flow.js` `episodeEffect` |
| A4 | B | **Chapter length is 91 days everywhere.** Hard-wired in: `MAX_DAY=90`; 14 episodes on days 0, 7, ... 90; rumour topics that open and close on episode days; forum posts keyed to days up to 90; scripted answers that change on day 42 or 49; the title screen's "01.09 — 30.11.2006"; skip buttons for 3 and 7 days. | `state.js`, `data-story.js`, `overmind.js` `topicOpen`, `render-apps.js` forum list, `story-flow.js` `freeReply`, `launcher.js` |
| A5 | B | **No goal and no stakes.** The game never says what It wants, and nothing can be lost. Suspicion has one effect (a person looks offline). Being exposed shows a word on screen and changes nothing else. | `presence.js` `WARY`; `pipeline.js` `postStep` |
| A6 | B | **The consequence engine cannot produce a fall in a week, or at all without luck.** In the aggressive run the domains stall at stage 2. Three gates stack: a stage needs a believer from a fixed circle that is mostly side characters It cannot write to (`engine_circle`); it needs three believers above a confidence that distrustful people never reach (`engine_threshold`); and the classifier picks mild predicates whose weight caps the stage (`weight_too_low`). | `data-catalog.js` `STAGE_RULES`, `DOMAIN_CIRCLE`; `world.js` `lifeCheck`; aggressive run |
| A7 | C | **A week of the current game is almost empty.** After day 0 the first authored scene is day 7. Between them: one canned line every third day and relays of eight fixed topics. | passive run; `flow.js` `dayClose` |
| A8 | C | **The model's director never runs in play.** The day button calls the synchronous `advanceTo`, which uses only the offline director. `advanceToAsync` (which awaits the model) is used only by tests. | `tutorial-settings.js` `advancePlay`; `flow.js` |
| A9 | C | **Two engines and dead paths remain:** the old ladder engine behind `state.engine==='ladder'`, the choice handler in `ui.js`, the old `callPhone`. | `flow.js`, `ladder.js`, `ui.js` |

## 3. Time and ticks

**2026-12-14 follow-up.** The [chronology review](chronology-review.md#where-chronology-diverges) reproduced a 66-minute shift during classification, an overnight mail with a negative minute and diverging Wait and beat delivery. The [interface review](chronology-review.md#interface-and-pacing) found stale instructions and activity indicators, early lesson credit and a missed timed choice in 24/24 guided runs. Track these Chapter 1 repairs in the [repair graph](repair-graph.md). The earlier audit below is historical.

| # | Sev | Gap | Evidence |
|---|---|---|---|
| T1 | B | **The minute tick does nothing but move the clock and statuses.** No message, mail, post or event can become due at 20:40. The hour tick of [time-model.md](time-model.md) does not exist. | `main.js` (30 s interval) |
| T2 | B | **One game minute takes 30 real seconds.** An evening (18:15–23:59) takes 2 h 52 min of real time, so the player never waits; the loop is "write, then end the day". With seven days that is seven clicks. | `main.js`; `flow.js` `dayOpen` |
| T3 | C | **"Wait 30 minutes / 1 hour" sets the clock directly.** Nothing is simulated for the skipped time, and nothing can interrupt it. | `ui.js` `time-wait` |
| T4 | C | **Everything of a day arrives at once,** stamped 18:15 (or a few minutes before), at the day change. | `episode.js` `injectEpisode`; `overmind.js` `addMessage` |
| T5 | C | **Only evenings exist.** Mornings, work hours and nights are not simulated, so "at work" and "asleep" have no meaning. The clock stops at 23:59. Day 0 starts at 19:42, later days at 18:15. | `flow.js`, `state.js` |
| T6 | C | **Real time and game time are mixed.** A reply takes real seconds while the game clock barely moves, so "answered two hours later" cannot happen inside an evening. | `presence.js` `pump` |
| T7 | I | **No interrupts and no "wait until something happens".** | none in code |
| T8 | I | **The game clock and the model's latency are unrelated.** A slow engine makes people look slow regardless of who they are. | `presence.js` `startAnswer` |

## 4. Presence

| # | Sev | Gap | Evidence |
|---|---|---|---|
| P1 | C | **Status changes are invisible.** People do change status by routine, but at 30 s per game minute the player sees one or two changes an evening, with no sound, no notice and no reordering of the list. | `render-chat.js` `presencePaint` |
| P2 | C | **Routines are nine hand-written evening tables** with no place or reason. The lab's day plans (home, work, shifts, haunts) are not used. | `presence.js` `ROUTINE`; lab `map.js` `dayPlan` |
| P3 | C | **Scripts force people online.** Episodes, canned lines and relays set `status='online'` and write, whatever the routine says. | `episode.js`, `flow.js`, `overmind.js` |
| P4 | I | **No status texts in daily life.** A description line appears only when a person is ruined or cut off. The lab's status texts (with what they reveal) are not used. | `pipeline.js` `syncTraces`; lab `profiles.js` |
| P5 | I | **Invisible means "offline forever" with no tell.** | `presence.js` `shown` |
| P6 | I | **It has no status of its own:** always "dostępny", no status text, no invisible mode. | `render-chat.js` |
| P7 | I | **People never end a talk and never tire.** Every message gets exactly one reply, for ever. | `presence.js`, `pipeline.js` `turn` |

## 5. Mail

| # | Sev | Gap | Evidence |
|---|---|---|---|
| M1 | C | **Mail arrives only at the day change:** authored episode mail and at most two director mails a day. Nobody writes to It live, and nobody writes for a reason of their own. | `episode.js`; `wcl.js` `perDay.MAIL` |
| M2 | C | **A reply to It's mail is a timer.** 950 ms after sending, a canned line arrives from a keyword table, whoever the person is. Institutions answer with one fixed sentence. The model is not asked. | `ui.js` submit handler |
| M3 | I | **It can mail all nine people and every institution from the first minute,** with no address to learn. | `render-mail.js` `composeMail` |
| M4 | I | **People never send files.** Only It attaches captures. | `render-mail.js` |
| M5 | I | **A capture can be shown only by mail,** not in the messenger. | `capture.js`, `render-chat.js` |

## 6. The messenger

| # | Sev | Gap |
|---|---|---|
| G1 | C | The contact list is the fixed nine from the first minute: no adding, no numbers, no requests, no strangers, no blocking. |
| G2 | C | People write first only by script (an episode, the canned rota, a relay of eight fixed topics), never from their own state. See the Robert case in [dialogue-review.md](dialogue-review.md). |
| G3 | C | One message in, one message out: no bursts of short lines, no follow-up when It goes silent, no "pisze…" that stops. |
| G4 | I | No group chats; no file transfer; no offline-message marker; no sound when a contact comes online; no history search. |
| G5 | I | When the model is off or fails, the fallback answers come from a keyword table with day thresholds from the 91-day story. |

## 7. Profile

| # | Sev | Gap | Evidence |
|---|---|---|---|
| R1 | C | **The public profile shows almost nothing:** nick, one letter as the avatar, one role sentence, status, a status text that is nearly always empty, last seen. Missing: the account number, town and district, age, occupation and workplace, interests, an "about" line, how long the account exists. | `profile.js` `publicData` |
| R2 | C | **The role sentence is the engine's note,** not the person's own words ("Były technik w firmie, majsterkowicz"). A profile is self-presentation and may boast or hide. | `data-people.js` |
| R3 | C | **The lab already generates profiles** (interests, age shown, about, status history, last seen, what each text reveals) and the game does not use them. | lab `profiles.js` |
| R4 | C | **"Archiwum IT" cannot hold what a person says.** It lists the eight fixed topics, beliefs and captures. A fact told in a talk ("mieszkam na Lipowej", "robię w Net-SERWIS") is stored nowhere. | `profile.js` `archiveData` |
| R5 | I | It has no profile of its own (what others see of It). | none |

## 8. The character model

| # | Sev | Gap | Evidence |
|---|---|---|---|
| C1 | B | **A person is six numbers and a sentence.** No home, job, family, age, history, tastes or relations in the game's data. | `data-people.js` |
| C2 | B | **The nine character sheets are documents only.** Their facts by topic are not compiled into the game, so a person asked about their own mother knows nothing. | [characters/](characters/README.md); [core-review.md](core-review.md) F4 |
| C3 | C | **Three sources describe each person and disagree:** `PEOPLE` in the game, the persona cards on the server, the sheets in docs. | `data-people.js`, `ruin/prompts/personas.mjs`, `docs/characters/` |
| C4 | C | **No relations between people** beyond a list of who may pass a rumour to whom. No affinity, trust, respect, rivalry, debt, family, coworkers. Robert and Marek worked at the same firm and the game does not know. | `data-catalog.js` `FRIEND_EDGES` |
| C5 | C | **No needs, goals, agenda, values or secrets** in the game (needs, goals and agenda exist in the lab). | lab `vocab.js` `NEEDS`, `GOALS`, `AGENDA` |
| C6 | C | **Mood is nearly constant.** It is derived from suspicion, the worst life domain and closeness, so it is "calm" for almost everyone almost always. | `world.js` `deriveMood` |
| C7 | C | **The starting state says nothing is wrong.** All life domains start at 0, also for Marek, who has just lost his job. | `world.js` `ensure` |
| C8 | C | **Memory is one 240-character note written by the model.** The engine keeps no memory of talks. | `world.js` `mem` |
| C9 | I | **How It and each person know each other is undefined.** Marek says "haven't played in ages", but there is no history between them anywhere. | none |
| C10 | I | The side cast (ten people) exists only as ids with six numbers and links; they have no voice, no life and no accounts. | `data-catalog.js` `SIDE` |

## 9. The model-context language (WCL)

The language was built for the rumour mechanic (claim, spread, life domain). It does not yet describe a person, a talk or a town.

| # | Sev | Gap |
|---|---|---|
| W1 | B | **No identity or biography.** `@NPC` carries an id, six numbers, a mood word and a register. The name and role reach the model only through the server's persona card. There is no `@BIO`. |
| W2 | B | **No situation.** Nothing says where the person is, what they are doing, what happened today, or what they want (`@NOW`, `@TODAY`, `@STATE`). |
| W3 | B | **No frame of the talk.** Nothing says who opened it, why, on which channel, or how the two know each other (`@OPEN`, relation to It). |
| W4 | B | **No plan.** The model picks the stance itself (`@PLAN`). |
| W5 | C | **`@LAST` is six lines without dates.** A three-day gap looks like one evening. |
| W6 | C | **No relations** to people mentioned (`@REL`), and **no circle knowledge** (section 11). |
| W7 | C | **No outcome operations.** A person cannot give, agree, promise, end the talk or change status. |
| W8 | C | **It's line is read only for accusations.** The classifier returns a catalog claim or nothing. A question, a pretext, flattery, an offer or pressure are invisible to the engine. |
| W9 | C | **Nothing It learns is recorded.** Extracting information is the heart of the fantasy, and the language has no way to say "It now knows X about Y". |
| W10 | C | **The model writes the memory capsule,** and can lock a stance in it (the Marek case). |
| W11 | I | One reply is one `SAY` of at most 220 characters; no short bursts. |
| W12 | I | No tasks for an opener, a status text, a nightly reflection, a mail reply or an offscreen talk. |
| W13 | I | The validator cannot check a reply against place, time or earlier facts, because none are in the input. |

**Direction.** The language stays one compact line format, but gets layers that match the game model: who (identity, biography, voice), where and when (situation), with whom (relations, circles), what was said (dated history), what the engine decided (plan), and what came out (outcome operations, facts learned). The full record list is in [game-model.md](game-model.md) 11.

## 10. The Overmind: function by function

Three places: the design ([overmind-expansion.md](overmind-expansion.md)), the lab (`prototype/overmind-lab`), the game.

| Function | Design | Lab | Game |
|---|---|---|---|
| Reading It's move as a tactic (55 tactics, 8 families, 6 dimensions) | yes | yes (keyword recogniser, features) | observes only, in `?dev` |
| Person policy: 10 decision heads (reaction, believe, act, when, reveal, suspicion, close thread, warn, verify, voice) | yes | yes: rules, plus a trained net on 122 features | shown beside each other in the dev panel; **drives nothing** |
| 14 reactions | yes | yes | no (the model improvises) |
| Beliefs with origin, via and evidence; comparing notes; verification; catching lies | yes | yes | partly (beliefs with a source chain; exposure of cropped captures) |
| Gossip between people by the hour | yes | yes | one hop per belief per day along a fixed friend list |
| Warning the group after catching It | yes | yes (`warnGroup`) | no |
| Town truth | yes | yes | no |
| Habituation (resistance per topic) | yes | yes (`resist`) | no |
| Needs, goals, agenda acts of people | yes | yes (director) | no |
| The director: pressure, event pool, endings | yes | yes | no (an offline driver posts rumour traces) |
| It's true state: control, influence, reputation, ego | yes | yes | no (four image dimensions per person) |
| It's biased picture and the reckoning | yes | yes | no |
| Stalking and informants | yes | yes | no |
| Leaving town under pressure | yes | yes | only through life domains, which stall |
| Forged captures and detection | yes | mentioned in rules; no full path | no |
| Groups: norms, standing, factions, votes | yes | standing only | no |
| Deeds and objects | yes | no | no |
| Memory over time, reflection | yes | no | one capsule |
| Eras and channels | yes | no | 2006 only |

**Missing from the design itself** (added by the model of record, not yet in the Overmind):
1. Reading a move on the new axes: levers, specificity, truth against the world, consistency with It's earlier words, fit to the person's needs.
2. The scheme tracker across messages (pretext, bait, foot in the door, long con).
3. The persuasion pool, graded concessions, outcomes (give, agree, promise, end).
4. Life as input: place, activity, energy, the day's events, life threads.
5. The collective mind (section 11).
6. The prophet layer: aura, prophecies, hooks, followers.
7. It's skills, mask strain and beliefs.
8. Minting people and the canon ledger.
9. Initiative: who writes to It and why (the agenda has `write_it`; it needs motives and wording).

**The main gap is integration.** The lab holds most of the Overmind's functions and passes its tests, but none of it runs the game.

## 11. The collective mind

The owner: people have something like a collective consciousness. [game-structure.md](game-structure.md) already says that what one member of a group knows can become what the group "knows". Neither the game nor the lab has it as a mechanic.

| What exists | Where |
|---|---|
| a belief hops to one neighbour a day | game |
| a life domain needs believers from a fixed circle | game |
| catching It raises suspicion in the whole group | lab |
| a claim believed by three people, one of them respected, becomes town truth and spreads to all | lab |

**What is missing:**
1. **Circles as things that know.** The club, the forum, the former firm, Lipowa (the staircase and the shop), the culture house, each family. A circle has members, common knowledge, a mood and a stance toward It.
2. **Levels of knowledge:** private, shared by two, known to the circle, town truth. Each level has a rule for getting there.
3. **Speed by channel:**
   - a forum thread or a group chat reaches everyone at their next login;
   - a meeting reaches everyone present at once;
   - a staircase and a shop take hours;
   - crossing between circles needs a person who is in both.
4. **The pull of the circle:**
   - a member drifts toward what the circle holds (conformity);
   - a thing heard from two members counts for more ("wszyscy mówią");
   - members say "u nas".
5. **The circle's memory of It:** one member who catches It warns the rest; one who is charmed vouches for It.
6. **No telepathy.** Circle knowledge comes only from real events with a traceable chain. A member who was away learns at their next contact. A secret told to a discreet person can stay private.
7. **What the player gets:**
   - plant once and the circle echoes it;
   - two versions told inside one circle collide within a day;
   - isolating someone means cutting them off from what their circle knows.
8. **Language:** a record of the circle for each call (members present, what the circle knows about the people mentioned, its mood, its stance toward It, the next meeting).

The design is in [game-model.md](game-model.md) 5.5.

## 12. Other applications

| # | Sev | Gap |
|---|---|---|
| O1 | C | **The forum is a list of nine fixed posts** keyed to days up to 90, plus engine posts. It cannot be posted to, has no users, no replies, no private messages, no signatures. |
| O2 | I | The web portal and the market are static decoration, with real brand names (placeholders by owner decision). |
| O3 | I | The phone is switched off ("Brak środków na koncie"); its old day-keyed answers are still in the code. |
| O4 | I | The calendar shows a month and nothing else: no events, no meeting on Friday, no plans. |
| O5 | I | "Moje obrazy" holds only captures. No received files, no notes, no documents. |
| O6 | I | The Aktówka is sparse, because the game records little; "Aktualizuj wszystko" does nothing. |
| O7 | I | The day summary lists what It did; it cannot say what was won or lost. |
| O8 | I | The tutorial teaches the windows, not the loop of the game. |

## 13. Feedback and progression

| # | Sev | Gap |
|---|---|---|
| F1 | C | EGO labels are rare; the aggressive run earned none in 14 days. |
| F2 | C | No progression: no skills, no aura, no hooks, no followers. |
| F3 | C | No reading of the other side: no tells of interest or resistance. |
| F4 | I | No difficulty setting. |

## 14. Technical

| # | Sev | Gap |
|---|---|---|
| X1 | C | The call budget is 60 a day. A dense week (classify plus reply per message, openers, reflection, mail) needs a new budget and a cheap/strong split. |
| X2 | I | One save slot in browser storage; no export; an old save is reset. |
| X3 | I | The tests encode the 91-day season (four reference playstyles, all 14 episodes). They must be rewritten with the chapter. |
| X4 | P | A code comment still calls the old engine "legacy"; the docs' rule is no such labels. |

---

## 15. What Chapter 1 must be

**Length:** about a week. Proposal: **seven days, Friday 1 September to the club meeting on Friday 8 September 2006.** Played densely: each day has a long live window, and time moves in ticks that make things happen.

**Spine:** the owner's tutorial idea becomes the chapter. It ruins Marek, he comes back for help, and the town forms its first opinion of It. The 14 authored club episodes stop being the calendar; their material (the files, the deposit, the drive, the photo, the forum thread) becomes life threads and events inside the week or later chapters (decision D10).

**Definition of done:**
1. **Start to end without a dead end:** new game, the week, a finale event (the Friday meeting), a reckoning screen, the portrait of It, then the menu.
2. **The ending comes from the world:**
   - what happened to Marek;
   - what the town believes about It (aura against suspicion);
   - who is a follower and who is an enemy;
   - what traces were left.

   At least four outcomes, including being exposed.
3. **Something can be lost:** exposure turns circles against It and closes doors; the game still reaches an ending.
4. **Every day has events inside it:** people come and go, write first with a motive, mail arrives live, the clock matters.
5. **A talk resolves** (the Marek and Robert cases pass in the bench).
6. **People are whole:** a profile with home district, occupation, interests and a number; biography in the model's input; facts that hold.
7. **Works with any recommended engine;** the rules fallback finishes the week too.
8. **One evening is 20–30 minutes of real play;** the chapter is 2.5–3.5 hours.

## 16. Order of fixes

| Step | Closes | Contents |
|---|---|---|
| 1. The week and the ticks | A4, A7, A9, T1–T8 | seven days; minute, hour and day ticks; a faster clock with "wait until something happens"; interrupts; the 91-day scaffolding removed |
| 2. The ending | A1, A2, A3, A5 | the finale event; outcomes from world state; the reckoning and portrait screen; exposure as a real loss |
| 3. The world and the people | C1–C10, P2, R1–R3 | sheets compiled into the game; day plans; homes and jobs; profiles from the lab; one source per person |
| 4. The language and the plan | W1–W13, A8, G2, G3, G5, P7 | the layered language; the Overmind's plan drives replies; outcomes; openers with motives; the model's director in play |
| 5. Live channels | P1, P3–P6, M1–M5, G1, G4 | visible status changes; live mail with motives and real replies; numbers, requests, strangers; captures in the messenger |
| 6. Consequences that land in a week | A6, F1–F3 | pacing by hours; circles and the collective mind; aura, hooks; tells |
| 7. The Marek arc, content and balance | O1–O8, X1–X3 | the chapter's spine; forum, calendar, documents; bench, tests, playtest |

The waves and their tasks are in [../ROADMAP.md](../ROADMAP.md).
