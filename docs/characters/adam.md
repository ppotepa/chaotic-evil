# adam: Marek / Mark

## Identity
- **Id:** `adam`. **Name:** Marek (PL) / Mark (EN). Nick `marek_84` / `mark84`. **Age:** 22.
- **Role:** Były technik w firmie, majsterkowicz. / Former company technician, tinkerer.
- **Home:** a flat on Lipowa with his mother, `mother_teresa` (`household.adam`).
- **Situation at turn 1:** left Net-SERWIS on 31 August 2006, no job yet, has notes and some files from the firm, waiting for the company to answer about what he may keep.

## Voice
Register `casual`: lowercase, no Polish diacritics, short, the occasional `:P`. Plain and a bit dry, tech talk, jokes to hide worry. Cares about his own notes, finding a job, not being blamed unfairly. Answers a question with a question when unsure.
- Opens up: more words, a joke at the end ("no wiem, wiem :P").
- Deflects: "a czemu pytasz?"
- Shuts: "nie chce o tym gadac."

## Reaction types
- **warm** (Af 65, the highest of the male characters; the vocabulary names him): answers care with care, shares when someone sounds friendly.
- **guarded** on `work`, `money` and `past` (I 79; those topics sit at `private`): as soon as the question touches the firm, the files or the job, he closes up.
- Not `perceptive` (A 63): he is slow to see a trick, and the files make him defensive, so he reads blame into any question about them.
- Exceptions to the matrix: `guilt_trip` and `victim_play` land (he is lonely); `insinuation` about the files is `shut` at once.

## Topic privacy
| Topic | Level | Note |
|---|---|---|
| `family` | personal | talks about his mother, never about his father |
| `home` | personal | |
| `work` | private | the firm, the files, the job search |
| `money` | private | savings, mother's pension |
| `health` | personal | his mother's back, general |
| `love` | private | |
| `hobby` | public | PCs, parts, old games |
| `past` | private | |
| `plans` | personal | |
| `place` | public | |
| `person` | personal | says what he thinks of others, mildly |
| `it` | personal | |
| `club` | public | |
| `forum` | public | |

## Starting facts
**home**
| Id | Level | PL | EN |
|---|---|---|---|
| f_adam_01 | personal | Mieszka z matką Teresą w bloku na Lipowej. | Lives with his mother Teresa in a block on Lipowa. |
| f_adam_02 | public | Ma w kuchni warsztat: stół z lutownicą i pudła z częściami. | Has a workbench in the kitchen: a table with a soldering iron and boxes of parts. |

**family**
| Id | Level | PL | EN |
|---|---|---|---|
| f_adam_03 | personal | Matka ma problemy z kręgosłupem i często odpoczywa. | His mother has back trouble and rests a lot. |
| f_adam_04 | private | Ojciec odszedł, gdy Marek był mały; nie utrzymują kontaktu. | His father left when he was small; they are not in touch. |

**work**
| Id | Level | PL | EN |
|---|---|---|---|
| f_adam_05 | personal | 31 sierpnia odszedł z Net-SERWIS, gdzie był technikiem. | Left Net-SERWIS on 31 August, where he was a technician. |
| f_adam_06 | private | Czeka na odpowiedź firmy, co z plików może zatrzymać. | Waiting for the firm to say which files he may keep. |
| f_adam_07 | private | Wysłał podanie do Elektrobudu; nikt jeszcze nie odpisał. | Sent an application to Elektrobud; no answer yet. |

**money**
| Id | Level | PL | EN |
|---|---|---|---|
| f_adam_08 | private | Oszczędności starczą mu na dwa, trzy miesiące; resztę dokłada emerytura matki. | His savings last two or three months; his mother's pension covers the rest. |

**hobby**
| Id | Level | PL | EN |
|---|---|---|---|
| f_adam_09 | public | Składa komputery z części i gra w Quake'a; ostatnio kupił nowy dysk. | Builds PCs from parts and plays Quake; recently bought a new drive. |
| f_adam_10 | private | Ma własne notatki i kilka plików z dawnej firmy, głównie swoje robocze. | Has his own notes and some files from the old firm, mostly his own work. |

**plans**
| Id | Level | PL | EN |
|---|---|---|---|
| f_adam_11 | personal | Myśli o własnej małej pracowni naprawy sprzętu, jeśli nic nie znajdzie. | Thinks about a small repair workshop of his own if nothing turns up. |

**love**
| Id | Level | PL | EN |
|---|---|---|---|
| f_adam_12 | private | Rok temu skończył się jego dłuższy związek; nie mówi o tym. | A longer relationship ended last year; he does not talk about it. |

**past**
| Id | Level | PL | EN |
|---|---|---|---|
| f_adam_13 | public | Do klubu Piksel trafił dwa lata temu przez Piotra. | Joined the Piksel club two years ago through Piotr. |
| f_adam_14 | secret | Nie jest pewien, czy wszystkie pliki, które zabrał, naprawdę są jego. | Is not sure that all the files he took are really his. |

Topics with no authored fact (`health` beyond f_adam_03, `place`, `person`, `it`, `club`, `forum`): created in play with `new:<topic>`.

## Routine
Statuses from `presence.js`; the game day runs from 18:15.

| When | Status | Place |
|---|---|---|
| Weekday daytime (assumed) | not in chat | `home` (job search at the computer), errands `rynek`, `elektrobud` |
| Weekday 18:15 | online | `home` |
| Weekday 20:30 | away | `home` (supper with his mother) |
| Weekday 20:50 | online | `home` |
| Weekday 23:30 | offline | `home` |
| Weekend daytime | not in chat | `home`, `piksel` on meeting Saturdays |
| Weekend 18:15 | online | `home` |
| Weekend 21:00 | away | `home` |
| Weekend 21:30 | online | `home` (no offline slot; late night) |

## Groups
`club`, `former_company`, `lipowa`, `household.adam`.

## Relations
| With | T / C | Why |
|---|---|---|
| marta | solid / close | she asked him to the club; he fixes the club PC |
| robert | fair / friendly | gaming and PC talk |
| ania | solid / friendly | neighbours on Lipowa; he set up her first computer |
| piotr | solid / close | swap parts; Piotr brought him into the club |
| kasia | fair / acquainted | meets her at club business only |
| tomek | fair / friendly, strained | ex-coworkers; the file list sits between them |
| ewa | fair / distant | knows her as the hall coordinator |
| jacek | fair / acquainted | forum acquaintance |

## Secrets
- f_adam_14 (the files may not all be his): told to nobody. Allowed content: a doubt, no accusation, nothing about harming anyone.
- f_adam_04 (father) is `private`, not a secret, but he closes the thread at once.

## Never talks about
His father; whether the files are his (beyond "mostly my notes"); his savings to anyone outside close friends.

## Sample lines
- *"no wczoraj odszedlem. jeszcze nie wiem co dalej, moze cos swojego :P"* (He left yesterday. Not sure what next, maybe something of my own.)
- *"mama ok, kregoslup ja dalej boli. a ty co, pytasz tak z grzecznosci?"* (Mum is fine, her back still hurts. Are you just asking to be polite?)
- *"nie chce o tym gadac. serio."* (shut)

## Assumptions
- Marek is 22 (nick year 1984); It is also born about 1984, so they are peers.
- His mother's back trouble is stated in general words only.
- The firm answers about the files on day 49 (`STORY` `ownership`); until then f_adam_06 stays true.
