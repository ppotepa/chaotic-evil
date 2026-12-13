# Research: what CHAOTIC EVIL needs to become a living social RPG

State on 2026-12-13. This is a full survey: what comparable games and research teach, what the game already has, what is missing, and a proposal for each gap. It builds on:
- [dialogue-review.md](dialogue-review.md): why talks stall;
- [rpg-model.md](rpg-model.md): traits, levers, the contest, progression;
- [interface-review.md](interface-review.md): screens.

## 0. Owner decisions this builds on (2026-12-13)

| Question | Answer |
|---|---|
| Trait count | **Fluid, organic models.** Sometimes chance decides ("a die roll"), but **no D&D**: no visible rolls, no numbers, no checks shown. |
| It's skills | Yes, shown through hints and EGO lines, numbers only in the Pip-Boy. **There should be more of them: we are building a sociopath's profile.** |
| Difficulty of the nine | **No fixed tiers.** Difficulty should be felt from the conversation itself. |
| Specificity as the key | The real point is **destroying other people's reputations and feeding on it, to build It into a god or prophet.** Expand this. |
| Hints | Their model fits the **tutorial: It ruins Marek, he comes to It for work, and It already has something on him.** |
| Default difficulty | **Normal.** |
| Stalled talks | **Both.** Sometimes a person ends the talk, goes "online" elsewhere and brushes It off, or gossips about him. Sometimes the talk just cools. People interact with each other. |
| Style | The owner likes **very organic models of anything.** |
| Messenger | Missing: **adding contacts, strangers writing first.** |

**Name.** The main character is **Artur** (owner decision D1); design docs call him "It".

## 1. What others learned

