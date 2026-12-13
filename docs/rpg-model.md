# The RPG model: people, moves, contests and It's progression

State on 2026-12-13. Owner's brief:
- It must go through a **progression**: easier people first, then harder obstacles, a dynamic that builds.
- The **Overmind must be richer**: every utterance can be a con ("branie pod chuja"), an attempt to extract information, and so on, and must be analysed that way.
- **People need fuller faces:** who they are, what they are prone to; not everything comes from trust. Someone can trust the world in general but not It.
- "A whole matrix, the RPG model."

This document composes that brief with [dialogue-review.md](dialogue-review.md): talks must resolve, the plan drives the voice, arcade difficulty. It extends what exists:
- the six parameters and the five reaction types ([cast-generator.md](cast-generator.md));
- the 53 tactics and the default matrix ([tactics.md](tactics.md));
- needs, goals and reactions ([overmind-expansion.md](overmind-expansion.md));
- It's image ([it-image.md](it-image.md)).

## 1. Four layers of a person

| Layer | Changes | Contents | Who sees it |
|---|---|---|---|
| **Identity** | never (per timeline) | archetype, role, age, circles, standing, register (casual or proper), home and work ([town-map.md](town-map.md)) | the town; partly the profile |
| **Temperament** | slowly, over seasons | the trait matrix (section 2) | nobody directly; It infers it, sometimes wrongly |
| **State** | hourly, daily | mood of the day, needs, worry, streak, energy, suspicion of It, grudge, per-topic resistance, relations to everyone | nobody directly; tone, status texts, gossip |
| **Knowledge** | by events | beliefs with origin, via and evidence; what they think others believe | the engine; It's copy in the [Aktówka](briefcase.md) |

## 2. Temperament: the trait matrix

The six parameters stay (F Faith, T Trust, I Integrity, A Awareness, R Resilience, Af Affinity), but **trust splits** and seven traits are added. Each trait is 0 to 100, drawn by the archetype with the seed ([cast-generator.md](cast-generator.md)).

| Trait | Meaning | Low | High |
|---|---|---|---|
| **trust_world** (from T) | general trust in people and the world | expects tricks from everyone | takes people at their word |
| **trust_it** (state, from @IMG trust) | trust in It specifically | It must earn every step | It's word counts |
| **trust_institutions** | belief in rules, officials, companies | "they're all crooks" | "if the firm says so" |
| awareness (A) | notices gaps, contradictions, motives | misses tells | reads people |
| integrity (I) | keeps to own rules, does not lie or betray | bends for gain | will not cross lines |
| resilience (R) | absorbs pressure and bad news | shaken, avoidant | steady |
| affinity (Af) | warmth to others | cold | warm |
| faith (F) | believes in good outcomes, hope | cynic | hopeful |
| **vanity** | hunger for approval and status | indifferent to praise | melts at flattery |
| **greed** | self-interest, deals, money | generous | "what's in it for me" |
| **fear** | anxiety, risk aversion | bold | scared of trouble, gossip, losing a job |
| **curiosity** | appetite for gossip and news | uninterested | must know, passes it on |
| **loyalty** | stands by friends and groups | switches sides | will not betray their circle |
| **conformity** | follows what "everyone" thinks | contrarian | goes with the crowd |
| **discretion** | keeps secrets | leaks | a vault |

**Trust in the world and trust in It are separate.** Mark (trust_world 66) believes people in general, but trust_it starts from history and moves with every exchange. Ewa may trust institutions highly and It not at all. A con works on trust_world for strangers and on trust_it for friends.

## 3. Susceptibility: what each person is prone to

The heart of the matrix. Every move pulls one or more **levers**, the classic persuasion principles plus the darker ones a manipulator uses. Each lever has a susceptibility per person, computed from traits and state, never authored by hand.

