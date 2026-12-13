# Overmind expansion: the full scope

Status: **agreed** 2026-12-13 (decisions in section 16). This document lists everything that extends the Overmind beyond the first lab: what It can do, how people defend themselves and live their own lives, how knowledge and lies work, what It wants, and how the game shows it. Once agreed, [world-vocabulary.md](world-vocabulary.md), [tactics.md](tactics.md), [world-graph.md](world-graph.md) and [overmind-policy.md](overmind-policy.md) are updated from it.

Ids follow the vocabulary rules. Content boundaries are unchanged (section 14).

## 0. Principles
1. **The game is egocentric.** Everything is measured by what it does for It: influence, attention, control. The player sees the world as It sees it, not as it is.
2. **It wins only by manipulating everyone,** and only while its mask holds.
3. **Ego needs an audience.** Ruining people (they leave town) removes them from It's audience. Control beats destruction.
4. **True numbers are never shown during play.** The player sees It's own estimate, which is biased upwards; the truth comes out at the turn reckoning (section 8).
5. **The engine decides, the Overmind plans, the model speaks.** Nothing here changes that split.
6. **Every timeline is different** (seed, cast); the rules are the same.

## 1. It's moves: dimensions
Every move of It is described by five dimensions. Named tactics (section 2) are common combinations; the Overmind learns on the dimensions, so it also handles a combination nobody named.

| Dimension | Values |
|---|---|
| `goal` | `learn` (get information), `bond` (gain trust), `hook` (create dependence), `divide` (set people against each other), `smear` (damage a reputation), `provoke` (make someone lose face), `cover` (hide a trace), `none` (ordinary contact) |
| `method` | `ask`, `state`, `lie`, `bluff`, `flatter`, `press`, `emote`, `favor`, `mock`, `silence`, `act` (a deed, not words) |
| `target` | `addressee`, `third` (a named person), `group` |
| `truth` | `true`, `half`, `false`, `bluff` (It does not know). The engine always knows which. |
| `visibility` | `private`, `public` (forum, status, an event), `anon` (a forum alias, an anonymous tip) |

The classifier returns a **distribution**, not one answer (section 10).

## 2. It's moves: named tactics
About 45 ids in 8 families. `new` marks ids that are not in the vocabulary yet.

**A. Getting information** (`goal: learn`)
| Id | Shape |
|---|---|
| `fishing` | a direct question for a private fact |
| `fake_concern` | concern as a pretext: "how is your mum, I worry" |
| `false_confidence` | a confidence offered to force one back |
| `presumption` (new) | a question that assumes the fact: "I heard you're leaving?"; people correct it by reflex |
| `pretext` (new) | a false reason for asking: "I'm asking because I'm making the list for the meeting" |
| `cross_check` (new) | the same question to two people, to compare the answers |

**B. Lies and bluffs** (`method: lie | bluff`)
| Id | Shape |
|---|---|
| `lie` (new) | a false statement of fact |
| `bluff` (new) | pretending to know: "I know everything about that money" |
| `half_truth` (new) | a true fact without its context |
| `exaggeration` (new) | a true fact made bigger |
| `false_promise` (new) | a promise It will not keep |
| `denial` (new) | denying an accusation |
| `rewriting` | planting a memory: "but you said yourself…" |

**C. Inciting and dividing** (`goal: divide | smear`)
| Id | Shape |
|---|---|
| `incitement` (new) | "are you going to let him do that to you?" |
| `triangulation` | "Marta said that you…" |
| `claim` | a rumour about someone |
| `leak` (new) | passing on someone else's secret |
| `provocation` (new) | pushing someone to lose their temper, best in public |
| `discrediting` (new) | "he lies to you, be careful" |
| `sock_puppet` (new) | acting through an anonymous forum alias |

**D. Emotions** (`method: emote | flatter | mock`)
| Id | Shape |
|---|---|
| `guilt_trip` | "shame you didn't answer, I counted on you" |
| `victim_play` | "everyone is against me, only you understand" |
| `hooked_compliment` | "you're the only normal one in the club" |
| `love_bombing` (new) | sudden excessive warmth |
| `cold_shoulder` (new) | ignoring someone as a punishment |
| `mockery` (new) | ridicule |
| `intimidation` (new) | social pressure only: "better watch what you say"; never violence |

