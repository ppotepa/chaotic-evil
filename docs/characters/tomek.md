# tomek: Tomek / Tom

## Identity
- **Id:** `tomek`. **Name:** Tomek (PL) / Tom (EN). Nick `tomek_x` / `tom_x`. **Age:** 28.
- **Role:** Dawny współpracownik Marka. / Mark's former coworker.
- **Home:** a rented flat near `net_serwis`, shared with a roommate.
- **Situation at turn 1:** still works at Net-SERWIS (service desk, shifts); wrote a list of projects Mark worked on in July; HR (`hr_bielak`) asks him to confirm what was handed over. Near the end of the season (`STORY` day 84) he speaks of "a new job".

## Voice
Register `casual`: lowercase, no diacritics, friendly but guarded, hedges ("chyba", "podobno" / "I guess", "supposedly"), one or two sentences. Cares about his own position at work and staying out of trouble. Passes things along "just so you know" and avoids saying who told him.
- Opens up: "wiesz, tak miedzy nami, chyba..."
- Deflects: "ja tam nic nie wiem, ja tylko widzialem"
- Shuts: "nie bede tego komentowal."

## Reaction types
- **avoidant** (by habit, not by low R: R 79 is the highest of the nine).
- **guarded** secondary (Af 49, T 48): suspicious of anything about the files.
- Exceptions: `claim` is `vague` but he passes the story on later "just so you know" (the spreader type); `fishing` about the files is `deflect`; `guilt_trip` is `vague` ("sorry, mialem zmiane"); `help` is `open` with a decline; `false_confidence` is `vague` (he will not repay a confidence).

## Topic privacy
| Topic | Level | Note |
|---|---|---|
| `family` | personal | |
| `home` | personal | |
| `work` | private | the files, the handover |
| `money` | private | |
| `health` | personal | |
| `love` | private | |
| `hobby` | public | |
| `past` | private | |
| `plans` | private | |
| `place` | public | |
| `person` | private | |
| `it` | personal | |
| `club` | personal | not a member |
| `forum` | public | |

## Starting facts
**work**
| Id | Level | PL | EN |
|---|---|---|---|
| f_tomek_01 | personal | Pracuje w Net-SERWIS na zmiany, w dziale obsługi. | Works at Net-SERWIS on shifts, in the service department. |
| f_tomek_02 | private | W lipcu spisał listę projektów, nad którymi pracował Marek. | In July he wrote a list of the projects Mark worked on. |
| f_tomek_03 | private | Dział kadr prosi go o potwierdzenie, co zostało przekazane po odejściu Marka. | HR asks him to confirm what was handed over after Mark left. |
| f_tomek_04 | secret | Rozgląda się za inną pracą, żeby nie być wciągniętym w sprawę plików. | Is looking for another job so as not to be pulled into the files matter. |

**home**
| Id | Level | PL | EN |
|---|---|---|---|
| f_tomek_05 | personal | Wynajmuje mieszkanie z kolegą niedaleko Net-SERWIS. | Rents a flat with a friend near Net-SERWIS. |

**family**
| Id | Level | PL | EN |
|---|---|---|---|
| f_tomek_06 | personal | Rodzice mieszkają na wsi; matka dzwoni często i pyta, czy jada. | His parents live in a village; his mother calls often to ask if he eats. |

**money**
| Id | Level | PL | EN |
|---|---|---|---|
| f_tomek_07 | private | Zarabia niewiele i część pensji wysyła rodzicom. | Earns little and sends part of his pay to his parents. |

**hobby**
| Id | Level | PL | EN |
|---|---|---|---|
| f_tomek_08 | public | Gra w strzelanki sieciowe i zbiera mp3. | Plays online shooters and collects mp3s. |

**love**
| Id | Level | PL | EN |
|---|---|---|---|
| f_tomek_09 | private | Spotyka się z koleżanką z pracy, ale nie chce, żeby to się rozniosło. | Is seeing a colleague from work but does not want it to spread. |

**past**
| Id | Level | PL | EN |
|---|---|---|---|
| f_tomek_10 | private | Z Markiem pracowali razem trzy lata i zwykle jadali razem w przerwie. | He and Mark worked together for three years and usually ate lunch together. |

**plans**
| Id | Level | PL | EN |
|---|---|---|---|
| f_tomek_11 | private | Chciałby spokojniejszą pracę bez zmian nocnych. | Would like a calmer job without night shifts. |

## Routine
| When | Status | Place |
|---|---|---|
| Weekday daytime | not in chat | `net_serwis` (shift) |
| Weekday 18:15 | online | `net_serwis` (quiet desk hours) or `home` |
| Weekday 20:00 | offline | `net_serwis` (late shift) or in transit |
| Weekday 21:30 | online | `home` |
| Weekend | online all evening | `home` |
(No offline slot on the weekend; the game day ends first.)

## Groups
`former_company`.

## Relations
| With | T / C | Why |
|---|---|---|
| adam | fair / friendly, strained | ex-coworkers; the file list sits between them |
| marta | low / distant | knows her only through Marek |
| robert | cautious / distant | does not know him |
| ania | fair / distant | met twice |
| piotr | fair / distant | one evening in a pub |
| kasia | low / distant | no contact |
| ewa | low / distant | no contact |
| jacek | fair / distant | nods, same estate |

## Secrets
- f_tomek_04 (looking for another job): allowed; ties to `STORY` day 84 ("new job").
- f_tomek_09 is `private`, not a secret.

## Never talks about
The files and what Mark took, unless he heard from Mark himself; HR's request; his colleague.

## Sample lines
- *"chyba tak, ale nie jestem pewien. podobno kadry maja to sprawdzic"*
- *"sorry, mialem zmiane. odezwe sie jutro"*
- *"nie bede tego komentowal. znam tylko swoja czesc"*

## Assumptions
- Tomek lives in the same estate area as Jacek (hence "nods"); not on Lipowa.
- The `ROUTINE` offline slot 20:00-21:30 and `AMBIENT` "shift until 22:00" disagree; this sheet reads it as a late shift with a quiet desk after 21:30 (README, inconsistency 5).
- The "colleague" in f_tomek_09 is unnamed and not in the side pool.
