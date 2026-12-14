# Dialogue review: why Marek cannot be won, and what makes talk arcade

State on 2026-12-13. Evidence: a real conversation the owner played in English against Mark (DeepSeek V4.1 Flash through the API), with the recorded call in `ruin/data/dataset/` (WCL input and output). It offered job help through a "talent sourcer" story and asked for Mark's notes. Mark asked the same question eight times ("which one? names? who reads my profile?") and never moved. It gave up.

## 1. Diagnosis: the model does what we ask; we ask for a wall

| # | Cause | Evidence | Effect |
|---|---|---|---|
| 1 | **There is no "yes".** The reply task allows SAY, MEM, SUSPECT, IMG, LIFE, EXPOSE. No operation lets a person agree, hand something over, promise or concede. | `prototype/js/game/wcl/base.js` TASK_OPS; system prompt "Allowed ops" | The model can only talk. Handing the notes over has no meaning in the engine, so a careful model keeps asking. |
| 2 | **No plan.** The model decides alone how open Mark is. The Overmind policy (rules plus the trained net) exists only in the lab and the dev panel; it does not drive the chat yet. | no @PLAN in the input | A safety-minded model defaults to "do not hand files to a stranger". It is the model's caution, not Mark's. |
| 3 | **The persona writes the loop.** "Cares about: his own notes", "answers a question with a question when unsure", high Integrity and Awareness ("notices gaps"). | `ruin/prompts/personas.mjs` | Every vague answer from It gets another question. |
| 4 | **Memory locks the stance.** The model writes its own capsule, and it wrote: "Profile stays with me until someone says who and where it goes." The next call reads it as a rule. | @MEM in the last call | Each turn hardens the wall; nothing ever softens it. |
| 5 | **The person has no inner life in the input.** Only six fixed numbers, a mood word and It's image. Nothing says he lost his job yesterday and is scared, how his day goes, what he thinks of the others, or whether he has been winning or losing lately. | @NPC, @LIFE work:0 (no trouble recorded) | Mark has every reason to grab a job offer, and the model does not know it. |
| 6 | **No limit on stalling.** Nothing ends a conversation that goes in circles, no concession after repeats, no rule against asking the same thing twice. | eight near-identical questions, ":P" on every line | The talk never resolves. Arcade play needs a result in a few exchanges. |
| 7 | **The player gets no signal.** No feedback says he is wavering, what he wants, or that this line is dead. | none | The player cannot learn, so it feels unfair. |
| 8 | **A misread claim.** The classifier turned It's talk into a belief that Mark himself is "evasive" (`@BEL adam>adam evasive via:it`). | @BEL, @THREAD in the call | Wrong state feeds the wall. |

Conclusion: no model would make this conversation winnable without the engine giving it a way to say yes, a plan, a reason, and a limit. Changing the model alone fixes nothing.

## 1a. Case 2: Robert, a talk that is not organic

Evidence: day 3, English. DeepSeek V4.1 Flash, recorded call `reply npc:robert`.

```
Robert 19:41 (day 0)  swapped the fan on my Radeon, finally quiet :D
Robert 18:15 (day 3)  downloading drivers on DSL takes forever
It     18:15          hey thats great
Robert 18:16          yeah, took me two hours. worth it tho. anyway what's up, need something?
It     18:17          i mean you started the convo first
```

| # | Cause | Evidence | Effect |
|---|---|---|---|
| 1 | **Canned openers dropped into a private chat.** Every third day the day close pushed a line from `AMBIENT` (`data-story.js`) as a message from a rotating person. The line is written like a status text, addressed to nobody, and has nothing to do with the person's state or with It. | `AMBIENT` robert, `state.day%3===0` | People "write" to It for no reason. It does not know how to answer. |
| 2 | **The model does not know who opened the talk or why.** The input has no opener, no reason and no intent. | no record in WCL | Robert asks "need something?", as if It had opened, and contradicts his own first message. |
| 3 | **@LAST has no dates.** 19:41 (day 0) and 18:15 (day 3) look like one evening, with the time running backwards. | `@LAST <robert 19:41`, then `@LAST <robert 18:15` | The model cannot see a three-day gap or a new talk. |
| 4 | **No life threads.** Robert's fan (day 0) and his drivers (day 3) belong to one story, his PC, but nothing in the engine keeps it. | empty `@MEM`, no @STATE | Every line is a one-off; the person has no ongoing life. |
| 5 | **A mismatch is not played.** "hey thats great" to "takes forever" is a misread. A person would tease ("great? it's been two hours lol"); the model smoothed it over. | the reply | The talk feels like the model, not like Robert. |
| 6 | **A trait tic used at the wrong moment.** "need something?" fits guarded Robert (Af 45) toward someone who writes out of the blue, not when he wrote first. | persona, missing opener | Suspicion without a reason. |

