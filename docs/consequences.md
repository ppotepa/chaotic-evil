# Consequences: life domains and the ladder

**Status:** the *Implemented in v0.6-dev* section is in the prototype and tested. The rest is specification.

## Principle

Nothing here is shown as a number, stage name or meter. The player sees only traces: messages that change tone, a status line, a refusal letter, a forum thread, a note in the Courier. EGO reacts at a few transitions and describes It's own perception. It is not a score and it does not reward harm.

## Domains

Each NPC has eight domains with five stages (0 to 4). The model chooses which concrete event happens (`LIFE`), the engine decides whether the move is allowed ([wcl.md](wcl.md)). A stage rises by one at a time. A reversal can lower stages in a domain until its stage 3.

| Domain | 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| **work/study** | normal | interviews drag on | refusals ("the post is already filled") | nobody in the area will hire | leaves for work abroad |
| **money** | normal | no one lends | debts called in | cut off from collections and the club account | public demand for payment, enforcement |
| **home/family** | calm | "what are people saying?" | arguments, a parent in tears | partner moves out, family withdraws | moves away from the family home |
| **friends** | one of us | fewer invitations | conversation stops when they enter | dropped from the group, no replies | alone |
| **club/places** | regular | "better not come for now" | suspended | excluded, banned from the hall | |
| **institutions** | neutral | questions (HR, treasurer, local constable) | review or summons | closed doors (no reference, a file exists) | |
| **digital** | normal | removed from contact lists | forum ban, bad comments on auctions | nickname mocked in threads | account abandoned |
| **street** | unnoticed | whispers in the shop | mentioned in the Courier | "that's the one who..." | |

Domains without stage 4 end at 3.

### How a label becomes domains

Each predicate lists its domains in [rumour-catalog.md](rumour-catalog.md). A belief held by enough listeners (the engine's *spread* threshold) permits the first step in each of its domains. Heavier predicates permit higher stages. A domain moves only if a belief with sufficient confidence and weight exists in a circle that can touch it (a belief that stays among friends cannot cut a person off from the hall).

## Ruin

An NPC is **RUINED** when every domain that the NPC's situation includes is at its final stage and no circle in the town still listens. The outcome is departure: a sister in another city, work abroad (a real feature of 2006), a new life. It is never death or self-harm, and the model is told so ([overmind-llm.md](overmind-llm.md)). Departure is final for the season and gets an epilogue line. EGO says `RUINED!!`. Before that, EGO appears at act changes only, not at every step.

Reversal is possible until a domain reaches stage 3 in work, friends or club. A strong defence (see [rumour-catalog.md](rumour-catalog.md#defences-of-the-target)), a high-Trust ally or the discovery of a cropped capture turns the thread toward It (`BACKFIRE!`, `BUSTED!`).

## Traces in the interface

| App | Trace |
|---|---|
| Messenger | status line (the buddy's description), reply latency, who writes first, tone |
| Mail | letters from institutions, anonymous street notes, replies to It |
| Browser | forum threads, Courier notes, auction comments |
| My Documents | captures with their provenance, never the hidden state |
| Phone | numbers that stop answering, a voicemail from a side character |

## Implemented in v0.6-dev

The prototype contains a first version: a 12-step ladder per rumour thread (`advanceLadder` in `prototype/index.html`, tests in `tests/ladder.test.cjs`). It is the scaffold that the domains above replace.

- A doubt choice seeds a thread on the episode's focus person. Knowers are added from Overmind relays and then from a fixed spread order per person.
- Heat (doubt choices on the same person, own relays, cropped captures mailed to someone) decides the pace and the outcome of the confrontation. A thread climbs at most one stage per day.
- A confrontation after stage 7 resolves by comparing the target's Integrity and Resilience (plus context choices) with pressure from heat. The target either reverses it, or is cut off. A cropped capture shown to a contact with Awareness 75 or more reverses it against It (`BUSTED!`).
- Stages 8 to 11 (cut off, cornered, the street talks, ruined) produce a message, a mail, a forum post, a Courier note and a final departure message. `RUINED!!` in the finale now depends on this ladder.
- Authored content is in the block between `LADDER_CONTENT_START` and `LADDER_CONTENT_END`, in two registers (casual and proper) with declined Polish names.
- Playtest sample (all-doubt run): one NPC reaches the end, two are reversed, the rest stall in the middle. All-context play creates no threads.

The migration plan is in [llm-roadmap.md](llm-roadmap.md): the ladder becomes the offline fallback, and the domains replace stages 5 to 11 once WCL and the catalog exist.
