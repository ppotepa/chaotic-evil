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

## 8. Assumptions

- **Suspicion thresholds** (3 for invisible, 5 for warnings, 8 for "done") are design numbers for tuning; only `WARY=3` exists in `presence.js` today.
- **Rule order of recognition** (2.4) and the stance shifts are first proposals; the dataset ([overmind-architecture.md](overmind-architecture.md#6-the-llm-as-a-data-source)) will correct them.
- **Matrix cells** are defaults for a typical person of the type; the sheets mention the exceptions per character.
- **Polish register:** `casual` speakers (Marek, Robert, Ania, Piotr, Tomek, Jacek) write lowercase without Polish diacritics; `proper` speakers (Marta, Kasia, Ewa) write full sentences with diacritics ([personas.mjs](../ruin/prompts/personas.mjs)). The game never fixes It's gender (story canon), so lines avoid gendered forms for It (no *pan/pani*, no past-tense endings addressed to It); the Polish lines here that address It use impersonal forms or the speaker's own gender only.
- **Compare-notes** between NPCs (NPC to NPC talk on the hour tick) belongs to wave C6; until then `caught` history comes from the capture and the player's own contradictions.