What fixes it:
1. **Openers from the person's agenda, not a rota.**
   - The engine decides that a person writes first (research.md 6.2), with a reason: bored, a win to share, a complaint, a question, a rumour, a need.
   - The text is voiced by the model from @STATE and the life thread, or by an authored line chosen for that reason.
   - The `AMBIENT` rota goes away; ambient lines become **status texts** instead (they already read like status texts).
2. **WCL records the talk's frame:**

   ```
   @OPEN robert by:robert d:3 18:15 why:share topic:pc_build want:company
   ```

   The prompt says: stay consistent with who opened and why; the opener's want ("company": wants to chat) shapes the tone.
3. **Day marks in @LAST** (`@LAST <robert d0 19:41 "..."`) and a `@GAP 3d` line when days pass. A new day starts a new talk frame.
4. **Life threads** per person: small ongoing stories that move day by day and feed statuses, openers and small talk.
   - Examples: Robert's PC build; Tomek's shifts; Kasia's exams; Marek's job search.
   - Each thread has a stage and a mood. The engine advances it; the model only mentions it. These are also stalking material.
5. **React to It's actual words.** A prompt rule: if It's line does not fit (a misread, a non sequitur, a contradiction), the person notices in character: teasing, puzzled or annoyed, by trait. It is free comedy and realism, and a signal to the player.
6. **The person's goal in this talk.** Every talk has the person's own want (company, venting, advice, a favour, a check on It), next to It's. Small talk is a valid exchange; it builds closeness and gives material.

## 2. What "arcade immersion" means here

- **A talk resolves in 3 to 6 exchanges:** a win, a partial win, a stall the person ends, or a loss (suspicion, block). Never an endless loop.
- **Every move does something you can feel:** a softer tone, a concession, a condition, a joke, a door closing.
- **The person is a person today:**
  - a mood of the day;
  - a worry;
  - wants;
  - opinions about the others;
  - a streak (lately lucky, or lately losing).
- **The way in is findable:** each person has one or two soft spots. The game hints at them, and the Aktówka, stalking and profile reveal them.
- **Not too hard.** A sensible pitch aimed at a real need mostly works. Cheap, vague or repeated pushing fails. The challenge is in the town, which compares notes and warns, more than in one chat.

## 3. Proposals

### 3.1 The plan drives the voice (core wave C2)

Every reply gets a `@PLAN` from the Overmind (rules now, the net later). The model voices the plan; it does not choose it.

```
@PLAN reaction:play_along openness:0.7 concede:part want:"one company name" reveal:none hint:job_need steps_left:3
```

| Field | Meaning |
|---|---|
| reaction | one of the 14 reactions (open, vague, deflect, ask_proof, play_along, boundary, ...) |
| openness | 0 to 1, how far the person goes this turn |
| concede | none, part or full: what the person gives now |
| want | the one condition the person names, once, in plain words |
| reveal | what the person may let slip (a topic id) |
| steps_left | how many more exchanges before the person ends the talk if nothing changes |

The prompt says: follow @PLAN; never ask the same thing twice; if `want` was already asked, either accept a reasonable answer or end the talk politely.

### 3.2 Outcomes the engine understands

New reply operations, validated by the engine like every other:

| Op | Meaning | Example |
|---|---|---|
| `GIVE adam notes part\|full` | hands something over (a file or note in the world) | Mark sends "some of my notes" |
| `AGREE adam <act>` | agrees to do something (meet, introduce, keep quiet, ask someone) | "ok, i'll ask Tomek" |
| `PROMISE adam <act> day:<n>` | a later commitment the engine checks | "send me the list friday" |
| `END adam <why>` | ends the talk (busy, annoyed, scared) | a stall becomes a result |

Each lands in the Aktówka as a new copy, and in the day summary.

### 3.3 A hidden persuasion pool per conversation

Resistance starts from the person's state, not just fixed parameters, and drops with moves the rules reward:
- aiming at a real need (Mark: work, money);
- proof, or a name;
- flattery for a proud person;
- patience after a no.

It rises with:
- vagueness;
- repeating the same push;
- contradictions with what the person already knows;
- pressure on a careful person.

