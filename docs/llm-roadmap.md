# LLM Overmind roadmap

> The current plan is [ROADMAP.md](../ROADMAP.md); the order of work is its section 6. This page keeps the node detail.

Work proceeds test-first. Every node below has a testable exit and leaves the prototype playable. Scope limits: one town, nine named NPCs plus a fixed side pool, 90 days, 13 episodes as the skeleton, the model proposes and the engine decides, the season always completes offline.

## Dependency graph

```mermaid
flowchart TD
  T0[T0 Checkpoint: screenshot, ladder, docs. DONE]:::done

  subgraph S1[T1 Split the prototype]
    T1a[T1a Extract data: people, story, content]
    T1b[T1b Extract engine: overmind, ladder, state]
    T1c[T1c Extract UI and audio]
    T1d[T1d Test loader reads the files]
    T1e[T1e Equivalence: same state and screenshots as before]
    T1a --> T1b --> T1c --> T1d --> T1e
  end

  subgraph S2[T2 Local server]
    T2a[T2a server.mjs: static, health, no deps]
    T2b[T2b ruin.ps1 and ruin.sh, .env.example]
    T2c[T2c Provider interface and Token Harbor adapter]
    T2d[T2d Day limit, timeout, logs, no key in logs]
    T2e[T2e Retire the Worker, move broker]
    T2a --> T2b
    T2a --> T2c --> T2d --> T2e
  end

  subgraph S3[T3 WCL]
    T3a[T3a Grammar and parser]
    T3b[T3b Encoder with knowledge boundary]
    T3c[T3c Validator: one rule per op]
    T3d[T3d Fixtures and property tests]
    T3a --> T3b --> T3c --> T3d
  end

  subgraph S4[T4 World model]
    T4a[T4a Predicate catalog as data]
    T4b[T4b Beliefs and source chain, the world in the save; older saves are reset]
    T4c[T4c Spread, mutation, accumulation]
    T4d[T4d Capture provenance and detection]
    T4e[T4e Life domains and ruin as departure]
    T4f[T4f It image, EGO styles, portrait data]
    T4g[T4g Determinism: same seed, same state]
    T4a --> T4b --> T4c --> T4e --> T4f --> T4g
    T4b --> T4d --> T4f
  end

  subgraph S5[T5 Offline driver]
    T5a[T5a Ladder content mapped to domains and predicates]
    T5b[T5b Scripted driver emits the same ops as the model]
    T5c[T5c Mock model run equals scripted run except text]
    T5a --> T5b --> T5c
  end

  subgraph S6[T6 Providers]
    T6a[T6a OpenCode adapter]
    T6b[T6b Claude adapter]
    T6c[T6c Codex adapter]
    T6d[T6d Recorded transcript contract tests]
    T6e[T6e Live smoke test per provider, opt in]
    T6a --> T6d
    T6b --> T6d
    T6c --> T6d
    T6d --> T6e
  end

  subgraph S7[T7 Prompts]
    T7a[T7a Persona cards: 9 NPCs and side pool]
    T7b[T7b Prompts: reply, classify, director]
    T7c[T7c Memory capsules and compression]
    T7d[T7d Golden tests: prompt size, knowledge boundary]
    T7a --> T7b --> T7c --> T7d
  end

  subgraph S8[T8 Interface traces]
    T8a[T8a Forum, Courier, auction comments]
    T8b[T8b Status lines, letters, phone]
    T8c[T8c Reaction to a cropped capture in dialogue]
    T8d[T8d Portrait screen at the finale]
    T8e[T8e Chrome tests in PL and EN]
    T8a --> T8e
    T8b --> T8e
    T8c --> T8e
    T8d --> T8e
  end

  T9[T9 Season acceptance, three modes]

  T0 --> T1a
  T0 --> T2a
  T0 --> T3a
  T1e --> T4a
  T3d --> T4a
  T4g --> T5a
  T3d --> T6a
  T3d --> T6b
  T3d --> T6c
  T2d --> T6a
  T2d --> T6b
  T2d --> T6c
  T3d --> T7a
  T4g --> T7a
  T5c --> T8a
  T5c --> T8b
  T4d --> T8c
  T4f --> T8d
  T2e --> T9
  T6e --> T9
  T7d --> T9
  T8e --> T9

  classDef done fill:#cfe8cf,stroke:#4a8a4a
```

## Critical path

`T1 → T4 → T5 → T8 → T9`, with `T3 → T4` as a second feeder. Everything on T2, T6 and T7 runs beside it and joins at T9. A delay in T4 delays the season. A delay in T6 only delays the choice of a provider.

## Parallel lanes

