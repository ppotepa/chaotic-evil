# The game model: CHAOTIC EVIL as an LLM-driven social RPG

State on 2026-12-13. This is the **model of record**: one place that says what the game is, how its parts work together, what limits it keeps and what is left to build.

It composes these documents, which keep the detail:

| Document | Detail |
|---|---|
| [dialogue-review.md](dialogue-review.md) | why talks stalled (cases Marek, Robert) |
| [rpg-model.md](rpg-model.md) | traits, levers, the contest |
| [research.md](research.md) | lessons from other games, the prophet, the sociopath, the messenger, strangers |
| [living-world.md](living-world.md) | life first, level of detail, the life brief |
| [interface-review.md](interface-review.md) | screens |
| [gap-review.md](gap-review.md) | the audit of the prototype: every gap against this model, with evidence |

Where they differ, this document wins.

Status marks used below:
- **game**: in the prototype;
- **lab**: in `prototype/overmind-lab`, not yet in the game;
- **doc**: designed only;
- **new**: proposed here.

---

## 1. What the game is

A villain's life in a small town, played through a 2006 desktop. The player is **It**: a manipulator who feeds on other people's falls to rise as the town's prophet. The town knows It as It (D1). People are simulated as lives, not as chatbots. The language model gives them a voice, while the rules decide what they do.

**The experience target:**
- **arcade immersion:** talks resolve in a few exchanges, every move has a felt effect, and the default difficulty is Normal;
- **organic:** nothing runs on a rota, nothing is a visible die roll, and every surprise has a cause that can be found later;
- **readable:** difficulty is felt from the talk itself, never shown as a label or a meter.

## 2. Pillars

1. **Life first, the messenger is a keyhole.**
   - Every person lives in the town all the time: a home, work, a day plan, threads, moods.
   - Messages, statuses, silences and exits are consequences of that life.
2. **The engine decides, the model voices.**
   - Rules and the trained Overmind decide stance, concession, ending and consequences.
   - The LLM turns a plan into words, in character, and is validated.
   - The model never owns difficulty, memory locks or truth.
3. **Organic, not dice.**
   - State is continuous; outcomes come from soft curves with seeded, hidden chance.
   - Results are graded, there is momentum, and moods change like weather.
4. **Talks resolve.**
   - A talk ends in a result: a hand-over, an agreement, a promise, a refusal, an exit, or cooling.
   - No loops.
5. **The prophet fantasy.**
   - Ruin others' reputations through captures taken out of context.
   - Be the one who "saw it coming".
   - Collect followers, hooks and aura.
   - Leave traces that come back.
6. **Limits are part of the design** (section 15).

## 3. One turn, end to end

```
It types a line
 → READ      the Overmind reads the move on every axis (section 10.1)               [new; lab has tactic labels]
 → CONTEST   person policy: power vs resistance, the pool, a seeded soft draw     [new; lab has rules + net]
 → PLAN      reaction, openness, concede, want, reveal, steps_left, exit          [doc]
 → BRIEF     the life brief and the knowledge boundary for this person            [new; game has a thin WCL view]
 → VOICE     the LLM writes SAY plus outcome ops                                    [game: SAY, MEM, IMG...; outcome ops new]
 → VALIDATE  format, boundary, register, consistency with @NOW, no repeats        [game: WCL.validate; checks new]
 → APPLY     beliefs, image of It, hooks, hand-overs, endings, the scheme tracker  [game partly]
 → TOWN      people meet, gossip, compare notes, reflect at night                  [lab]
 → DIRECTOR  beats, openings, resistance, events, strangers                        [lab]
```

Without a model (budget, failure), rules choose the plan and an offline line bank voices it. The game always continues.

## 4. The world

1. **The town, Wierzbin** [lab → game in W0]:
   - districts, streets, buildings, units;
   - places: shop, plant, bank, school, culture house, club (Piksel), bar, church, garage, `net_serwis`, Elektrobud, the courier, police;
   - the fixed test-cast anchors ([town-map.md](town-map.md)).
2. **Population and level of detail** [new; owner 2026-12-13: "we are not modelling 3000 people"]:
   - **the cast (the nine)** is full;
   - **the side cast** (about a dozen: Halina, Teresa, the shop, the boss, the priest, the constable, the editor, HR...) is medium;
   - **everybody else does not exist until needed.** The map keeps places, buildings and free units, not people.
   - A person is **minted on demand** (section 5.4) when a talk names them, a stranger writes, or the director needs one. They get a name, a link to whoever mentioned them, and a unit and job only if it matters.
   - A minted person who becomes a contact is **promoted** to medium detail.
   - The lab generator's ~320 background residents are not imported into the game.
3. **Time** [game: evenings only, a 30 s minute, no ticks; the rest new, wave WT]:
   - **Chapter 1 lasts about a week:** seven days, Friday 1 September to the club meeting on Friday 8 September 2006 (owner, 2026-12-13; D11).
   - **Three ticks** ([time-model.md](time-model.md)):
     - the **minute** tick delivers what is due: a message, a mail, a status change;
     - the **hour** tick moves people between places, lets them meet and gossip, and makes decisions: who writes to whom and why;
     - the **day** tick does decay, reflection and the next day's plans.
   - **The whole 24 hours are simulated.** The player lives in a long live window (proposal: 15:00 to 01:00); the night and the working morning run offstage in hour ticks.
   - **The clock is fast enough to matter.** Proposal: one game minute in 3 real seconds, so an evening is about 30 minutes of play and the chapter about 3 hours. A setting changes the speed.
   - **"Czekaj"** runs the same ticks fast and stops at the first interrupt:
     - a message or mail to It;
     - a watched contact coming online;
     - a story event;
     - an exposure.
   - **"Idź spać"** ends the day. The morning shows what arrived overnight.
   - A skip is never another code path: the world after waiting equals the world after stepping.
4. **The calendar** [new]:
   - payday, club meetings, the club board election, the festyn, a wedding, a funeral, a match, the school start;
   - weather runs of days.

   Events gather people, give topics and shift moods.
5. **Institutions** [doc]:
   - the club and its board;
   - the forum and its moderators;
   - the culture house;
   - employers (net_serwis, Elektrobud, the plant, the bank);
   - the local paper.

   Each makes decisions It can steer: votes, hires, bans, publications.
6. **Channels** [game partly]:
   - the messenger [game];
   - mail [game];
   - the forum [doc, F2];
   - SMS and phone [game: "Brak środków na koncie"];
   - the paper [new].

## 5. People

### 5.1 The sheet (nine layers)

| # | Layer | Contents | Changes | Status |
|---|---|---|---|---|
| 1 | Identity | archetype, role, age, circles, standing per circle, home, work, register, routine | never per timeline | game partly, lab |
| 2 | Temperament | trust in the world, in It and in institutions; awareness, integrity, resilience, affinity, faith; vanity, greed, fear, curiosity, loyalty, conformity, discretion; impulsiveness | drifts over a season | game: 6 params; rest new |
| 3 | Values | 2–3 of: family, job, honour, friends, money, the club, truth, faith, comfort | rarely | new |
| 4 | State | needs (work, money, belonging, status, safety, love), worry, mood, energy, streak, suspicion of It, grudge, topic resistance | hourly, daily | game: mood, suspect; rest new |
| 5 | Secrets | hidden facts with severity and who else knows | by events | doc (character sheets) |
| 6 | Relations | to each person: affinity, trust, respect, fear, rivalry, debt; the image of It | by events | lab: closeness, trust; game: image of It |
| 7 | Agenda | a season goal and the acts it drives | weekly | lab (minds) |
| 8 | Memory | a stream of events with importance; nightly reflection; grudges | continuous | game: capsule; rest new |
| 9 | Voice | persona card: register, signature phrases, emoticon budget, length range, typing habits | never | game: personas; card new |

**Start set that drives play first:**
- trust split;
- vanity, greed, fear, loyalty;
- impulsiveness;
- values;
- secrets;
- needs and streak.

The others default from the archetype until the net learns them.

### 5.2 Life

