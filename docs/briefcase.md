# Aktówka (Briefcase): It's map of the town

**Status:** implemented in `prototype/js/briefcase.js` (model and window), `prototype/css/briefcase.css`. Owner decision 6 in [interface-review.md](interface-review.md).

## Purpose

The Windows Briefcase kept copies of files and showed each copy's state against the original. Here It carries copies of people and of what people think, and the originals live in the town. The Aktówka is the one view of all characters and the links between them: It's mind map and crime map. From it It sees where to strike.

## Two layers

| Layer | What it is | Visible in play |
|---|---|---|
| **It's copies** | everything It heard, saw, was told or told: profile copies, conversations, screenshots, "X knows Y: predicate" entries with a confidence and a source | yes, this is the whole Briefcase |
| **The town's originals** | `state.world.beliefs`, the real beliefs, with their real confidence and spread | never; dev mode only (checkbox "Pokaż prawdę (debug)") |

A belief between two people that It never heard about is **absent** from the map. The model reads only: `state.world.log` claims from It, captures It owns, `state.chats`, `state.briefcase.known` (entries added by `Briefcase.learn`, for stalking, informants and talks), and the public town graph.

## States per item

Windows words: "Aktualny" (Up-to-date), "Wymaga aktualizacji" (Needs updating), "Sierota" (Orphan). Computed from It's data only, in this order:

| State | Rule |
|---|---|
| **Sierota** | the person (holder or subject) has left town: `world.departed`, or the entry was marked `gone` |
| **Wymaga aktualizacji** | age over 4 days; or second-hand (2 or more source hops, `hops >= 2`); or contradicted: It has a newer entry about the same holder and subject with a different predicate of the same category, or the entry is marked `denied` |
| **Aktualny** | none of the above |

Age is `state.day - item.day`. The state never says "true" or "false": "Aktualny" means It believes the copy is current.

## Items

| Kind | Source word | Day |
|---|---|---|
| Profile copy of a person | Profil | last chat day with them (or day 0) |
| Conversation | Rozmowa | last message day |
| Screenshot (capture It owns) | Zrzut | capture day |
| What It told X about Y | Powiedziane przez It | claim day |
| What It heard or saw about X knowing Y | Usłyszane / Zobaczone / Informator / Stalking | entry day |

## The map

- **Nodes:** It in the middle; the nine people in a ring grouped by circle (klub, praca, rodzina/dom, miasto). Side characters appear only when It knows something about them.
- **Relation edges** (thin grey): the town graph, labelled by circle: friends, family, coworkers.
- **Knowledge edges:** arrow from the holder to the subject, short predicate label, **only as far as It knows them**. One edge per holder and subject (several predicates are listed on hover).
- **Confidence by words and line style, no numbers:** "pewne" (solid, dark green), "chyba" (dashed, amber), "plotka" (dotted, grey-blue). States "Wymaga aktualizacji" draw lighter; "Sierota" with a cross.
- **Click a person:** the side list shows It's items about them with state words. **Hover an edge:** what It thinks is known and from where ("od Ciebie", "z rozmowy", "z pogłoski").
- **Lista view:** table Nazwa, Osoba, Źródło, Stan, Data.

## Where to strike (hints from It's copy only)

| Hint | Derived from |
|---|---|
| **Słabe ogniwo** (weak link) | X is known to think badly of Y (heavy predicate, confidence "chyba" or better): X and Y distrust each other |
| **Droga plotki** (gossip path) | X was told something and knows Z, who is not known to have it; or X is known as a gossip |
| **Sprawdzi** (would verify) | someone who questioned a claim It made ("skąd to wiesz?") |
| **Nietknięty** (untouched) | a person It never told anything and has no entry about |

Hints name people and a reason in words. They are suggestions, not an action, and can be wrong because the copy can be stale.

## Boundaries

- No meters or percentages in normal play: words, line styles, colours.
- No identity, sexual-offence or health claims: predicates come from the catalog, which excludes them.
- Dev mode (`?dev`) only: "Pokaż prawdę (debug)" overlays the real beliefs as dashed violet lines and marks It's wrong copies.
- "Aktualizuj wszystko" explains only: "It musiałby to sprawdzić: stalking zabiera czas." There is no action yet.

## The reckoning (later)

At the season's end the Briefcase "synchronises" ("Synchronizuj"): every wrong copy is shown next to the original. That is the reckoning screen in the same window. `Briefcase.model(state, {truth:true})` already returns the truth edges and the mismatch flags that screen needs.
