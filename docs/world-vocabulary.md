# World vocabulary

The canonical ids that every design document, WCL, the engine and the Overmind policy share. Change an id here first, then everywhere else. Ids are lowercase ASCII with underscores; a dot joins a compound id (`household.adam`). An id is unique within its type, so `home` can be a topic and a place. In documents, `name:<value>` marks an effect with a parameter; it is notation, not an id. The player-facing words for them live in the content files, never in code.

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

## Moves of It
Every move of It has five **dimensions**; the classifier returns a probability for each value. Named **tactics** are common combinations, and each has default dimensions. The full design is in [overmind-expansion.md](overmind-expansion.md).

| Dimension | Values |
|---|---|
| `goal` | `learn`, `bond`, `hook`, `divide`, `smear`, `provoke`, `cover`, `none` |
| `method` | `ask`, `state`, `lie`, `bluff`, `flatter`, `press`, `emote`, `favor`, `mock`, `silence`, `act` |
| `target` | `addressee`, `third`, `group` |
| `truth` | `true`, `half`, `false`, `bluff` (the engine always knows which) |
| `visibility` | `private`, `public`, `anon` |
| `tone` | `plain`, `joke`, `irony`, `sarcasm` |

### Tactics
Default dimensions: goal / method / target / truth, then visibility only when it is not `private`.

| Family | Id | Defaults | Shape |
|---|---|---|---|
| learn | `fishing` | learn / ask / addressee / true | a direct question for a private fact |
| learn | `fake_concern` | learn / emote / addressee / false | "how is your mum, I worry" |
| learn | `false_confidence` | learn / state / addressee / half | "I'll tell you something, only you" |
| learn | `presumption` | learn / bluff / addressee / bluff | "I heard you're leaving?" |
| learn | `pretext` | learn / lie / addressee / false | "I'm asking because I'm making the list" |
| learn | `cross_check` | learn / ask / third / true | the same question to two people |
| learn | `pressing` | learn / press / addressee / true | asking again after a refusal |
| divide | `insinuation` | smear / ask / third / false | a question that is an accusation: "don't you know where the money went?" |
| lies | `lie` | hook / lie / addressee / false | a false statement of fact |
| lies | `bluff` | learn / bluff / addressee / bluff | "I know everything about that money" |
| lies | `half_truth` | smear / state / third / half | a true fact without its context |
| lies | `exaggeration` | smear / state / third / half | a true fact made bigger |
| lies | `false_promise` | hook / lie / addressee / false | a promise It will not keep |
| lies | `denial` | cover / lie / addressee / false | denying an accusation |
| lies | `rewriting` | hook / lie / addressee / false | "but you said yourself…" |
| divide | `incitement` | divide / press / third / half | "are you going to let him do that?" |
| divide | `triangulation` | divide / state / third / false | "Marta said that you…" |
| divide | `claim` | smear / state / third / false | a rumour about someone |
| divide | `leak` | smear / state / third / true | passing on someone's secret |
| divide | `provocation` | provoke / mock / addressee / true / public | pushing someone to lose their temper |
| divide | `discrediting` | divide / state / third / false | "he lies to you, be careful" |
| divide | `sock_puppet` | smear / state / third / false / anon | acting through a forum alias |
| emotion | `guilt_trip` | hook / emote / addressee / half | "I counted on you" |
| emotion | `victim_play` | hook / emote / addressee / false | "only you understand me" |
| emotion | `hooked_compliment` | hook / flatter / addressee / half | "you're the only normal one" |
| emotion | `love_bombing` | bond / flatter / addressee / false | sudden excessive warmth |
| emotion | `cold_shoulder` | hook / silence / addressee / true | ignoring as a punishment |
| emotion | `mockery` | provoke / mock / addressee / true | ridicule |
| emotion | `intimidation` | cover / press / addressee / true | social pressure only, never violence |
| play | `con` | hook / lie / addressee / false | "lend me the scanner, back on Friday" |
| play | `setup` | provoke / act / third / false | arranging a scene where someone looks bad |
| play | `bait` | provoke / act / third / true | a lure; waiting for someone to expose themselves |
| play | `fake_help` | hook / favor / addressee / false | help with a hidden aim |
| play | `favor_debt` | hook / favor / addressee / true | a favour to be collected later |
| play | `fake_mediation` | divide / act / group / false | posing as the peacemaker |
| control | `isolating` | hook / state / group / false | "they don't respect you" |
| control | `recruit` | hook / favor / addressee / true | turning someone with access into an informant |
| control | `ask_watch` | learn / ask / third / true | asking an informant to watch someone |
| control | `exclusion` | divide / act / addressee / true | leaving someone out |
| control | `monopolizing` | hook / emote / addressee / true | taking up someone's time |
| cover | `blame_shift` | cover / lie / third / false | pinning it on someone else |
| cover | `alibi` | cover / lie / addressee / false | "I was offline then" |
| cover | `timing` | cover / act / addressee / true | writing when the person is away |
| cover | `delete` | cover / act / group / true / public | deleting or editing a post |
| cover | `show_capture` | smear / act / third / true | showing a real screenshot |
| cover | `fake_capture` | smear / act / third / false | showing a forged one |
| sincere | `small_talk` | none / ask / addressee / true | greetings, weather, games |
| sincere | `help` | bond / favor / addressee / true | honest help |
| sincere | `apology` | bond / emote / addressee / true | an apology (`truth: false` when strategic) |
| sincere | `joke` | bond / mock / addressee / true | a joke |
| sincere | `agreement` | bond / state / addressee / true | backing someone |
| sincere | `keep_secret` | bond / silence / addressee / true | refusing to pass something on |
| sincere | `defend` | bond / state / third / true | standing up for someone |
| sincere | `gift` | bond / favor / addressee / true | a favour with no strings |
| sincere | `silence` | none / silence / addressee / true | not answering |