1. **Day plan** [lab]: slots with place, activity and whether the person is at a computer.
2. **Day journal** [new]: what happened today (work went well or badly, met someone, a bill, a quarrel, a win). Seeded and coarse.
3. **Life threads** [new]: 2–3 stories with stages and moods per person. Examples:
   - Robert: PC build, a slow month at the stall;
   - Marek: job search;
   - Tomek: shifts;
   - Kasia: the bank;
   - Ania: music;
   - Marta: club events;
   - Ewa: her father;
   - Jacek: the forum update;
   - Piotr: the garage.
4. **Things and tech** [new]:
   - the PC and its parts;
   - the connection (dial-up or DSL);
   - the phone and its credit;
   - money this month.
5. **Habits** [new]:
   - when online;
   - typing speed;
   - typos;
   - emoticons;
   - how tiredness and the hour change writing.
6. **Offscreen life** [lab]:
   - people meet by plan (same place, same hour);
   - they talk, gossip and compare notes;
   - CiF-style social exchanges among themselves: befriend, quarrel, confide, warn, recruit, mock [new].
7. **Reflection** [new]: at night each cast member forms a few conclusions about It and others. They are validated into beliefs and feed the next day's plan.

### 5.3 Knowledge

**Three layers** [lab, game partly]:
- the truth;
- each person's beliefs (with origin, via, evidence, confidence);
- It's copies of those beliefs, shown in the Aktówka.

**Lies are caught** when people compare notes, when a detail meets someone who knows the truth, or when a perceptive person checks.

### 5.4 Facts that grow (emergent canon) [new]

The world is not authored in full. Small facts come into being the first time a talk needs them, and from then on they are canon.

Examples:
- Robert has a hamster called Bajt;
- the name of a friend of Piotr's wife;
- what Tomek drives;
- Kasia's favourite band.

1. **The canon ledger.** Each entry holds:
   - subject;
   - slot (`pet`, `car`, `band`, `relative.sister`, `friend_of.wife`...);
   - value in PL and EN;
   - the day it appeared;
   - its source (the engine, authored, or the model);
   - who knows it.
2. **Who may create what:**
   - **The model may propose** a fact with the op `BIO <subject> <slot> "<value>"` (the op first proposed in [core-review.md](core-review.md)) only when:
     - the slot is on the **low-stakes list** (pets, hobbies, things, tastes, food, minor relatives and acquaintances, places they like);
     - the slot is empty;
     - nothing in the ledger or the sheets contradicts it;
     - the daily budget allows it.
   - **High-stakes facts** come only from the engine and the authored sheets: secrets, money trouble, work, love, health, crimes, anything a rumour could be built on.
   - The model may not invent them.
3. **People minted from facts.** A value that names a person ("Iza, a friend of Piotr's wife") mints a person:
   - id, name, the link that created them, and who mentioned them;
   - no life is simulated for them until they matter (promotion).
4. **Knowledge stays honest.**
   - A new fact is known to its subject and to whoever was told.
   - It enters others' briefs only through the knowledge boundary, like any fact.
   - It is stalking material: "Robert ma chomika" can show up in a status text.
5. **Retrieval.** The brief carries the canon facts relevant to the talk, so the hamster stays a hamster forever.
6. **The validator rejects** a SAY that contradicts the ledger: Robert cannot later say he has no pets.

### 5.5 The collective mind [new]

People in a circle share something like one mind (owner, 2026-12-13). What one member knows soon becomes what the circle knows, and the circle pulls its members toward one view.

1. **Circles** are things that know: the club (Piksel), the forum, the former firm (Net-SERWIS), Lipowa (the staircase and the shop), the culture house, each household. A person is usually in two or three; those people are the **bridges**.
2. **A circle holds:**
   - members with standing;
   - **common knowledge** (claims the circle "knows");
   - a mood;
   - a **stance toward It** (unknown, liked, trusted, doubted, hostile);
   - norms;
   - a rhythm of contact: the club on Fridays at 18:00; the forum always; the staircase and the shop daily; the plant by shift.
