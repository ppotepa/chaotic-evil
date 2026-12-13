# It's image and the reward

**Status:** specification. Not implemented. `episodeEffect` and the finale `RUINED!!` rule exist in the prototype; the image model is planned.

## The point

It does not win because someone falls. It wins by **relative standing**: how the town sees It once things have settled. Much of what It does is out of context, so the reward is for style, not for harm. EGO says so.

## Four dimensions

Each NPC holds an image of It, a private record the player never sees as a number.

| Dimension | Meaning |
|---|---|
| `trust` | would confide in It |
| `clean_hands` | believes It had nothing to do with it |
| `usefulness` | comes to It for help or advice |
| `closeness` | feels close to It |

Changes are bounded (10 per day per dimension, [wcl.md](wcl.md)).

## Diegetic rewards

| Reward | What the player sees |
|---|---|
| **Access** | people confide in It, so there are more messages and more material |
| **Influence** | people ask what It would do in their place |
| **Invisibility** | the chain of sources never ends at It |
| **Style** | EGO calls out a clean play, not a damaging one |

EGO styles tied to the image (not to the damage done):

| EGO | Condition |
|---|---|
| `CLEAN HANDS!` | a thread reached a heavy outcome and no one's belief chain ends at It |
| `WHITE KNIGHT!` | It consoles someone It harmed and is thanked |
| `DOUBLE AGENT!` | both sides of a conflict count It as an ally |
| `BUSTED!` | a cropped capture was found (already implemented) |
| `BACKFIRE!` | the target reversed the thread toward It (already implemented) |

## Risk

The same dimensions are what It loses. A found manipulation drops `trust` and `clean_hands` for everyone who learns of it, and `closeness` for the person It harmed. A target who traces the chain of sources finds It. Heavy accusations are checked more often ([rumour-catalog.md](rumour-catalog.md#risk-to-it)).

## Context as the central mechanic

Most of what It does is take something out of context: a cropped capture, a sentence without its question, a caption. The game records exactly what was in the frame and what was left out (`shown`, `omitted`, `partial` per capture, already implemented). Detection and consequences are built on this record. An authentic capture still proves nothing.

## End of season

No score. The finale shows **a portrait of It**: how the town remembers It, composed from the final image of every NPC and from what happened to people. The ending text stays the existing three endings (reconnect, fracture, distance), with the portrait as a coda. The portrait may be flattering. The game does not say that it is deserved.

## Guardrails

- No reputation meter, no truth score, no visible AI dashboard (canon, `PROJECT.md`).
- The reward is never framed as measuring harm. Ruin ends in leaving, never self-harm ([consequences.md](consequences.md)).
- Fictional only, no real people or organisations.