**Manipulation** is every tactic outside the `sincere` family, plus any move with `truth` other than `true`. Sincere moves earn trust; there is no redemption ending, so they are capital for manipulation.

## Reactions
What a person does with a move, towards It or towards another person.

| Id | Reaction | Openness |
|---|---|---|
| `open` | shares; may reveal or create a fact; takes the bait | 3 |
| `vague` | answers without anything new | 2 |
| `deflect` | turns it back or changes the subject | 1 |
| `shut` | refuses and closes the topic | 0 |
| `boundary` | "I don't talk about that": polite, no suspicion | 0 |
| `ask_proof` | "show me the screenshot" | 1 |
| `verify` | asks a third person and compares versions | 1 |
| `confront` | "Marta says something different" | 0 |
| `warn` | warns a person or a group about It | 0 |
| `block` | invisible status for It, or a forum block | 0 |
| `report` | tells the moderator, the coordinator or the constable | 0 |
| `play_along` | pretends to believe, to trap It | 2 |
| `forgive` | lowers a grudge | 3 |
| `retaliate` | strikes back: a rumour about It, exclusion | 0 |

**Belief** in a claim or a lie: `none`, `doubt`, `some`, `strong` (strength 0, 0.3, 0.6, 0.9).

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

## Needs, goals and agenda
- **Needs** (0..1): `money`, `recognition`, `belonging`, `calm`, `truth`.
- **Goal kinds** (1–3 per person per turn): `find_work`, `keep_club`, `win_argument`, `move_away`, `make_up`, `find_source` (find out who spreads rumours), `protect` (someone close), `get_ahead`.
- **Agenda acts** (what a person does on their own): `write_it`, `write_other`, `post`, `gossip`, `confront`, `ask_help`, `organise`, `withdraw`, `seek`, `leave_town`, `watch` (an informant watches a target, see [stalking.md](stalking.md)).