| Lever | What It does | Susceptibility rises with | Falls with |
|---|---|---|---|
| **need** | offers what the person needs (work, money, belonging, status, safety) | an open need in **state** (Mark: work, money) | need met; greed low for money offers |
| **flattery** | praise, being special | vanity, low pride security | awareness, integrity |
| **reciprocity** | gives first, then asks | affinity, integrity (feels owed) | greed |
| **authority** | "I work as a sourcer", "the firm said" | trust_institutions, low awareness | awareness, past lies caught |
| **social proof** | "everyone says", "Marta thinks so too" | conformity, curiosity | contrarians, loyalty against the named |
| **scarcity / urgency** | "only today", "they're picking now" | fear, greed, low resilience | awareness, resilience |
| **liking** | closeness, shared jokes, mirroring | affinity, trust_it | awareness, grudge |
| **fear** | threats to status or job (social only) | fear, low resilience | resilience, integrity (may report) |
| **guilt** | "after all I did" | integrity, affinity | greed, low affinity |
| **curiosity bait** | "I know something about X" | curiosity | discretion, loyalty to X |
| **divide** | sets people against each other | low loyalty, grudges, standing rivalry | loyalty, awareness |
| **proof** | a capture, a name, a detail | awareness (wants it), and it satisfies them | none: proof always helps; forged proof risks exposure |

A move's power on a person is roughly

```
power = Σ over levers it pulls: lever_strength(move) × susceptibility(person, lever)
        + specificity(move) + need_fit(move, person)
        − suspicion_of_it − topic_resistance − inconsistency(move, It's past words)
```

**specificity** is how concrete the move is: a name, a place, a time, a number, a detail that fits the world. This is the variable that was missing with Mark. "Plenty of places" scores near zero; "Elektrobud is looking for a technician, I talked to the owner on Monday" scores high, and it is checkable, which is the risk.

## 4. The Overmind reads every utterance as a move

Every message from It is analysed on all axes at once, not just as one tactic label:

| Axis | Values | Example: "i'm a sourcer, i link people with jobs, show me your notes" |
|---|---|---|
| **intent** | learn, make believe, get an act, bond, damage, cover | get an act (hand over the notes), learn |
| **scheme** (multi-label) | the 53 tactics plus the con family below | pretext, bait, fishing |
| **levers** | section 3 | need, authority |
| **truth** | true, lie, half-truth, unverifiable | lie (It is not a sourcer) |
| **target** | addressee, a third person, a group | addressee |
| **specificity** | 0 to 1 | low (no company, no person) |
| **pressure** | 0 to 1 | rising ("you just don't listen") |
| **consistency** | consistent with It's past words to this person and to others | the job story is new; Mark can compare it with others later |
| **fit** | does it hit a need or a soft spot of this person | high (Mark is out of work) |

**The con family.** These are new named schemes on top of the tactic list, recognised as sequences across several messages, not single lines.

| Scheme | Shape | Polish name |
|---|---|---|
| `pretext` | a false role or reason ("I'm a recruiter") | podszywanie się, legenda |
| `bait` | promise something wanted, ask for something now | branie pod chuja, na lep |
| `foot_in_door` | a small ask, then a bigger one | stopa w drzwiach |
| `elicitation` | get information without asking for it (fishing, false confidence, sharing to get) | wyciąganie informacji |
| `phishing_files` | get documents or access under a pretext | wyłudzenie |
| `long_con` | trust built over days, then cashed in | długa gra |
| `sting` | provoke a reaction, then capture it | prowokacja |

The Overmind keeps a **scheme tracker** per conversation and per person: it knows It has been running a `bait` with a `pretext` on Mark for three messages. The person's awareness decides whether they notice the scheme as a whole. A noticed scheme is worse than a noticed single lie.

## 5. The contest: one exchange, one result

Each exchange resolves like an RPG check, but it is hidden and shown only through tone:

