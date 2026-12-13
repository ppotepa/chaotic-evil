# What is left to do

State on 2026-12-13. An arrow means "needs". Work starts from nodes with nothing left to wait for. The game changes only in group C; everything before it is documents and the standalone lab.

```mermaid
graph TD
  subgraph O[Owner decisions]
    O1[Years: 52 turns = 26 years, or 40 turns]
    O2[Turn 1: 90 days or half a year]
    O3[Club: Piksel or Pixel; 6 or 9 members]
    O4[Who is nick_bartek_w]
    O5[Review the nine character sheets]
  end

  subgraph A[Documents]
    A1[town-map: districts, streets, buildings, flats, ~100 places, addresses, jobs, neighbours, generator]
    A2[profiles-and-status: profile, status text, history, last seen, eras]
    A3[stalking: through the screen and through informants]
    A4[principle: the town is the source, the contact list is its reflection]
    A5[vocabulary: recruit, ask_watch, watch, how-do-you-know, being-watched]
  end

  subgraph B[Lab]
    B1[map.js: town generator from the seed]
    B2[routines with places; presence follows from place]
    B3[profiles and status texts from the town state]
    B4[stalking in the town sim: screen and informants]
    B5[rules: It knows too much, informant decisions; retrain]
  end

  subgraph C[Game]
    C0[fixes: seed per game, reset on load, call limits, skips, day 0, forum roles, Tomek routine, hosted Mark path]
    C1[game observes: rules and net side by side in the dev panel]
    W[WCL records: PLAN, BIO, SAID, CHAN]
    C2[plan drives the chat]
    C3[town in the ticks: map, routines, beliefs, gossip; relay table and rumour ladder removed]
    C4[profile, status history, It's file on each person]
    C5[board, diary, turn reckoning]
    C6[contact list grows: forum, friends, Courier]
  end

  subgraph L[Later]
    L1[deeds and objects]
    L2[groups: norms, votes, factions]
    L3[eras and channels to 2032]
    L4[town view]
    L5[phone with speech synthesis]
    L6[offline model from the dataset]
  end

  A4 --> A1
  A1 --> A2
  A1 --> A3
  A3 --> A5
  A1 --> B1
  B1 --> B2
  A2 --> B3
  B2 --> B3
  B3 --> B4
  A3 --> B4
  A5 --> B4
  B4 --> B5

  C0 --> C1
  C1 --> C2
  W --> C2
  C2 --> C3
  B2 --> C3
  B5 --> C3
  C3 --> C4
  B3 --> C4
  C3 --> C5
  C4 --> C6

  O1 --> L3
  O2 --> C3
  O3 --> C3
  O5 --> C3
  C3 --> L1
  C3 --> L2
  C3 --> L4
  C5 --> L6
```

## Notes
- **A, C0 and C1 can start now, in parallel.** C1 only reads the game's world, and C0 fixes findings F2, F3, F9, F11–F16 from [core-review.md](core-review.md).
- **C3 is the big step.** The virtual town becomes the engine under the screen, so it waits for the lab (B2, B5) and for the owner decisions on turn length, the club and the sheets.
- **Rumour durability (F1)** is solved by the town's beliefs in C3, not by patching the rumour ladder.
- **The dataset gains engine decisions (F6)** when C2 records the plan with every call.
- **Pushing:** about 16 local commits are not pushed yet.