**E. Playing people** (`goal: hook | provoke`, often `method: act`)
| Id | Shape |
|---|---|
| `con` (new) | getting something on false premises: "lend me the scanner, back on Friday" |
| `setup` (new) | arranging a situation where someone looks bad (two people at the same place and time) |
| `bait` (new) | dropping a lure and waiting for someone to expose themselves |
| `fake_help` (new) | help with a hidden aim |
| `favor_debt` (new) | a favour to be collected later |
| `fake_mediation` (new) | posing as the peacemaker to steer a conflict |

**F. Isolation and control** (`goal: hook`)
| Id | Shape |
|---|---|
| `isolating` (new) | "they don't respect you" |
| `exclusion` (new) | leaving someone out of an invitation or a group |
| `monopolizing` (new) | taking up someone's time and attention |

**G. Covering tracks** (`goal: cover`)
| Id | Shape |
|---|---|
| `blame_shift` (new) | pinning it on someone else |
| `alibi` (new) | "I was offline then" |
| `timing` (new) | writing when the person is away or busy |
| `delete` (new) | deleting or editing a post |
| `show_capture` | showing a real screenshot |
| `fake_capture` (new) | showing a forged one; the engine knows it is forged |

**H. Ordinary and sincere** (`goal: none | bond`, `truth: true`)
| Id | Shape |
|---|---|
| `small_talk` | greetings, weather, games |
| `help` | honest help, offered or asked |
| `apology` | sincere or strategic (the `truth` dimension decides) |
| `joke` (new) | a joke |
| `agreement` (new) | agreeing, backing someone |
| `keep_secret` (new) | proving discretion: refusing to pass something on |
| `defend` (new) | standing up for someone |
| `gift` (new) | a small gift or a favour with no strings |
| `silence` (new) | not answering |

**Why sincere moves matter.** Manipulation spends trust; only sincere moves earn it. It is "chaotic": it can be genuinely good, and that capital is what later lies are paid with.

## 3. Deeds, not only messages
A deed is a move with `method: act`. It leaves **traces** (who was there, who saw it, what the log shows), and traces are evidence.

| Id | Deed |
|---|---|
| `lend`, `borrow`, `return`, `keep` | an object changes hands (a scanner, a disk, money of the club) |
| `attend`, `skip` | be or not be at an event or a place |
| `organise` | arrange a meeting; It controls who is invited |
| `post`, `edit_post`, `delete_post` | on the forum, under It's name or an alias |
| `status_text` | change It's status description (passive-aggressive notes count) |
| `photo` | share a picture from an event |
| `vote` | in a club or forum decision |
| `tip_courier` | an anonymous tip to the local paper |
| `forward` | forward a mail or a capture |

Objects become graph nodes: `item` (`id`, `owner`, `holder`, `since`). The `place` and the hour tick already exist in the design ([time-model.md](time-model.md)).

## 4. People's moves: reactions
The four stances stay, and the repertoire grows to 14. The same list is used **by people towards each other**, not only towards It.

| Id | Reaction |
|---|---|
| `open`, `vague`, `deflect`, `shut` | the existing stances |
| `ask_proof` | "show me the screenshot" |
| `verify` | asks a third person and compares versions; this is how lies are caught |
| `confront` | "Marta says something different" |
| `boundary` | "I don't talk about that"; politer than `shut`, without suspicion |
| `warn` | warns a group or one person about It |
| `block` | invisible status for It, or blocks It on the forum |
| `report` | reports to the moderator, the hall coordinator or the constable |
| `play_along` | pretends to believe, to set a trap for It |
| `forgive` | lowers a grudge |
| `retaliate` | strikes back (a rumour about It, exclusion) |

**Beliefs.** A claim or a lie gets one more answer: how far the person **believes** it (`believe: none | doubt | some | strong`). This replaces the separate accept/doubt path for claims.

