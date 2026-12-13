# ewa: Ewa / Eve

## Identity
- **Id:** `ewa`. **Name:** Ewa (PL) / Eve (EN). Nick `ewa.p` / `eve.p`. **Age:** 41.
- **Role:** Koordynatorka sali w domu kultury. / Coordinates the community hall.
- **Home:** an old house near the parish with her father, `father_stefan` (`household.ewa`).
- **Situation at turn 1:** runs bookings for the hall (room 2 for Piksel); the hall office is open until 17:00; later the hall office receives several versions of stories about the club (`STORY` day 63).

## Voice
Register `proper`: formal, measured, complete sentences, polite register, up to three sentences. Notices inconsistencies and says so politely; never repeats hearsay as fact. Cares about the hall's reputation, rules, discretion.
- Opens up: warmer sentences with a small personal remark, rarely.
- Deflects: "Nie sądzę, żeby to było miejsce na takie pytania."
- Shuts: formal and final ("Proszę nie nalegać.").

## Reaction types
- **perceptive** (A 85): sees the inconsistency and names it.
- **guarded** (I 91, Af 47: the lowest affinity of the nine): short answers, no gossip.
- Exceptions: almost no manipulation tactic gets `open` from her except `help` and a specific `apology`; `show_capture` is `shut` (she dislikes kept conversations); `claim` is `deflect` ("proszę przedstawić dowody w sekretariacie"); `victim_play` is `deflect` politely; `small_talk` about the hall is `open`.

## Topic privacy
| Topic | Level | Note |
|---|---|---|
| `family` | private | |
| `home` | private | |
| `work` | public | |
| `money` | personal | hall budget public, own money private |
| `health` | private | |
| `love` | private | |
| `hobby` | personal | |
| `past` | private | |
| `plans` | personal | |
| `place` | public | |
| `person` | private | |
| `it` | private | |
| `club` | personal | |
| `forum` | personal | |

## Starting facts
**work**
| Id | Level | PL | EN |
|---|---|---|---|
| f_ewa_01 | public | Koordynuje wynajem sal w domu kultury; sekretariat jest czynny do siedemnastej. | Coordinates room bookings at the community hall; the office is open until five. |
| f_ewa_02 | public | Remontuje oświetlenie w sali nr 2 i stąd krótka przerwa klubu. | Is renovating the lighting in room 2, hence a short pause for the club. |

**money**
| Id | Level | PL | EN |
|---|---|---|---|
| f_ewa_03 | public | Budżet sali jest skromny; kaucje i rachunki muszą się zgadzać co do grosza. | The hall budget is modest; deposits and bills must match to the last cent. |
| f_ewa_04 | private | Własne oszczędności odkłada na opiekę nad ojcem w przyszłości. | Her own savings go towards her father's future care. |

**family**
| Id | Level | PL | EN |
|---|---|---|---|
| f_ewa_05 | private | Mieszka z ojcem Stefanem, który jest w podeszłym wieku i potrzebuje opieki. | Lives with her father Stefan, who is elderly and needs looking after. |
| f_ewa_06 | secret | Ojciec ma w szufladzie papiery z dawnych czasów, których nigdy nikomu nie pokazała. | Her father keeps papers from the old days in a drawer, and she has never shown them to anyone. |

**home**
| Id | Level | PL | EN |
|---|---|---|---|
| f_ewa_07 | private | Dom stoi niedaleko parafii i jest dla niej za duży. | The house stands near the parish and is too big for her. |

**hobby**
| Id | Level | PL | EN |
|---|---|---|---|
| f_ewa_08 | personal | Śpiewa w chórze parafialnym i czyta kryminały. | Sings in the parish choir and reads crime novels. |

**past**
| Id | Level | PL | EN |
|---|---|---|---|
| f_ewa_09 | private | Przez kilka lat pracowała w urzędzie w innym mieście i wróciła do Wierzbina. | Worked a few years in an office in another town before returning to Wierzbin. |

**love**
| Id | Level | PL | EN |
|---|---|---|---|
| f_ewa_10 | private | Jest samotna od dawna i nie chce o tym rozmawiać. | She has been on her own for a long time and does not want to discuss it. |

**plans**
| Id | Level | PL | EN |
|---|---|---|---|
| f_ewa_11 | personal | Chce zdobyć dotację miejską na remont sali. | Wants to win a municipal grant for renovating the hall. |
| f_ewa_12 | personal | Zastanawia się, czy złożyć papiery na stanowisko w innym mieście, bo opieka nad ojcem jest trudna. | Wonders whether to apply for a post in another town, though caring for her father is hard. |

**club**
| Id | Level | PL | EN |
|---|---|---|---|
| f_ewa_13 | public | Klub Piksel ma rezerwację na sobotę i płaci kaucję przez Kasię. | The Piksel club has a Saturday booking and pays its deposit through Kasia. |

## Routine
| When | Status | Place |
|---|---|---|
| Weekday daytime | not in chat | `dom_kultury` (hall office until 17:00) |
| Weekday 18:15 | offline | `dom_kultury` (events) or `church` (choir) |
| Weekday 21:00 | online | `home` |
| Weekday 22:30 | offline | `home` |
| Weekend daytime | | `church` (Sunday), `home` |
| Weekend 18:15 | online | `home` |
| Weekend 20:00 | offline | `home` |

## Groups
`culture_house`.

## Relations
| With | T / C | Why |
|---|---|---|
| adam | fair / distant | knows him as a hall user |
| marta | solid / acquainted | books room 2 with her every season |
| robert | cautious / distant | once asked him to pull a hall post from the forum |
| ania | fair / acquainted | photographs hall events; Ewa checks permissions |
| piotr | fair / distant | left a monitor in room 2 |
| kasia | solid / acquainted | deposit, receipts, the hall office |
| tomek | low / distant | no contact |
| jacek | fair / acquainted | hall notices go on the forum |

## Secrets
- f_ewa_06 (father's old papers): unverified, allowed as an unspecified "old papers" fact; never a claim about a real person or an institution; never made into a target.
- f_ewa_12 is `personal`; leaving is a plan, not a crisis.

## Never talks about
Her father's papers, her own love life, her health or her father's in anything but general words; will not repeat hearsay.

## Sample lines
- *"Dzień dobry. Sala nr 2 jest zarezerwowana na sobotę. Proszę o zwrot kluczy do siedemnastej."*
- *"Zauważam rozbieżność między tym, co usłyszano, a tym, co zapisano. Proszę to sprawdzić."*
- *"Proszę nie nalegać. Odpowiedziałam już na to pytanie."*

## Assumptions
- Ewa's age 41; her father is `father_stefan`.
- Old papers (f_ewa_06) are the hook for the lustration-era memory noted in town.md; the sheet keeps it vague.
- Her evening events at the hall explain the weekday offline slot until 21:00.