1. **Read the move** (section 4).
2. **Compute power** (section 3).
3. **Update the persuasion pool** of this conversation.
4. **The plan** ([dialogue-review.md](dialogue-review.md) 3.1) picks the reaction from the default matrix ([tactics.md](tactics.md)), shifted by power. It sets openness, concede (none, part, full), want (the one condition), reveal, and steps_left.
5. **The model voices the plan** and outputs the result ops: SAY plus GIVE, AGREE, END or PROMISE.
6. **Consequences:**
   - trust_it, suspicion and grudge move;
   - beliefs are created;
   - the scheme tracker advances;
   - the town may compare notes later ([town-simulation.md](town-simulation.md)).

**Arcade tuning (Normal):**
- a move with a fitting lever and one concrete detail wins a partial concession by the second or third try;
- a vague move never wins, but costs little;
- a pushy repeat costs a lot;
- **critical moments:** a perfect fit (need plus specificity plus liking) jumps straight to a full concession, with "MA CIĘ!";
- a caught lie on a perceptive person jumps to "skąd ty to wiesz?" or END, with "BACKFIRE!".

## 6. People's state: why today is not yesterday

| State | Range | Moves with | Effect |
|---|---|---|---|
| **day mood** | anxious, down, calm, good, euphoric, irritated | seed per day, events, sleep, work shifts | shifts every lever (good mood: liking up; irritated: pressure backfires) |
| **needs** | work, money, belonging, status, safety, love; 0 to 1 each | life domains, events | the need lever |
| **worry** | one sentence | the most pressing need or event | said in the prompt, so the model can voice it |
| **streak** | wins and losses lately (−3 to +3) | town events: praised, rejected, warned, lucky, lost a job | losing: grabs help, lower pride; winning: proud, harder to flatter, easier to divide |
| **energy** | tired to fresh | hour, shifts (Jacek at night) | tired people end talks sooner, more irritable |
| **suspicion_it, grudge** | 0 to 10 | It's caught lies, warnings | lower power, sooner END |
| **topic resistance** | per topic 0 to 1 | repeated asks (habituation) | lower power on that topic |
| **relations** | per other person: affinity, trust, respect, fear, rivalry | town events, gossip, It's divides | social proof, divide and loyalty levers ("Tomek says so" works if Mark trusts Tomek) |

All of this goes to the model as `@STATE` and `@REL` ([dialogue-review.md](dialogue-review.md) 3.4) and to the net as features.

## 7. It's progression

### 7.1 Skills grow by use

It has skills, each 0 to 5, raised by successful use and stalled by failures:

| Skill | Raised by | Gives |
|---|---|---|
| **Gadane** (charm) | liking and flattery that land | stronger liking and flattery; first impressions better |
| **Legenda** (lies) | lies not caught | lies harder to notice; more convincing pretexts; forged captures from level 3 |
| **Czytanie ludzi** (reading) | correct guesses, stalking | hints about levers and needs appear (Aktówka, EGO voice) |
| **Sieć** (network) | contacts won, informants | more people reply; informants report more |
| **Cierpliwość** (patience) | long cons that pay | schemes over days lose less when interrupted |

There are no numbers in normal play. A skill shows as a new EGO line ("Teraz widzę, czego chcą ludzie"), new hints, and new options in the Aktówka. The Pip-Boy (dev) shows the numbers.

### 7.2 People have difficulty

Difficulty comes from the trait matrix: awareness, integrity, loyalty and discretion against It's levers, and the person's standing.

| Tier | Who (test cast) | Why |
|---|---|---|
| **Easy** | Marek (day 0: out of work, needs help), Ania | open needs, trusting, warm |
| **Medium** | Piotr, Tomek, Jacek | avoidant or guarded, one strong lever |
| **Hard** | Robert, Kasia | guarded, high integrity, want proof |
| **Boss** | Ewa, Marta | perceptive, high standing, warn others, run the club |

### 7.3 The season builds

- **Chapter rhythm:**
  - first weeks: easy people and simple schemes;
  - middle: medium people, schemes that span days, the town starts comparing notes;
  - end: the bosses and their circles, an open defence (warnings, verification).
