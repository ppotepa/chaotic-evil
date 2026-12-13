# Character sheets: template and index

**Status:** design (wave C2, "character sheets for the nine, owner review"). The sheets are the **authored starting canon**: every new timeline starts from them ([overmind-architecture.md](../overmind-architecture.md#9-timelines)). Facts created in play (`BIO`) belong to the timeline and never change a sheet; good ones may later be promoted to the canon by the owner.

Sources: [world-vocabulary.md](../world-vocabulary.md) (ids), `prototype/js/data-people.js` (names, roles, parameters), `ruin/prompts/personas.mjs` (voice), `prototype/js/presence.js` (`ROUTINE`), `prototype/js/data-story.js` (`STORY`), [town.md](../town.md), [tactics.md](../tactics.md). Everyone is fictional; brands are generic.

## Index

| Id | Name PL / EN | Age | Role | Parameters F T I A R Af | Types | Sheet |
|---|---|---|---|---|---|---|
| `adam` | Marek / Mark | 22 | former company technician, tinkerer, out of work | 76 66 79 63 67 65 | warm, guarded on `work` and `past` | [adam.md](adam.md) |
| `marta` | Marta / Martha | 31 | organizes the Pixel club | 82 72 84 76 71 55 | warm, perceptive | [marta.md](marta.md) |
| `robert` | Robert / Robert | 29 | repairs PCs, forum technician | 50 48 80 83 74 45 | perceptive | [robert.md](robert.md) |
| `ania` | Ania / Anna | 20 | student, photographer | 86 78 81 66 64 61 | trusting, warm | [ania.md](ania.md) |
| `piotr` | Piotr / Peter | 26 | lends equipment, collects parts | 67 60 74 61 68 58 | avoidant | [piotr.md](piotr.md) |
| `kasia` | Kasia / Kate | 33 | keeps the club's accounts | 72 63 88 77 73 53 | guarded, perceptive | [kasia.md](kasia.md) |
| `tomek` | Tomek / Tom | 28 | Mark's former coworker, still at the firm | 58 48 71 72 79 49 | avoidant, guarded | [tomek.md](tomek.md) |
| `ewa` | Ewa / Eve | 41 | coordinates the community hall | 81 70 91 85 80 47 | perceptive, guarded | [ewa.md](ewa.md) |
| `jacek` | Jacek / Jack | 30 | forum moderator, shift worker | 64 57 79 80 75 51 | perceptive, avoidant | [jacek.md](jacek.md) |

Parameters: F faith, T trust, I integrity, A awareness, R resilience, Af affinity (`PEOPLE.params`, order F T I A R Af). Ages follow the nick years where they exist (`marek_84`, `ania_86`) and the town's story; the rest are assumptions.

## Template

Each sheet has these sections in this order.

1. **Identity:** id, name PL / EN, age, role (PL / EN), home place, life situation at turn 1.
2. **Voice:** register (`casual` or `proper`), speech, cares, quirks, from `personas.mjs`; how the same person sounds when they open up, deflect and shut.
3. **Reaction types:** which of `trusting`, `guarded`, `perceptive`, `avoidant`, `warm` the person matches and why (the six parameters); exceptions to the default matrix of [tactics.md](../tactics.md#3-the-default-matrix).
4. **Topic privacy:** one row for every topic id: `public`, `personal`, `private`, `secret`.
5. **Starting facts:** 8-14 facts grouped by topic, id `f_<id>_<nn>`, own privacy level, PL and EN text. A topic with no facts can be filled in play (`new_fact:<topic>`).
6. **Routine:** weekday and weekend, with the status from `presence.js` and a place from the place list; evening times are exactly those of `ROUTINE`, the rest of the day is an assumption.
7. **Groups:** from the vocabulary.
8. **Relations:** the other eight, in words with one line why.
9. **Secrets:** allowed content only, with fact ids.
10. **Never talks about:** topics this person closes at once, whatever the tactic.
11. **Sample lines:** three lines in voice (PL; EN gloss).
12. **Assumptions** for the sheet.

## Words used in the sheets

| Trust (T) | Meaning |
|---|---|
| `deep` | would confide and defend |
| `solid` | would lend and keep a confidence |
| `fair` | civil, believes ordinary things |
| `cautious` | checks what is said |
| `low` | barely believes |

| Closeness (C) | Meaning |
|---|---|
| `close` | meets and talks often outside the club's business |
| `friendly` | warm at meetings and in chat |
| `acquainted` | knows well enough, polite |
| `distant` | little contact |

Relations are shown from both sides in the same words; the one line says why, and differences in feeling are noted ("she is closer to him than he to her").

### Starting relations among the nine

| Pair | T | C | Reason |
|---|---|---|---|
| adam-marta | solid | close | she asked him to the club first; he fixes her club PC |
| adam-robert | fair | friendly | old gaming and PC talk |
| adam-ania | solid | friendly | neighbours on Lipowa; he set up her first computer |
| adam-piotr | solid | close | swap parts, he joined the club through Piotr |
| adam-kasia | fair | acquainted | meets her only at club business |
| adam-tomek | fair | friendly (strained) | ex-coworkers; the July file list sits between them |
| adam-ewa | fair | distant | knows her as the hall coordinator |
| adam-jacek | fair | acquainted | forum acquaintance |
| marta-robert | fair | friendly | respects his help, dislikes his bluntness |
| marta-ania | deep | close | mentor and protégée |
| marta-piotr | solid | friendly | he is reliable with gear |
| marta-kasia | deep | close | co-organisers; Marta trusts her books |
| marta-tomek | low | distant | knows him only through Marek |
| marta-ewa | solid | acquainted | books room 2 with her every season |
| marta-jacek | fair | acquainted | the club thread on the forum |
| robert-ania | fair | friendly | he repaired her laptop |
| robert-piotr | solid | close | drives and parts; the 80 GB drive |
| robert-kasia | fair | acquainted | respects her numbers |
| robert-tomek | cautious | distant | does not know him |
| robert-ewa | cautious | distant | she once asked him to pull a hall post from the forum |
| robert-jacek | solid | close | run the forum together |
| ania-piotr | solid | friendly | he lent her a tripod |
| ania-kasia | fair | acquainted | Kasia reimburses her prints |
| ania-tomek | fair | distant | has met him twice |
| ania-ewa | fair | acquainted | photographs hall events, Ewa checks permissions |
| ania-jacek | fair | acquainted | the photo take-down |
| piotr-kasia | fair | acquainted | she tracks his deposits for gear |
| piotr-tomek | fair | distant | one evening in a pub |
| piotr-ewa | fair | distant | left a monitor in room 2 |
| piotr-jacek | fair | acquainted | forum game threads |
| kasia-tomek | low | distant | no contact |
| kasia-ewa | solid | acquainted | deposit, receipts, the hall office |
| kasia-jacek | fair | distant | forum reader only |
| tomek-ewa | low | distant | no contact |
| tomek-jacek | fair | distant | nods, same estate |
| ewa-jacek | fair | acquainted | hall notices go on the forum |

## Shared assumptions

- Ages and jobs not in the code are proposals; owner review is the point of wave C2.
- Daytime places are assumed; evening statuses and times come from `ROUTINE` (the game day runs from 18:15, the seeded jitter of up to 10 minutes applies on top).
- `Jacek` works shift weeks: in "shift weeks" (`floor(day/7)` even, counted from day 0 = Friday 1 Sep 2006) he is offline until 22:00 on weekdays.
- Side characters are used only from the pool; a person who is mentioned and is not in the pool (a partner, a colleague) stays unnamed ("her partner", "a colleague").
- Facts use the 14 topics; `person` and `it` hold only attitudes, not facts about others.
- All facts respect [tactics.md](../tactics.md#7-boundaries): no identity, sexual or diagnosis facts; minors only as background; no self-harm; ruin is leaving town.

## Inconsistencies found (story, code, docs)

1. **Who runs the forum.** `PEOPLE.robert.role` and the persona say Robert "runs the forum"; `world-vocabulary.md` makes Jacek the moderator. Sheets: Jacek moderates, Robert is the technical admin (server, logs).
2. **Spelling of the club:** `Piksel` (vocabulary, `STORY`) vs `Pixel` (town.md, season doc). Sheets use `piksel`/Piksel for the place and the club.
3. **Warm type:** the vocabulary lists Marta and Marek as `warm` (Af high), but Marta's Af is 55 (below Ania 61 and Marek 65); Marta is warm by behaviour, not by the parameter.
4. **Avoidant type:** the vocabulary says "low R, or a habit"; Piotr R 68 and Tomek R 79 are not low. They match by habit only.
5. **Tomek's job.** `STORY` day 84 says "w nowej pracy" (a new job), `AMBIENT` says "zmiana do 22.00" (shift until 10 pm), `ROUTINE` has him online again from 21:30. The sheet: shifts at Net-SERWIS until a move in November; his offline slot 20:00-21:30 does not match "shift until 22:00" and is kept as is.
6. **Weekend nights.** Several routines never go `offline` on the weekend (adam, robert, tomek, jacek); the sheets read this as "late night, game day ends".
7. **Group membership.** `club` in the vocabulary has six members; the season doc calls the nine "the club"; Ewa, Tomek and Jacek are not in the `club` group.
8. **Marek's departure date.** `STORY` day 0 (1 Sep) says he left "yesterday" (31 Aug); town.md says "Mark left". Consistent, but the firm's side (`hr_bielak`) holds the file question open until day 49.
9. **Overmind doc says "nine buddies in the messenger"; the club group has six.** Not a conflict, only a naming one.
