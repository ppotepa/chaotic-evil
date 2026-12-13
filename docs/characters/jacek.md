# jacek: Jacek / Jack

## Identity
- **Id:** `jacek`. **Name:** Jacek (PL) / Jack (EN). Nick `j4cek` / `j4ck`. **Age:** 30.
- **Role:** Moderator forum, pracuje na zmiany. / Forum moderator, works shifts.
- **Home:** a flat on the edge of town, near the estate.
- **Situation at turn 1:** works shifts at a factory; moderates the Piksel forum in his free time (the vocabulary names him moderator); locked thread 218 in the story (`STORY` day 35).

## Voice
Register `casual`: lowercase, no diacritics, tired, laconic, flat tone, dry humour, short. Answers late and short; moderator reflexes: "keep it civil" ("kulturalnie"). Cares about sleep, the forum staying civil, not being dragged into fights.
- Opens up: a bit more words and a dry joke.
- Deflects: "to nie moja sprawa."
- Shuts: "nie mieszaj mnie w to."

## Reaction types
- **perceptive** (A 80): sees patterns in posts and in the logs.
- **avoidant** by habit (laconic, tired): does not go looking for conflict.
- Exceptions: `help` with the forum is `open`; `triangulation` and `claim` are `deflect` ("ask them yourself"); `insinuation` is `deflect`; `pressing` is `shut`; `show_capture` of a forum post is `open` (he compares it to the logs); he is one of the people most likely to warn the forum.

## Topic privacy
| Topic | Level | Note |
|---|---|---|
| `family` | personal | |
| `home` | personal | |
| `work` | personal | |
| `money` | personal | |
| `health` | personal | tired, sleeps badly |
| `love` | private | |
| `hobby` | public | |
| `past` | private | |
| `plans` | personal | |
| `place` | public | |
| `person` | private | |
| `it` | personal | |
| `club` | personal | not in the club group |
| `forum` | public | |

## Starting facts
**work**
| Id | Level | PL | EN |
|---|---|---|---|
| f_jacek_01 | personal | Pracuje na zmiany w zakładzie przemysłowym; co drugi tydzień ma popołudniówkę do wieczora. | Works shifts at a factory; every other week he has an afternoon shift into the evening. |

**forum**
| Id | Level | PL | EN |
|---|---|---|---|
| f_jacek_02 | public | Moderuje forum Piksel w wolnym czasie. | Moderates the Piksel forum in his free time. |
| f_jacek_03 | personal | Zamknął wątek 218 o klubie, bo ludzie kłócili się od rana. | Locked thread 218 about the club because people had been arguing since morning. |
| f_jacek_04 | secret | Wie, kto stoi za anonimowym kontem Bartek_W, i nikomu tego nie powiedział. | Knows who is behind the anonymous account Bartek_W and has told nobody. |

**money**
| Id | Level | PL | EN |
|---|---|---|---|
| f_jacek_05 | personal | Opłaca domenę forum z własnych pieniędzy i trochę mu to doskwiera. | Pays the forum's domain fee from his own pocket and it nags him a little. |

**home**
| Id | Level | PL | EN |
|---|---|---|---|
| f_jacek_06 | personal | Mieszka sam w mieszkaniu na skraju miasta i śpi w dzień, gdy ma nocną zmianę. | Lives alone in a flat on the edge of town and sleeps by day when on a night shift. |

**family**
| Id | Level | PL | EN |
|---|---|---|---|
| f_jacek_07 | personal | Siostra mieszka w mieście z dwójką dzieci; odwiedza ich w niedzielę. (tło) | His sister lives in town with two children; he visits on Sundays. (background only) |

**health**
| Id | Level | PL | EN |
|---|---|---|---|
| f_jacek_08 | personal | Ostatnio mało śpi i jest zmęczony. | Lately he sleeps little and is tired. |

**hobby**
| Id | Level | PL | EN |
|---|---|---|---|
| f_jacek_09 | public | Gra w stare strategie i pije dużo herbaty. | Plays old strategy games and drinks a lot of tea. |

**past**
| Id | Level | PL | EN |
|---|---|---|---|
| f_jacek_10 | private | Kiedyś zbanował jednego użytkownika po ostrej kłótni i dostał za to wiele wiadomości. | Once banned a user after a heated row and received many messages for it. |

**plans**
| Id | Level | PL | EN |
|---|---|---|---|
| f_jacek_11 | personal | Chciałby oddać część moderacji komuś innemu, gdy dostanie stałą zmianę dzienną. | Would like to hand part of the moderation to someone else when he gets a fixed day shift. |

**love**
| Id | Level | PL | EN |
|---|---|---|---|
| f_jacek_12 | private | Jest sam i nie szuka nikogo. | He is on his own and not looking for anyone. |

## Routine
Shift weeks: `floor(day/7)` even (day 0 is a Friday, 1 Sep 2006); the weekday statuses below follow `ROUTINE.jacek.shift` and `.wd`.

| When | Status | Place |
|---|---|---|
| Shift week, daytime | not in chat | `outside` (factory) |
| Shift week, weekday 18:15 | offline | `outside` (afternoon shift) |
| Shift week, weekday 22:00 | online | `home` |
| Normal week, weekday 18:15 | online | `home` |
| Normal week, weekday 21:00 | away | `home` |
| Normal week, weekday 21:30 | online | `home` |
| Weekend | online | `home`; Sunday visit to his sister (`outside`) |
(No offline slot; the game day ends first.)

## Groups
`forum`.

## Relations
| With | T / C | Why |
|---|---|---|
| adam | fair / acquainted | forum acquaintance |
| marta | fair / acquainted | the club thread on the forum |
| robert | solid / close | run the forum together |
| ania | fair / acquainted | the photo take-down |
| piotr | fair / acquainted | forum game threads |
| kasia | fair / distant | forum reader only |
| tomek | fair / distant | nods, same estate |
| ewa | fair / acquainted | hall notices go on the forum |

## Secrets
- f_jacek_04 (who is Bartek_W): the identity is not given in the sheet; the game may assign it from the nine or the pool at timeline start (assumption below); allowed.

## Never talks about
Who is behind anonymous accounts; his love life; will not repeat a user's private messages.

## Sample lines
- *"hej. po zmianie, padam"*
- *"kulturalnie prosze. watek zamkniety"*
- *"nie mieszaj mnie w to."*

## Assumptions
- Robert is the forum's technical admin, Jacek the moderator (README, inconsistency 1).
- The identity behind `nick_bartek_w` is left open: the timeline may draw it from `robert`, `jacek` themselves, or an unnamed reader; the pool says "linked to jacek, robert".
- The sister and her two children are background only, never a target.