3. **Four levels of knowledge:**

   | Level | Reached when |
   |---|---|
   | private | one person believes it |
   | shared | they told one other person |
   | circle knowledge | it was said where the circle gathers (a meeting, a group chat, a forum thread), or about a third of the members (at least two) hold it |
   | town truth | three or more people across circles hold it strongly, one of them respected (the lab's rule) |

4. **Speed by channel:**
   - a meeting reaches everyone present at once;
   - a forum thread or a group chat reaches each member at their next login;
   - the staircase and the shop take hours;
   - between circles, only a bridge carries it, by their own choice (discretion, loyalty).
5. **The pull:**
   - a member's belief drifts toward the circle's, more with high conformity;
   - a claim heard from two members counts for more ("wszyscy mówią");
   - members speak for the circle ("u nas w klubie mówią...").
6. **The circle's memory of It:**
   - one member who catches It warns the rest;
   - one who is charmed vouches for It;
   - the stance toward It is the circle's, and a new member inherits it.
7. **No telepathy.** Circle knowledge comes only from real events with a chain of who told whom. A member who was away learns at their next contact with the circle. A secret told to a discreet person may stay private.
8. **For the player:**
   - plant once, and the circle echoes it;
   - two versions told inside one circle collide within a day (mask strain, 8.3);
   - isolating a person means cutting them off from their circle's knowledge;
   - the Aktówka draws circles as hulls with what each holds.
9. **The meeting is the chapter's finale:** on Friday the club pools everything it has heard about Marek and about It (section 13).
10. **Language:** every call carries the circles of the speaker.

   ```
   @CIRCLE club members:6 present:4 knows:adam.took_files(c:70,via:halina) mood:uneasy it:trusted next:fri18:00
   ```

## 6. The messenger

### 6.1 What it shows, and where it comes from

| Surface | Source | Status |
|---|---|---|
| presence | the current day-plan slot; invisible from suspicion of It | game: fixed routines; plan in W0 |
| status text and history | day journal, threads, events | doc; game partly |
| nick, avatar | threads, mood | new |
| a message first | an agenda reason with a want | new (replaces the `AMBIENT` rota) |
| latency, "pisze…", "pisze…" that stops | slot, mood, hesitation | game: typing; rest new |
| an exit mid-talk | the slot ending, then interest | new |
| silence | offline by plan, or avoiding It | new |

### 6.2 Accounts and numbers [new, W3]

The 2006 messengers identified people by **account numbers** (GG) or **screen names** (AIM). Both work the same way in the game: an address you must obtain before you can write.

1. **Every person has an account:**
   - PL: a number of 4-8 digits;
   - EN: a screen name;
   - fixed by the seed for the cast and side cast;
   - minted with the person for everyone else.
2. **It cannot write to anyone without their number.** Numbers are found:
   - in a forum signature;
   - on a profile page;
   - on a business card or a shop sign;
   - through a friend ("dam ci numer Kasi"; asking is a move with a cost);
   - through a group chat;
   - in the **public directory** (search by town, age and sex; only people who chose to be listed appear).
3. **A number tells a little.** A low number is an old account (a veteran user). A new number is a newcomer, or a second account.
4. **Wrong numbers:** a mistyped digit reaches a stranger, which is one source of strangers.
5. **It's own number** is what people pass on. It spreads as aura grows, and a second account is a second number (D4).
6. The brand names stay placeholders (owner decision 2). The final names are fictional.

### 6.3 Features to add [new, W3]

1. Contacts by number (6.2); requests and authorisation (both ways).
2. Strangers who write first: wrong number, friend of a friend, rumour-checker, a person in need, the journalist, a recruiter or boss, a rival manipulator, spam, an anonymous account. All are side-cast people or people minted on demand (4.2, 5.4).
3. **It's status text as a broadcast:** prophecies, digs, victim posts, read and captured by others.
4. Invisible mode, ignore list, blocking.
5. File transfer: real hand-overs into Documents (D2).
6. Offline messages.
7. Group chats: versions collide and mask strain bites.
8. Nudge or buzz.
9. Away auto-replies.
10. Searchable history.
11. A second account, unlocked later (D4, W8).

## 7. Conversation

### 7.1 The frame

**The life brief** goes into every reply call [new]:

| Record | Contents |
|---|---|
| `@NOW` | place, activity, computer, energy, busy, next slot |
| `@TODAY` | today's journal line |
| `@THREAD` | live threads with stage and mood |
| `@STATE` | mood, needs, worry, streak |
| `@REL` | relations to everyone in the talk or mentioned |
| `@OPEN` | who opened, when, why, and the person's own want |
| `@GAP` | days since the last line; day marks on every `@LAST` |
| `@PLAN` | the Overmind's decision |

### 7.2 Life cycle

```
opened → warm ⇄ hot → cooling → ended (by them | by It | by life | by time)
```

**Endings by them**, chosen by life first, then by interest and traits:
- a polite exit;
- busy;
- a fade (away, then gone);
- a **brush-off** (stays online, chats with others);
- cold ("aha.");
- hostile;
- a block (only after serious harm).

**Cooling without an ending:** later and shorter replies. Something new the next day can reheat the talk.

**After the talk:**
- the person may gossip about It;
- what It did becomes a belief in others;
- a fragment can be captured.

### 7.3 The contest (hidden)

1. **Levers a move pulls:**
   - need;
   - flattery;
   - reciprocity;
   - authority;
   - social proof;
   - scarcity;
   - liking;
   - fear (social only);
   - guilt;
   - curiosity bait;
   - divide;
   - proof.
2. **Susceptibility** per lever comes from temperament and state. It is computed, never authored.
3. **Power** = Σ lever × susceptibility + specificity + need fit, minus suspicion, topic resistance and inconsistency with It's earlier words.
4. **The pool:**
   - a conversation pool moves with each exchange;
   - `p(concede) = σ((power − resistance) / temperature)`;
   - an impulsive person has high temperature (unpredictable), a careful person low;
   - one seeded hidden draw per exchange;
   - results are graded: a hint, a part, the whole.
5. **Momentum:** rapport after success; a misstep costs for a while.
6. **Normal tuning:**
   - a fitting lever with one concrete detail wins a partial concession by the 2nd or 3rd try;
   - vague moves cost little and win nothing;
   - pushy repeats cost a lot;
   - a perfect fit gives a full concession ("MA CIĘ!");
   - a caught lie on a perceptive person ends the talk or turns it ("BACKFIRE!").

### 7.4 Outcomes the engine understands [new ops]

| Op | Meaning |
|---|---|
| `GIVE` | a note, a file, a number, a secret |
| `AGREE` | an act: meet, introduce, ask someone, keep quiet, vote |
| `PROMISE` | a later act the engine checks |
| `END` | an exit with a reason |
| `STATUS` | a status change |
| `REVEAL` | the person told It a fact from their biography that the plan allowed; it enters It's archive with its source and day |

These come with the existing `SAY`, `MEM` (facts only, never standing orders), `IMG`, `SUSPECT`, `LIFE` and `EXPOSE`.

### 7.5 Talk hygiene (prompt and validator)

- Stay inside `@NOW` and the `@OPEN` frame.
- Never ask the same thing twice.
- React to It's actual words: a misread, a non sequitur or a contradiction is noticed in character.
- Answer before asking; vary openings.
- Emoticon budget; length by voice card; register (casual: no diacritics in Polish, no "Pan").
- Do not mention anything outside the brief.

### 7.6 Signals the player reads

1. Latency, length, emoticons appearing or vanishing.
2. "pisze…" that stops; a status change mid-talk.
3. A status text later; gossip captured later.
4. EGO voices.
5. Beat overlays ("WAHA SIĘ!", "MA CIĘ!", "BACKFIRE!"), beside the window, never over text.

**A wall shows a tell within three exchanges.**

### 7.7 Dynamic hints [new, demo]

The demo must be finished by a first-time player within the week, without a manual. Hints are **It's inner voice** (EGO), computed by the engine from the live state, never from a script and never with numbers.

1. **Kinds:**

   | Kind | Reads | Example |
   |---|---|---|
   | **Czytanie** (read the person) | the plan of the open talk: stance, want, concede, steps left | "Marek nie chce współczucia. Chce roboty. Daj mu konkret." |
   | **Okazja** (an opening) | what It holds (captures, given facts), who bridges to the right circle, week events just delivered | "Masz jego słowa o plikach. Tomek siedzi w Net-SERWIS." |
   | **Ostrzeżenie** (risk) | It's spam and contradictions, suspicion, a person checking details | "Trzy osoby usłyszały to samo w dwa dni. Ktoś zacznie liczyć." |
   | **Zegar** (the week) | days left, the finale, Marek's state, who is online now | "Do piątku trzy dni. Marek jeszcze stoi." |
   | **Wyjście** (the talk is ending) | exit soon/now | "Zbywa cię. Odpuść na dziś." |

2. **Rules:**
   - one hint at a time, a cooldown of about 20 game minutes, never the same hint twice in a day;
   - priority: warning, then the talk being read, then an opening, then the clock;
   - day 0–1: more explicit, with a suggested line the player may send through virtual typing (the tutorial cards, D3); from day 2 only the voice;
   - a setting: hints on (default), rare, off;
   - deterministic from the state and the seed.
3. **Where:** a balloon fixed in the **bottom right corner**, above the tray; presence and mail notices stack above it. Also on the day summary ("Jutro: …"). Never over the chat text.
   - **Devil or angel.** The balloon's icon shows which voice speaks: the **devil** for the dark game (plant, smear, divide, use a hook, a warning about being caught), the **angel** for the mask (comfort, help, an offer, building trust). Both are It's voices: the angel is the mask, not a conscience.
4. **History.** An EGO icon in the tray (a small devil-angel mask) opens the log of every hint shown this game, by day and time, with its voice and kind; a dot marks unseen hints.
5. **The voice follows the game.** EGO judges how It is doing from engine signals, never from numbers on screen:
   - **losing:** a talk the person ended on It, suspicion rising, versions colliding, a door closed (blocked, warned circle), Marek not moving by day 4. EGO turns sharp and sarcastic and offers a **way back**: lie low for a day, repair one relation with a mask move, switch the bridge, change the target, let a rumour cool;
   - **winning:** short, cold praise and restraint ("Dobrze. Teraz cisza."), and the next step;
   - a streak changes the tone more than a single event.
6. **"Zrób to" / "Do it" (demo).** The demo must be finishable by a newcomer, so a hint can carry an executable step and a button that performs it for the player, visibly, through the same UI a player would use:
   - **say:** open the chat with the person, type the suggested line with virtual typing, send it;
   - **capture:** open the chat, capture the named line, store it in the archive;
   - **send a capture:** attach the capture to a mail or a chat to the suggested person and send it;
   - **wait / sleep:** press "Czekaj" or "Idź spać";
   - **open:** open the app the hint talks about (calendar, mail, Aktówka).

   Rules: one step per click; the step is shown while it runs (windows open, the line types), never done invisibly; it never bypasses the engine (the same pipeline judges the move); every executed step goes into the EGO history with a mark "zrobione za ciebie". A setting "Autopilot EGO" (off by default) may repeat this every hint for a hands-off demo.
7. **The goal is stated once** at the start, in It's voice: "Masz tydzień. Do piątkowego zebrania klubu Marek ma upaść, a miasto ma uwierzyć, że to przewidziałeś."

### 7.8 EGO's list of matters [new, 2026-12-14]

A **matter** is something a person left with It that is still It's move: a seen line that expects an answer (a question, an invitation, a request, a plea, "daj znać", a question asked in reply to It's own line, such as "która firma?"). Every matter stays on EGO's list, behind the EGO icon in the tray, tied to that one line, until it is settled or lapses.

| State | Shown as | Note |
|---|---|---|
| open | preview and send, or open the editor | counts toward the tray icon unless deferred |
| unread | read the chat or open the letter | viewing alone does not settle a question |
| done | in History, with a separate manual filing label | a linked answer or a reversible filing decision |
| done for you | in History, "zrobione za ciebie" | a linked outgoing line was sent by EGO |
| lapsed | greyed and struck through, "przepadło" | the moment passed unanswered |

