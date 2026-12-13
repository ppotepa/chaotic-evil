# Living world: life first, the messenger is a keyhole

State on 2026-12-13. The owner: "everyone lives and works somewhere in this virtual town, and the messenger shows only a fragment of each person." More cases like Marek and Robert ([dialogue-review.md](dialogue-review.md)) will come; they must become impossible by design, not be patched one by one.

## 1. The diagnosis

**The keyhole problem.** The design and the lab already hold a whole town:
- the map, homes and units, jobs and shifts ([town-map.md](town-map.md));
- day plans and presence ([messenger-presence.md](messenger-presence.md));
- character sheets with facts by topic ([characters/](characters/README.md));
- the town simulation, minds, the director, stalking.

**The chat engine sees almost none of it.** Each reply call gets six numbers, a mood word, an empty life row, a memory capsule and six lines without dates. So every person is a fragment, and the model fills the gaps with generic chat.

Evidence:
- **Robert works at `net_serwis`.** That is the firm Marek just left, so they are former coworkers. The model, playing either of them, does not know.
- **Robert's fan (day 0) and his drivers (day 3)** are one story, his PC, but each is a separate canned line.
- **Marek lost his job yesterday** and is desperate, yet `@LIFE work:0` says nothing is wrong.

## 2. The principle

**Life first, messenger second.** The engine simulates every person's life all the time, at a level of detail that fits their importance. The messenger only shows the moments when a person sits at a computer and has a reason to write. Every message, status, silence and exit is a **consequence of the life**, never a rota or a random line.

## 3. Level of detail

| Who | Detail | What is simulated |
|---|---|---|
| the cast (the nine) | full | day plan in slots, day journal, life threads, needs, mood, relations, memory, reflection |
| the side cast (Halina, the boss, the priest...) | medium | day plan, two threads, beliefs, gossip |
| everybody else | none until needed | **minted on demand**: a name and a link when a talk names them; a unit and job only if it matters; promoted to medium when they become a contact or write to It |

We do not model the whole population (owner: "not 3000 people"). Small facts also grow on demand: a hamster, the name of a friend of someone's wife. See the canon ledger in [game-model.md](game-model.md) 5.4.

## 4. A person's life, layer by layer

1. **Place and time:** home, work, shift, haunts, commute, sleep (`dayPlan`). It answers: where are they now, what are they doing, for how long.
2. **The day journal:** what happened to them today, coarse and seeded.
   - work went well or badly;
   - met someone;
   - a bill came;
   - a quarrel at home;
   - a win.
3. **Life threads:** 2-3 ongoing stories with stages. Examples:
   - Robert's PC build and his stall;
   - Marek's job search;
   - Tomek's shifts and tiredness;
   - Kasia's exams or her bank work;
   - Ania's music;
   - Marta's club events;
   - Ewa's father;
   - Jacek's forum update;
   - Piotr's garage customers.
4. **Everyday relations:** family at home, coworkers, neighbours, regulars at haunts. People meet offscreen by their plans (same place, same hour), which is where gossip travels.
5. **Things and tech:** the PC and its parts, the connection (dial-up, DSL), the phone and its credit, money this month. They give small talk, limits (dial-up evenings) and stalking material.
6. **Habits at the keyboard:**
   - when they go online;
   - typing speed;
   - typos;
   - emoticon budget;
   - register;
   - how tiredness and mood change them by hour.
7. **The inner layer:**
   - needs;
   - the worry;
   - mood;
   - the streak;
   - values;
   - secrets;
   - temperament ([rpg-model.md](rpg-model.md), [research.md](research.md) 9).
8. **Memory:**
   - of It and of others;
   - a stream of events with importance;
   - nightly reflection.

## 5. The messenger as a keyhole

| Surface | Comes from |
|---|---|
| presence (online, away, offline, invisible) | the current slot of the day plan; invisible from suspicion of It |
| status text | the day journal and threads ("nocka", "szukam pracy", "Radeon cichy!") |
| nick and avatar changes | threads and mood |
| a message first | an agenda reason with a want for the talk |
| reply latency, typing, "pisze…" that stops | the slot (busy at work = slow), mood, hesitation |
| an exit mid-talk | the slot ending (shift at 22:00, dinner, mother calls), or interest falling |
| silence | offline by plan, or avoiding It |

**Natural endings come from life first.** "musze leciec, zmiana" is true because Tomek's shift really starts. Interest and patience come second.

## 6. The talk, framed

Every reply call gets a **life brief**:

```
@NOW robert d:3 18:15 at:home pc:on activity:after_work energy:mid busy:no next:dinner@19:00
@TODAY robert "long day at the stall, two laptops, one customer did not pay"
@THREAD robert pc_build stage:drivers mood:annoyed
@THREAD robert stall stage:slow_month mood:worried
@REL robert>adam coworker_past affinity:55 trust:60
@OPEN robert by:robert d:3 18:15 why:share topic:pc_build want:company
@GAP robert 3d
@LAST <robert d0 19:41 "..."
```

**Prompt rules:**
- stay inside @NOW (you are where you are);
- keep the opener's frame;
- react to It's actual words: a misread gets noticed in character;
- never ask the same thing twice;
- let life interrupt when @NOW says so.

**The validator checks:**
- no claim of being somewhere else;
- no time running backwards;
- no knowledge outside the brief;
- register.

## 7. Content needed

1. **Thread templates per archetype:** stages, moods, status lines, small-talk lines, stalking clues. The nine get authored threads from their sheets.
2. **A daily-life event pool:** work, home, money, health (only mild, never accusations), weather, town events.
3. **Habit profiles** per person: typing, timing, emoticons.
4. **Places as stages:** what can happen at the stall, the plant, the bank, the club, the bar, the church.

Only data; the model voices it.

## 8. Quality: organic by test

1. **Every bad talk the owner finds becomes a case.** It goes into [dialogue-review.md](dialogue-review.md) and becomes a regression scenario in the bench.
2. **Bench checks for organicness:**
   - the opener has a reason;
   - consistency with @NOW;
   - day order;
   - misreads noticed;
   - no repeated question;
   - an ending within limits;
   - register and length.
3. **A human review pass** on recorded talks each wave, with the dataset as evidence.

## 9. Order of work (the full table with done-when criteria is in [game-model.md](game-model.md) 17)

This replaces the waves in [research.md](research.md) 15 by putting the world first.

| Wave | Contents |
|---|---|
| **W0 the world in the game** | bring the lab town (map, residents, jobs, day plans) into the game; presence and status from the plan; LOD |
| **W1 the framed talk** | life brief (@NOW, @TODAY, @THREAD, @REL, @OPEN, @GAP, day marks); openers from agenda (AMBIENT removed); endings from life and interest; plan and outcome ops; Normal tuning; bench cases Marek and Robert |
| **W2 lives** | day journal; life threads; habits; needs, mood, streak, worry; everyday relations and offscreen meetings; memory stream and reflection |
| **W3 the messenger** | accounts and numbers, the public directory; contacts by number and authorisation; strangers as minted people; It's status as broadcast; invisible, blocking; file transfer; offline messages; group chats |
| **W4 the prophet** | aura, prophecy, told-you-so, standing flow, hooks |
| **W5 It the sociopath** | skill branches and voices, mask strain, It's beliefs |
| **W6 the tutorial arc** | Marek ruined and returning |
| **W7 the town** | calendar, institutions, forum, newspaper, NPC social exchanges, nemesis, the truth-teller |
| **W8 depth** | sockpuppets, forgeries, followers, the director as drama manager |