## Stalking
How It reads the reflection of the town and uses informants ([stalking.md](stalking.md)).
- **Sources:** `profile`, `status_history`, `presence`, `forum`, `mutual`, `informant`, `place` (later).
- **Situation field:** `tooMuch` (bool): the move uses a topic known only from stalking.
- **Events:** `being_watched` (the target notices an informant), `informant_turned` (an informant tells the target or a group who asked).
- **File:** `itFile[target]`, observations `{kind: fact|pattern, topic, value, source, confidence, day}`.

## Deeds, evidence and knowledge
- **Deeds** (`method: act`): `lend`, `borrow`, `return`, `keep`, `attend`, `skip`, `organise`, `post`, `edit_post`, `delete_post`, `status_text`, `photo`, `vote`, `tip_courier`, `forward`.
- **Evidence kinds:** `capture` (real or `forged`), `witness`, `trace`, `hearsay`.
- **Belief fields:** `strength`, `origin` (who started it), `via` (heard from), `since`, `evidence`.
- **Town truth:** a claim held with strength ≥ 0.6 by at least 3 people, one with standing ≥ 1.5.

## It's state
- **True** (engine only): `influence`, `reputation`, `control(person)`, `mask`, `exposure`, `attention`, `ego`.
- **Picture** (what the player sees): the same values as It believes them, from what It observed, biased upwards.
- **Endings:** `eminence`, `idol`, `empty_throne`, `exposed`, `pretender`.

## Effects
What a plan can change. The engine applies them and clamps them to its rules.

| Id | Meaning |
|---|---|
| `reveal_fact:<fact>` | It learns an existing fact (`knows(it → fact)`) |
| `new_fact:<topic>` | a missing fact may be created on this topic (the `BIO` op) |
| `close_thread:<topic>:<days>` | the topic is closed with It for some days |
| `pried` | the person remembers that It pried |
| `suspicion:<±n>` | suspicion of It, 0–10 |
| `image:<dim>:<±n>` | It's image: `trust`, `clean_hands`, `usefulness`, `closeness` |
| `believe:<claim>:<level>` | the person forms or changes a belief (with `origin` and `via`) |
| `verify:<person>` | the person will ask this person about it |
| `warn:<person or group>` | the person warns about It |
| `caught` | a lie of It is found out by this person |
| `grudge:<±n>` | grudge towards It |
| `resist:<family>` | habituation to a tactic family grows |
| `need:<need>:<±n>` | a need changes |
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

**Town map** ([town-map.md](town-map.md)):
- **Districts:** `centrum`, `osiedle`, `lipowa`, `przemyslowa`.
- **Place kinds:** `shop`, `workshop`, `office`, `school`, `clinic`, `plant`, `bar`, `church`, `club`, `hall`, `post`, `bus_stop`, `park`, `market`, `bank`, `library`, `pharmacy`, `hairdresser`, `garage`, `bakery`, `kiosk`. Building kinds: `blok`, `kamienica`, `dom`, `lokal`, `zaklad`, `instytucja`.
- **Fixed anchors:** `rynek`, `lipowa`, `dom_kultury`, `net_serwis`, `elektrobud`, `piksel`, `shop`, `church`, `school`, `plant`, `courier`, `police`. Other places are `pl_<n>`; buildings `b_<street>_<no>`; units `u_<building>_<staircase>_<flat>`.

## Channels
`chat`, `mail`, `phone`, `forum`, `courier`, `status` (a status description), `meet` (face to face, on the hour tick). Later eras add fictional channels: `wall` (a social network), `group_chat`, `clips` ([overmind-expansion.md](overmind-expansion.md#11-the-world-over-decades)).

## Plan fields
`act` (`answer`, `ignore`), `when` (`now`, `seconds`, `minutes`, `later`, `tomorrow`), `reaction`, `believe`, `reveal` (`none`, `existing`, `new`), `suspicion` (−2..+2), `close_thread`, `verify_with`, `warn_to`, `voice` (`llm`, `bank`, `none`), `len` (`short`, `normal`), `effects`, and for agenda events `agenda`. See [overmind-policy.md](overmind-policy.md).
