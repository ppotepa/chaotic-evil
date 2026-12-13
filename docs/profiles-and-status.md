# Profiles and status

**Status:** design. `profiles.js` in the lab turns town state into what the messenger shows. Ids follow [world-vocabulary.md](world-vocabulary.md); the source of every value is the town ([town-map.md](town-map.md)).

## What the player reads

The player reads a person's reflection and nothing else. A profile is computed, never stored as authored text: `profileOf(town, personId, day)` returns the fields below for that day.

| Field | Meaning |
|---|---|
| `nick` | the nickname shown in the contact list |
| `avatarSeed` | seed for the generated avatar |
| `ageShown` | age as written; may differ from the real age by 1-5 years |
| `city` | `Wierzbin` |
| `about` | one short line, PL and EN |
| `interests` | 2-4 words (games, photos, motorbikes, the club) |
| `status` | `online`, `away`, `offline` (and `invisible` as seen from the messenger rules) |
| `statusText` | `{pl, en, reveals: [topic ids]}` |
| `statusHistory` | the last 14 entries `[{day, pl, en, reveals}]` |
| `lastSeen` | `{day, minute}` of the last time the person was online |

`ageShown` and `about` are the person's own presentation and may be wrong or boastful. `status`, `statusText` and `lastSeen` are the honest traces of the day plan.

## Status texts and their triggers

A status text is the one-line description in the contact list, written in the person's voice: casual speakers write without Polish diacritics ("nie pytajcie", not "nie pytajcie" with accents; "szukam pracy", "wyjazd"), careful speakers use them. A text is chosen by the first trigger that fires for that person on that day.

| Trigger | Example PL | Example EN | `reveals` |
|---|---|---|---|
| night shift | "znowu nocka..." | "night shift again..." | `work` |
| job lost or looking | "szukam pracy, cos by sie znalazlo" | "looking for a job, anything would do" | `work`, `money` |
| mood down | "nie pytajcie" | "don't ask" | `plans` |
| event coming | "w piatek spotkanie w klubie" | "club meeting on Friday" | `club` |
| hobby | "nowa karta graficzna, nareszcie" | "new graphics card, finally" | `hobby`, `money` |
| travel | "wyjazd do wujka, wracam w niedziele" | "visiting my uncle, back on Sunday" | `plans`, `family` |
| payday | "wyplata przyszla, dzis bez dyskusji" | "payday, no arguments today" | `money`, `work` |
| family, in general words | "u nas w domu zamieszanie" | "a bit of a mess at home" | `family` |
| none | (the last text stays, or empty) | | |

Rules for texts:
- A text about health is never written; family trouble is in general words only. No diagnoses and no medical detail ever appear (the `health` topic holds only authored facts).
- No identity, sexual or self-harm content; minors are background only.
- Texts are in the data files, never in code.

## `reveals`

Each text carries `reveals`, the topics it leaks. It is the link between the reflection and the stalking: when It reads a status text through `profile` or `status_history`, the topics in `reveals` become observations in `itFile` ([stalking.md](stalking.md)). The `reveals` of a text are what a careful reader could infer, not facts: "znowu nocka" reveals `work` (a night shift) with a confidence below 1.

## Status history and last seen

`statusHistory` keeps the last 14 days. A run of texts is a pattern: "szukam pracy" for two weeks, "nocka" every third day, "nie pytajcie" after payday. `lastSeen` is the last minute the person was online; with several days of it, a reader sees a routine: the same hours every weekday means an office or an evening job, and a gap of days means travel or having left town. Neither value shows a place.

## Presence and the messenger

Status follows the day plan: home and at the computer is `online`; home but busy, or at a computer job, `away`; work or a haunt elsewhere, commuting, sleeping, `offline` ([town-map.md](town-map.md)). The messenger's own rules (invisible towards a person who has grown suspicious of It, replies after a delay) stay as in [messenger-presence.md](messenger-presence.md).

## How eras change it

- **The 2006 messenger:** the fields above, in the contact list and a small profile window.
- **A wall (later era):** the profile gains a feed of posts and photos with comments; a post is a deed (`post`, `photo`) with its own `reveals`, and the feed is longer than 14 days. A reader sees friends of the friend, which opens a new source for stalking.
- **Group chats (later):** a person's status text appears in the group; their last activity in each group is a form of `lastSeen`.
- In every era the same principle holds: the player sees only the reflection of the town, never a map, and the bigger the surface, the more a careful reader can infer and the more a person reveals without meaning to.

## Boundaries

- No identity, sexual or health-diagnosis content in any field.
- Minors only as background; they have no profile that It can read or use.
- No self-harm in a status text or an about line.
- Intimidation stays social; no field shows a place the person is at right now, only what the person writes and when they were online.