| Lane | Nodes | Can start when | Files touched |
|---|---|---|---|
| **A: structure** | T1 | now | `prototype/index.html`, new `prototype/js/*`, `tests/` loaders |
| **B: server** | T2 | now | `ruin/`, `ruin.ps1`, `ruin.sh`, `.env.example` |
| **C: language** | T3 | now | shared WCL script, `tests/wcl/` |
| **D: model** | T4, T5 | T1 and T3 done | `prototype/js/` engine files, save schema |
| **E: providers** | T6 | T2 and T3 done | `ruin/providers/` |
| **F: prompts** | T7 | T3 and T4 done | `ruin/prompts/` |
| **G: interface** | T8 | T5 done | `prototype/js/` UI files |

Lanes A, B and C are independent and start together. T1 must finish before D starts, because D edits the engine files that A creates.

## Nodes: deliverable and exit test

| Node | Deliverable | Exit test |
|---|---|---|
| T1a to T1c | script split into plain `<script src>` files, no ES modules, still opens from disk | page loads, no console errors |
| T1d | the tests load the same files as the page | 24 existing tests pass unchanged |
| T1e | same state for a fixed seed, same captured PNG as before the split | byte-identical state JSON for an all-context and an all-doubt season |
| T2a to T2b | server on loopback only, launchers check Node 24 and `.env` | `GET /api/health` returns provider and model, no secret |
| T2c to T2d | provider interface, Token Harbor adapter, per-day limit, timeout, no retry, JSON logs | stub provider tests: limit enforced, key absent from every log line |
| T2e | the broker from `online/dialogue.mjs` moved, the Worker removed | Mark chat works through the new server |
| T3a to T3c | `parse`, `encode`, `validate` ([wcl.md](wcl.md)) | every rejected-line reason has a test |
| T3d | recorded pairs and property tests | no accepted op can skip a stage, exceed a limit, name an unknown id or carry excluded content |
| T4a | about 40 predicates, paths, weights, domains as data | catalog schema test |
| T4b | beliefs with confidence, `via` chain, evidence, second-order beliefs | v4 saves load into v5, round trip |
| T4c | seeded spread and mutation, accumulation table | statistics test on a fixed seed |
| T4d | `shown`, `omitted`, `partial`, owners, `EXPOSE` | cropped capture detected by an owner with Awareness 60 or more, not by others |
| T4e | eight domains, departure as the only final state | all-context: no ruin. all-doubt: at least one departure. Never a self-harm line (text scan) |
| T4f | four image dimensions, EGO styles, portrait inputs | `CLEAN HANDS!` fires only when no chain ends at It |
| T4g | determinism | same seed and choices, same state |
| T5a to T5c | ladder content re-keyed to predicates and domains | mock model season equals scripted season except text |
| T6a to T6e | adapters ([run-local.md](run-local.md)) | replay of recorded transcripts, one opt-in live call per provider |
| T7a to T7d | cards, prompts, capsules | prompt under the size cap, NPC prompt contains no belief outside its neighbourhood |
| T8a to T8e | forum, Courier, status lines, letters, phone, cropped-capture reaction, portrait | Chrome test passes in PL and EN, no console errors |
| T9 | acceptance ([seasons/autumn-2006.md](seasons/autumn-2006.md)) | season complete with a live model, with a mock model, offline |

## Agent plan

| Wave | Runs in parallel | Notes |
|---|---|---|
| 1 | T1 (sequential inside), T2a to T2b, T3a to T3b | three agents, disjoint files |
| 2 | T2c to T2e, T3c to T3d | T1 is merged first |
| 3 | T4a to T4c, T6a to T6c, T7a | T4 is one agent, it edits engine files |
| 4 | T4d to T4g, T6d to T6e, T7b to T7d | |
| 5 | T5, then T8a to T8d in parallel | T8 files are separate UI modules |
| 6 | T8e, T9 | integration and the full-season runs |

After each wave: merge, run all tests, run the Chrome script, commit. A wave does not start until the previous one is green.

## Risks

| Risk | Mitigation |
|---|---|
| The model drifts in tone or breaks canon | knowledge boundary, validator, fallback, golden tests |
| Free provider limits or latency | per-day cap, timeout, scripted fallback for every call |
| State grows without bound | beliefs under confidence 30 are dropped, capsules capped at 240 characters |
| Content boundaries (see [rumour-catalog.md](rumour-catalog.md#excluded)) | enforced in the validator, text scan test on every fixture |
| Scope creep | the nine NPCs, the side pool, 40 predicates and the 13 episodes are the limits |

## Out of scope

Districts and the outside world ([town.md](town.md#later-districts-and-the-outside-world)), a native desktop runtime, public hosting, and any provider other than the four listed.

## Open questions

- Quota and budget for a hosted edition.
- Whether a small local model can run `classify`, so only `reply` and `director` need a larger one.
- How many side characters the buddy list can carry before the town stops feeling like one place.
