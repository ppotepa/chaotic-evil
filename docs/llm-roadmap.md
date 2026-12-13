# LLM Overmind roadmap

Work proceeds test-first. Each step has a testable outcome and leaves a playable prototype. Scope boundaries: one town, nine named NPCs plus a fixed side pool, 90 days, 13 episodes as the skeleton, the model proposes and the engine decides. The season is always completable offline.

| Step | Work | Acceptance (tests) |
|---|---|---|
| **T0** | Checkpoint | Rectangle screenshot, ladder scaffold, docs committed and pushed. `node --test tests/*.test.*` green. |
| **T1** | Split the prototype | `prototype/index.html` keeps markup and styles. Script moves to plain `<script src>` files in `prototype/js/` (not ES modules, so it still opens from disk). `tests/` load the same files. All existing tests unchanged and green. Standalone play identical. |
| **T2** | Local server and launchers | `ruin/server.mjs`, `ruin.ps1`, `ruin.sh`, `.env.example`, `/api/health`. Tests with a stub provider: key never in logs, per-day limit, timeout, `off` mode serves the game. The Worker is retired. |
| **T3** | WCL | Shared script: `encode`, `parse`, `validate`. Fixture pairs in `tests/wcl/`. Property tests: no accepted op can skip a stage, breach a limit, name an unknown id or carry excluded content. Garbage, truncated and adversarial output is rejected line by line. |
| **T4** | World model | Beliefs with source chain and confidence, predicate catalog as data, mutation with seeded randomness, life domains, It's image, capture provenance (`@CAP`), detection (`EXPOSE`). Save schema v5 with migration from v4. Determinism test: same seed and choices give the same state. |
| **T5** | Scripted driver for the new model | The ladder becomes the offline fallback that produces the same operations the model would. A full season with a mock model is identical to a season without one, except for text. |
| **T6** | Provider adapters | Token Harbor, then OpenCode, Claude, Codex. Contract tests against recorded transcripts, one live smoke test per provider behind an opt-in flag. |
| **T7** | Prompts and cards | Persona cards for nine NPCs and the side pool, `reply`, `classify`, `director`, `memory` prompts, capsule compression. Golden tests on prompt size and on the knowledge boundary. |
| **T8** | Interface traces | Forum, Courier, auction comments, status lines, letters, phone. Browser test through the Chrome script (CDP) for PL and EN. |
| **T9** | Season acceptance | Whole season in three modes (model, mock model, offline). All-context play yields no ruin. A cooperative run and an adversarial run both complete. Ending, portrait and EGO styles verified. Update the acceptance list in [seasons/autumn-2006.md](seasons/autumn-2006.md). |

## Order and parallel work

T1 first, because it lets several people or agents work on separate files. T2 and T3 are independent and can run in parallel. T4 needs T1 and T3. T5 follows T4. T6 and T7 can run in parallel after T3. T8 and T9 are last.

## Out of scope for these steps

Districts of the town and the outside world ([town.md](town.md#later-districts-and-the-outside-world)), a native desktop runtime, public hosting, and any provider other than the four listed.

## Open questions

- Quota and budget when a hosted edition is added.
- Whether a lightweight local model can run `classify`, so only `reply` and `director` need a larger one.
- How many side characters the interface can carry before the buddy list stops feeling like one town.