| Source | Lesson for us |
|---|---|
| **Façade** (Mateas & Stern, 2005): [paper](https://faculty.cc.gatech.edu/~isbell/classes/reading/papers/MateasSternGDC03.pdf), [wiki](https://en.wikipedia.org/wiki/Fa%C3%A7ade_(video_game)) | Free text is reduced to a small set of **discourse acts** (praise, criticism, flirt, provoke). A **drama manager** sequences short **beats** to keep tension rising and falling. → Our classifier reads It's line as a move; the director picks beats; the LLM only voices them. |
| **Prom Week / Comme il Faut**: [UCSC](https://news.ucsc.edu/2012/02/prom-week/), [IEEE paper](https://cs.uky.edu/~sgware/reading/papers/mccoy2014cif.pdf) | "Social physics": 40+ **social exchanges**, a responder that **accepts or rejects by rules** (~5000 social considerations), templated performance. → The contest is rules plus the net; the outcome is decided before the text. NPCs also pick exchanges toward each other. |
| **Generative Agents** (Park et al., 2023): [arXiv](https://arxiv.org/abs/2304.03442) | A **memory stream** (relevance, recency, importance), nightly **reflection** into higher conclusions, **plans**. Information spread by itself through a 25-agent town. → Each person reflects on It at night ("he keeps asking about money"). Retrieval picks what goes in the prompt. |
| **Suck Up!** (2023): [Steam](https://store.steampowered.com/app/2726370/Suck_Up/), [notes](https://keithschacht.com/2024/Nov/26/vampire-game-based-around-ai-voice-suck-up/) | A pure "talk them into it" game. It works because a **goofy tone forgives model nonsense**, **costumes and pretexts** change reactions, and residents have clear wants. Mixed reviews when it feels random. → Pretexts (legends) as a mechanic; wants must be legible; results must not feel random. |
| **Crusader Kings III**: [dev diary: schemes, secrets, hooks](https://forum.paradoxplaza.com/forum/threads/ck3-dev-diary-5-schemes-secrets-and-hooks.1289167) | **Secrets** become **hooks**. Weak hooks are spent; strong hooks only cool down. **Schemes** progress over time, "somewhat predictable but never certain". **Stress** comes from acting against one's traits. → Hooks (kompromaty), schemes over days, and It's **mask strain**. |
| **Disco Elysium**: [ZA/UM devblog on skill checks](https://discoelysium.com/devblog/2016/09/19/on-skill-checks) | **Skills speak as inner voices.** Passive checks interject without a dialogue option; small observations pay off later. → It's sociopath skills speak through EGO, unasked, as hints and temptations. |
| **Shadow of Mordor, Nemesis system**: [GameSpot](https://www.gamespot.com/articles/shadow-of-mordor-s-nemesis-system-was-inspired-by-/1100-6423740/), [Game Developer](https://gamedeveloper.com/design/upgrading-the-nemesis-system-for-i-middle-earth-shadow-of-war-i-) | Enemies **remember** you, rise, return with **scars and grudges**, anchored by curated archetypes. → Burned people do not vanish: they come back as enemies who warn, investigate and taunt. |
| **Orwell** (2016): [wiki](https://en.wikipedia.org/wiki/Orwell_(video_game)), [Game Developer](https://gamedeveloper.com/design/believing-is-seeing-i-orwell-i-and-surveillance-sims) | **Datachunks** build profiles; **conflicting chunks** force a choice; uploading has consequences. Critics: everything was spoon-fed. → The Aktówka with copies, conflicts and "Wymaga aktualizacji"; finding must be play, not a list. |
| **Emily is Away**: [wiki](https://en.wikipedia.org/wiki/Emily_Is_Away), [interview](https://wegotthiscovered.com/gaming/interview-kyle-seeley-emily-is-away/) | An instant-messenger game. "**is typing…**" and **typing then deleting** tell a story; reading profiles is play. Critique: choices felt shallow. → "pisze…" that stops, away texts and profile changes as signals; our choices are free text, so they are deep. |
| **Dark Triad** research: [overview](https://en.wikipedia.org/wiki/Dark_triad), [meta-analysis](https://pubmed.ncbi.nlm.nih.gov/28346115/) | Machiavellianism (strategic manipulation), narcissism (status hunger), psychopathy (callous, impulsive); a shared core of callous manipulation for status. → It's skill tree has three branches. |
| **Cult and authoritarian control** (Hassan's BITE model, Lifton): [BITE](https://freedomofmind.com/bite-model/), [critique](https://bitterwinter.org/the-truth-please-about-steven-hassan-1-the-bite-model-as-pseudoscience/) | Love bombing, isolation from other sources, control of information, emotional highs and lows, a promised new start. The model is contested as science, but it is useful as **narrative structure**. → The prophet path: followers grow dependent on It's information. |
| **Gossip and reputation** research: [GODS model](https://arxiv.org/html/2511.20248v1), [JASSS](https://jasss.soc.surrey.ac.uk/26/4/1.html), [Fonseca & Peters](https://ore.exeter.ac.uk/repository/bitstream/10871/30564/1/Fonseca-&-Peters-(2017)-GEB_final_inc_app.pdf) | Who gossips to whom, the **valence**, and the **motive behind gossip** decide spread. Listeners judge the gossiper's motive. Lies are common under competition. → Every rumour carries "why is he telling me this?". Gossiping too much marks It as a gossip. |

## 2. The core fantasy: feeding on falls, rising as a prophet

[story.md](story.md) already states the loop: collect archives → profess friendship → expose → claim to be the prophet. The game does not yet make **the rise** playable. Proposal: two linked economies.

### 2.1 Reputation is a market

Every person has **standing** in each circle (club, forum, Lipowa, former company, culture house), plus a town-wide standing. Standing is not a number on screen. It shows in who replies, who is invited, who is quoted, status texts, forum posts and gossip.

- When a person falls (a life domain worsens, a circle shuns them), their **lost standing does not vanish: it flows.**
  - Some goes to whoever is seen as having been right about them.
  - Some goes to whoever is seen as the victim.
  - Some goes to whoever "helps" them after the fall.
- It's art is to be **all three at once**: the one who warned, the one who was wronged, and the one who reaches out.

### 2.2 The prophet's credit

It gains **aura**, the town's belief that "he sees things before they happen". Aura is a belief like any other: held per person, with a confidence, spread by gossip.

| Move | How aura grows |
|---|---|
| **Prophecy** | It says something in advance, in a capturable place: a chat, a status text, a forum post. "Watch Robert with the club money." When it comes true (because It made it true), everyone who saw the prophecy gains belief in It. The chat log is the evidence; the game timestamps it. |
| **Warning** | It privately "warns" a person about another. If the warned person later sees the fall, they owe It. |
| **Told you so** | After a fall, It reminds people. This only works with people who saw the original prophecy or believe It saw it (rewriting, [tactics.md](tactics.md)). |
| **The helping hand** | It offers the fallen help: work, contacts, a shoulder. The fallen become dependent, and are living proof that "he takes care of his people". |
| **Confession** | People come to It with secrets "because you always know". Every confession is a new archive. |

**Tiers of It's aura** (hidden, felt through the town):

| Tier | What the town does | Unlocks |
|---|---|---|
| Nobody | It must start every talk | basic play |
| A source | people ask It "heard anything?" | strangers write; gossip comes to It |
| Advisor | people ask It what to do | It can steer decisions (vote, hire, break up) |
| Oracle | people quote It ("he said...") | It's status text works as a broadcast |
| Prophet | circles defer; a following | followers act for It; the finale's height |

The higher It rises, the more there is to lose. The finale ([director.md](director.md)) measures both the height and the traces.

### 2.3 Hooks: something on everyone

From CK3: a **hook** is a capture, a secret or a debt It can call in.
- A **weak hook** (a favour, a small secret) is spent when used.
- A **strong hook** (a serious capture with the original owned only by It) is not spent but cools for days after each use.

Calling a hook is a move ("pamiętasz tamtą rozmowę? szkoda by było, gdyby..."). It is social intimidation only ([overmind-expansion.md](overmind-expansion.md) boundaries). Overusing a hook turns the person into an enemy (section 6.3).

### 2.4 It's followers

People who reach the "dependent" state on It:
- seek It's opinion before acting;
- pass It's versions on in good faith;
- defend It when someone warns them.

This is the cult-lite arc, social only:
- **Love bombing:** attention and "you're my best friend".
- **Isolation:** sowing doubt about the follower's other sources ("Marta talks about you behind your back").
- **Information control:** It becomes their main source.
- **Highs and lows:** praise, then coldness.

A follower who is shown the truth (a capture of It's lies, a friend's intervention) can **break**. A broken follower becomes the strongest enemy.

### 2.5 Rivals for truth

Somebody must be It's opposite: a person whose aura is **honesty** (in the test cast, Ewa the forum moderator or Marta the treasurer).
- They compare notes, verify, and publish corrections.
- **Destroying the truth-teller's credibility** is the boss fight of a season.
- If they win, It's prophecies are re-read as manipulation, and aura flips into suspicion town-wide.

## 3. It as a sociopath: the skill profile

Skills grow by use ([rpg-model.md](rpg-model.md) 7.1) and decay slowly without it. They are never shown as numbers in play. They speak as **EGO voices**, Disco Elysium style: unasked, sometimes right, sometimes overconfident. Three branches follow the dark triad. Each skill has a voice line style.

### 3.1 Mask (Machiavellian: the strategist)

| Skill | Grows by | Effect | Voice (examples) |
|---|---|---|---|
| **Legenda** (pretexting) | pretexts not caught | false roles are believed; new roles unlock (recruiter, journalist, friend of a friend) | "Jesteś rekruterem. Bądź nim." |
| **Wiele twarzy** (many faces) | holding different versions with different people | less **mask strain** (3.4); more parallel versions | "Marta zna inną wersję. Pilnuj tego." |
| **Długa gra** (long con) | schemes that pay after days | schemes keep progress when interrupted; patience hints | "Jeszcze nie. Za tydzień on sam przyjdzie." |
| **Dziel i rządź** (divide) | quarrels It caused | divide lever stronger; sees fault lines | "Tomek i Robert. Tam pęka." |
| **Pisanie historii** (rewriting) | rewrites accepted | "I always said" works on more people | "Przecież mówiłeś to od początku." |

### 3.2 Charm (narcissist: the performer)

| Skill | Grows by | Effect | Voice |
|---|---|---|---|
| **Gadane** (charm) | liking that lands | first impressions; strangers open up | "Uśmiechnij się. Nawet tekstem." |
| **Najlepszy przyjaciel** (love bombing) | "best friend" that sticks | closeness grows faster; dependency starts | "Powiedz mu, że jest jedyny, który rozumie." |
| **Ofiara** (victim play) | sympathy won when cornered | exposure hurts less; turns accusers into bullies | "To ciebie skrzywdzili. Pamiętaj." |
| **Prorok** (prophecy) | prophecies that come true | aura grows faster; prophecies spread further | "Powiedz to teraz. Za tydzień będą pamiętać." |
| **Pochlebca** (flattery) | flattery that lands | vanity lever stronger; reads who is vain | "On chce być ważny. Daj mu to." |

### 3.3 Cold (psychopath: the predator)

| Skill | Grows by | Effect | Voice |
|---|---|---|---|
| **Czytanie ludzi** (reading) | correct guesses, stalking | reveals needs, levers, moods; hints in the Aktówka | "Boi się o pracę. Widać po opisie." |
| **Zimna krew** (composure) | staying calm when caught | caught lies cost less; no tell in the text | "Spokojnie. Nic nie wie na pewno." |
| **Węch** (weak spot) | hits on a person's worst moment | sees who is on a losing streak and when | "Dziś jest słaby. Dziś." |
| **Haki** (hooks) | captures used as leverage | strong hooks cool faster; hooks found in stalking | "Masz go. Nie musisz nawet tego mówić." |
| **Bez skrupułów** (no remorse) | moves on close people | moves on friends cost less closeness; EGO grows colder | "To tylko ludzie." |

### 3.4 Mask strain: the sociopath's stress

From CK3's stress, turned around. It feels nothing for others, but **maintaining many lies costs attention**.
- Every live version (a different story told to different people) adds **strain**.
- Strain rises when two holders of different versions are close, talk often, or are in the same group chat.
- High strain shows as:
  - typos in It's sent text (the game alters a letter, rarely);
  - EGO getting jumpy ("Kto co wie? Kto co wie?");
  - slower reading hints.
- Strain falls when a version is **closed**: the lie is made true, the holder leaves, or It "confesses" a smaller lie to cover a bigger one.

**Wiele twarzy** reduces strain. This makes the divide-and-rule fantasy mechanically real: the more It juggles, the more It must plan.

### 3.5 It's beliefs (the thought cabinet)

At milestones It adopts **beliefs about the world**: Disco's Thought Cabinet, as narcissistic convictions. Each changes play and costs something:

| Belief | Gain | Cost |
|---|---|---|
| "Wszyscy kłamią" | lies by others are spotted more often | trust-based moves weaker |
| "Ludzie to narzędzia" | moves on close people cheaper | closeness decays faster |
| "Jestem niezastąpiony" | aura gains larger | ego bias in It's picture larger |
| "Prawda to to, co zapamiętają" | rewriting stronger | caught rewriting costs double |
| "Nikt mnie nie złapie" | exposure costs less strain | It's picture hides real suspicion more |

## 4. Organic, fluid models (no dice on screen)

The owner's taste: fluid, organic, sometimes chance, never D&D.

1. **Continuous state, soft thresholds.**
   - Every quantity is continuous: traits, needs, moods, suspicion, aura.
   - Outcomes come from a logistic curve, not a cutoff: `p(concede) = σ((power − resistance) / temperature)`.
   - Near the edge it is a coin flip; far from it, nearly certain.
2. **Chance is seeded and hidden.**
   - The draw uses the timeline seed, so a replay is reproducible and tests are stable.
   - The player never sees a roll, only its result in tone.
   - Temperature depends on the person: an impulsive person has high temperature (unpredictable); a careful one has low temperature (predictable).
3. **Results are graded, not binary.**
   - A concession is a fraction: a hint, a part, the whole.
   - A refusal is graded: soft, firm, offended.
4. **Momentum.** Each exchange moves the pool. Success makes the next one easier (rapport). A misstep makes everything harder for a while.
5. **Weather.**
   - Moods drift through the day (energy, work, events), with seeded noise.
   - Town-wide moods exist: payday, a funeral, a festival, rain all week.
6. **Decay and habituation.**
   - Suspicion, grudges and resistance decay overnight, at a rate set by traits.
   - Repeated asks wear a topic down ([overmind-expansion.md](overmind-expansion.md) 5.6).
7. **Drift in temperament.**
   - Traits move a little over a season with what happens. A person lied to often becomes less trusting of the world, not only of It.
   - It's victims change; that is the RPG of the town.
8. **No mechanic is purely random.** Every surprise has a cause the player can find afterwards (a status text, a gossip log, a capture). Randomness picks among plausible causes; it never invents unfair ones.

## 5. Difficulty felt, not labelled

No person is tagged easy or hard. Difficulty is **emergent** from traits, state and history, and **legible** through the talk itself:

| Signal | Reading |
|---|---|
| reply latency | fast and warm: open; slow: busy, careful or cooling |
| length and register | longer, questions back: engaged; one word: closing |
| emoticons | appear as rapport grows, vanish as it cools |
| "pisze…" that stops | they started and deleted (Emily is Away): hesitation, a held-back thing |
| status change mid-talk | "zaraz wracam", away, invisible: an exit in progress |
| status text later | "niektorzy to by tylko brali" after a pushy talk: it hit |
| gossip captured later | what they told others about the talk |

**A wall must show at least one tell within three exchanges,** so the player can change tactic. Normal mode tunes the curve so a fitting approach wins in about four exchanges.

The director adapts quietly:
- after repeated losses it offers an opening (someone in need writes to It);
- after easy wins it sends resistance (a rival, a verifier).

## 6. Conversations as living things

### 6.1 Life cycle

```
opened → warm ⇄ hot → cooling → ended (by them | by It | by time)
```

**Endings by them** (chosen by state, trait and pool):

| Ending | Text |
|---|---|
| polite exit | "dobra, musze leciec, odezwe sie" |
| busy | "w robocie jestem, pozniej" |
| fade | no more replies; status "zaraz wracam", later away |
| brush-off | goes "online" but does not answer It, chatting with others (It sees them online, active) |
| cold | "aha." then nothing until tomorrow |
| hostile | "daj mi spokoj" |
| block | blocked; It sees them offline forever (only after serious harm) |

**After the talk:**
- People **talk about It** with others: an offscreen exchange ([town-simulation.md](town-simulation.md) talk and gossip), with a summary in the log, sometimes a captured fragment.
- "ten nowy dziwnie dopytywal o notatki" becomes a belief about It in Tomek.

**Cooling without an ending.** The talk stays open, but the person replies later and shorter. Coming back next day with something new can reheat it.

### 6.2 They write first

People are not targets waiting for It. They initiate when:
- they need something (advice, a loan, a contact);
- they heard something about It (to check, to warn, to complain);
- they heard something about someone and want to share;
- It's aura is high enough to be consulted;
- they owe It, or It owes them;
- a scheme of theirs needs It (they try to manipulate It: people have agendas, [overmind-expansion.md](overmind-expansion.md) 6.2).

### 6.2a Life threads and openers

Seen in a real talk ([dialogue-review.md](dialogue-review.md) case 2): Robert opened with a canned line and then asked It "need something?".

- Every person carries two or three **life threads**: small stories that advance by day (a PC build, shifts, exams, a job search, a quarrel, a trip).
- Threads feed status texts, openers, small talk, stalking and gossip.
- A person who writes first has a reason and a want for the talk, recorded as `@OPEN` in WCL.
- The fixed `AMBIENT` rota in `flow.js` is replaced by agenda openers and status texts.

### 6.3 People remember: nemesis

A person It burned:
- keeps a **grudge record**: what It did, when, and the evidence they hold;
- may **rise**: gain standing, join the truth-teller, become a moderator;
- comes back: warnings, sarcastic status texts, public posts, a question in a group chat at the worst moment.

Grudges fade only with time and real restitution. Restitution is a move too, and can be faked.

### 6.4 People among themselves

People already talk and gossip ([town-simulation.md](town-simulation.md)). Missing for the game:
- their **own conflicts and alliances**, independent of It: rivalries, a romance, a debt, a job;
- **group decisions**: club votes, hiring at Elektrobud, the forum banning someone;
- **visible traces** It can find: status texts, forum threads, group chat history, mail chains, a capture of their talk.

## 7. The messenger: missing features

The messenger is the game's main surface. A 2006 Polish instant messenger had these, and each can be a mechanic:

| Feature | 2006 reality | Mechanic |
|---|---|---|
| **Adding contacts by number** | you added people by account number | It must earn contacts: a number from a forum post, a business card, a friend ("dam ci numer Kasi"). Every contact is a small win. Asking for someone's number is a move with a cost. |
| **Contact requests and authorisation** | "X wants to add you" | strangers ask to add It: aura, rumours, mistakes; It can accept or ignore. People can refuse It's request. |
| **Strangers writing** | random messages, wrong numbers, spam | see 7.1 |
| **Status text (It's own)** | the one-line opis | **It's broadcast:** prophecies, digs, victim posts. Everyone with It on their list reads it. Captured by others. |
| **Invisible mode** | appear offline | It watches who is online without being seen; people can be invisible too (seen from logs and gossip). |
| **Ignore list, blocking** | yes | people block It after serious harm; It can block to cut a follower off from a rival. |
| **Group chats (conference)** | yes | a high-stakes room: versions collide; a group chat is where strain bites; also where a public "told you" lands. |
| **File transfer** | yes | **real handovers**: notes, photos, documents appear in It's Documents (answers dialogue-review question 3). Files are archives. |
| **Nudge / buzz** | a shake of the window | a pressing move: rude to some, playful to others. |
| **Offline messages** | delivered on next login | It can write to offline people; the reply comes later, maybe after they heard something else. |
| **History and search** | local archive | It's chat archive is evidence for prophecies and a risk if someone else sees It's screen (later: a borrowed computer). |
| **Nick and avatar changes** | people changed them often | a mood and life signal; reading them is stalking. |
| **Second account** (sockpuppet) | common | a **mask under a mask**: "anonim" writes to people, posts on the forum, tells a rumour that cannot be traced to It. A big skill (Legenda). Risk: style analysis by a perceptive person ("piszesz jak It"), sharing a computer, a mistake of sending from the wrong account. |
| **Typing indicator** | "pisze…" | signal of hesitation (section 5) |
| **Away auto-reply** | "jestem na zajeciach" | reveals routine (stalking source) |
| **Sounds** | the knock, the message ping | already in audio; add the "contact came online" sound, which makes It watch the list |
| **Spam and chain messages** | "przeslij do 10 osob" | flavour; It can start a chain that carries a rumour |

### 7.1 Strangers

People It does not have on the list, who write first:

| Who | Why | Opportunity | Danger |
|---|---|---|---|
| wrong number | typo | a small window into someone else's life | none |
| friend of a friend | "dostałem twój numer od Tomka" | a new source, a new circle | they report back to Tomek |
| someone who heard a rumour | "to prawda co mowisz o Robercie?" | aura grows; It can feed them | they quote It by name |
| a person in need | "podobno znasz ludzi, szukam pracy" | a new follower; a helping hand | they expect results |
| the local journalist-wannabe | "zbieram material o klubie" | a megaphone for a leak | they publish It's name too |
| a recruiter or boss (side people) | checking references | It can make or break someone's job | they verify |
| a rival manipulator | someone who plays It | a duel; a lesson | It becomes the mark |
| a spammer | chain letters | flavour, sometimes a hook | none |
| the anonymous account | someone else's sockpuppet | mystery: who is it? | a trap set by the truth-teller |

Strangers are side-cast people or people minted on demand, with an archetype from the cast generator ([cast-generator.md](cast-generator.md)); a unit and a job only when it matters. They can become full contacts. See [game-model.md](game-model.md) 4.2 and 5.4.

## 8. The world: what else is missing

| Area | Missing | Proposal |
|---|---|---|
| **Calendar of the town** | events beyond the club | festyn, a wedding, a funeral, payday, elections to the club board, a football match, school start. Events gather people (a group chat buzzes), give topics, change moods. |
| **Jobs and money** | It has no means | It's phone credit, small jobs, favours; money buys top-ups, a second account, a "gift". Not an economy game: a pressure. |
| **Places** | the map exists in the lab | presence at places through statuses and talk ("jestem pod sklepem"); a place is where people meet offscreen, so where gossip happens. |
| **Institutions** | the club, Elektrobud | the club board, the forum moderators, the culture house, the local paper: each has a decision It can steer. |
| **Documents** | archives exist | a real folder: received files, captures, notes It wrote; forging a document (Legenda 3+) with risk. |
| **The forum** | posts are planned (F2) | threads, replies, moderation, anonymous users, flame wars: the public square. |
| **Mail** | exists | official letters (the club, the employer) as the voice of institutions. |
| **SMS and phone** | "brak środków" | after a top-up: SMS for quick short moves, calls narrated (no voice). |
| **Local newspaper** | none | a weekly page: what the town thinks happened, the "official" version, a target for leaks. |
| **It's own life** | none | It's daytime (a job or studies) takes time slots. Getting caught at It's work has costs. It's family as background only. |

## 9. The character matrix, in full

A person's sheet, composed from [rpg-model.md](rpg-model.md) and this research:

1. **Identity:** archetype, role, age, circles, standing per circle, home, work, register, routine (a day plan, already in presence).
2. **Temperament** (continuous, drift slowly):
   - trust in the world, in It, in institutions;
   - awareness, integrity, resilience, affinity, faith;
   - vanity, greed, fear, curiosity, loyalty, conformity, discretion;
   - **impulsiveness** (temperature of their choices).
3. **Values** (what they protect): family, job, honour, friends, money, the club, truth, God, comfort. Two or three each. Values decide what counts as a threat and which lever hurts.
4. **Needs and worries** (state): work, money, belonging, status, safety, love; one worry sentence; streak; mood; energy.
5. **Secrets:** facts they hide, each with a severity and who else knows. Secrets are what stalking finds and what hooks are made of.
6. **Relations** to each person:
   - affinity, trust, respect, fear, rivalry, debt;
   - the image of It as one relation among others.
7. **Agenda:** their own goal this season (get a job, win the club vote, win someone back, expose a liar) and the acts it drives.
8. **Memory:** the memory stream, nightly reflection, grudges.
9. **Voice:** the persona card (style only) and a few signature phrases.

**Start set for implementation.** All dimensions exist in the model from the start, but the first wave makes only these drive play:
- trust split;
- vanity, greed, fear, loyalty;
- impulsiveness;
- values;
- secrets;
- needs and streak.

The rest default from the archetype and join as the net learns them. This is staging, not cutting.

## 10. The Overmind: what grows

| Part | Now | Proposal |
|---|---|---|
| **Move reading** | one tactic label per message | multi-axis reading ([rpg-model.md](rpg-model.md) 4): intent, scheme, levers, truth, specificity, pressure, consistency, fit |
| **Scheme tracker** | none | per conversation and person: pretext, bait, foot-in-door, elicitation, long con, sting; detected as sequences |
| **Deception model** | caught via compare-notes | per utterance: a lie is checked against what the listener knows, what others told them, It's earlier words; perceptive people check the details It gave |
| **Person policy** | rules plus net, lab only | drives every reply through @PLAN (wave C2) |
| **Reflection** | none | nightly per person: a few conclusions about It and others, validated, stored as beliefs; they feed next day's plan |
| **Retrieval** | the last 6 lines, capsule | memory stream with relevance, recency, importance; the prompt gets the top items |
| **Social exchanges between NPCs** | talk and gossip ticks | CiF-style exchanges: befriend, quarrel, confide, warn, recruit, mock; people pick them by their agenda |
| **Director** | lab | drama-manager role: beats, tension curve, openings and resistance; strangers and events are its tools |
| **It's model** | image of It | plus aura, hooks, versions and strain, skills, beliefs |

## 11. The tutorial: Marek, ruined and returning

The owner's idea, as a designed arc over the first days. It teaches the whole loop on one person, with hints shown as tutorial cards first, then EGO voice.

| Day | Beat | Teaches |
|---|---|---|
| 0 | Marek mentions he took files from the company. It captures the line. | capture, archive |
| 0 | It "warns" someone close to the boss (Halina, the boss's neighbour) that "Marek is leaving with company files". | the leak, letting others do the damage |
| 1 | Marek is let go ("finally left that job"). His status changes to "szukam pracy". | consequences, reading status texts |
| 1 | It posts a status text: "niektorzy zawsze koncza tak samo". | prophecy, told you so |
| 2 | Marek writes to It first: he needs work. He is on a losing streak; It has a hook (the capture). | people come to It; reading need; the hook |
| 2 | Hints: "Potrzebuje pracy." "Masz coś na niego." "Daj mu konkret." | levers, hooks, specificity |
| 2 | It offers a "contact" at Elektrobud with one concrete detail. Marek sends part of his notes (a file in Documents). | the contest, a real handover |
| 3 | Marek becomes a follower or an enemy, depending on how It played. Halina gossips; the town has a first version of "he knew". | aura, nemesis, the town's memory |

After the tutorial, hint cards stop. EGO voices continue, as skills (section 3).

## 12. The LLM layer: what changes

1. **Plan in, voice out.** @PLAN, @STATE, @REL, values and secrets the person would protect, and the outcome ops (GIVE, AGREE, END, PROMISE, plus STATUS for a status change and LEAVE for an exit).
2. **Voice cards** per person: register, signature phrases, emoticon budget, length range. These are style only, checked by the validator (length, diacritics by register, no "Pan" in casual).
3. **Reflection task:** a nightly per-person call, short, validated into beliefs (budgeted; offline rules fill in when the budget runs out).
4. **Offscreen talk summaries:** people's talks between themselves, voiced only when It can capture them. Otherwise only the engine's rules decide.
5. **Strangers' openers:** a task for first messages, from a stranger seed.
6. **Classification of It's line:** the multi-axis move reading, with specificity and truth, against the world's facts.
7. **Model choice by task:**
   - voice tasks need a strong model (Claude, Codex, API);
   - classification can run on a cheaper one;
   - reflection runs in batch at night.
8. **The bench** measures persuasion outcomes against plans, voice consistency, and leak boundaries.

## 13. Boundaries (unchanged, restated for the new parts)

- **Intimidation and hooks are social only.**
  - No violence, no threats to body, family or property.
  - No sexual blackmail.
  - Excluded accusation categories stay excluded (identity, sexual offences, health).
- **Cult-lite stays social:** influence, dependency, information control. No physical isolation, no harm, no self-harm; ruin means leaving town.
- **Minors only as background.**
- **Sockpuppets stay inside the fiction:** the game teaches nothing usable as a real method beyond what the genre shows. No real platform names in final content (placeholders allowed now, owner decision 2).
- **Meters only in dev panels.**

## 14. Decisions still open

| # | Question | Proposal |
|---|---|---|
| D1 | Main character's name | decided: Artur; "It" in design docs. |
| D2 | Real handovers | Yes: files arrive in Documents through file transfer. |
| D3 | EGO hints form | Tutorial cards during the tutorial, then EGO skill voices in the chat margin (beside the window, never over text). |
| D4 | Second account (sockpuppet) | Yes, unlocked by Legenda, with style-detection risk. |
| D5 | It's daytime life | Light: time slots and a background job; no economy game. |
| D6 | The truth-teller | Ewa (forum, verifies) as the default rival; the director can promote another. |

## 15. Order of work (superseded by [living-world.md](living-world.md) 9, which puts the world first)

Waves depend on each other: core first, then surfaces, then depth.

| Wave | Contents | Depends on |
|---|---|---|
| **W1 core talk** | @PLAN from rules; @OPEN and day marks in @LAST; openers from agenda (AMBIENT rota removed); outcome ops; endings and cooling; no-repeat; @STATE (mood, needs, streak, worry); memory without locks; Normal tuning; persuasion bench | none |
| **W2 people** | trait start set, values, secrets, impulsiveness; relations with respect, fear, rivalry, debt; voice cards; reflection | W1 |
| **W3 messenger** | adding contacts and authorisation; strangers; It's status text as broadcast; invisible; blocking; file transfer; offline messages; group chat | W1 |
| **W4 the prophet** | aura belief; prophecy capture and fulfilment; told-you-so; helping hand; standing flow; hooks | W1, W2 |
| **W5 It the sociopath** | skill branches and voices; mask strain; It's beliefs | W4 |
| **W6 tutorial arc** | Marek ruined and returning (section 11) | W1, W3, W4 |
| **W7 the town** | calendar events, institutions' decisions, the forum, the newspaper, NPC social exchanges, nemesis returns, the truth-teller | W2, W4 |
| **W8 depth** | sockpuppets; forged documents; followers and breaking; director as drama manager | W5, W7 |

Each wave lands in the prototype only, with tests and docs first ([docs-first](CONTEXT.md)).

## 16. The legend: how Artur's bragging works (research, 2026-12-13)

The owner's decision: Artur **always** talks nonsense about his own experience to inflate his skills, and the town gossips about it ([game-model.md](game-model.md) 8.3a). This section is the research behind the mechanic and the choices it leads to.

### 16.1 What the research says

| Source | Finding | What we take |
|---|---|---|
| Levine, **truth-default theory** ([Wikipedia](https://en.wikipedia.org/wiki/Truth-default_theory), [Levine 2014](https://www.gwern.net/doc/psychology/2014-levine.pdf)) | People presume honesty by default. A lie judgment needs a **trigger** (suspicion, a contradiction with what they know). Warnings reduce the truth bias but do not remove it. | A plausible boast is believed. Nobody loses trust in Artur without a trigger. |
| Park, Levine et al. 2002, **"How people really detect lies"** ([summary](https://researchconnect.buffalo.edu/en/publications/how-people-really-suspect-and-discover-lies/), [replication](https://www.psicothema.com/pdf/4609.pdf)) | Real lies are found mostly through **third-party information**, physical evidence and contradictions with what the listener knows, usually **hours to months later**, rarely on the spot. | Detection runs through gossip and comparing notes, with a delay, never from "tells" in one chat. |
| Scopelliti, Loewenstein, Vosgerau 2015, **bragging miscalibration** ([paper](https://www.cmu.edu/dietrich/sds/docs/loewenstein/SelfExuberance.pdf), [press](https://www.cmu.edu/news/stories/archives/2015/may/bragging-researchers-find-self-promotion-often-backfires.html)) | Braggers overestimate how good listeners feel and underestimate the annoyance; excessive self-promotion makes the speaker less likeable. | A boast has a price even when believed: warmth falls a little. |
| Godfrey, Jones, Lord 1986, **"Self-promotion is not ingratiating"** (cited in [Sezer](https://marketing.wharton.upenn.edu/wp-content/uploads/2017/12/Sezer_Misguided-Self-Presentation.pdf)) | Self-promotion aims at seeming competent, ingratiation at being liked; they trade off. | A **split effect**: respect up, closeness down. |
| Sezer, Gino, Norton 2018, **humblebragging** ([paper](https://dash.harvard.edu/server/api/core/bitstreams/7312037d-7898-6bd4-e053-0100007fdf3b/content)) | A brag dressed as a complaint is liked less than a plain brag, because it seems insincere. | "Humble" boasts cost more warmth. |
| **Dual promotion** ([PubMed](https://pubmed.ncbi.nlm.nih.gov/37561455/)) | Promoting oneself together with a peer reads better than bragging alone. | Praise from a third person is worth more than Artur's own words: the legend works best carried by followers. |
| *Where the Water Tastes Like Wine* ([GameSpot](https://gamespot.com/reviews/where-the-water-tastes-like-wine-review-hard-trave/1900-6416867/), [AV Club](https://www.avclub.com/the-old-weird-america-of-where-the-water-tastes-li)) | Stories the player spreads come back **changed** as they are retold. Reviewers found the idea strong but the changes too rarely shown. | Each gossip hop may change the legend, and the player must **see** the changed version come back. |
| Gossip research (see section 2) | Gossip enforces reputation in groups. | The town's verdict on Artur's past comes from gossip, not from one listener. |

### 16.2 Design choices for the demo

1. **Slots, not free text.** Each boast fills a slot of Artur's past:
   - the slots are employer, city, role, money, a famous contact, a project and an adventure;
   - the engine stores `{slot, value, size}` per listener;
   - size is small, big, absurd, or humble (a brag dressed as a complaint);
   - a **contradiction** means two listeners hold different values of the **same slot**. A second, different boast is not a contradiction.
2. **Truth by default.** A plausible boast is believed. Doubt needs a trigger:
   - the listener's own field;
   - an absurd size;
   - a different value heard from someone else;
   - evidence (a capture, the forum profile).
3. **Detection later and through others.** Two values meet only when the people who heard them talk: the Overmind's hourly gossip or verification, or the day tick. It is never caught on the spot inside one chat.
4. **The split effect.** A believed boast raises respect and standing, and lowers closeness a little; a humble brag lowers it more.
5. **Credibility through others.** A claim about Artur's past passed on by a follower counts more than Artur saying it. Gossip about a believed boast raises the hearer's respect. Gossip about a doubted boast spreads "Artur zmyśla" (`it_boasts`).
6. **The legend mutates.** Each gossip hop may change the value deterministically:
   - an admirer inflates it ("programista" becomes "kierownik");
   - a doubter turns it into a joke;
   - the chain is kept, so the reckoning shows how the legend grew;
   - the changed version comes back to Artur in chat ("słyszałem, że byłeś dyrektorem?").
7. **The player manages versions.** "Archiwum IT" gets a "Moja legenda" view: per person, which values they heard and whether they believe it, in words, without numbers. Juggling versions is the skill (mask strain, section 5).
8. **EGO:**
   - the devil suggests a boast tuned to the person;
   - the angel suggests letting a follower tell it ("Niech Ania opowie Kasi o Warszawie.");
   - both warn when two values of one slot are live in one circle.
9. **The model:**
   - the classifier emits `BOAST <slot> "<value>" <size>`;
   - the reply sees `@LEGEND` (what this person heard and their take), and may admire, tease or ask for proof;
   - the model never invents new boasts for Artur, and never invents doubts without a trigger.
10. **The arc of a week:**
    - days 0–3, the legend builds and opens doors (truth by default);
    - from day 4, if the player was careless, versions meet and "Artur zmyśla" travels;
    - a careful player keeps one version per circle, or lets followers carry it.
11. **Limits:** boasts are about work, money, skills, contacts, places and adventures; never health, identity, crimes or sexual matters.

## 17. A newcomer's first week: research (2026-12-13)

Behind [game-model.md](game-model.md) 14a. Items marked *(inference)* are design judgment, not sourced.

| Topic | Takeaway | Source |
|---|---|---|
| 1:1 chat turns | *Emily is Away* uses short exchanges and preset replies; input locks after sending, and typing dots read as "wait". | [New Statesman](https://www.newstatesman.com/culture/2015/11/emotional-value-emily-away-nostalgic-instant-messaging-game-year-s-best), [Brown CHI'23](https://blog.cs.brown.edu/2023/07/11/what-are-you-typing-enhancing-digital-communication-through-rich-typing-indicators/) |
| Memory of neglect | Retrieval by recency, importance and relevance (*Generative Agents*); store "invitation unanswered" as a structured fact, not something the model must infer. Let its weight rise with age until it is resolved. | [Park et al. 2023](https://arxiv.org/pdf/2304.03442), [MEMOIR](https://arxiv.org/pdf/2611.07631) |
| Escalation feedback | Too much juice hides the link between action and result; tie each stamp to a readable state change, one per turn; big flashes only for milestones *(inference)*. | [Juice study](https://arxiv.org/pdf/2011.09201), [Wayline](https://www.wayline.io/blog/juice-overload-sensory-feedback-hurts-gameplay) |
| Guided steps | "Show me" and "let me try"; walkthroughs in the real UI, one step at a time; passive tutorials get skipped, so end with a hand-off. | [Appcues](https://www.appcues.com/blog/create-education-app-walkthroughs), [NN/g](https://www.nngroup.com/articles/onboarding-tutorials/) |
| Evidence | *Her Story*: clips without context make the player work; our captures should carry who, when, where and why automatically. *Obra Dinn*: evidence becomes understood once linked. | [Her Story](https://en.wikipedia.org/wiki/Her_Story_(video_game)), [Emily Short](https://emshort.blog/2019/06/06/return-of-the-obra-dinn-lucas-pope/) |

Code audit findings (2026-12-13):
- `sendChat` has no guard against a second message;
- the tutorial's step 2 does not highlight "Wyślij", and EGO ignores the tutorial;
- no escalation exists beyond a flat "NOTED!";
- nothing remembers unanswered lines, and `@LAST` keeps only two lines;
- `registerCapture` stores no minute and no why, and `@CAP` is dropped first;
- a hint hidden at 12 s counts as shown for the day, and the next hint waits 20 game minutes;
- detection of sources already exists in `/api/health` (`choices`), but there is no first-run screen and no player name.
