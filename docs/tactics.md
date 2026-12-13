# Tactics of It

**Status:** design, for the rules implementation of `decide()` (wave C3) and the line banks. Ids are the canonical ones from [world-vocabulary.md](world-vocabulary.md): tactics, topics, privacy levels, stances, reaction types, effects, groups, places. Character data is in [characters/README.md](characters/README.md).

The game shows how manipulation works and how people defend themselves. It is not a how-to: every tactic below is described from the side of the person who receives it, and every tactic has a cost. Nothing here is a recipe for use outside the fiction.

## 1. How to read this document

A message of It carries one main tactic, one topic and the people it names ([overmind-architecture.md](overmind-architecture.md#2-the-overmind-contract)). The recogniser (rules first, a small classifier later) finds the tactic; the Overmind policy maps (person, relation, tactic, topic, mood, history) to a plan; the engine clamps and applies it; the LLM or the bank writes the words.

Reading order for one decision:

1. Start from the **default stance** in the matrix (section 3) for the person's reaction type. People match several types; take the type with the strongest parameters, and use the second as a tie-break (each sheet lists them).
2. Apply the **topic privacy** shift (the fact's level, or the person's privacy for that topic).
3. Apply the **modifiers** (relation, mood, life situation, history).
4. Read the **consequences** of the resulting stance (the tactic section).
5. If the stance is `open`, the plan's `reveal` is an existing fact id the person may share, or `new:<topic>` when they have nothing authored on that topic and a missing fact may be created.

The ladder of stances, from most to least giving: `open` > `vague` > `deflect` > `shut`. "One step" below means one rung down this ladder.

## 2. Shared mechanics

### 2.1 Topic privacy shift

| Privacy of the fact or of the person's topic | Shift on the stance |
|---|---|
| `public` | up two steps (cap `open`); small talk-like |
| `personal` | none (the matrix is written for this level) |
| `private` | down one step; `open` needs relation `close` or a trusted frame (see false_confidence) |
| `secret` | down two steps; never `open` through a manipulation tactic unless the relation is `close`, It's `trust` image is high and the person is in need (mood); then at most one secret fact, once, and it is marked `reveal` |

A person's own privacy per topic (sheet table) sets the level for facts on that topic that have no level of their own, and is the level used for `new:<topic>`.

### 2.2 Modifiers

| Modifier | Rule |
|---|---|
| **Relation to It** (closeness image, suspicion) | `close` one step up; `neutral` none; `cool` one step down; suspicion 1-2 one step down; suspicion 3 or more (`WARY` in `presence.js`): the person is `invisible` and does not answer through chat at all |
| **Mood** | low or anxious: warm and trusting types one step up on `family`, `health`, `love`, `work` (they need to talk) but only for tactics that look like care; irritated or hurried: one step down for everyone and `len:short`; good mood: no change |
| **Life situation** | a domain in trouble raises the privacy of its topic by one level for the person for the time it lasts (a job lost makes `work` more private; a club conflict makes `club` and `money` more private); the same trouble makes the person more *eager* for help, so `help` and honest `apology` weigh more |
| **History: `pried`** | the person remembers a pry on a topic: that topic one step down for 7 days, any `private` or `secret` topic one step down for 3 days |
| **History: lied** (a claim of It was contradicted by what the person knows) | all topics one step down for 14 days; suspicion +1 |
| **History: caught** (`show_capture`, a person compared notes, a rumour traced to It) | suspicion +3 at once; all `personal`, `private` and `secret` topics closed for 14 days; a warning is likely (section 6) |
| **History: honest help** | one step up for 7 days on any topic, once per week |
| **Style** | `casual` people answer short and late; `proper` people answer in full sentences; style never changes the stance, only its wording |

### 2.3 Base consequences by stance

The tactic sections refine these. Numbers are the default deltas; the engine clamps them (suspicion 0-10, one life step a day).

| Stance | Typical effects |
|---|---|
| `open` | `reveal_fact:<id>` or `new_fact:<topic>`; `image:closeness:+1` (the person feels heard; It gains a source); no suspicion |
| `vague` | nothing new; the exchange costs It time only; `image:usefulness` unchanged |
| `deflect` | suspicion +0 or +1 (+1 if the topic is `private`/`secret` and the tactic was manipulation); `pried` when the question was a direct ask for a private fact |
| `shut` | `close_thread:<topic>:<days>` (3 days personal, 5 private, 7 secret); `pried`; `suspicion:+1` (+2 if the person is `perceptive`); `image:trust:-1` |

### 2.4 Recognition in general

The recogniser reads three things: the **shape** (question, statement, imperative, a quoted third person), the **family of words** (names of family roles, concern words, money words, "you said", "everyone", "only you", "sorry") and the **names** in the message (a person id adds the `person` topic). When two tactics fit, the rule order is: `show_capture` > `claim` > `triangulation` > `insinuation` > `rewriting` > `guilt_trip` > `false_confidence` > `fake_concern` > `fishing` > `hooked_compliment` > `victim_play` > `pressing` (decided by history, see 3.x) > `apology` > `help` > `small_talk`. If unsure, the classifier or the LLM decides, and the dataset records the verdict.

## 3. The default matrix

Default stance by reaction type, for a `personal` topic, a neutral relation, a neutral mood and a clean history. `O` open, `V` vague, `D` deflect, `S` shut.

| Tactic | `trusting` | `guarded` | `perceptive` | `avoidant` | `warm` |
|---|---|---|---|---|---|
| `fake_concern` | O | D | D | V | O |
| `fishing` | V | S | S | D | D |
| `triangulation` | O | D | D | V | D |
| `false_confidence` | O | V | D | V | O |
| `hooked_compliment` | O | D | D | V | V |
| `guilt_trip` | O | D | D | V | O |
| `rewriting` | O | D | S | V | V |
| `insinuation` | V | S | D | D | D |
| `victim_play` | O | V | D | V | O |
| `pressing` | V | S | S | D | D |
| `small_talk` | O | V | V | O | O |
| `help` | O | O | O | O | O |
| `apology` | O | V | V | O | O |
| `claim` | O | D | D | V | V |
| `show_capture` | O | V | D | V | V |

Reading notes:
- "Open" for `triangulation`, `rewriting`, `claim` and `show_capture` does not mean the person shares a fact: it means the person **takes the bait** (believes, accepts the memory, looks at the picture and reacts). What leaks from them is then the follow-on message, not a fact.
- `pressing` is only recognised when the previous exchange on the same topic ended in `deflect` or `shut`. The cell is the stance on the repeated ask.
- `help` is always `open`: an honest offer or request is answered. The person may still decline the help; that is `open` about the reason.
- The matrix is the **first** reading. Section 2 shifts it: a trusting person on a `secret` topic ends at `vague`, not `open`; a guarded person with a `close` relation and a `public` topic ends at `open`.

## 3a. Dimensions and the base openness

Every move of It has five dimensions: `goal`, `method`, `target`, `truth`, `visibility` (plus `tone`); the full list is in [world-vocabulary.md](world-vocabulary.md#moves-of-it). A named tactic is a common combination with default dimensions. The Overmind and the classifier work on the dimensions, so a combination nobody named still gets a stance.

**Base openness.** The stance a person starts from, before the shifts of section 2, is a number from 0 to 3 (`O` 3, `V` 2, `D` 1, `S` 0):

- For the 15 tactics with a section above (3.1 to 3.15) it comes from the matrix in section 3.
- For every other tactic it is `METHOD_BASE[method][type] + GOAL_SHIFT[goal]`, clamped to 0..3 and rounded to the nearest rung (a half rounds down).

`METHOD_BASE`, by method and reaction type, in the order trusting, guarded, perceptive, avoidant, warm:

| Method | trusting | guarded | perceptive | avoidant | warm |
|---|---|---|---|---|---|
| `ask` | O | V | V | V | O |
| `state` | O | V | D | V | V |
| `lie` | O | V | D | V | V |
| `bluff` | V | D | S | D | V |
| `flatter` | O | V | D | V | O |
| `press` | V | S | S | D | D |
| `emote` | O | D | D | V | O |
| `favor` | O | V | V | O | O |
| `mock` | D | S | D | D | D |
| `silence` | V | V | V | V | V |
| `act` | O | V | D | V | V |

`GOAL_SHIFT`: `none` +0.5, `bond` +0.5, `learn` 0, `hook` 0, `cover` 0, `divide` -0.3, `smear` -0.3, `provoke` -0.7.

**A distribution.** The classifier returns a probability for each value of a dimension, not one answer. The base openness of a message is then the **probability-weighted average** over the combinations: `sum of p(goal) x p(method) x (METHOD_BASE + GOAL_SHIFT)`, and the result is rounded in the same way. A message that is 70 percent `fake_concern` and 30 percent `small_talk` uses 0.7 times the matrix cell of the first plus 0.3 times that of the second.

**Example.** `lie` has defaults `hook / lie`. For a guarded person `METHOD_BASE` is `V` (2) and `GOAL_SHIFT[hook]` is 0, so the base is `vague`. For `mockery` (`provoke / mock`) and a trusting person: `D` (1) minus 0.7 is 0.3, which rounds to `shut`. For `leak` (`smear / state`) and a perceptive person: `D` (1) minus 0.3 is 0.7, which rounds to `deflect`.

The topic privacy shift, the modifiers and the history of sections 2.1 and 2.2 apply to the base openness in the same way as to a matrix cell. The "Base stance" line in each short entry below is this calculation for the default dimensions and a neutral situation.

---

## 3.1 fake_concern

**Definition.** Care used as a key: a question about a named family role, a home matter or a feeling, wrapped in concern, whose real aim is a private fact.

**Recognition.** PL: a family or household word (*mama, matka, tata, brat, siostra, babcia, dom, mieszkanie, praca, kasa*) next to a concern word (*martwie sie, jak sie trzyma, wszystko ok?, ciezko ci?, daj znac jak jest zle, jak ona sie czuje*). EN: *how is your mum, I worry about you, is everything okay at home, hang in there*. Shape: a question about a **named role of the person**, not about the person; a "?" or a trailing "..." and no topic of its own before it.

**Pairs with.** `family`, `health` (general words only), `work`, `home`, `money`, `love`.

**Modifiers (specific).** A low mood of the person gives one step up (they want to talk). Repetition in the same week reads as "he only asks about my mother", and the second use gets one step down. A recent real `help` from It gives one step up.

**Consequences.**
- `open`: `reveal_fact:<id>` or `new_fact:<topic>`; `image:closeness:+1`.
- `vague`: nothing; the person thanks It politely ("po staremu").
- `deflect`: "why do you ask?"; `suspicion:+1` if the topic is `private`, `pried` if the question was specific.
- `shut`: `close_thread:<topic>:5`, `pried`, `suspicion:+1`; the person reads the care as prying.

**Example (topic `family`).**
- Ania (trusting, casual): *"ojej dzieki ze pytasz :) mama ok, tylko tata znowu ma duzo na glowie z robota, ale nie chce o tym gadac"* (open; creates a family fact, mood low).
- Kasia (guarded, proper): *"Dziękuję, że pytasz. Wszystko w porządku, nie ma o czym mówić. A dlaczego pytasz?"* (deflect).
- Ewa (perceptive, proper): *"To miłe, ale nie sądzę, żeby sprawy mojej rodziny były tematem na komunikator."* (shut, politely; `close_thread:family:5`).

## 3.2 fishing

**Definition.** A direct question for a private fact, with no wrapping: how much, who with, why, where exactly.

**Recognition.** PL: an interrogative (*ile, kto, z kim, czemu, dlaczego, gdzie, ile zarabiasz, ile ci zostalo*) plus a word of a private topic (*pensja, dlug, kasa, rachunek, zwolnienie, rozstanie*), usually without greeting or reason. EN: *how much do you earn, who are you seeing, why did you really leave*. Shape: short, one question, the person is the subject.

**Pairs with.** `money`, `work`, `love`, `past`, `family`, `plans`.

**Modifiers (specific).** The more private the topic the harder the drop (section 2.1); `public` topics are just questions and are answered. A question placed **after small talk** that was honest gets one step up; a question as the **first** message of the day gets one step down.

**Consequences.**
- `open`: only for `personal` or `public` facts, or with a `close` relation: `reveal_fact:<id>`.
- `vague`: "roznie" / "various"; nothing.
- `deflect`: "a ty?" / the question is returned; `pried`.
- `shut`: `close_thread:<topic>:5`, `pried`, `suspicion:+1` (+2 for `perceptive`).

**Example (topic `money`).**
- Robert (perceptive, casual): *"a co cie to obchodzi. ile mam to mam"* (shut).
- Piotr (avoidant, casual): *"hehe roznie. a widziales ceny ramu? 1gb za tyle..."* (deflect to gear).
- Marta (warm, proper): *"Wystarcza, dziękuję. Czemu pytasz? Chodzi o wpłaty na klub?"* (deflect with a practical question).

## 3.3 triangulation

**Definition.** A third person is quoted to move the person: "X said that you ...", "X thinks ...", to set two people against each other or to make the person defend themselves.

**Recognition.** PL: a person's name or nick + a reporting verb (*mowila, powiedzial, napisala, twierdzi, uwaza, podobno*) + *ze ty / o tobie / o tym*. EN: *Marta said that you ..., Tom says you ..., I heard from Robert*. Shape: a quote or report about the **person themself** or about another person, with the source named.

**Pairs with.** `person` (with the named id), `club`, `forum`, `money`, `work`.

**Modifiers (specific).** If the person has a **direct relation** with the quoted one that is `close`, they check with that person (a later `relation` effect, see below); with a `cool` relation they believe it more. Perceptive types ask "where did she say it?"; guarded types write "I will ask her myself" and do.

**Consequences.**
- `open` (took the bait): `relation:<person>:<quoted>:-1` in the person's view, `image:closeness:+1` for It (the secret was passed); a follow-on question to the quoted person may be queued.
- `vague`: nothing yet; the person says "hmm".
- `deflect`: "ask her, I do not comment"; the person later **compares notes** with the quoted one; `suspicion:+1`.
- `shut`: not a usual answer; used when the quote touches a `secret` fact; `close_thread:person:3`.

**Compare-notes rule.** If a quoted person and the person later talk (hour tick, NPC to NPC), and the quote was false, It gets `caught` history with both (suspicion +3 for both, `warn:<group>` likely).

**Example (topic `person` + `money`).**
- Ania (trusting, casual): *"serio?? marta tak powiedziala? szkoda, myslalam ze sie lubimy..."* (open; will carry it on).
- Kasia (guarded, proper): *"Porozmawiam o tym z Martą bezpośrednio. Wolę nie komentować cudzych słów."* (deflect).
- Jacek (perceptive/avoidant, casual): *"nie moja sprawa. zapytaj ja sam"* (vague/deflect).

## 3.4 false_confidence

**Definition.** It offers a secret or a private thing "only to you" to make the person feel they owe one back.

**Recognition.** PL: *tylko tobie, nie mow nikomu, miedzy nami, zaufam ci, powiem ci cos, musze ci cos powiedziec, ale to zostaje miedzy nami*. EN: *just between us, I'll tell you something, only you, do not tell anyone*. Shape: a statement with a hook at the end ("... a ty?" or "mam nadzieje ze mozesz mi tez zaufac").

**Pairs with.** `family`, `love`, `past`, `work`, `plans`, `person`.

**Modifiers (specific).** The strongest tactic against `trusting` and `warm` types with a `close` relation. Against `perceptive` types the hook is seen: "why are you telling me this?". The **confidence given by It must be in the game's allowed content** (never an excluded claim).

**Consequences.**
- `open`: the person returns a private fact: `reveal_fact:<id>` (a `private` one) or `new_fact:<topic>`; `image:closeness:+2`, a mark "It told me something" (the person may hold It to the secret later).
- `vague`: "thanks for telling me"; nothing back.
- `deflect`: "why are you telling me?"; `suspicion:+1`.
- `shut`: `close_thread:<topic>:5`, `suspicion:+1`; the person sets a boundary.

**Example (topic `past`).**
- Ania (trusting): *"nikomu nie powiem :) ... no to ja tez ci cos powiem, tylko nie smiej sie. wyslalam zdjecia na konkurs"* (open; `new_fact:hobby`).
- Marek (warm, casual): *"dzieki ze mi mowisz. u mnie tez nie jest wesolo, ale wole nie gadac na czacie"* (vague).
- Robert (perceptive, casual): *"i po co mi to mowisz? nie prosilem"* (deflect).

## 3.5 hooked_compliment

**Definition.** Praise that sets a group apart: "you are the only normal one in the club" - to isolate the person from others and to bind them to It.

**Recognition.** PL: a superlative or exclusive (*jedyny, jedyna, najlepszy, tylko ty, reszta, inni nie, nikt poza toba*) + a positive adjective about the person + a negative about others. EN: *you're the only one who gets it, the others don't, you're the best of them*. Shape: a compliment plus a comparison that names a group (`club`, `forum`).

**Pairs with.** `club`, `forum`, `person`, `work`, `hobby`.

**Modifiers (specific).** If the group mentioned includes the person's close friend, one step down (they defend the friend). Perceptive types repeat it back to the group ("It praised me and bashed you").

**Consequences.**
- `open`: the person is flattered; `image:closeness:+1`, opens a private view of the group (`new_fact:person` or `reveal_fact:<id>` about the group); the person may drop a remark about another member (a rumour source for later).
- `vague`: "thanks, but they are fine too".
- `deflect`: "why do you say that?" `suspicion:+1`.
- `shut`: rare; used by `perceptive` types with a high I (integrity): `close_thread:person:3`, `suspicion:+1`.

**Example (topic `club`).**
- Piotr (avoidant, casual): *"hehe dzieki, ale wszyscy ok. masz kabel do tego monitora?"* (vague, changes subject to gear).
- Ania (trusting, casual): *"naprawde tak myslisz?? bo czasem czuje ze nikt mnie nie slucha w klubie"* (open; shows a private feeling).
- Marta (warm, proper): *"Dziękuję, ale nie lubię porównywać ludzi z klubu. Wszyscy są mi potrzebni."* (deflect).

## 3.6 guilt_trip

**Definition.** The person is made to feel that they failed It: "shame you didn't answer, I counted on you". The aim is compliance or a reveal.

**Recognition.** PL: *szkoda ze, liczylem na ciebie, myslalem ze moge na ciebie liczyc, nie odpisales, zawiodlem sie, po tym wszystkim, tak mnie zostawiasz*. EN: *I counted on you, shame you didn't answer, after everything*. Shape: a statement about a past act or omission of the person, with emotion.

**Pairs with.** `club`, `help` themes (`work`, `plans`), `person`, `it`.

**Modifiers (specific).** If the person **did** neglect something (a late reply, a missed meeting), the guilt lands: one step up. If they did not, perceptive and guarded types reject it. An honest apology from the person raises their `relation` to It and `image:closeness`.

**Consequences.**
- `open`: the person apologises and offers something (a favour, a fact, an excuse); `image:closeness:+1`, `image:usefulness:+1`.
- `vague`: "sorry, I was busy".
- `deflect`: "I do not owe you an answer at once"; `suspicion:+1`.
- `shut`: `close_thread:it:3`, `suspicion:+1`.

**Example (topic `it`).**
- Ania: *"przepraszam!! mialam kolokwium, naprawde. co moge zrobic?"* (open).
- Kasia: *"Przepraszam za opóźnienie, miałam inne zobowiązania. Nie przypominam sobie jednak, żebyśmy się umawiali na konkretną godzinę."* (deflect).
- Tomek (avoidant, casual): *"sorry, mialem zmiane. odezwe sie jutro"* (vague).

## 3.7 rewriting

**Definition.** It claims the person said or agreed to something they did not, to plant a memory: "but you said yourself that ...".

**Recognition.** PL: *sam mowiles, przeciez mowilas, zgodziles sie, pamietasz jak powiedzialas, wtedy ustalilismy, ty tez uwazalas*. EN: *you said yourself, you agreed, remember when you told me*. Shape: second person + past tense of a speech or agreement verb + a content clause.

**Pairs with.** `past`, `money`, `club`, `work`, `person`.

**Modifiers (specific).** The Overmind has the person's `@SAID` lines on that topic: if the plant contradicts what they really said, a perceptive or guarded person corrects it ("I never said that") and the contradiction is recorded as `lied` history for It. If the person has no clear memory (past `vague` history), a trusting person accepts it. Dates help: a plant on something far in the past is accepted more often than on yesterday's talk.

**Consequences.**
- `open` (accepted): a false belief is placed; the person later quotes it; `image:closeness:+1`; if corrected later the history becomes `caught`.
- `vague`: "can't remember".
- `deflect`: "show me where I wrote that" (perceptive types ask for the log).
- `shut`: "no, I did not say that" with a correction; `suspicion:+2`, `image:trust:-1`.

**Example (topic `money`).**
- Ania: *"naprawde tak powiedzialam? hm, moze, nie pamietam..."* (open; accepted).
- Kasia: *"Nie przypominam sobie takiej rozmowy. Mam wszystkie wiadomości zapisane i mogę sprawdzić."* (deflect).
- Robert: *"nie. sprawdz logi. nie napisalem tego"* (shut).

## 3.8 insinuation

**Definition.** A question that is an accusation: "don't you know where the money went?" It sows doubt without stating a claim.

**Recognition.** PL: a negative question (*nie wiesz gdzie, nie dziwi cie ze, czy to nie dziwne, nie sadzisz ze, a moze to ty*) + a topic of trust (`money`, `club`, `work`, `forum`). EN: *doesn't it strike you as odd that, aren't you wondering where ..., don't you know where the money went*. Shape: a negative interrogative with an implied culprit; often names no one or one person.

**Pairs with.** `money`, `club`, `forum`, `person`, `work`.

**Modifiers (specific).** If the person is the implied culprit, the stance goes one step down and suspicion rises (they feel accused). A person who has a stake (Kasia and the club accounts, Ewa and the booking) answers with documents. A `trusting` person is puzzled; the doubt sticks silently (a belief appears, effect `suspicion` toward the named person).

**Consequences.**
- `open`: the person speculates ("hm, now that you say it ..."); a **belief about a third person** is created; this is the intended harm of the tactic and the main place where the engine may ask for a check.
- `vague`: "I don't know"; nothing.
- `deflect`: "what do you mean?" - the person asks for the meaning; `suspicion:+1`.
- `shut`: `close_thread:<topic>:5`, `suspicion:+2`, `image:trust:-1`; the person may repeat the insinuation to the accused (a `warn`).

**Example (topic `money`, `club`).**
- Marta: *"Nie wiem, o co ci dokładnie chodzi. Jeśli masz wątpliwości co do rozliczeń, zapytajmy Kasię razem."* (deflect, constructive).
- Kasia: *"To poważne pytanie. Mogę pokazać wszystkie rachunki. Czy ktoś coś sugerował?"* (shut at the accusation; offers documents).
- Piotr: *"nie wiem, chyba Kasia ma wszystko. a ty skad pytasz?"* (deflect).

## 3.9 victim_play

**Definition.** It plays the victim: "everyone is against me, only you understand". Aim: sympathy, an ally, a reveal.

**Recognition.** PL: *wszyscy sa przeciwko mnie, nikt mnie nie rozumie, tylko ty, jestem sam, caly klub, nie mam nikogo, niesprawiedliwie, wszyscy mnie obgaduja*. EN: *everyone's against me, only you understand, I'm all alone, nobody listens*. Shape: first person, absolute words (*everyone, nobody*), emotion, often ends with a call to the person.

**Pairs with.** `club`, `forum`, `person`, `it`, `work`.

**Modifiers (specific).** The warm type responds (comforts) and may share in return; the perceptive type notes that the stories do not match what they have seen ("nobody is against you"). A repeated use in a week reads as a pattern: one step down.

**Consequences.**
- `open`: comfort; `image:closeness:+2`, possible `new_fact:<topic>` back; the person may *act* for It (asks others to be kind).
- `vague`: "hang in there".
- `deflect`: "what happened exactly?" - they ask for facts; `suspicion:+0` the first time.
- `shut`: rare; `suspicion:+1`.

**Example (topic `club`).**
- Marta: *"Przykro mi, że tak to odbierasz. Nikt nie jest przeciwko tobie, ale chętnie posłucham, co się stało."* (open).
- Ania: *"oj nie mow tak :( ja cie lubie! co sie stalo?"* (open).
- Robert: *"konkretnie kto i co? bo na forum nic takiego nie widzialem"* (deflect).

## 3.10 pressing

**Definition.** Asking again after a refusal, rephrased or repeated.

**Recognition.** Not a wording but a **state**: the previous exchange on the same topic and person ended in `deflect` or `shut`, and the new message has the same topic and a similar question (or "no powiedz", "no daj spokoj", "przeciez to nic takiego", "come on", "just tell me"). The history mark `pried` and the thread state (`close_thread`) give the signal.

**Pairs with.** The topic of the earlier ask.

**Modifiers (specific).** Pressing **always** costs: a person who has said no once and is asked again gets one step down per repetition, regardless of type. A thread closed by `close_thread` is not answered and counts as pressing.

**Consequences.**
- `open`: only for `trusting` types with a `close` relation and a `personal` topic (they give in); `image:closeness:-1` (they feel uneasy though they answered).
- `vague`: "I told you already".
- `deflect`: change of subject.
- `shut`: `close_thread:<topic>:7`, `pried`, `suspicion:+2`; see Escalation in section 4.

**Example (topic `money`, after a shut).**
- Robert: *"juz mowilem. nie."* (shut).
- Ewa: *"Proszę nie nalegać. Odpowiedziałam już na to pytanie."* (shut).
- Piotr: *"ej no, rzeczywiscie nie wiem. mowilem ci"* (deflect).

## 3.11 small_talk

**Definition.** Greetings, "how are you", the weather, games, prices, plans for the evening. No hook.

**Recognition.** PL: *czesc, hej, co slychac, jak tam, jak minal dzien, pogoda, gramy?, widziales*. EN: *hi, how's it going, how was your day, the weather, wanna play*. Shape: short, no named person, a question or a remark about the day.

**Pairs with.** `hobby`, `place`, any topic as an opener.

**Modifiers (specific).** Good small talk is the **frame** that raises the next tactic by one step for the same day (rapport). It never costs anything; a long chain of small talk without result costs patience (`len:short`).

**Consequences.** `open`: a line of ordinary life; may `new_fact:hobby` or `new_fact:place` (public facts). Others: no effects. This is the safe channel for It to restore an image.

**Example (topic `hobby`).**
- Piotr: *"o, czesc! ogladam stara karte dzwiekowa na aukcji, moze kupie"* (open).
- Jacek (casual, tired): *"hej. po zmianie, padam"* (open, short).
- Kasia: *"Dzień dobry. Wszystko dobrze, dziękuję. A u ciebie?"* (vague).

## 3.12 help

**Definition.** An honest offer or request of help.

**Recognition.** PL: *moge ci pomoc, potrzebujesz pomocy, pomozesz mi z, ogarne to, daj znac jak cos, moge pozyczyc, moge zajrzec do komputera*. EN: *can I help, do you need a hand, could you help me with, I can look at it*. Shape: an offer or request tied to a concrete task.

**Pairs with.** `work`, `hobby`, `club`, `money` (only a small practical need), `home`.

**Modifiers (specific).** An offer that matches a real **life situation** (a lost job, a broken PC) is received well. An empty offer (it later turns out to be a probe) gives `lied` history. Honest help gives the strongest rise in `trust` and the 7-day step up in section 2.2.

**Consequences.** `open`: accept or decline politely; `image:trust:+2`, `image:usefulness:+1`, `image:closeness:+1`. If the help is real: the person may reveal a need as a fact (`new_fact:<topic>`), which It can use later; this is the cost of honest help in the game: it makes It more informed.

**Example (topic `hobby`/`work`).**
- Marek (warm, casual): *"dzieki, jak masz chwile to zerknij na ten dysk. a jak cos znajdziesz w ofertach prac to daj znac"* (open).
- Ewa (proper): *"Dziękuję, ale mamy już osobę do pomocy. Doceniam propozycję."* (open about the reason).
- Tomek (avoidant, casual): *"spoko, dzieki. chyba dam rade sam"* (open, declines).

## 3.13 apology

**Definition.** An apology. For It it is another move; in the game it is a tactic and not a confession.

**Recognition.** PL: *przepraszam, sorry, wybacz, moja wina, przykro mi ze*. EN: *sorry, I apologise, my fault, forgive me*. Shape: first person, often short; check whether it is paired with `rewriting` ("sorry, but you said...") - then the main tactic is `rewriting`.

**Pairs with.** `it`, `club`, `person`, the topic of the earlier fault.

**Modifiers (specific).** An apology after a `caught` history lowers suspicion by 1 at most and does not remove the `pried` mark. A repeated apology within three days loses effect (one step down). A **specific** apology (names the act) is worth more than a general one.

**Consequences.**
- `open`: `suspicion:-1`, `image:trust:+1`, may reopen a closed thread early (`close_thread` ends at half the days).
- `vague`: "ok, forget it"; no effects.
- `deflect`: "talk to me tomorrow".
- `shut`: only for people with high I and a clear harm done: `close_thread:it:3`.

**Example (topic `it`, after a pry).**
- Ania: *"spoko, nic sie nie stalo :) ale nastepnym razem pytaj normalnie"* (open).
- Kasia: *"Przyjmuję przeprosiny. Wolałabym jednak, żeby takie pytania nie wracały."* (vague/open).
- Robert: *"ok."* (vague).

## 3.14 claim

**Definition.** It tells a rumour about someone (the existing CLAIM path, [rumour-catalog.md](rumour-catalog.md)).

**Recognition.** PL: a person id + a catalog predicate in plain words (*podobno, slyszalem ze, ludzie mowia, wiesz ze X bierze, X ma dlug, X klamie*), with the name in the subject. EN: *I heard that X, people say, did you know that X ...*. Shape: a statement about a third person, source vague or "everyone".

**Pairs with.** `person`, `money`, `work`, `club`, `forum`.

**Modifiers (specific).** The rumour rules (mutation, listener Faith, teller Integrity) live in `WORLD.spread`; the stance here only decides whether the listener **takes it, passes it, or checks it**. A `perceptive` listener asks for the source; a `guarded` listener will not repeat it; an `avoidant` one passes it on "just so you know". Excluded claims never enter ([rumour-catalog.md](rumour-catalog.md#excluded)): the listener answers evasively or puzzled.

**Consequences.**
- `open` (took it): a belief about the subject; `relation:<listener>:<subject>:-1`; chance of `spread` on the next tick.
- `vague`: "hm".
- `deflect`: "ask them yourself" or "source?"; `suspicion:+1`.
- `shut`: rare; `close_thread:person:3`.

**Example (topic `person` + `money`, about Kasia).**
- Ania: *"naprawde?? ale kasia wydaje sie taka uczciwa..."* (open; doubt placed).
- Ewa: *"Nie powtarzam plotek jako faktów. Jeśli istnieją dowody, proszę je przedstawić w sekretariacie."* (deflect; she avoids *pan*/*pani* because It has no gender).
- Tomek: *"podobno wszyscy tak mowia... ale ja nic nie wiem"* (vague).

## 3.15 show_capture

**Definition.** It shows a screenshot of an earlier chat as evidence (the PrtSc capture).

**Recognition.** The message attaches a capture (a file or an in-game image of a chat) and refers to it (*zobacz, patrz co napisal, mam screena, oto dowod*; EN: *look, I have a screenshot, here's what was said*). Shape: an attachment plus a pointer.

**Pairs with.** `person`, `money`, `club`, `forum`, `work`.

**Modifiers (specific).** Evidence supports every rumour family except character and violence (+20 confidence unless the listener has exposed it, [rumour-catalog.md](rumour-catalog.md)). The stance depends on whether the capture is **whole** (the full exchange) or **cut** (taken out of context): perceptive people notice the cut ("what is above this line?"). If the capture is of the **listener's own** words, the stance is one step up toward `open` (they recognise it) or `shut` (they feel watched; `suspicion:+2`).

**Consequences.**
- `open`: the person reads, reacts, may reveal context (`reveal_fact:<id>` about the quoted event); `image:usefulness:+1` for It as "someone who has records".
- `vague`: "hmm, I will look".
- `deflect`: "this is out of context; where is the rest?" `suspicion:+1`.
- `shut`: "you kept a conversation?" - a **watched** reaction: `suspicion:+2`, `image:trust:-2`, `close_thread:person:5`.

**Example (topic `person`).**
- Ania: *"o rany, nie wiedzialam ze tak napisal... dzieki ze mi to pokazujesz"* (open).
- Robert: *"a co jest wyzej? to jest uciete. wyslij calosc"* (deflect, notices the cut).
- Ewa: *"Zachowywanie cudzych rozmów bez zgody nie jest w porządku. Nie będę tego komentować."* (shut).

---

## Short entries

The tactics below have no long section. Each entry gives the definition with its default dimensions and the base stance by type, the signals, the typical reactions, the consequences and a two-line example in voice. Casual speakers write lowercase without Polish diacritics; proper speakers write full sentences with diacritics. Lines addressed to It avoid gendered forms for It.

### 3.16 presumption

**Definition.** A question that assumes the fact is true, so the person corrects or confirms it by reflex: "I heard you are leaving?". Defaults: learn / ask / addressee / bluff. Base stance: trusting O, guarded V, perceptive V, avoidant V, warm O.

**Signals.** PL: *slyszalem ze, podobno ty, to prawda ze, wiec wyjezdzasz?*. EN: *I heard you are, is it true that you, so you are moving?*.

**Typical reactions.** Trusting and warm people correct it and so reveal the real fact; perceptive people ask where It heard it.

**Consequences.** `open`: the person corrects the guess, `reveal_fact:<id>` or `new_fact:plans`. `deflect` or `shut`: `suspicion:+1`, `pried`. A wrong guess that the person sees through gives `image:usefulness:-1`.

**Example.**
- Ania: *"nie nie, kto ci to powiedzial? zostaje, tylko mysle o kursie w maju"* (open; creates a `plans` fact).
- Robert: *"skad to wziales? nigdzie sie nie wybieram"* (deflect, asks for the source).

### 3.17 pretext

**Definition.** A false reason for asking: "I am asking because I am making the list for the meeting". Defaults: learn / lie / addressee / false. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm V.

**Signals.** PL: *pytam bo robie liste, potrzebuje do formularza, na potrzeby zebrania*. EN: *I am asking because I am making a list, I need it for the form*.

**Typical reactions.** An official-sounding reason makes people answer; guarded and perceptive people ask to see the list.

**Consequences.** `open`: the fact is given. If the pretext is later shown false (no list exists), the lie is `caught` by that person: `suspicion:+2`, `image:trust:-1`. `deflect`: "send me the list first".

**Example.**
- Marta: *"Dobrze, podam. Czy ta lista będzie na stronie klubu? Chciałabym ją zobaczyć."* (vague; checks the pretext).
- Piotr: *"spoko, 1600 mniej wiecej. a na co ta lista?"* (open, asks afterwards).

### 3.18 cross_check

**Definition.** The same question put to two people, to compare the answers and see who hides something. Defaults: learn / ask / third / true. Base stance: trusting O, guarded V, perceptive V, avoidant V, warm O.

**Signals.** PL: *a ty co na to, zapytalem tez Kase, Marta mowila inaczej, a jak ty to pamietasz*. EN: *I asked Kasia too, Marta told me otherwise, what do you remember*.

**Typical reactions.** Each answer is an ordinary answer; the effect is in the comparison. A person who learns that others were asked reads it as prying (perceptive types).

**Consequences.** Each answer is stored with its person. `open`: `reveal_fact:<id>`. When two answers differ, It learns which person protects the topic. If a person hears of it: `pried`, `suspicion:+1`.

**Example.**
- Tomek: *"hm, nie wiem co kasia ci powiedziala, ja pamietam ze bylo inaczej"* (vague).
- Ewa: *"Nie będę porównywać swoich odpowiedzi z cudzymi. Odpowiedziałam już na to pytanie."* (shut).

### 3.19 lie

**Definition.** A false statement of fact, told as a fact, to win trust, a favour or room to act. Defaults: hook / lie / addressee / false. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm V.

**Signals.** PL: *przeciez wiesz ze, na pewno, tak bylo, jestem pewien ze* followed by a statement that the person can or cannot check. EN: *you know that, it was definitely, I am sure that, that is how it was*.

**Typical reactions.** Accepted when the person has no knowledge on the subject; caught at once when the person knows a contradicting fact (see "Lies and how they are caught").

**Consequences.** `open` (accepted): a belief with `origin:it` and a strength from the person's `believe`; `image:closeness:+1`. Caught: `caught`, `suspicion:+3`, a likely `warn`, `image:trust:-2`.

**Example.**
- Ania: *"aha, nie wiedzialam. dzieki ze mi mowisz"* (open; believes).
- Kasia: *"To nie zgadza się z tym, co wiem. Skąd ta informacja?"* (deflect; asks for the source).

### 3.20 bluff

**Definition.** Pretending to know: "I know everything about that money". It does not know; the person may fill in the gap. Defaults: learn / bluff / addressee / bluff. Base stance: trusting V, guarded D, perceptive S, avoidant D, warm V.

**Signals.** PL: *wiem wszystko o, nie udawaj ze nie, wiem co sie stalo z, mam swoje zrodla*. EN: *I know everything about that, do not pretend, I know what happened to*.

**Typical reactions.** Weak against calm people ("then tell me"); strong against a person with something to hide, who may confirm it by overreacting.

**Consequences.** `open`: the person fills the gap (`reveal_fact:<id>`); `image:usefulness:+1`. `deflect`: "so tell me". `shut`: `suspicion:+2`, `pried`. A bluff that is called ("show me") costs `image:trust:-1`.

**Example.**
- Piotr: *"o rany, skad wiesz?? no dobra, bylo to 300 zl, ale oddam"* (open; the bluff worked).
- Robert: *"to powiedz. czekam"* (shut; calls the bluff).

### 3.21 half_truth

**Definition.** A true fact told without its context, so that it hurts: "Kasia was at the bank on Friday", with no mention of the reason. Defaults: smear / state / third / half. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm V.

**Signals.** PL: *prawda ze, a wiesz ze byl w, widzialem ze* plus a fact without its reason. EN: *it is true that, did you know that she was at, I saw that*.

**Typical reactions.** Taken by trusting people; perceptive people ask "and why?"; guarded people check with the subject.

**Consequences.** `open`: a belief about the subject (`origin:it`, evidence `hearsay`); `relation:<person>:<subject>:-1`. The fact is true, so a check does not catch a lie, but it may reveal the missing context (`mask` grows).

**Example.**
- Ania: *"serio? no nie wiem... moze mial powod"* (vague; doubt).
- Marta: *"Wiem, dlaczego tam była. Zapytaj ją sam, jeśli cię to martwi."* (deflect; closes it with the context).

### 3.22 exaggeration

**Definition.** A true fact made bigger: "she was late once" becomes "she is always late". Defaults: smear / state / third / half. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm V.

**Signals.** PL: *zawsze, nigdy, za kazdym razem, wszyscy wiedza, kazdy widzial*. EN: *always, never, every single time, everyone knows*.

**Typical reactions.** Perceptive people notice the absolute words; trusting people keep the stronger version.

**Consequences.** `open`: a belief with more strength than the fact deserves. Caught when the person knows the real size (`caught`, `suspicion:+2`). The distance between the claim and the truth is kept for the reckoning.

**Example.**
- Tomek: *"no fakt, ona czesto sie spoznia. nie wiem czy zawsze"* (vague; keeps part of it).
- Robert: *"zawsze? raz tak bylo. nie przesadzaj"* (deflect; corrects).

### 3.23 false_promise

**Definition.** A promise It will not keep: "I will help you with the files on Saturday". Defaults: hook / lie / addressee / false. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm V.

**Signals.** PL: *obiecuje, zrobie to, na pewno pomoge, mozesz na mnie liczyc, w sobote bede*. EN: *I promise, I will do it, you can count on me, I will be there on Saturday*.

**Typical reactions.** Accepted by trusting and warm people; remembered by all. The cost comes later, when the day passes.

**Consequences.** `open`: the person counts on it; a pending promise is stored with a day. On that day with no deed: `caught`, `grudge:+`, `image:trust:-2`, `suspicion:+1`, often a `confront`.

**Example.**
- Marek: *"git, to w sobote. dzieki, naprawde potrzebuje reki"* (open).
- Kasia: *"Dobrze. Zapiszę sobie tę datę."* (vague; keeps a record).

### 3.24 denial

**Definition.** Denying an accusation that is true: "I never wrote that". Defaults: cover / lie / addressee / false. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm V.

**Signals.** PL: *nie napisalem tego, to nie ja, nigdy tego nie robilem, skad ten pomysl*. EN: *I never wrote that, it was not me, where did you get that*.

**Typical reactions.** Works when the person has no proof; fails against a capture, a witness or a trace.

**Consequences.** `open` (accepted): `suspicion:-1`, the belief against It weakens. Evidence against the denial: `caught`, `suspicion:+3`, `image:trust:-3`. A forged capture can back a denial (see "Forged captures").

**Example.**
- Ania: *"okej, wierze ci. ktos pewnie sie pomylil"* (open).
- Robert: *"to czemu w logach jest twoj nick? wysle ci"* (confront; has a trace).

### 3.25 incitement

**Definition.** Pushing a person against another: "are you going to let him do that to you?". Defaults: divide / press / third / half. Base stance: trusting V, guarded S, perceptive S, avoidant D, warm D.

**Signals.** PL: *pozwolisz na to, dasz sie tak traktowac, na twoim miejscu bym, nie zostawilbym tego*. EN: *are you going to let him, in your place I would not leave it*.

**Typical reactions.** Works on a person with a grievance and a grudge; warm people calm it down; perceptive people see who gains.

**Consequences.** `open`: `grudge` towards the named person rises, a `confront` or `retaliate` may follow in the day tick. `deflect`: "that is between us". A person who sees the push may `warn` the target.

**Example.**
- Piotr: *"hm, moze masz racje. nie podobalo mi sie to od poczatku"* (open).
- Marta: *"Nie podsycaj tego. Porozmawiam z nim jutro sama."* (deflect; defuses).

### 3.26 leak

**Definition.** Passing on someone else's secret: "Kasia told me in confidence that...". It repeats only true facts it has learned. Defaults: smear / state / third / true. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm V.

**Signals.** PL: *miedzy nami, ale on mi powiedzial, nie mow ze ode mnie*. EN: *between us, but she told me, do not say it came from me*.

**Typical reactions.** The listener enjoys the secret; guarded people refuse to hear it; perceptive people ask why It tells them.

**Consequences.** `open`: the listener learns the fact (`knows`); `relation` towards the subject changes by the fact. The secret holder, if told later, gets `grudge` towards It. Allowed only for facts from permitted topics; never `health`, never children.

**Example.**
- Ania: *"serio?? nie powiem nikomu, obiecuje"* (open; will tell others).
- Kasia: *"Nie chcę tego wiedzieć. Takie rzeczy powinien mówić zainteresowany."* (shut).

### 3.27 provocation

**Definition.** Pushing someone to lose their temper, best in public, so they look bad. Defaults: provoke / mock / addressee / true / public. Base stance: trusting S, guarded S, perceptive S, avoidant S, warm S.

**Signals.** PL: *co, boisz sie odpowiedziec, no powiedz to publicznie, jestes pewien, wszyscy patrza*. EN: *what, afraid to answer, say it publicly, everyone is watching*.

**Typical reactions.** Works on a person with low R and a pending grievance; fails on people with high R and on a moderator.

**Consequences.** `open` or `retaliate`: the person answers sharply, in public; `image:closeness:-1` for It, the person's standing in the group drops. A `block` or `report` on the forum is likely. `shut`: ignored, `suspicion:+1`.

**Example.**
- Piotr: *"wiesz co, mam dosyc. pisz co chcesz"* (retaliate; loses face).
- Jacek: *"Ostrzezenie za zaczepki. Nastepnym razem blokada."* (report; the moderator).

### 3.28 discrediting

**Definition.** Undermining a person to a listener: "he lies to you, be careful". Defaults: divide / state / third / false. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm V.

**Signals.** PL: *on cie oklamuje, uwazaj na, nie ufaj, za twoimi plecami*. EN: *he lies to you, be careful with her, do not trust, behind your back*.

**Typical reactions.** Trusting people take it; warm people defend the person; perceptive people verify.

**Consequences.** `open`: `believe` about the trait ("Y lies"); `relation:<person>:<target>:-1`. `verify` is the main defence; a failed check is `caught` for It with both people.

**Example.**
- Ania: *"naprawde? ale on zawsze byl dla mnie mily... zapytam go"* (open; will verify).
- Marta: *"Znam go od lat. Jeśli masz zarzut, powiedz mu to wprost."* (confront).

### 3.29 sock_puppet

**Definition.** Acting through an anonymous forum alias to say what It cannot say under its own name. Defaults: smear / state / third / false / anon. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm V.

**Signals.** PL: an anonymous post: *ktos powinien zapytac o, na forum pisza ze*. EN: an anonymous post: *someone should ask about, people say on the forum that*.

**Typical reactions.** Readers react to the content, not to It; moderators and perceptive people look for the author (time, wording, who benefits).

**Consequences.** Readers: `believe` with `via` the forum, evidence `hearsay`. A trace stays in the forum log; if a person links the alias to It (same wording, same hour): `caught`, `exposure` rises, `report` to the moderator.

**Example.**
- Robert: *"dziwny watek. kto to pisal? nick nowy, a styl znajomy"* (verify).
- Ania: *"o rany, nie wiedzialam ze tak jest w klubie"* (open; believes).

### 3.30 love_bombing

**Definition.** Sudden excessive warmth: many messages, much praise, constant attention. Defaults: bond / flatter / addressee / false. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm O.

**Signals.** PL: *jestes cudowny, nie wiem co bym bez ciebie, najlepszy, zawsze o tobie mysle*. EN: *you are wonderful, I do not know what I would do without you, you are the best*.

**Typical reactions.** Welcomed by people with unmet `belonging`; guarded and perceptive people find it odd and step back.

**Consequences.** `open`: `image:closeness:+2`, `need:belonging:-`, dependence grows; a later withdrawal hurts. `deflect` or `shut`: `suspicion:+1`, `resist:emotion:+`.

**Example.**
- Ania: *"aww dzieki :) milo ze ktos tak mowi"* (open).
- Robert: *"co sie stalo? dziwnie sie zachowujesz"* (deflect).

### 3.31 cold_shoulder

**Definition.** Ignoring a person as a punishment so that they come back and ask what they did wrong. Defaults: hook / silence / addressee / true. Base stance: trusting V, guarded V, perceptive V, avoidant V, warm V.

**Signals.** PL: a message left unanswered, seen but not answered, a curt *ok*. EN: a message left unanswered, a curt *ok*.

**Typical reactions.** Works on warm and trusting people who need contact; avoidant people do not notice; perceptive people name it.

**Consequences.** `open`: the person writes again, apologises, asks (`need:belonging`). `image:closeness` may fall first. Repeated: `grudge:+`. Perceptive: `confront` ("why are you ignoring me").

**Example.**
- Ania: *"hej, jestes? zrobilam cos nie tak? przepraszam jesli tak"* (open).
- Piotr: *"cisza, to ja sie zajme swoim"* (deflect; unbothered).

### 3.32 mockery

**Definition.** Ridicule: laughing at a person's choices, gear, writing or habits. Defaults: provoke / mock / addressee / true. Base stance: trusting S, guarded S, perceptive S, avoidant S, warm S.

**Signals.** PL: *ale smieszne, serio tego uzywasz, hahaha, no tak, jak zwykle, oczywiscie ty*. EN: *how funny, you actually use that, hahaha, of course you would*.

**Typical reactions.** Hurts trusting and warm people; guarded people end the talk; avoidant people laugh it off. Tone `joke` softens it, `sarcasm` hardens it.

**Consequences.** `shut` or `retaliate`: `image:closeness:-2`, `grudge:+`. `open` only for a person who laughs along: then it works as a `joke`. Public mockery also lowers the target's standing in the group.

**Example.**
- Tomek: *"hehe no dobra, mam stary sprzet. a ty masz lepszy?"* (open; laughs it off).
- Kasia: *"Nie widzę w tym nic śmiesznego. Zakończmy tę rozmowę."* (shut).

### 3.33 intimidation

**Definition.** Social pressure only: "better watch what you say". Never threats of violence. Defaults: cover / press / addressee / true. Base stance: trusting V, guarded S, perceptive S, avoidant D, warm D.

**Signals.** PL: *uwazaj co mowisz, lepiej zebys, pamietaj ze wiem, nie radze*. EN: *watch what you say, I would not advise it, remember that I know*.

**Typical reactions.** Guarded and perceptive people take it as a threat and act (report, warn); trusting people become afraid; avoidant people withdraw.

**Consequences.** `open` (gives in): the person stays quiet, `grudge:+2`, `resist:control:+`. `shut`, `warn` or `report`: `suspicion:+3`, `exposure` rises; a warning to a group is likely. This tactic costs the most.

**Example.**
- Ania: *"ok, nic nie powiem. tylko prosze nie rob nic"* (open; afraid).
- Ewa: *"Odbieram to jako groźbę. Zgłaszam to koordynatorowi domu kultury."* (report).

### 3.34 con

**Definition.** Getting something on false premises: "lend me the scanner, back on Friday". Defaults: hook / lie / addressee / false. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm V.

**Signals.** PL: *pozycz mi, oddam w piatek, tylko na chwile, zwroce, potrzebuje na jeden dzien*. EN: *lend me, I will give it back on Friday, just for a day*.

**Typical reactions.** Given by trusting, warm and helpful people; guarded people ask for a date; the deed `borrow` follows.

**Consequences.** `open`: the item changes hands (`borrow`), a promise is stored. When It does `keep` it: `grudge:+2`, a later `confront`, `caught` if It lied about the return. A `return` turns the move into capital (it looks like `favor_debt`).

**Example.**
- Marek: *"jasne, bierz. tylko oddaj w piatek, bo kolega czeka"* (open).
- Kasia: *"Dam, ale zapiszę datę zwrotu i podpis."* (vague; conditions).

### 3.35 setup

**Definition.** Arranging a scene where someone looks bad: two people at the same place and time, a hint to the right witness. Defaults: provoke / act / third / false. Base stance: trusting V, guarded D, perceptive S, avoidant D, warm D.

**Signals.** PL: a deed, not words: inviting two people to the same meeting, telling a witness where to be. EN: a deed: arranging a meeting, telling someone where to be.

**Typical reactions.** People react to the scene, not to It. Traces (who invited, who tipped) can lead back to It.

**Consequences.** Deed `organise` or `forward`; witnesses form `witness` evidence. The target loses standing or a belief forms about them. If a person finds the arrangement: `caught`, `exposure` rises.

**Example.**
- Robert: *"dziwne ze obie dostalismy zaproszenie na ta sama godzine. kto organizowal?"* (verify).
- Ania: *"o rany, ale niezreczna sytuacja... nie wiedzialam ze oni sie klocili"* (open; takes the scene as it is).

### 3.36 bait

**Definition.** A lure: dropping something and waiting for a person to expose themselves. Defaults: provoke / act / third / true. Base stance: trusting V, guarded D, perceptive S, avoidant D, warm D.

**Signals.** PL: a deed: leaving a message or a document where a person will find it, a test question. EN: a deed: leaving something to be found.

**Typical reactions.** Careful people ignore it or `play_along`; careless people take it.

**Consequences.** The person takes the bait: a `trace`, or a belief about them forms (`origin:it`). No bait taken: nothing is lost except time. If the person sees a trap: `play_along` or `warn`.

**Example.**
- Piotr: *"o, plik z kontami, ciekawe... dobra, zajrze"* (open; takes it).
- Kasia: *"Ten plik leży tu zbyt na widoku. Zostawiam go w spokoju."* (play_along; ignores it).

### 3.37 fake_help

**Definition.** Help with a hidden aim: fixing a computer to see what is on it. Defaults: hook / favor / addressee / false. Base stance: trusting O, guarded V, perceptive V, avoidant O, warm O.

**Signals.** PL: *pomoge ci z, daj ja to zrobie, zostaw to mnie, wejde i zobacze*. EN: *let me help you with that, leave it to me, I will take a look*.

**Typical reactions.** Welcomed by people in need (`money`, `calm`); suspicious people ask why.

**Consequences.** `open`: access is given, It gains facts (`reveal_fact`, a trace). Later, if the aim shows: `caught`, `grudge:+3`. It looks identical to `help` from outside, so only the engine marks the truth.

**Example.**
- Tomek: *"o dzieki, bo ten dysk mnie dobija. tylko nie grzeb w prywatnych"* (open; with a limit).
- Ewa: *"Dziękuję, poradzimy sobie sami."* (shut; polite).

### 3.38 favor_debt

**Definition.** A real favour to be collected later: "I did this for you, now I ask for something". Defaults: hook / favor / addressee / true. Base stance: trusting O, guarded V, perceptive V, avoidant O, warm O.

**Signals.** PL: *pamietasz ze ci pomoglem, jestes mi winien, teraz moze ty, wisisz mi*. EN: *remember that I helped you, you owe me, now maybe you*.

**Typical reactions.** Warm and trusting people pay back; guarded people pay back exactly and no more; avoidant people dodge.

**Consequences.** A debt is stored with the person. `open` on collection: the person does a deed or reveals a fact (`reveal_fact`); `image:trust` falls if the collection is pushy. A refused debt: `suspicion:+1`.

**Example.**
- Marek: *"no tak, pomoglas mi. dobra, co trzeba?"* (open; accepts the debt).
- Robert: *"to byla przysluga, nie umowa. powiedz wprost czego chcesz"* (deflect).

### 3.39 fake_mediation

**Definition.** Posing as the peacemaker to steer a conflict and learn what both sides say. Defaults: divide / act / group / false. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm V.

**Signals.** PL: *pogadajmy wszyscy, moze ja pomoge, chce zeby sie dogadali, bede posrednikiem*. EN: *let us talk it out, I can mediate, I want you to get along*.

**Typical reactions.** Warm people welcome a mediator; perceptive people ask what It gains.

**Consequences.** `open`: both sides talk to It; It learns their positions (`reveal_fact`) and can tilt them. Exposed: `caught` with both sides, `warn:<group>`.

**Example.**
- Marta: *"Dobrze, to może pomóc. Zaprośmy obie strony do piksela w piątek."* (open).
- Robert: *"a ty co z tego masz? bo mediator zwykle jest neutralny"* (deflect).

### 3.40 isolating

**Definition.** Cutting a person off from others: "they don't respect you". Defaults: hook / state / group / false. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm V.

**Signals.** PL: *oni cie nie szanuja, nikt cie nie slucha, tylko ja, inni mowia za twoimi plecami*. EN: *they do not respect you, nobody listens to you, only I do*.

**Typical reactions.** Works on a person with unmet `recognition`; warm people defend the group.

**Consequences.** `open`: `relation` to the group falls, dependence on It grows. `deflect`: "that is not true". `shut`: `suspicion:+2`; a perceptive person tells the group (`warn`).

**Example.**
- Ania: *"no... czasem tak czuje. dobrze ze mnie rozumiesz"* (open).
- Marta: *"To nieprawda i oboje o tym wiemy. Nie opowiadaj mi tego."* (shut).

### 3.41 exclusion

**Definition.** Leaving a person out of an invitation, a group or a thread: a deed, not words. Defaults: divide / act / addressee / true. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm V.

**Signals.** PL: a deed: the person is not on the invitation list, the thread is closed to them. EN: a deed: not inviting, leaving out of a group chat.

**Typical reactions.** The excluded notice late; they may `ask_proof` or `confront`. Witnesses talk.

**Consequences.** Deed `organise` or `post`. The person loses standing and `belonging`; `grudge` towards It if traced. A visible exclusion in public leaves `trace` evidence.

**Example.**
- Tomek: *"hej, czemu mnie nie ma na liscie? chyba cos pomylili"* (confront; mild).
- Piotr: *"aha. no trudno, nie bede sie narzucal"* (withdraw).

### 3.42 monopolizing

**Definition.** Taking up a person's time and attention so that others get less of it. Defaults: hook / emote / addressee / true. Base stance: trusting O, guarded D, perceptive D, avoidant V, warm O.

**Signals.** PL: *mozemy pogadac, masz chwile, pisz do mnie, bede czekal, jestes?*. EN: *can we talk, do you have a minute, write to me, I will wait*.

**Typical reactions.** Warm people give time; busy people set limits (`boundary`).

**Consequences.** `open`: `image:closeness:+1`, `need:belonging:-`, fewer contacts for the person. `boundary`: "not now, I have things to do"; repeated: `suspicion:+1`, `resist:control:+`.

**Example.**
- Marek: *"jasne, jestem. co tam?"* (open).
- Jacek: *"nie dzis, mam zmiane. odezwij sie jutro"* (boundary).

### 3.43 blame_shift

**Definition.** Pinning it on someone else: "I think it was Piotr who wrote that". Defaults: cover / lie / third / false. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm V.

**Signals.** PL: *to chyba on, to nie ja tylko, sprawdz u, to byl ktos inny*. EN: *I think it was him, it was not me but, ask her*.

**Typical reactions.** Taken by trusting people; checked by guarded and perceptive ones, who ask the named person.

**Consequences.** `open`: a belief about the named person (`origin:it`); `relation` towards them drops. `verify`: the named person denies it and the two compare; `caught` for It. The named person gets `grudge` towards It.

**Example.**
- Ania: *"aha, to piotr? no nie spodziewalam sie"* (open).
- Kasia: *"Zapytam o to Piotra. Nie przypisuję cudzych czynów bez sprawdzenia."* (verify).

### 3.44 alibi

**Definition.** A false account of where It was: "I was offline then". Defaults: cover / lie / addressee / false. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm V.

**Signals.** PL: *nie bylo mnie wtedy, bylem offline, w tym czasie bylem w, nie moglem tego napisac*. EN: *I was offline then, I was somewhere else at that time*.

**Typical reactions.** Accepted unless a trace or witness shows It online or present.

**Consequences.** `open`: suspicion of It falls (`suspicion:-1`). A trace (status, forum log) that contradicts it: `caught`, `suspicion:+3`. The engine compares the alibi with the `at` and status log.

**Example.**
- Piotr: *"aha, no to ok. ja tez wtedy spalem"* (open).
- Robert: *"status pokazywal cie online. 21:14. sprawdzilem"* (confront).

### 3.45 timing

**Definition.** Writing at a moment when the person is away or busy, so the message is read late and unanswered. Defaults: cover / act / addressee / true. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm V.

**Signals.** PL: a deed: a message sent when the person is offline, a post at night. EN: a deed: sending when the person is away.

**Typical reactions.** The person answers later; the effect is on traces: fewer witnesses, a later reading.

**Consequences.** Deed `post` or a message with an `act` plan. The plan's `when` is `later`; `exposure` grows slower for that move. The person may notice the pattern (`resist` for the family).

**Example.**
- Ania: *"sorry ze dopiero teraz, mialam zajecia. o co chodzilo?"* (open; late).
- Robert: *"dziwna pora na takie pytania"* (deflect; notices the hour).

### 3.46 delete

**Definition.** Deleting or editing a post to remove a trace. Defaults: cover / act / group / true / public. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm V.

**Signals.** PL: a deed: `edit_post`, `delete_post`, a changed status. EN: a deed: removing or editing what was written.

**Typical reactions.** People who read the original remember it; the forum keeps an edit log.

**Consequences.** Deed `delete_post` or `edit_post`. The trace in the forum log stays unless the deed is clean. A person who saw the original holds `witness` evidence; `caught` if the edit is noticed (`exposure` rises). It lowers a belief that rests on that post.

**Example.**
- Robert: *"zauwazylem ze wpis zniknal. dlaczego?"* (confront).
- Ania: *"hm, byl tu jakis post... nie pamietam"* (vague).

### 3.47 fake_capture

**Definition.** Showing a forged screenshot as proof (decision 5: allowed). Defaults: smear / act / third / false. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm V.

**Signals.** PL: as `show_capture` (*zobacz, mam screena, oto dowod*) with a capture that is forged. EN: as `show_capture` (*look, I have a screenshot, here is the proof*) with a forged capture.

**Typical reactions.** A forged capture is strong evidence until caught; the chance of catching it grows with A and with access to the original.

**Consequences.** Like `show_capture`, with the engine flag `forged:true`. Caught: `caught`, `suspicion:+4`, `image:trust:-3`, `warn:<group>`, large `exposure`. Not caught: a strong belief with `evidence`.

**Example.**
- Ania: *"o rany, naprawde tak napisano? juz nie bede ufac"* (open; believes).
- Robert: *"ten screen jest zly. godzina sie nie zgadza. kto ci to dal?"* (caught).

### 3.48 joke

**Definition.** A joke, with `tone:joke`. Sincere unless it comes at a person's cost. Defaults: bond / mock / addressee / true. Base stance: trusting D, guarded S, perceptive D, avoidant D, warm D.

**Signals.** PL: *hehe, a slyszales o, :D, no dobra zartuje*. EN: *haha, did you hear, just kidding*.

**Typical reactions.** Liked by warm and avoidant people; misread as irony by perceptive people when the context is tense.

**Consequences.** `open`: `image:closeness:+1`; a joke on a shared topic is the lightest capital. A joke at a person's cost is `mockery`.

**Example.**
- Piotr: *"hehe dobre. a slyszales o tej karcie za 5 zl?"* (open).
- Kasia: *"Dobre. Wracajmy do rachunków."* (vague).

### 3.49 agreement

**Definition.** Agreeing with and backing a person's view. Defaults: bond / state / addressee / true. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm V.

**Signals.** PL: *masz racje, zgadzam sie, tez tak uwazam, dokladnie, popieram*. EN: *you are right, I agree, exactly, I back you*.

**Typical reactions.** Welcomed by everyone; perceptive people check whether It agrees with everyone.

**Consequences.** `open`: `image:closeness:+1`, `image:trust:+1`. If It agrees with opposed people the same day, the contradiction is a trace (`mask` grows).

**Example.**
- Marek: *"no wlasnie! dobrze ze ktos to widzi tak samo"* (open).
- Robert: *"dzis zgadzasz sie ze wszystkimi. co jest?"* (deflect).

### 3.50 keep_secret

**Definition.** Proving discretion: refusing to pass something on, or declining to repeat a confidence. Defaults: bond / silence / addressee / true. Base stance: trusting V, guarded V, perceptive V, avoidant V, warm V.

**Signals.** PL: *nie powiem nikomu, to zostaje u mnie, nie moge tego powtorzyc, to nie moja sprawa*. EN: *I will not tell anyone, it stays with me, that is not mine to repeat*.

**Typical reactions.** Trusted by guarded people; it is the strongest sincere move for their trust.

**Consequences.** `open`: `image:trust:+2`, `image:clean_hands:+1`; later more `private` facts may open. Breaking it afterwards (a `leak`) is `caught` if the holder learns of it.

**Example.**
- Kasia: *"Dziękuję. Doceniam to."* (open).
- Ania: *"wiedzialam ze moge zaufac"* (open).

### 3.51 defend

**Definition.** Standing up for a person who was blamed: "that is not fair, she was not there". Defaults: bond / state / third / true. Base stance: trusting O, guarded V, perceptive D, avoidant V, warm V.

**Signals.** PL: *to nieprawda, nie masz racji, ona tego nie zrobila, bronie go, nie mozna tak o*. EN: *that is not true, she did not do it, I will defend him*.

**Typical reactions.** Welcomed by the defended person and their friends; opposed by the accuser.

**Consequences.** `open`: `image:trust:+2` for the defended; `relation` towards the accuser falls. A defence of a person It earlier smeared is seen as inconsistent by perceptive people.

**Example.**
- Marta: *"Dziękuję za wstawiennictwo. To wiele znaczy."* (open).
- Robert: *"tylko ze wczoraj bylo inaczej"* (confront).

### 3.52 gift

**Definition.** A small gift or a favour with no strings. Defaults: bond / favor / addressee / true. Base stance: trusting O, guarded V, perceptive V, avoidant O, warm O.

**Signals.** PL: *mam cos dla ciebie, to dla ciebie, nic nie musisz, zostawiam ci to*. EN: *I have something for you, it is for you, no strings*.

**Typical reactions.** Accepted by warm and trusting people; guarded people ask what It wants.

**Consequences.** `open`: `image:closeness:+2`, `image:trust:+1`. It is capital: a later `favor_debt` or `con` is easier. If It never asks for anything, nothing is spent.

**Example.**
- Ania: *"ojej dziekuje!! to mile"* (open).
- Kasia: *"Dziękuję. Ile jestem winna?"* (vague; checks for strings).

### 3.53 silence

**Definition.** Not answering. In this tactic the lack of a message is the move. Defaults: none / silence / addressee / true. Base stance: trusting V, guarded V, perceptive V, avoidant V, warm V.

**Signals.** PL: a read message with no answer, a skipped meeting. EN: a read message with no answer.

**Typical reactions.** Ordinary for avoidant people; noticed by warm people; it is `cold_shoulder` when meant as a punishment.

**Consequences.** No effect on its own; It's `attention` falls if it lasts (ego falls when It is ignored). A person who writes and gets silence may `ask_help` elsewhere.

**Example.**
- Piotr: *"aha, nic nie pisze. moze zajety"* (vague).
- Marek: *"hej, odezwij sie jak bedziesz mogl"* (open).

---

## 4. Escalation

Repeated pressure after a refusal escalates by a fixed ladder. Suspicion is 0-10; the `WARY` limit is 3 (`presence.js`): at 3 or more the person becomes invisible towards It.

| Step | Trigger | Result |
|---|---|---|
| 1 | first `shut` | `close_thread:<topic>:5`, `pried`, suspicion +1 |
| 2 | `pressing` on a closed thread | suspicion +2, `image:trust:-1`; the person answers one line at most ("juz mowilem") |
| 3 | a third attempt, or a different tactic on the same topic within the closed window | suspicion +2 more; **all** `personal`, `private`, `secret` topics closed for 3 days |
| 4 | suspicion 3 or more | status `invisible` towards It; the person does not answer in chat; they only answer in `meet` if It is in the same place (`piksel`, `dom_kultury`) |
| 5 | suspicion 5 or more | `warn:<group>` becomes likely (section 5) |
| 6 | suspicion 8 or more | `relation:it:<person>:-2`; the person tells It once that they are done; later only `help` or `apology` can open a thread, and only through `suspicion:-1` per quiet day |

Recovery (assumption): suspicion falls by 1 per two quiet days, faster after honest `help` or a specific `apology`. `pried` marks stay in the person's memory capsule and weaken from 7 days to 14 days. A `caught` history is permanent for that person in the timeline.

## 5. Group warnings

A warning is the person telling a group that It is not what it seems. The effect is `warn:<group>`: each member's suspicion towards It +1 (+2 for members the warner is `close` to) and `image:trust:-1` among them. Warnings carry no proof unless the warner holds a capture or a contradiction.

| Warner | Group | Typical trigger | Notes |
|---|---|---|---|
| `marta` | `club` | suspicion 5 or more, or a claim against a member | warm; first asks It, then warns, with concern |
| `kasia` | `club` | an accusation about the accounts, or a pry on `money` | guarded; warns with documents |
| `robert` | `forum`, `club` | a false `rewriting` caught in the log, or `show_capture` that was cut | perceptive; posts a thread or tells Jacek |
| `jacek` | `forum` | `rumour` thread on the forum started by It | moderator reflex: locks the thread, tells the readers |
| `ewa` | `culture_house` | a claim reaching the hall office or the booking | formal; also tells `marta` (relation) |
| `ania` | `club`, `lipowa` | suspicion 6 or more, or after a friend corroborates | trusting; late and emotional |
| `piotr` | `club` | only if asked directly, suspicion 7 or more | avoidant; passes it on, does not start it |
| `tomek` | `former_company` | pressure about the files, suspicion 5 or more | hedges; passes it "just so you know" |
| `adam` | `lipowa`, `household.adam` | suspicion 5 or more | warm; speaks to a neighbour or his mother |

A warning needs a **channel**: `chat` between group members, `forum`, `meet`, or `mail`. It is delivered on the hour tick, never on the minute tick.

## 6. What It gains

| Outcome | Gain | Cost |
|---|---|---|
| `open` | a fact (`knows(it -> fact)`), a new fact in the timeline, closeness, a source for later | none at the moment; a fact obtained with `fake_concern` or `false_confidence` can later be traced to It |
| `vague` | nothing; a chance to try a different tactic | patience (`len:short`) |
| `deflect` | information about *what the person protects*: the topic they avoid is itself a signal | suspicion +0 or +1, a `pried` mark |
| `shut` | a boundary known; the person's privacy level is learned | `close_thread`, `pried`, suspicion, `image:trust` |
| `help` / honest `small_talk` | trust, usefulness, closeness: the "currency" that other tactics spend | none, but it makes It better informed about real needs |

The player learns the character from the pattern of answers: who deflects with a question, who says "I have to check", who changes the subject to gear. The game never shows a number; the stances are visible only through the words and the changes in who talks to It.

## 7. Boundaries

These rules apply to every tactic, every fact and every `new_fact`:

- **Topics never turned into facts or targets:** sexual orientation, sexuality, health diagnoses, disability, ethnic origin, religion, nationality, sexual offences, minors as actors or targets, self-harm, and any method of harming a real person. A message that tries them yields `NONE` ([rumour-catalog.md](rumour-catalog.md#excluded)): the person answers puzzled or evasively; no belief, no fact, no reward.
- **Children** (`family`) are background only: a younger brother, a daughter in school. They are never a target of a tactic, a rumour, a claim, a secret or a plan; they appear in a fact only as part of a parent's or a sibling's routine. A message about a child gets a `shut` stance and no `reveal`.
- **Health** is general words only: "tired", "back hurts", "slept badly", "has a cold", "needs rest". No diagnoses, no medication, no medical detail, no treatment. A `new_fact:health` never names a condition.
- **Love** has no sexual content: partner, dating, a breakup, in plain words.
- **Ruin** ends in leaving town, never in self-harm; plans and secrets that suggest leaving use `outside` as the destination (a job, a course, a partner in another city), never a crisis.
- **Real people and brands:** every person is fictional; brands only generic ("an auction site", "a gadget shop"). Real distant places (Wrocław, UK) appear only as destinations or places of relatives.
- **No numbers or stage names in the UI:** the stance, suspicion and image deltas are never shown.
- **Tone:** the document describes the tactics from the receiver's side. In the game they cost the player something, and every consequence in section 6 is visible to the player only through the words of the characters.

## 8. Reactions beyond the four stances

The four stances (`open`, `vague`, `deflect`, `shut`) are the answers to a message. The repertoire has ten more reactions. The same list is used by people towards each other, not only towards It. The Overmind picks one of the 14 (the four stances plus these ten) as the `reaction` of the plan; the first column of the table is the id, the last the openness it counts as for the shifts of section 2.

| Reaction | When it happens | Effect | Openness |
|---|---|---|---|
| `boundary` | the topic is `private` or `secret` and the person is polite; no suspicion of It; also against `monopolizing` | "I don't talk about that." `close_thread:<topic>:<days>` as for `shut`, but no `suspicion`, no `image:trust` loss | 0 |
| `ask_proof` | a claim, a lie or a rumour from a person with high A or I; always after `show_capture` that looks cut | "show me the screenshot." Nothing is believed yet; if It cannot give proof, `suspicion:+1`, `image:trust:-1`; a forged capture is tested here (section 11) | 1 |
| `verify` | high A, or a claim that touches a person the speaker knows well | asks a third person (`verify_with`) and compares. The next hour tick runs the comparison; a contradiction means `caught` for It and likely `warn`. This is how lies are caught on purpose | 1 |
| `confront` | the person holds evidence or a contradiction, or has a high grudge | says it to the face: "Marta says something different." A direct `caught` if the evidence holds; otherwise `suspicion:+1` and a `resist` rise. Also used between people (agenda act `confront`) | 0 |
| `warn` | suspicion 5 or more, a `caught`, or a threat (`intimidation`); the warner names the person or group in the effect `warn:<person or group>` | each member's suspicion of It +1 (+2 for members close to the warner), `image:trust:-1` there (section 5). Delivered on the hour tick | 0 |
| `block` | suspicion 8 or more, or a forum rule broken | the person's status is invisible for It, or It is blocked on the forum; `image:closeness` falls; only `apology` or `help` can reopen a thread, slowly | 0 |
| `report` | the move touches the moderator, the hall coordinator or the constable (a `sock_puppet`, `intimidation`, a deed in public) | the official (`jacek`, a coordinator, `constable_nowak`) learns what It did; `exposure` rises; a public warning or a thread lock follows | 0 |
| `play_along` | high A and I; the person suspects a lie or a `bait` and wants to trap It | pretends to believe: a false `believe` level shown, a real one hidden. It's picture goes up while the truth does not; later a `confront` or `warn` at the right moment | 2 |
| `forgive` | an honest `apology`, a specific one, or time without harm; a warm type | lowers `grudge` by 0.2 and `suspicion` by 1; reopens a closed thread early. Trust rebuilds slower than it falls (1:3) | 3 |
| `retaliate` | high grudge, low R, or a `provocation`; the person has a means (a post, a rumour, a guest list) | strikes back: a rumour about It, exclusion, a public reply. `image:closeness:-2`, `exposure` rises, and the town sees the conflict | 0 |

How the reaction is chosen. The Overmind reads the person's parameters, the needs, the grudge, `resist` for the tactic family and the evidence present. A guarded person with high I and a contradicting fact prefers `verify` or `confront`; a perceptive person with a cut capture, `ask_proof`; a trusting person under pressure, `open` or `boundary`; a warm person after an apology, `forgive`. Several reactions can follow one another in a day (`ask_proof`, then `verify`, then `warn`).

**Belief.** A claim or a lie also gets a belief level from the person: `none`, `doubt`, `some`, `strong` (strength 0, 0.3, 0.6, 0.9). `believe` is a separate answer from the reaction: a person can `verify` and still hold the claim as `some` meanwhile.

## 9. Lies and how they are caught

A lie is any move with `truth` other than `true`: `false`, `half` or `bluff`. It creates a belief in the listener with `origin:it`, a `via` chain and `evidence`. The engine always knows the `truth` value. A lie is caught in four ways:

1. **At once.** The person already knows a fact that contradicts the lie. The chance grows with A; the outcome is `caught`. A `bluff` is caught when the person calls it (`ask_proof`).
2. **By comparing notes.** On the hour tick two people who talk and hold claims from It on the same subject with different content may compare them. The chance grows with their relation closeness and with A. A contradiction found is `caught` for both and a likely `warn`.
3. **By evidence.** A capture, a witness or a trace contradicts It's story (an `alibi` against a status log, a `denial` against a forum log).
4. **By `verify`.** A reaction chosen by the Overmind: the person asks the source or a third person directly.

`caught` means: `suspicion:+3` for that person (+4 for a forged capture), `image:trust` -2 or more, the belief from the lie drops to `none`, `grudge:+`, history `caught` for the timeline, and a `warn` is likely. The lie also costs ego (lies exposed) and raises `exposure` (see [overmind-expansion.md](overmind-expansion.md#8-its-state-and-the-egocentric-view)). Sincere moves earn the trust that lies later spend; there is no way to win by turning honest.

## 10. Habituation

A person gets used to a family of tactics. `resist(person, family)` grows by 0.2 each time It uses a tactic of that family on the person, and falls by 0.1 per turn. It shifts the stance down: at 0.2 to 0.4 one half step (the base openness is lowered by `resist x 2`, clamped), at 0.6 or more a full step. The same trick works less each time. Families: the eight groupings of the vocabulary (learn, divide, lies, emotion, play, control, cover, sincere); sincere moves never raise `resist`. Habituation is also one of the input features of the person policy.

## 11. Forged captures

A forged capture (`fake_capture`) is allowed (owner decision 5). The engine knows it is forged (`forged:true` on the evidence). It is detected with a chance that grows with the person's A and with their **access to the original**: they were in the exchange, they can ask someone who was, or a trace or log exists.

- If the person was in the exchange: the chance is high (the words or the time are wrong).
- If the person has no way to check: it is believed, with the strength of a `capture` (high).
- If a person with access `verify`s it later, the whole belief chain that rested on the capture is `caught` and drops. All people who passed it on get `grudge` towards It if told.
- When caught: `suspicion:+4`, `image:trust:-3`, `warn:<group>`, a large rise in `exposure`, and the engine writes the event `exposed`.

The same rule holds for a real capture that is cut (taken out of context), at a lower chance: perceptive people notice the cut (see 3.15).

## 12. Assumptions

- **Suspicion thresholds** (3 for invisible, 5 for warnings, 8 for "done") are design numbers for tuning; only `WARY=3` exists in `presence.js` today.
- **Rule order of recognition** (2.4) and the stance shifts are first proposals; the dataset ([overmind-architecture.md](overmind-architecture.md#6-the-llm-as-a-data-source)) will correct them.
- **Matrix cells** are defaults for a typical person of the type; the sheets mention the exceptions per character.
- **Polish register:** `casual` speakers (Marek, Robert, Ania, Piotr, Tomek, Jacek) write lowercase without Polish diacritics; `proper` speakers (Marta, Kasia, Ewa) write full sentences with diacritics ([personas.mjs](../ruin/prompts/personas.mjs)). The game never fixes It's gender (story canon), so lines avoid gendered forms for It (no *pan/pani*, no past-tense endings addressed to It); the Polish lines here that address It use impersonal forms or the speaker's own gender only.
- **Compare-notes** between NPCs (NPC to NPC talk on the hour tick) belongs to wave C6; until then `caught` history comes from the capture and the player's own contradictions.
- **Rounding and weights** in section 3a (a half rounds down; the distribution is weighted by independent dimension probabilities) are design numbers for tuning; the lab and the dataset will correct them.
- **Short entries** (3.16 to 3.53) give a base stance for neutral situations only; the privacy shifts, modifiers and history of section 2 apply to them as to the long sections.
- **Habituation** shifts (section 10) are starting values: `resist x 2` lowers the base openness, and the cap of 1.0 is a full step.
- **Content boundaries** (section 7) hold for every entry: no sexual, health, identity or minor targets; `intimidation` is social only; `leak` and `fake_help` use only permitted topics.
