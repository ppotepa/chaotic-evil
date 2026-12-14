# It's image and the reward

**Status:** implemented in `prototype/js/game/world/` (`image.js`: `imgDelta`, `egoStyles`, `earnEgo`, `portrait`), no UI yet, see [world-model.md](world-model.md). `episodeEffect` and the finale `RUINED!!` rule exist in the prototype.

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

Changes are bounded (10 per day per dimension, [wcl.md](wcl.md)). The start values are Trust and Affinity from the NPC parameters for `trust` and `closeness`, 90 for `clean_hands` and 50 for `usefulness`.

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

## Implemented conditions

| EGO | Observable condition in the engine |
|---|---|
| `CLEAN HANDS!` | an NPC is heavy (a domain at stage 3 or departed), It started a claim about them, and none of the beliefs about them with the predicates that carried stage 2 and above (`why` of the life events) ends at It (`via` contains `it`). Accumulation blurs the chain, which is how this happens. |
| `WHITE KNIGHT!` | It claimed something about X, X reached stage 2 in some domain, It later wrote X a chat line with a consoling phrase (Polish or English list in `CONSOLE_RE`), and X's trust in It is higher than when the thread reached stage 2. |
| `DOUBLE AGENT!` | one NPC holds a belief of weight 2 or more at 50 or more about another, its chain contains It, and both have trust 60 or more and closeness 50 or more toward It. |

`portrait(state)` returns per NPC the image, a summary key (`untouched`, `whispered`, `shaken`, `cut_off`, `departed`) and the domains, plus the styles earned. A found manipulation (`detect`, `compare`) costs the finder -10 `trust` and -10 `clean_hands` and the person framed -10 `closeness`; a trace along `via` that ends at It costs the target -10 on trust, clean_hands and closeness and every NPC on the chain -5 clean_hands (all bounded by the day limit).