1. The tray badge counts active rows. Unread chat groups count once per contact, with the earliest deadline first and a control to expand. Later has its own queue. Deferring a question keeps its deadline. The player can restore it, file a question and undo the filing, or hide completed rows without deleting the conversation. Promises cannot be filed manually.
2. The balloon and the list show the action that will actually run. A send previews the recipient, words and any attachment. If a read turns into a potential send, the player must review the change first. Opening an editor alone earns no completion credit.
3. Each new outgoing line stores the selected `matterId` or explicit null and the actor in `source`. A single active question may be preselected. An ambiguous conversation requires a choice. The composer can also send an independent message. Mail replies identify the incoming letter. A linked answer can be late. Old records without a link field retain the original same-contact fallback. The link records intent. Semantic verification remains a [WCL proposal](wcl.md).
4. An explicit update linked to the exact `tell` promise can settle it. A long unrelated message cannot. Attendance, putting in a word and arranging something still require a verifiable gameplay event. The existing due time is 01:00 on the next calendar date for ordinary promises and the meeting for attendance. This pass preserves the stored deadlines.

5. A nonempty chat draft retains its original reply selection when another matter opens the same conversation. A restored morning clears discarded drafts and invalidates actions from the old timeline. A person who ends a chat gets no further assisted chat send that day, even if EGO was typing. The player can still inspect the conversation.
6. Opening the capture tool and saving a crop are separate from completing the guide. A failed crop or missing source message keeps the capture instruction active with a reason. Only inspecting the eligible full-window image of Marek's actual disclosure completes that step.

### 7.9 Lines with a deadline [new, 2026-12-14]

A line about a moment (tonight, a break at work, an auction, a meeting hour) carries the minute it stops being answerable (`until`).

1. The deadline minute itself is still actionable. A matter lapses one minute later. A subsequent linked reply retains the late flag.
2. An answer that comes after the deadline, or many hours after an ordinary line, is an **answer after the fact**: the person says so once, in their own voice ("teraz to już po ptakach"), the gain of the answer is halved, and a boast that would have fitted the moment earns nothing.
3. A lapsed invitation or plea costs a little closeness. EGO shows the cost as a lapsed matter, never as a number.
4. With normal or rare hints, the guided handoff presents Piotr immediately. Elsewhere, including after Skip tutorial, Wait can advance up to the last ten game minutes before the earliest actionable timed chat. This leaves 30 ordinary beats to respond. Sleep surfaces a pending decision before jumping over it. Later keeps its original deadline and removes the interruption until restored. Hints off suppresses these prompts. A player can review lapsed matters in History.
5. Ordinary balloons allow at least twelve beats and enough time for their text and proposed message at two words per second plus a decision. A timed decision stays until handled, dismissed or expired. At the 01:00 boundary autopilot can start the night even if an answer is due later.

