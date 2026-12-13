# Project state

## Product direction
A prototype of an LLM RPG. An LLM-driven social RPG on a historical desktop, with an unreliable villain protagonist: characters speak through a language model, the engine owns memory, knowledge and consequences ([interface-review.md](docs/interface-review.md)). Desktop View is the only required production view. Boot/login is optional atmosphere. A phone is initially an app; dedicated phone, map of Poland, physical 2D/2.5D and cinematic views may be added when resources justify them. No open-world commitment.

## Baseline
- The browser prototype in `prototype/index.html` runs with the local server (`ruin/server.mjs`), which connects the language model: Claude Code CLI, Codex CLI or an API key (recommended), or a local model (hardware requirement, may break immersion). Without a model the game falls back to scripted text, which is not the full game. Git revision `7267278e` preserves an early reference.
- The `online/` experiment (hosted replies from Mark) is not part of the plan.
- Native mod v0.1: existing scene YAML/Rhai and manifest; no desktop integration yet.
- Active scope: Chapter 1, about one week from 2006-09-01 to the club meeting on 2006-09-08 (part of turn 1); see [ROADMAP.md](ROADMAP.md). Long-term canon: 2006–2026; the full game is 52 half-year turns ([game-structure.md](docs/game-structure.md), range of years open).
- PL / EN (US) profiles only.
- Preserve six NPC parameters: Faith, Trust, Integrity, Awareness, Resilience, Affinity. These are fictional design variables, not psychological measurements.
- No visible AI dashboards, reputation meters or truth scores.

## Direction: the town and the LLM Overmind
Decided 2026-12-13. The game takes place in one fictional town, [Wierzbin](docs/town.md). Much of what It does is taken out of context, and the town reacts through a deterministic engine plus an LLM that writes what NPCs say and proposes events, always validated by the engine ([overmind-llm.md](docs/overmind-llm.md)). Claims come from a fixed [rumour catalog](docs/rumour-catalog.md), consequences from [life domains](docs/consequences.md), the reward from [It's image](docs/it-image.md). The model speaks and receives a compact language, [WCL](docs/wcl.md). Delivery is test-first; the plan is [ROADMAP.md](ROADMAP.md) and the model of record is [game-model.md](docs/game-model.md). This is a scope extension of the six NPC parameters: image dimensions, beliefs and domains are hidden engine state and never displayed. The rule against visible meters stands. A model is required to play; the offline rules are a fallback. Content boundaries are in [rumour-catalog.md](docs/rumour-catalog.md#excluded).

## Direction: turns and real time
Decided 2026-12-13. The game has 52 turns of half a year each, every one bringing something new; inside a turn the town runs in real time: people come online and go away, answer late or not at all, and talk to each other with shared group knowledge. See [game-structure.md](docs/game-structure.md) and [messenger-presence.md](docs/messenger-presence.md). Turn 1 (Autumn 2006) stays the vertical slice. The model is on by default and every call is recorded for a future offline game model ([run-local.md](docs/run-local.md#dataset-training-data-for-the-offline-model)).

## Process and timelines
Decided 2026-12-13. Documents come first; only the browser prototype is implemented until the design documents are agreed. The architecture is in [overmind-architecture.md](docs/overmind-architecture.md): the engine decides, the Overmind policy (rules, later a micro neural model) plans, the language model only voices and labels, and WCL describes only the game world. Every new game is a new timeline with its own seed; the goal is a game as little linear as possible.

## Success criterion
A player can start immediately, learn through interaction, follow a coherent one-week Chapter 1 and reach an ending using only diegetic apps and minimal time controls. NPCs retain independent agency and uncertainty; authentic screenshots do not prove allegations.

## Source of truth
README is the entry point; this file is the scope/status authority; docs/story.md is canon; docs/game-design.md and docs/architecture.md specify design contracts. The HTML is a reference implementation, not a second production engine. The original Polish story tree is an archived authoring reference. Mark deviations rather than silently rewriting canon.

## Current limitations
The standalone file has no live LLM. In-world websites and phone calls remain fictional in both editions. The project has no native desktop runtime, verified full persistence on local-file browsers, or fully branching twenty-year campaign. Current regional profile changes presentation and authored labels, not canonical history. Brand references are illustrative pending historical and rights review. Amigo integration remains to be verified.

The English EGO samples use a local Microsoft David Desktop voice for the prototype. Review voice rights or replace these recordings before production distribution.
