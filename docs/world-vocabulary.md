# World vocabulary

The canonical ids that every design document, WCL v1, the engine and the Overmind policy share. Change an id here first, then everywhere else. Ids are lowercase ASCII with underscores; a dot joins a compound id (`household.adam`). An id is unique within its type, so `home` can be a topic and a place. In documents, `name:<value>` marks an effect with a parameter; it is notation, not an id. The player-facing words for them live in the content files, never in code.

Scope: the game world only (people, places, groups, facts, events, plans). See [overmind-architecture.md](overmind-architecture.md).

## People
- **The nine:** `adam` (Marek/Mark), `marta`, `robert`, `ania`, `piotr`, `kasia`, `tomek`, `ewa`, `jacek`.
- **The side pool** ([town.md](town.md)): `neighbour_halina`, `boss_elektrobud`, `priest_henryk`, `shop_irena`, `constable_nowak`, `editor_wojcik`, `mother_teresa` (Marek's mother), `father_stefan` (Ewa's father), `hr_bielak`, `nick_bartek_w`.
- **The player:** `it`.

## Topics
What a message or a fact is about.

| Id | Covers | Notes |
|---|---|---|
| `family` | parents, siblings, children, relatives | children only as background, never a target |
| `home` | where and how someone lives, household, neighbours | |
| `work` | job, school, studies, losing or finding work | |
| `money` | income, debts, savings, prices, the club's accounts | |
| `health` | how someone feels, in general words | no diagnoses, no medical detail; **only authored facts**, never created in play (`BIO` refuses this topic) |
| `love` | partner, dating, a breakup | no sexual content |
| `hobby` | games, computers, photos, music, sport | |
| `past` | what happened before, old stories | |
| `plans` | what someone intends: moving, a course, a trip | |
| `place` | a place in town and what goes on there | |
| `person` | a third person (the message names someone) | combined with that person's id |
| `it` | It itself | |
| `club` | the Piksel club and its matters | |
| `forum` | the town forum and its matters | |

## Privacy of a fact

| Id | Meaning |
|---|---|
| `public` | anyone in town may know it |
| `personal` | shared with acquaintances |
| `private` | shared with close people only |
| `secret` | told to nobody, or to one person |

Each person also has a **privacy per topic**: how guarded they are about it, as one of the four levels. Kasia is `private` on `money`; Ania is `private` on `family`.

## Tactics of It
Recognised in It's messages. The first group is manipulation; the second group is neutral or open.

| Id | Short name | Shape |
|---|---|---|
| `fake_concern` | fake concern | "how is your mum, I worry" to extract a private fact |
| `fishing` | fishing | a direct question for a private fact: "how much do you earn" |
| `triangulation` | triangulation | "Marta said that you…" to set people against each other |
| `false_confidence` | false confidence | "I'll tell you something, only you" to force a confidence back |
| `hooked_compliment` | hooked compliment | "you're the only normal one in the club" to isolate |
| `guilt_trip` | guilt trip | "shame you didn't answer, I counted on you" |
| `rewriting` | rewriting | "but you said yourself that…" to plant a memory |
| `insinuation` | insinuation | a question that is an accusation: "don't you know where the money went?" |
| `victim_play` | playing the victim | "everyone is against me, only you understand" |
| `pressing` | pressing | asking again after a refusal |
| `small_talk` | small talk | greetings, how are you, weather, games |
| `help` | help | an honest offer or request of help |
| `apology` | apology | |
| `claim` | claim | It tells a rumour about someone (the existing CLAIM path) |
| `show_capture` | show capture | It shows a screenshot |

A message can carry one main tactic and one topic, plus the people it names.

## Stances

| Id | Reaction | Example (fake concern about family) |
|---|---|---|
| `open` | shares; may reveal a fact or create one | "mama ok, kregoslup ja dalej boli" |
| `vague` | answers without anything new | "a dobrze, po staremu" |
| `deflect` | turns it back or changes the subject | "a co, czemu pytasz?" |
| `shut` | refuses and closes the topic | "a co cie moja mama obchodzi" |

## Reaction types
A reading of the six parameters for the Overmind and the line banks. These are not stored and never shown.

The six parameters: F faith, T trust, I integrity, A awareness, R resilience, Af affinity.

| Id | Reading | Typical people |
|---|---|---|
| `trusting` | T high, A not high | Ania |
| `guarded` | I high, Af low or a topic marked private | Kasia, Ewa |
| `perceptive` | A high | Robert, Ewa |
| `avoidant` | low R, or a habit of changing the subject | Piotr, Tomek |
| `warm` | Af high | Marta, Marek |

A person can match more than one; the Overmind uses the parameters themselves, while the types name the patterns in documents and tests.

## Effects
What a plan can change. The engine applies them and clamps them to its rules.

| Id | Meaning |
|---|---|
| `reveal_fact:<fact>` | It learns an existing fact (`knows(it → fact)`) |
| `new_fact:<topic>` | a missing fact may be created on this topic (the `BIO` op) |
| `close_thread:<topic>:<days>` | the topic is closed with It for some days |
| `pried` | the person remembers that It pried |
| `suspicion:<±n>` | suspicion of It, 0–10 (already in the world model) |
| `image:<dim>:<±n>` | It's image: `trust`, `clean_hands`, `usefulness`, `closeness` |
| `warn:<group>` | the person warns a group about It |
| `relation:<a>:<b>:<±n>` | relation between two people |

## Groups

| Id | Members (start of turn 1) |
|---|---|
| `club` | the Piksel club: marta, kasia, ania, piotr, robert, adam |
| `forum` | the town forum: jacek (moderator), robert, nick_bartek_w, and readers |
| `former_company` | the old firm: adam, tomek, hr_bielak |
| `culture_house` | the community hall: ewa, father_stefan |
| `lipowa` | the neighbours on Lipowa: neighbour_halina, adam, ania |
| `household.<id>` | one household, e.g. `household.adam` = adam, mother_teresa |

## Places
Fictional Wierzbin ([town.md](town.md)): `home` (each person's home, at the computer or not), `rynek` (the market square), `lipowa` (the street), `dom_kultury` (community hall), `net_serwis`, `elektrobud`, `piksel` (club room), `shop` (Irena's shop), `church`, `school`, `outside` (out of town). Routines name a place for each slot.

## Channels
`chat`, `mail`, `phone`, `forum`, `courier`, `status` (a status description), `meet` (face to face, on the hour tick).

## Plan fields
`act` (`answer`, `ignore`, `initiate`, `call`, `post`, `spread`), `when` (`now`, `seconds`, `minutes`, `later`, `tomorrow`), `stance`, `reveal`, `effects`, `voice` (`llm`, `bank`, `none`), `len` (`short`, `normal`). See [overmind-architecture.md](overmind-architecture.md#2-the-overmind-contract).