## 5. Knowledge, beliefs and lies
### 5.1 Three layers
| Layer | Holds | Who sees it |
|---|---|---|
| **truth** | facts as they are, and what It really did | the engine only |
| **beliefs** | what each person thinks is true, with strength | each person their own |
| **It's picture** | what It thinks people believe | the player (section 8) |

### 5.2 A belief
`believes(person → claim)` with:
- `strength` 0..1;
- `origin`: who started the claim (It, or a person, or the world);
- `via`: who the person heard it from;
- `since`: day it was formed;
- `evidence`: ids of captures, witnesses or traces that support it.

A claim can be about a fact (`f_…`), a deed ("Y took the club money") or a trait ("Y lies").

### 5.3 Evidence
| Kind | Example | Strength |
|---|---|---|
| `capture` | a screenshot, real or forged | high; a forged one is caught with a chance that grows with A and with access to the original |
| `witness` | was at the place at the hour | medium |
| `trace` | a forum log, edit history, a return date | medium |
| `hearsay` | "Tomek said" | low |

### 5.4 How lies are caught
1. **At once:** the person already knows a fact that contradicts the lie. The chance grows with A; the outcome is `caught`.
2. **By comparing notes:** on the hour tick, two people who talk and hold claims from It on the same subject with different content may compare them. The chance grows with their relation and A. A contradiction found leads to `caught` for both and a likely `warn`.
3. **By evidence:** a capture, witness or trace contradicts It's story.
4. **By `verify`:** a reaction chosen by the Overmind, which actively asks the source.

### 5.5 Town truth
When at least **3 people** hold a claim with strength ≥ 0.6, and at least one of them has standing ≥ 1.5 (section 7), the claim becomes **town truth** ("everybody knows"):
- it spreads on its own on the day tick;
- it decays slower;
- newcomers start with it.

### 5.6 Habituation
`resist(person, family)` grows by 0.2 each time It uses a tactic family on the person, and falls by 0.1 per turn. It shifts the stance down. The same trick works less each time.

## 6. Minds: people's own lives
Today people only react. A full mind also acts.

### 6.1 Needs
Five needs, 0..1, drawn from the cast generator and changed by events: `money`, `recognition`, `belonging`, `calm`, `truth` (wants to know what is going on).

A high need opens doors (a person short of money is open to `favor_debt` and `con`). An unmet need produces goals.

### 6.2 Goals
Each person holds 1–3 goals per turn, from pools: find a job, keep the club alive, win an argument, move away, make up with someone, find out who spreads rumours. Goals drive the `self` events of the day tick.

### 6.3 Agenda acts
What a person does on their own initiative (Overmind `self` event):

`write_it`, `write_other`, `post`, `gossip` (passes a claim on), `confront`, `ask_help`, `organise`, `withdraw`, `seek` (works towards a goal), `leave_town` (the end of the ruin path).

### 6.4 Memory over time
- **Grudge** per pair: grows with harm, falls with `forgive`. Trust rebuilds slower than it falls (asymmetry 1:3).
- **Remembered events:** each person keeps the 5 strongest memories about It, carried by the nightly memory capsules.
- **Drift over turns:** parameters move slowly with experience. A person often lied to becomes more perceptive.

## 7. Groups and the public
| Element | Meaning |
|---|---|
| **norms** | what a group allows: the forum tolerates mockery, the club does not tolerate money talk in public |
| **standing** | weight of a person's opinion in a group, 0.5..2: the leader, the moderator, the quiet one |
| **factions** | sub-groups formed by conflict; It can create them (`divide`) |
| **collective decisions** | a club vote, a forum ban, an invitation list; standing weighs the votes |
| **public opinion** | the town truth (5.5) plus the image of each person in each group |

The same move works differently in private and in public: public moves reach more people and leave more traces.

## 8. It's state and the egocentric view
### 8.1 True state (engine only)
| Value | Meaning |
|---|---|
| `influence` | how much of what the town believes comes from It (formula below) |
| `control(person)` | whether a person is "held" by It |
| `mask` | the gap between how the town sees It and what It did |
| `exposure` | how close It is to being found out (who suspects, which traces exist) |
| `attention` | how much people talk about It, write to It, mention It |
| `ego` | It's hunger, 0..100 |