When it falls below the threshold, `concede` goes up. When it rises past a limit, END. There is no meter on screen: the player reads it from the tone, the overlays and It's inner voice.

### 3.4 People with an inner life (into WCL)

A new record each call, built by the engine:

```
@STATE adam day_mood:anxious worry:"lost job yesterday" want:work,money streak:losing(3) pride:low
@REL adam>tomek warm  adam>marta wary  adam>robert respect
```

| Part | Source |
|---|---|
| day_mood | seeded per timeline and day, moved by events (a lost job, a fight, good news) |
| worry, want | needs (`world-vocabulary.md` NEEDS) and life domains: Mark out of work means a high need for work and money, so a job offer is his weak spot |
| streak | the person's recent wins and losses in the town (rejected, praised, warned, lucky): a losing streak makes people grab help; a winning one makes them proud |
| relations | the world graph plus beliefs: who he trusts, who he avoids; It can lean on those |

The persona file keeps the voice only. "Cares about his notes" stays, but as a value the plan weighs, not a wall the model enforces.

### 3.5 Memory without locks

The memory capsule records facts and progress ("It offered job contacts; named Microsoft; no proof yet"), never standing orders ("stays with me until..."). The engine, not the model, keeps suspicion and resistance as numbers, and they decay overnight. The prompt forbids conditions in MEM.

### 3.6 Talk hygiene

- Never ask the same thing twice in a row.
- At most one emoticon every two or three lines.
- Vary openings.
- Answer before asking.
- After the second repeat of the same push, the person moves: concedes a little, changes the subject, or ends the talk.

### 3.7 Feedback the player can read

**It's inner voice (EGO)** whispers short hints after a stall:
- "Chce nazwiska. Daj mu jedno."
- "On potrzebuje pracy. Uderz w to."
- "Tracisz go."

These are diegetic, not meters. On Easy they come early; on Hard, rarely.

**Overlays** mark beats, never over text:
- "WAHA SIĘ!" (wavering);
- "MA CIĘ!" (you got him);
- "BACKFIRE!".

**The profile and the Aktówka** show soft spots once It knows them ("szuka pracy", from a status or a talk).

**The day summary** says what was won or lost: "Marek prawie dał notatki. Chciał nazwiska."

### 3.8 Difficulty

A setting, Easy, Normal or Hard, that moves:
- the persuasion thresholds;
- `steps_left`;
- how often hints come;
- how fast the town compares notes.

Default: Normal, tuned so a pitch aimed at a real need with one concrete detail wins in about four exchanges.

### 3.9 The first talk is a designed win

Marek on day 0 is the onboarding conversation:
- he is desperate for work;
- he mentions the files himself;
- an offer of help with one concrete detail gets "part of the notes".

The first success teaches the loop (need, pitch, concession) before the hard people.

### 3.10 Fix the classifier

A CLAIM needs a subject other than the speaker's own target, unless It accuses them directly. It's frustration ("you just don't listen") is not a claim. The excluded list and the catalog stay.

### 3.11 A bench for persuasion

Extend `npm run llm:bench` with scripted conversations and expected outcome bands:
- "job pitch with a detail to Mark: concede by turn 4";
- "vague pressure to Ewa: END by turn 4";
- "flattery to proud Robert: open".

Each engine and model is then measured on the plan it is given, not on its own caution.

## 4. Order of work

| Priority | Item |
|---|---|
| P0 | @PLAN from the Overmind rules in every reply; prompt obeys it; GIVE, AGREE, END ops; no-repeat and steps_left |
| P0 | @STATE (day mood, worry, want, streak) and @REL in WCL; Mark's need for work |
| P0 | MEM without locks; suspicion and resistance as engine numbers |
| P1 | persuasion pool and difficulty setting; EGO hints; beat overlays |
| P1 | Mark's day-0 designed win; classifier fix |
| P1 | persuasion bench; compare DeepSeek, Claude CLI, Codex CLI, local on the same plans |
| P2 | PROMISE and later checks; soft spots in profile and Aktówka |

## 5. Owner decisions (2026-12-13)

1. **Normal is the default.**
2. **Hints:** tutorial cards first (the Marek arc), then EGO skill voices. See [research.md](research.md) 11 and 3.
3. **Hand-overs:** proposed as real files in Documents ([research.md](research.md) D2; to confirm).
4. **Stalled talks:** both. People end talks, brush It off while staying online, or gossip about It, and talks also cool. People interact among themselves ([research.md](research.md) 6).