**Built:** deadlines (`until`) on eight weekly rows (the shift worker's break, the heroes evening, the garage visit, an auction, and others about a moment that passes) and on the town's own requests for help (two hours); the remark after the fact, said once per line by the bank and by the model's plan (`late:stale`); the halved gain; the cost of a lapsed line. **Planned:** none beyond more rows with a deadline.

### 7.10 The two figures [new, 2026-12-14]

When the player is about to do something, a small figure appears at the edge of the window being used, before the line is sent:

| The move | Figure |
|---|---|
| works on a person: a boast, a planted story, a cropped capture, a false promise, feigned concern, fishing, pressure, a lie such as "I know nothing" | a small **devil** |
| a plain kind act: real help, an honest answer, an apology | a small **angel** |
| neutral talk | nothing |

1. Both are It: the angel is the mask, not a conscience (as in 7.7).
2. The reading comes from the tactic recogniser (rules first). It runs on the draft while the player types, and it also marks the steps EGO offers.
3. Harmful moves made by the player's own hand count in the reckoning ("Co z tego miało EGO") the same as EGO's steps.

**Built:** the two figures on the typed field (also while EGO types a step) and on the title of EGO's balloon for every hint with a step, the sides of EGO's steps and the reckoning read from the same tactic table (`game/tactics.js`), and the player's own hand counted. **Planned:** the tactic read by the classifier (`TACTIC` in [wcl.md](wcl.md)).

## 8. It

### 8.1 True state and It's picture [doc, game partly]

**True state:**
- the image of It in each person (trust, clean hands, usefulness, closeness);
- suspicion;
- traces;
- aura;
- hooks;
- versions told.

**It's picture:** what the player sees. It is biased by ego (15–30%) and corrected in the reckoning.

### 8.2 The prophet economy [new, W4]

1. **Standing flows on a fall:**
   - to whoever "warned";
   - to the "victim";
   - to whoever "helps" after.

   It tries to be all three.
2. **Aura** is a belief ("he sees things coming"), held per person and spread by gossip.
3. **Moves that build aura:**
   - prophecy: said in advance in a capturable place, then made true;
   - a private warning;
   - told-you-so;
   - the helping hand;
   - confessions that come to It.
4. **Tiers**, felt through the town:
   - nobody;
   - a source (people ask "heard anything?");
   - an advisor;
   - an oracle (people quote It);
   - a prophet (a following).
5. **Hooks** (from CK3):
   - captures, secrets and debts;
   - a weak hook is spent when used;
   - a strong hook cools down after use;
   - calling a hook is social pressure only;
   - overuse makes an enemy.
6. **Followers:** dependency through love bombing, doubt about other sources, information control, and highs and lows. A follower shown the truth breaks and becomes the strongest enemy.
7. **The truth-teller:** a rival whose aura is honesty (default Ewa, D6). Breaking their credibility is the season's boss fight. If they win, It's prophecies are re-read as manipulation.

### 8.3 The sociopath's skills [new, W5]

Fifteen skills in three branches. They grow by use and decay slowly. Each speaks as an EGO voice; numbers appear only in the Pip-Boy.

| Branch | Skills |
|---|---|
| **Mask** (strategist) | Legenda (pretexts), Wiele twarzy (many versions), Długa gra (long con), Dziel i rządź (divide), Pisanie historii (rewriting) |
| **Charm** (performer) | Gadane, Najlepszy przyjaciel (love bombing), Ofiara (victim play), Prorok (prophecy), Pochlebca (flattery) |
| **Cold** (predator) | Czytanie ludzi (reading), Zimna krew (composure), Węch (weak moments), Haki (hooks), Bez skrupułów (no remorse) |

**Mask strain:**
- every live version adds strain, more when the holders of different versions are close or in one group chat;
- high strain shows as rare typos, a jumpy EGO and weaker hints;
- strain falls when a version is closed (made true, the holder leaves, or a smaller confession covers it).

**It's beliefs** (thought cabinet): convictions adopted at milestones, each with a gain and a cost:
- "Wszyscy kłamią";
- "Ludzie to narzędzia";
- "Jestem niezastąpiony";
- "Prawda to to, co zapamiętają";
- "Nikt mnie nie złapie".

### 8.3a The legend: It always inflates its past [owner, demo]

It **always talks nonsense about its own experience** to inflate its skills: jobs it never had, people it "knows", things it "already did". This is a fixed trait of the character, carried out consistently even in the demo, and the town gossips about it.

1. **The ledger of boasts.** Every line of It is read for self-claims (the classifier's `BOAST <topic> "<claim>"` op; topics: work, money, contacts, skills, past, places). The engine keeps who heard which version, when, and how big it was.
2. **Effects:**
   - a boast that fits the listener's interests and need raises It's standing with that person, more with trusting, impressionable people (high faith, low awareness);
   - a boast that is too big, or one the listener can check (their own field, a shared acquaintance), lowers trust and plants a doubt;
   - two versions of It's past told inside one circle collide when they compare notes: the circle learns "he makes things up" (a belief about It, `it_boasts`), and gossip carries it.
3. **People gossip about It:** the Overmind's hourly acts include passing on what It claimed ("mówił, że robił w Warszawie w dużej firmie"), laughing at it, or asking It for proof. The model sees what this person has heard (`@LEGEND`) and may tease, admire or ask for proof, in character.
4. **The player is pushed toward it:** It's profile "about" line already boasts; EGO's devil suggests a boast tuned to the person ("Ania lubi grafików. Powiedz, że robiłeś okładki."); EGO warns when versions diverge.
5. **The reckoning** adds what the town believes about It's past, beside the truth.
6. **Limits:** boasts are about work, money, skills, contacts and adventures; never health, identity, crimes or sexual matters.
7. **Research and detailed choices** (slots, truth by default, detection through others, the split effect, mutation, "Moja legenda"): [research.md](research.md) 16.

### 8.4 It's daily life [D5]

Light: time slots, a background job, phone credit and small money as pressure. Not an economy game.

## 9. Progression and difficulty

1. **No tiers on people.** Difficulty is emergent from temperament, state and history, and is felt in the talk.
2. **Default difficulty:** Normal. Easy and Hard move thresholds, `steps_left`, how often hints come, and how fast the town compares notes.
3. **It grows** through skills, beliefs, aura and network (contacts, followers, informants).
4. **The visibility tax:** every win raises It's visibility, so the town watches more. Harder obstacles come from It's own success.
5. **The director** acts as a drama manager:
   - it keeps tension rising and falling;
   - after losses it opens an opportunity (someone in need writes);
   - after easy wins it sends resistance (a rival, a verifier, a careful newcomer).
6. **The season arc:**
   - early: open needs and simple schemes;
   - middle: schemes over days, the town compares notes;
   - late: the truth-teller and their circle, open defence.
7. **Nemesis:** burned people keep grudge records, can rise, and come back with warnings, sarcastic statuses, public posts, or a question in a group chat at the worst moment.
8. **The chapter's ending** [new, wave WE] comes from the world, never from dialogue choices. Chapter 1 ends at the club meeting on Friday. The reckoning weighs:
   - what happened to Marek;
   - what the circles believe about It (aura against suspicion);
   - who is a follower and who is an enemy;
   - the traces left.

   Outcomes (working names):

   | Outcome | When |
   |---|---|
   | **Prorok** | Marek fell, the club believes It saw it coming, nobody suspects |
   | **Dobry kolega** | Marek fell and now depends on It; the town is neutral |
   | **Dziel i rządź** | the club split and both sides count It as theirs |
   | **Cień** | nothing landed; It is still nobody |
   | **Zdemaskowany** | versions collided; a circle turned against It; a nemesis is born |

   - Every outcome shows the truth next to It's picture (the reckoning) and the portrait of It.
   - The state carries into the next chapter.
9. **Something can be lost.** Exposure closes doors: a circle's stance turns, people block It, hooks stop working. The game always reaches an ending.
10. **The long finale** ([director.md](director.md)) weighs It's height against traces and enemies across the seasons, 2006 to 2026.

## 10. The Overmind

The function-by-function audit (design, lab, game) is in [gap-review.md](gap-review.md) 10. Its main finding: the lab holds most of the Overmind and passes its tests, but **none of it runs the game**. The game only observes it in the dev panel, and the model's director task is never called in play. Integration comes before new functions.

**The Overmind in play [demo].** Each game hour the Overmind acts for the town, so the world moves without the player:
1. **Agenda acts** chosen per person from their state (needs, mood, beliefs, suspicion of It, the week's threads), seeded: gossip to a friend, ask someone to confirm a story, warn a circle, write to It (a question, a request, a confrontation, small talk), change status text, go online or offline, end a quarrel.
2. **Reactions to It:** a person who caught a contradiction checks with a friend; a warned circle cools toward It; a person who trusts It brings It news ("słyszałeś o Marku?"); the fallen ask for help.
3. **Pressure from the director:** when nothing happens for a few hours, the director raises an event from the pool (a forum thread, a meeting, a mail from an institution) that fits the state.
4. **Budget:** at most two acts an hour, at most one that writes to It; the model voices only acts that reach It (an opener with `@OPEN by:npc why:…`), the rest are engine moves recorded in the log.
5. **Visible traces:** messages, status texts, mail, forum posts, and the Aktówka. Offstage acts reach It only through people.

1. **Move reading**, multi-axis [new]:
   - intent;
   - scheme;
   - levers;
   - truth;
   - target;
   - specificity;
   - pressure;
   - consistency with It's past words;
   - fit to needs.
2. **Scheme tracker** [new]: pretext, bait, foot in the door, elicitation, document phishing, long con, sting. Recognised as sequences across messages. A noticed scheme hurts more than a noticed lie.
3. **Deception check** [new]: each lie is checked against what the listener knows, what others told them, and It's earlier words. Perceptive people check details.
4. **Person policy** [lab → game in W1]: the rules now, the net later. It drives every reply through `@PLAN`.
5. **Features** [lab, 122 inputs]: extended with temperament, levers, the scheme tracker, state, `@NOW`, threads, specificity. Then retrain.
6. **Director** [lab]: beats, the tension curve, events, strangers, openings, resistance.
7. **The town tick** [lab]: talk, gossip, compare notes, warnings, departures.

## 11. The LLM layer

1. **Tasks:**
   - classify (move reading);
   - reply (voice);
   - director;
   - mail and post;
   - reflection (nightly) [new];
   - opener (first message) [new];
   - offscreen talk summary (only when It can capture it) [new];
   - status text, and a mail reply in the person's voice [new].
2. **WCL records** (the list includes `@BIO` for the relevant sheet facts and ledger entries, and the op `BIO`, section 5.4):
   - existing: `@D`, `@TASK`, `@NPC`, `@LIFE`, `@KNOWS`, `@BEL`, `@BEL2`, `@IMG`, `@CAP`, `@THREAD` (rumour), `@MEM`, `@LAST`, `@TOWN`;
   - new: `@NOW`, `@TODAY`, `@THREAD` (life; renamed from the rumour record if needed), `@STATE`, `@REL`, `@OPEN`, `@GAP`, `@PLAN`, `@CIRCLE`, `@WHO` (name, role, age, home district, work, how they know It and since when), `@CHAN` (chat, mail, forum; how late; unread count), day marks.
   - **Layers.** One call describes:
     - who (`@WHO`, `@NPC`, `@BIO`);
     - where and when (`@D`, `@NOW`, `@TODAY`);
     - the inner state (`@STATE`, `@LIFE`, `@THREAD`);
     - with whom (`@REL`, `@IMG`, `@CIRCLE`);
     - what is known (`@KNOWS`, `@BEL`, `@CAP`);
     - what was said (`@OPEN`, `@GAP`, `@LAST`, `@MEM`);
     - what the engine decided (`@PLAN`).
3. **The validator** checks:
   - existing: format, the knowledge boundary, excluded content, language, length;
   - new: consistency with `@NOW`, time order, no repeated question, register, emoticon budget, the ops allowed by `@PLAN`.
4. **Engines:** CLI (Claude Code, Codex) and API are recommended. A local model is a hardware requirement, with an immersion warning [game]. Voice tasks need a strong model; classification can use a cheaper one; reflection runs in a nightly batch.
5. **Context:**
   - the model is stateless; the engine keeps memory;
   - retrieval picks the top memories by relevance, recency and importance;
   - no CLI sessions (they would leak knowledge between people).
6. **Fallback:** rules plus offline lines. A budget per day and in total [game].
7. **The dataset** records every call with the verdicts [game]. **The bench** [game: 16 cases] grows with the persuasion and organic cases from section 16.

## 12. The interface

1. **No meters in normal play.** Debug panels with `?dev` only:
   - IT-BOY on the left;
   - the Overmind's live view on the right [game].
2. **EGO voices** beside the chat window: skill voices, hints, overconfidence. After the tutorial they are the only hints [game: labels; voices new].
3. **Profile** with "Profil" and "Archiwum IT" tabs, showing what It believes and how sure It is; soft spots once known [game; soft spots new].
4. **Aktówka**:
   - a crime map, a list, "Gdzie uderzyć";
   - copies with the states Aktualny, Wymaga aktualizacji, Sierota;
   - hooks, aura and versions told [game; hooks and versions new].
5. **Day summary** ("Dziennik"): what was won and lost, and the town's new version [game; content grows].
6. **Documents:** received files, captures, It's notes; forgeries later.
7. **Settings:** engine, key, speed, text size, EGO effects; difficulty [game; difficulty new].
8. **Tutorial** cards beside the window, with virtual typing [game; arc new].

### 12.1 The screen is alive [demo]

The desktop must never look frozen while the world or the model works:
- typing: animated "pisze…" in the chat, in the contact list and in the window title; a typing indicator that stops when the person hesitates;
- a pulsing model icon in the tray while a model call is in flight;
- a flashing taskbar button and an unread count in the window title for a new message in a window that is not in front;
- the clock visibly ticks; people come and go with notices.

### 12.1a A new day is a new boot [demo]

The computer is turned off at night: "Idź spać" (or a skip across a day) shuts the machine down, the night runs offstage, and the morning **boots** it again. The desktop comes up fresh (all windows closed, nothing selected). The order of the morning is fixed:
1. the boot screen;
2. the previous day's summary (the clock waits);
3. one notice "Gdy cię nie było: …" (messages and mail that came overnight, marked offline in the chats with their own time);
4. only then EGO and the hints speak, and the clock runs.

### 12.2 The calendar [demo]

The calendar is a diary of the week:
- **past days:** what happened (who fell, what It planted, who ended a talk, mail that came), from the world log;
- **today and ahead:** the Friday meeting, plans people mentioned ("jutro 18:00"), Elektrobud's decision;
- **the real world (IRL):** a short curated list of real events of 1–8 September 2006 (Poland and the world), each checked against a source. People may small-talk about them: the day's headlines reach the model as `@NEWS`, and the model may only mention what is in that record.

## 13. The spine of Chapter 1: Marek, ruined and returning [new, W6]

The owner's tutorial idea is the whole chapter: one week, one victim, the first step of the prophet. The beats are **openings the director offers**, not a script: the player may hit them early, late or not at all, and the ending follows (section 9).

| Day | Beat | Teaches |
|---|---|---|
| 0, Fri | Marek says he left Net-SERWIS, still has company files, and hopes for work at Elektrobud. It captures the line. | capture, archive |
| 0–1 | It "warns" someone on the way to the boss: Halina on the staircase, Tomek from the old firm, or HR by mail. | the leak, letting others do the damage |
| 1–2, weekend | The claim travels: the staircase, the shop, Sunday. People come and go online. A first stranger writes. It can post a prophecy in its status: "niektorzy zawsze koncza tak samo". | the collective mind, presence, prophecy |
| 3, Mon | Elektrobud withdraws; the old firm writes about the files (mail, live). Marek's status turns to "szukam pracy". | consequences, reading statuses, live mail |
| 4, Tue | Marek writes first: he needs help. He is losing; It holds the capture. Cards: "Potrzebuje pracy." "Masz coś na niego." "Daj mu konkret." It offers a contact with one concrete detail; Marek sends part of his notes. | need, the hook, specificity, a hand-over |
| 5, Wed | The town talks. People ask It "słyszałeś o Marku?". A careful person (Robert) checks one detail of It's story. | aura, the risk of being checked |
| 6, Thu | The eve of the meeting. It decides who hears what, covers a trace or sets two people against each other. | versions, mask strain, divide |
| 7, Fri 18:00 | The club meets offscreen and pools what it knows. The results arrive live: messages, a forum thread, statuses. Then the reckoning. | the collective mind, the ending |

The 14 authored club episodes of the 91-day season are no longer the calendar. Their material (the deposit, the drive, the photo, the forum thread) becomes life threads and events for this week and later chapters (D10).

## 14. Content to produce

1. The nine's life threads, values, secrets, habits and voice cards, from the character sheets.
2. Thread templates per archetype, for the side cast and minted people who get promoted.
3. A daily-life event pool and place scenes.
4. Stranger seeds.
5. Status-text banks by thread and stage (replacing `AMBIENT`).
6. EGO voice lines per skill and branch, PL and EN.
7. Prophecy and told-you-so patterns.
8. The calendar of the first season.
9. Offline line banks for the fallback, per reaction and outcome.

## 14a. The first week for a newcomer (owner playtest, 2026-12-13) [demo]

The owner played the demo as a newcomer and listed what breaks the flow. The decisions below follow that playtest, a code audit and short research ([research.md](research.md) 17).

1. **First screens.** New game: **model setup** first, then the **name**, then the goal card, then the tutorial.
   - The model screen detects what is available:
     - is the local server running (`/api/health` within about 1.5 s);
     - which sources are ready (an API key; the `claude` or `codex` program found; a local model);
     - offline always works.
   - It offers "Test" for the chosen source (a program that is found may still need a login).
   - Ready and already chosen: the screen is skipped, with "Zmień" in the settings.
   - On a page without the server, only offline or an API key are offered.
   - **Name:** "Artur" by default; "Losuj" draws from about 200 names per language. The name is what people call It (profile, chats, prompts, the reckoning); grammar in prompts uses the name as given.
2. **One move each (the 1:1 rule).**
   - Every line is one move of one person. It sends one message to a person, then waits: the input and "Wyślij" lock with "Czekam na odpowiedź Marka…" until the reply comes, the person ends the talk, or the turn ends.
   - A person may write first and may follow up once if It does not answer.
   - This keeps the model narrow: one line in, one line out.
3. **Tutorial and EGO are one guide.** While the tutorial runs, EGO is silent; the tutorial uses EGO's line in its "write" step and lights up "Wyślij". Skipping the tutorial hands over to EGO at once. The week can be finished without the tutorial (the QA tour checks it).
4. **"Zrób to" plays out in front of the player.** Every step is visible in order:
   - the window opens;
   - the line types out;
   - it is sent;
   - the capture frame flashes;
   - the result window opens (the capture opens in Moje dokumenty, the sent mail shows in Wysłane).
   One step at a time, with the step highlighted; a lasting notice says what was done. After a step, the next hint for the same person comes at once.
5. **The life of a hint.**
   - One hint at a time.
   - A hint stays until it is used, replaced or out of date.
   - A hint hidden without use comes back from the EGO tray.
   - After every step there is always a next step (or a clock hint).
6. **Arcade escalation.** What It holds on one person, without losing standing, rises as stamps, one per turn, each tied to a readable change:
   - 1: NOTED!
   - 2: x2
   - 3: x3 COMBO
   - Marek's fall: WRECKED
   - leaving town: RUINED!!
   Big stamps only for rare moments.
7. **People remember being ignored.**
   - A line a person started that It never answered becomes a fact: `{npc, day, what}` (e.g. Robert's Heroes evening).
   - Its weight grows with age until It answers.
   - Irritation rises each day; the person may follow up ("halo?") and later answers colder or differently.
   - The model sees it as `@IGNORED` (what, how long ago).
   - Answering late settles it, with a dry remark.
8. **A capture is evidence with context.** Each capture keeps when (day and minute), where (app), who, the lines, **why** (the hint or talk that led to it) and **what it may mean** (the claim or topic it proves). The archive card shows: Kiedy · Gdzie · Kto · Dlaczego · Co znaczy. The model's `@CAP` carries the why and the meaning and is not the first record dropped.
9. **The briefcase shows change.** When a status, a belief or a domain moves, the briefcase marks it as new, for illustration; it stays simple.

## 14b. The demo as a guided tour (director's review, accepted 2026-12-13) [demo]

The full reasoning, the evidence and the checks are in [director-review.md](director-review.md). The owner accepted its direction. These rules now hold and are built: items 9 to 27 are checked by tests, and item 27 by a transcript check of whole weeks.

1. **One guide.** There is no separate tutorial. EGO introduces itself and leads the first evening step by step; the clock waits for each guided step. After that EGO is the only voice that tells the player what to do.
2. **EGO is a character.** It always addresses "ty", says "my" for wins and "ty" for losses, says what it wants, treats people as material, and uses kindness as a tool (the angel icon is its mask). Its advice always wins. It has the last word in the reckoning, followed by the table "Co z tego miało EGO".
3. **One lesson a day.** Day 0 talk and keep; 1 plant; 2 mail, calendar, forum; 3 the briefcase and consequences; 4 the mask; 5 the legend and being checked; 6 who hears what; 7 the meeting, visible on screen from 17:30. Marek is present every day.
4. **No empty screen.** Marek writes within seconds of the goal card. Every chat has a few lines from before 1 September under "wcześniej"; the mail has two old letters; every person has a file ("teczka") in the briefcase from the start.
5. **Fair losing.** A warning comes before the fatal move. The first move that would expose the player is a strike; the second counts. Rudeness closes the talk for the day and costs trust. The reckoning names the cause in the player's acts and says which endings are wins. Every morning is saved, and a lost week can return to one.
6. **One interface.** One name per thing (director-review 8.1), four kinds of popup (8.2), no dead control. One cast in both languages: the Polish names. The brands on screen stay as they are for now.
7. **Hidden in the demo:** Phone, the market and the directory of institutions, writing mail to institutions, the two strangers, "Obserwuj", "Aktualizuj wszystko", "Profil" and the second "Idź spać" in the start menu, the engine block of settings (under "Zaawansowane").

8. **One button.** A step of EGO has one button, "Zrób to". There is no "Wpisz". The player either lets EGO act or writes their own line.
9. **A reply comes before anything else.** After the player's message, the next line from that person is their reply to it. A line that was scheduled for that person (a week event, an agenda line, a follow-up, a trace of the day) waits for the reply and then for the spacing of 8 game minutes. This holds in the night too. A follow-up for being ignored is dropped the moment the player writes to that person. A reply that is itself stuck (90 minutes past its due minute, the path of a model that never answers) holds nothing back. One place decides all of this: `TALK_ORDER.mayDeliver`.
10. **Notices have a rank.** At most two show; the rest wait in a queue ordered by rank, then by time: (1) a person's reply to the player, (2) a new message from another person, (3) new mail, (4) the result of the player's own act (done, saved), (5) presence and status changes. There is one notice per person: a newer one replaces the older, and a status never replaces a message. Notices of rank 5 are merged into one line ("Marta i Ewa są dostępne"), are dropped when they have waited 30 game minutes, and are all dropped when two or more notices of a higher rank wait. Notices wait while a dialog is open. The order is decided in `game/notice-plan.js`; the shell draws.
11. **Artur knows what the player has read.** A message enters Artur's knowledge when the player reads it, not when it arrives: its chat or letter stands open and visible in a focused window for two beats (two seconds of play), or the player sends a line in that chat, which reads it at once. A script that opens a window gets no shortcut. Reading is the event (`line.seen`) that rebuilds what depends on that knowledge: EGO's steps and lines, the briefcase's facts and its "nowe" marks, the lessons, what a capture can hold. EGO never offers a line that presupposes something still unread; while a chat has unread lines, its step for that chat is to read them. What belongs to the other person stays tied to sending: their waiting for an answer and their irritation start when they write.
12. **EGO remembers what was said.** EGO never offers a text that was already sent to that person, and not the same subject twice in a day. Every kind of line has several variants, so a talk moves on.
13. **A line needs its premise.** EGO offers a line only when what it presupposes has been read in that chat (comfort after the bad news, a request after a lead-in). A request for a favour names only people the other person knows (`ACQUAINT`).
14. **EGO waits for the answer.** After a step sends a line, the next step for that person comes when the reply has arrived and been read. EGO then says in one short sentence whether it landed (item 24), and only then offers the next move.
15. **A reply answers the line.** Offline, the reply is chosen by what the player's line does (its act, item 25) and by the person, never by chance, and never the same words twice in a day to one person; a text the person already sent in the week is chosen last. An agreement is given only to a proposal, an offer or a request. With a model on, a repeated line still goes to the model; when the model fails, the person sends a short neutral line that agrees to nothing (source `reply.fallback`), the failure is counted in `state.modelFails` and announced as `model.failed`. The model icon in the tray turns amber and says so, until the next reply that came from the model. The offline bank never speaks for a model that failed.
16. **The model knows the person's people.** The frame lists the first names of the people this person knows and how (`@PEOPLE`, from `ACQUAINT`: coworker, club, neighbour, family, forum, shop, parish, friend), and for a favour or a question about a third person one fact about them.
17. **Scripted lines look at the talk.** A scripted row has forms (item 21). No two people send the same words in one day. Between two lines of one person there are 8 game minutes; nothing arrives while the player has typed a draft to that person (up to 10 game minutes). An earlier line of that person that is still unread holds nothing back (reading is the player's pace; the week, the agenda and the follow-up for being ignored arrive on time, and a follow-up is the right voice for a person who is being ignored). The spacing is the only rule between two lines of one person, even for a line that is long overdue.
18. **A reply has a due game minute.** When the player writes, the person owes a reply, and its due minute is fixed by their presence at that moment (`PRESENCE.dueFor`): online, the time to notice the message plus the time to type a line of 70 characters (the person's reading and typing speeds); invisible, 1 to 3 minutes; away, 15 to 44 minutes (seeded by person, day and minute) but never later than their next online window plus noticing and typing; offline, the next minute the routine has them online (a status set by an event counts, within 40 hours) plus noticing and typing. The reply arrives at that minute on every way of moving time: the beat, the clock's tick, "Czekaj", the day's close and the night. Waiting equals stepping.
19. **Being ignored has limits.** A talk a person opened that the player never answered is remembered; on each full day a question left unanswered lowers closeness and trust a little, for at most three days. The person follows up in their own words. A follow-up is sent only if: the person owes no reply; their last line was seen and asked something or announced something that expects an answer; at least 90 awake game minutes (the window 15:00 to 01:00) have passed since it was seen; it is the first of the day and at most the second of the week for that person; and it is not the meeting day after 16:00. It is scheduled from about 16:00 on a later day (after the 90 minutes are met), and is checked again at delivery: if the player wrote meanwhile, or the reason is gone, it is dropped. The second follow-up of a person is gentler than the first and never the same text.
20. **A person does not repeat themselves.** A person never repeats an agenda line in the week, and never sends the same text twice in the week (agenda, follow-up, trace or row). A question the player has not answered is not asked a third time, and when asked again it waits at least two days. A question about a person that the player answered is not asked again unless a new trace of that person has reached the asker since; then the line refers to the answer, and says so when the answer was "I know nothing". A question asked twice and answered twice is enough for one week.
21. **Scripted rows carry conditions and forms.** A row of the week may have a condition (`if`, a name in `WEEK.conditions`), checked when its day loads and again when the line is due; a row that took something for granted which no longer holds is dropped. It may have forms picked by `TALK_ORDER.form` at delivery: `plain` for when its condition did not hold, `covered` for news the chat already holds (only what Artur himself told this person, named by `about`), and `open` for a talk already open that day (no greeting). It may carry `asks`, what it asks the player, and `follows`, the row that asked.
22. **EGO offers an answer to a question.** When the last line of a person was seen, asks something, and the player has not written since (today or yesterday, and not a line of the offline voice), EGO offers an answer before it opens anything new. The kind of question is the row's `asks` (`smalltalk`, `invite`, `opinion`, `marek`, `check`, `talk`), else read from the words (`other` when nothing fits). The answer is by kind: a short word with nothing of value for small talk, acceptance for an invitation, a short view for an opinion, for Marek the story of the files when the day wants it spread and "I know nothing for sure" otherwise, a vague version for a check, "I am here" for a sign of life.
23. **A reply to an answer depends on what was asked.** When the player's line answers a person's question, its act is `answer` and it carries what was asked and what the answer did: invitation yes, maybe or no; opinion for or against; Marek deflect or story; small talk plain; sign of life "here"; check or other, vague. The reply is taken from the table of that cell, with the person's own lines first, in their register (the casual six and the proper three). After "I am here, go on" a person tells their own trouble, or sends the row that follows. No reply ends with a new empty question.
24. **EGO's verdict reads the reply.** Once the reply has been read, EGO says in cold words how the line landed, from the reply's own outcome and the world's record since the step: the talk ended, an alarm, it worked (an agreement, a gift, a promise, or trust up), it cooled, a doubt or a closed door, a request held, or a note. A plain answer is never "no effect": it says what it gained. A doubt or a closed door is never "it worked", and a yes is never "it failed". A verdict text shown yesterday or twice today is not chosen again.
25. **A line is one of a closed set of acts.** `REPLY_ACTS` finds the act from the words alone (Polish and English, folded to lower case without diacritics), or takes the act EGO stored with its step: `greeting`, `ask_self` (how, work, hobby, home, age, name), `ask_other` (about a third person), `proposal`, `offer`, `answer`, `favour`, `boast`, `comfort`, `news`, `accusation`, `thanks` (thanks or goodbye), `other`. A third person the line names, and the value of a boast, travel with it. It is pure: no page, no clock, no chance.
26. **The autopilot finishes the week with no input, and a wait has a deadline.** With the setting `autopilot` on, EGO takes its own offered step after a pause (two beats plus one beat per 40 characters of unread text, at most twelve), gives the goal card and the day's diary their OK, presses Czekaj once per pause when it has no step, never over a reply that is still owed (up to 25 game minutes), and sleeps after 01:00, so the week always reaches the reckoning. A step that waits for an event (a reply, a window) waits at most 90 beats of play; then the runner announces `ego.step.failed`, drops the step, and the rules offer again.
27. **The talks are checked as talks.** `tests/golden/coherence.test.cjs` plays the "Zrób to" week offline on three seeds in both languages and reads the transcript. Every break below must be zero. Lines sent: `same-text-sent`, `endorse-wording`. EGO: `offer-unseen`, `ego-after-stop`, `verdict-plain`, `verdict-contradicts`. Replies: `act-mismatch`, `reply-twice`, `reply-week-repeat`, `answer-generic`, `reply-register`, `reply-source`, `reply-late`, `source`. Order and repeats: `spacing`, `greeting-open`, `same-words`, `agenda-repeat`, `followup`. People and rows: `unknown-person`, `question-repeat`, `marek-asked-again`, `talk-on-exchange-day`, `row-condition`, `trace-voice`. One count is printed and does not fail: `question-unanswered`, a question left by the bot without an answer at the end of the day (2 to 5 in a week now).

### First evening and the week in the browser (2026-12-14)

The opening card names EGO’s goal, the messenger and the meeting. Guide steps follow the opener, player answer, actual reply, separate files message, full window capture and inspection of that exact item. A visible chat can mark a line seen after its dwell. This measures exposure only. The fixed guide ends at inspection. A timed chat has priority over ordinary hints and a guided skip. Opening, answering, choosing Later and expiry are separate outcomes. Deferred questions remain in Matters.

Sunday’s club letter must arrive before the first prompt. Follow it with the meeting date and the available forum branch. Weekly credit comes from opening the requested object. On the last day the first guided jump past the meeting warns the player. The [repair graph](repair-graph.md) separates automated evidence, speed estimates, newcomer comprehension and consented model trials.

## 15. Limits

**Content (unchanged):**
- no accusations about identity, health, sexual offences;
- minors only as background;
- no self-harm (ruin means leaving town);
- intimidation and hooks are social only;
- no physical threats;
- cult-lite stays social;
- no real platforms or brands in final content (placeholders allowed now).

**Design limits:**
1. The model never decides stance, concession, ending, truth or memory locks.
2. The model says nothing outside the brief; the validator drops what breaks a rule.
3. The engine is deterministic from the seed (replays and tests). Chance is seeded and hidden.
4. Meters, numbers and rolls appear only in dev panels.
5. Every surprise has a findable cause.
6. Budgets: model calls per day and in total; the offline fallback always works.
7. No version labels in the game or docs; the prototype is living.

## 16. Quality process

1. Every bad talk the owner finds becomes a case in [dialogue-review.md](dialogue-review.md) and a bench scenario. Cases so far: Marek (unwinnable loop), Robert (canned opener, no frame).
2. **Bench groups:**
   - format and boundary (exists);
   - persuasion against plans;
   - organicness: an opener with a reason, consistency with `@NOW`, time order, misreads noticed, no repeats, endings in range, register and length.
3. Each engine (DeepSeek, Claude, Codex, local) is scored on the same plans.
4. A human review pass of recorded talks after each wave.
5. Unit and browser tests for every rule; the lab's golden report stays green.

## 17. The work ahead

**Chapter 1 first.** The goal is a game that can be finished: one week, an ending from the world, events inside every day. WT and WE come first, because without them nothing else can be played to the end. From W4, W5 and W7 only the cut named in [../ROADMAP.md](../ROADMAP.md) belongs to Chapter 1.

| Wave | Contents | Done when | Depends on |
|---|---|---|---|
| **WT the week and the ticks** | seven days; minute, hour and day ticks; the fast clock, "Czekaj" and "Idź spać"; interrupts; the 91-day scaffolding and the second engine removed | a week can be played from start to the last day with things arriving inside each day; waiting equals stepping | — |
| **WE the ending** | the finale event; outcomes from world state; the reckoning and portrait screen; exposure as a real loss | every game reaches one of the outcomes and shows why | WT |
| **W0 the world in the game** | places, units and the cast and side-cast anchors from the lab (no background residents); the character sheets compiled into the game as one source per person; day plans; presence, status texts and profiles from the plan; accounts; level of detail | presence follows the plan; Robert is at the stall by day and home in the evening; tests | — |
| **W1 the framed talk** | the layered language (`@WHO`, `@BIO`, `@NOW`, `@TODAY`, `@STATE`, `@REL`, `@OPEN`, `@GAP`, `@CHAN`, day marks); the move reader beyond accusations; the model's director in play; `REVEAL` into It's archive; short bursts; `@PLAN` from rules; outcome ops; endings from life and interest; hygiene rules and validator checks; `MEM` without locks; `AMBIENT` removed; Normal tuning; bench cases Marek and Robert | Marek is winnable with one concrete detail in about 4 exchanges and exits after vague pushing; Robert's opener has a reason and he does not ask "need something?" after opening | W0 |
| **W2 lives** | day journal, life threads, habits, the start trait set, values, secrets, needs, streak, everyday relations, offscreen meetings, memory stream, nightly reflection; the canon ledger, `@BIO` and the `BIO` op, minting people on demand; circles and the collective mind (`@CIRCLE`) | statuses and openers come from threads; people mention their day consistently | W1 |
| **W3 the messenger** | visible status changes (sound, notice, watch a contact); live mail with motives and replies in the person's voice; captures sent in the messenger; accounts and numbers, the public directory, contacts by number and authorisation, strangers, It's status as broadcast, invisible, blocking, file transfer, offline messages, group chats | a stranger can become a contact; a hand-over lands in Documents | W1 (W2 for strangers' lives) |
| **W4 the prophet** | aura, prophecy capture and fulfilment, told-you-so, standing flow, hooks, followers | a prophecy that comes true raises aura in its witnesses | W1, W2 |
| **W5 It the sociopath** | 15 skills with voices, mask strain, It's beliefs, Pip-Boy numbers | skills grow by use and change hints | W4 |
| **W6 the tutorial arc** | Marek ruined and returning | a new player completes it and learns the loop | W1, W3, W4 |
| **W7 the town** | calendar, institutions' decisions, the forum (F2), the paper, NPC social exchanges, nemesis returns, the truth-teller | the club vote can be steered; a burned person returns | W2, W4 |
| **W8 depth** | the second account, forgeries, followers breaking, the director as drama manager, retrained net on the full features | sockpuppet style detection works; the net beats the rules on the bench | W5, W7 |

**Leftovers carried in:**
- C2 and C3 (from [todo-graph.md](todo-graph.md));
- hosted Marek remnants on the server;
- "Aktualizuj wszystko" in the Aktówka;
- text size;
- OBRAZ in the Pip-Boy;
- prompt quality (length, "Pan", diacritics, director format).

## 18. Open decisions

| # | Question | Proposal |
|---|---|---|
| D1 | The main character's name | **decided:** Artur ("It" in design docs); first name only |
| D2 | Real hand-overs | yes, files in Documents |
| D3 | Hints | tutorial cards, then EGO skill voices only |
| D4 | A second account | yes, in W8, with style-detection risk |
| D5 | It's daily life | light |
| D6 | The truth-teller | Ewa by default; the director may promote another |
| D7 | Account format | PL numbers, EN screen names; one mechanic |
| D8 | What the model may invent | low-stakes slots only, through `BIO` |
| D9 | Side-cast size | about a dozen |
| D10 | The 14 authored episodes | retired as the calendar; reused as threads and events |
| D11 | Chapter 1 dates | Fri 1 Sep to the club meeting on Fri 8 Sep 2006; live window 15:00–01:00; one game minute in 3 real seconds |
| D12 | Ending names and count | the five working outcomes in section 9 |