- **Visibility tax:** every win raises It's visibility. The more people It controls, the more the town looks. Harder obstacles come from It's own success, not from an artificial level.
- **The director paces it** ([director.md](director.md)). If It loses too much, it opens an opportunity: someone in need, a quarrel to exploit. If It wins too easily, it brings in resistance: a rival, a careful newcomer, a person who checks. This is rubber-banding, inside the fiction.
- **It's ego** grows with wins. It's picture becomes more optimistic (it-image 15–30% bias) and its hints overconfident. The fall is in the reckoning.

## 8. Mark, again, under this model

Day 0:
- **Mark's state:** needs work 0.9 and money 0.7; mood anxious; streak −2 (lost his job); trust_world 66; trust_it 62; vanity 40; greed 45; fear 60; awareness 63; integrity 79.

It's moves:
- **"i might have an idea how to help, show me the notes"**
  - levers: need (0.9 × fit), reciprocity weak; specificity 0.1;
  - power: moderate;
  - plan: `ask_proof`, want "what's the idea?", concede none, steps_left 4.
- **"i'm a sourcer, i link people with jobs"**
  - adds authority (trust_institutions mid);
  - the pretext is recognised; specificity still low.
  - plan: `play_along`, want "one company name", concede none.
- **"Elektrobud needs a technician, I spoke to the owner on Monday"**
  - specificity 0.8, need fit 0.9, authority;
  - power high; crosses the threshold.
  - plan: `open`, concede part.
  - Mark: "serio? ok, wysle ci czesc notatek, reszta jak cos ruszy :P" → `GIVE adam notes part`. "MA CIĘ!"
- **Risk later:** Mark may call Elektrobud or ask Halina. The lie can be caught, and the Aktówka copy "Elektrobud szuka technika" turns "Wymaga aktualizacji".

**Without the detail,** "even microsoft is in the list" is a lie with zero fit to Wierzbin. Plan: `deflect`, then END after steps_left. Mark says "dobra, musze leciec, odezwe sie" instead of a ninth question, and It's EGO says "Chciał konkretu. Jednego."

## 9. What changes where

| Area | Change |
|---|---|
| [cast-generator.md](cast-generator.md), `cast.js` | the seven new traits and trust_world / trust_institutions per archetype; the nine get authored values |
| [world-vocabulary.md](world-vocabulary.md), `vocab.js` | LEVERS, SCHEMES (con family), traits, state fields |
| [tactics.md](tactics.md) | each tactic lists the levers it pulls |
| `features.js`, the net | features for traits, levers, scheme tracker, state, specificity; retrain |
| `rules.js` | power, pool, concede, steps_left; scheme noticing |
| WCL ([wcl.md](wcl.md)) | `@PLAN`, `@STATE`, `@REL`; ops GIVE, AGREE, END, PROMISE |
| the game | the plan drives the reply (wave C2); It's skills; difficulty setting; EGO hints |
| the bench | persuasion scenarios with expected outcomes |

## 10. Owner decisions (2026-12-13)

1. **Traits: fluid and organic.** Chance decides sometimes, but it is hidden: no dice, no checks, no numbers on screen. All traits exist in the model. A start set drives play first (see [research.md](research.md) 9).
2. **It's skills: yes,** shown through hints and EGO voices, numbers only in the Pip-Boy. There are more of them: three sociopath branches, Mask, Charm and Cold ([research.md](research.md) 3).
3. **No difficulty tiers.** Section 7.2 is only an expectation of how the test cast behaves. Difficulty is emergent and is read from the talk itself ([research.md](research.md) 5).
4. **Specificity serves the real goal:** destroying others' reputations and feeding on the falls to raise It as a prophet ([research.md](research.md) 2).
5. **Default difficulty is Normal.** Stalled talks sometimes end (a brush-off, going online elsewhere, gossip about It) and sometimes just cool.