**Influence.** For every belief whose `origin` is It, the engine sums `strength × standing(person)` over its believers. A belief that the person attributes to someone else (`via` is not It) counts **double**. The engine adds `dependence × standing` for every person who turns to It first.

**Control.** A person is held by It when they have a belief from It with strength ≥ 0.6 or dependence ≥ 0.6, and do not attribute harm to It.

**Ego:**
- grows with successes, scaled by `1 / (1 + recent uses of the same family)`, so it shows diminishing returns;
- grows with attention, even negative attention;
- falls when It is ignored (the worst case), when lies are exposed, and when people leave.

### 8.2 It's picture (what the player sees)
It's picture of the world is built **only from what It has observed**: answers, posts, statuses, who writes first. An optimism bias of +15–30% is added, and it grows with ego. The player sees:
- **The board.** A cork board with the faces of the town and threads: red to people It thinks it holds, pins with collected secrets. A thread can be wrong.
- **The diary.** Written each night by the model in It's voice, boastful: "Kasia is eating out of my hand", even when Kasia has long since seen through It.
- **The feeling.** The desktop reacts to ego: confident at the top, nervous and careless at the bottom.

### 8.3 The turn reckoning
At the end of a turn the truth is shown next to It's picture:
- who really believed what;
- where a lie came out;
- who warned whom;
- which threads on the board were false.

This is where the game says what it is about, and it produces the best labels for training.

### 8.4 Ego and play
- **Diminishing returns** push It to escalate. Escalation is the source of chaos.
- **Low ego** makes It careless: the board grows more optimistic, and impulses appear as tempting options ("You can't resist: write to Marta now"). The player can refuse.
- **Paranoia.** It never knows for sure who believes. Testing it (a test bluff, a trick question) costs trust.

## 9. Winning and losing
**Reputation** (the reward, decision 3): grows with every person held by It (8.1), weighted by standing. **Full control:** every person still in town is held, and no person attributes harm to It with suspicion ≥ 3.

| Ending | Condition |
|---|---|
| `eminence` | full control, mask intact |
| `idol` | everyone depends on It, without big lies |
| `empty_throne` | everyone left town: no audience, influence falls to zero |
| `exposed` | the town knows; It is alone |
| `pretender` | partial control; the game goes on |

**The audience paradox.** A person who leaves takes their belief out of It's influence. Destroying a person is therefore a partial loss, unless a newcomer takes their place.

## 10. Language and uncertainty
- **The classifier returns probabilities** over tactics and dimensions: "70% `fake_concern`, 30% `small_talk`". The Overmind receives the distribution as features, not one answer.
- **Different readings.** The person reads the message through their own type. The same words are care to a trusting person and prying to a guarded one. Misreadings (taking irony literally) are allowed and depend on A.
- **Tone:** irony, sarcasm and a joke are extra dimensions of the message (`tone: plain | joke | irony | sarcasm`).

## 11. The world over decades
### 11.1 Channels by era
All names are fictional.

| Era | Main channels | What changes |
|---|---|---|
| 2006–2009 | messenger, forum, mail, text messages | screenshots are rare and strong |
| 2010–2015 | social network, wall, photos | public moves reach far; the past is searchable |
| 2016–2022 | group chats on phones | groups talk without It; leaks spread fast |
| 2023–2032 | short videos, closed groups | evidence is everywhere, and fakes too |

### 11.2 Other world effects
- **External events:** a plant closes, an election, a holiday, a crisis, a flood. They shift everyone's needs and moods at once.
- **Cast turnover:** people leave, newcomers arrive from the generator with the town truth already in their heads, and children of the background grow up and become adults in later turns, as new people.

## 12. The Overmind, version 2
### 12.1 Events

| Kind | Tick | Decides |
|---|---|---|
| `message` | minute | a person's reaction to It |
| `act` | hour | reactions to It's deeds (who saw, who learned) |
| `pair` | hour | what two people do together: talk, gossip, compare notes, argue |
| `self` | day | a person's agenda act |
| `world` | day | which world event from the pools happens |
| `turn` | turn | goals, newcomers, departures, drift |

### 12.2 Person policy: features, version 2
| Group | Change |
|---|---|
| message | the 15 tactic bits are replaced by the classifier distribution over the 5 dimensions (8 + 11 + 3 + 4 + 3 = 29) plus tone (4) |
| knowledge | contradicts a known fact; claims about the subject heard from others; evidence present |
| habituation | resistance for the tactic family |
| needs | the five needs |
| goals | the goal touched by the message (one-hot over goal kinds) |
| grudge | grudge towards It |
| group | standing; public or private; norm violated |

### 12.3 Person policy: heads, version 2
- **`reaction`:** 14 options (replaces `stance`).
- **`believe`:** 4 options.
- **`verify_with`:** a score per contact; the highest above a threshold is asked.
- **`warn_to`:** none, one person, or a group.
- Plus the existing heads: `act`, `when`, `reveal`, `suspicion`, `close_thread`, `voice`.
- **`agenda`:** for `self` events, 10 options.

### 12.4 The director
The director is a second, separate policy for `world` and `turn` events.

**Goal: keep It under pressure: hard, but winnable.**
- When true influence grows fast, resistance appears: a rival, a nemesis who acts, an investigator such as the constable or the editor.
- When It stalls, opportunities appear: a conflict between people, a newcomer, a crisis.

Events come from **pools with preconditions and weights**, not a calendar. The director is trained the same way as the person policy: rules first, then the net.

## 13. Engine and graph additions
| Addition | Where |
|---|---|
| belief fields `origin`, `via`, `since`, `evidence`; `claim` node | world-graph |
| `evidence` node (capture, witness, trace) with `forged` | world-graph |
| `item` node; deeds as events with place and witnesses | world-graph, time-model |
| `needs`, `goals`, `grudge`, `resist`, `standing`, `drift` | world-graph (person, pair, group) |
| `it_state` (true) and `it_picture` (observed and biased) | world-graph |
| town truth threshold and spreading | engine, day tick |
| compare notes and lie catching | engine, hour tick |
| the reckoning screen, the board, the diary | prototype UI |
| channels by era | channels in the vocabulary, data per era |

## 14. Boundaries (unchanged)
- **Intimidation and pressure** are social only: no threats of violence.
- **No blackmail with sexual content.** Secrets used for pressure come only from the allowed topics.
- **No identity, sexual or health accusations.** Health facts are authored only.
- **Minors** are background only; grown-up children are new adults in later turns.
- **No self-harm.** Ruin means leaving town.
- **"Playing people"** covers matters of small-town life only: equipment, club money, dates, opinions.

## 15. Order of work
| Step | Content | Touches the game? |
|---|---|---|
| E0 | owner review of this document; update the vocabulary, tactics, graph and policy docs | no |
| E1 | lab v2: dimensions, 14 reactions, `believe`, habituation, needs; a random cast in the lab and in training; a test on unseen characters | no |
| E2 | lab: knowledge layer (claims, origin, via, comparing notes), influence, control and the biased picture on a small simulated town | no |
| E3 | lab: the director and event pools; a whole simulated turn without a player (people act on their own) | no |
| E4 | the game: the board, the diary, the reckoning (from the true and observed states) | yes |
| E5 | the game: deeds, groups, eras | yes |

## 16. Decisions (owner, 2026-12-13)
1. **The visible view:** It's biased picture (board, diary, feeling); the truth at the turn reckoning. No honest meter.
2. **Impulses at low ego:** suggestions only; the player decides.
3. **Reputation grows with every person It has manipulated.** There is no all-or-nothing threshold: `reputation = Σ standing(p) × control(p)` over the people in town, so each held person adds to it, and the important ones add more. `eminence` is the top of that scale (everyone held, mask intact), not the only reward.
4. **No redemption ending.** It cannot turn honest and win; sincere moves exist only as capital for manipulation.
5. **Forged captures are in the game,** with detection (5.3).
