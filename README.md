# CHAOTIC EVIL

**Autumn 2006 — a lo-fi narrative desktop game.**

You play It, an unreliable protagonist who treats the world as an instrument. The story explores the tension between self-image, truth, other people's agency and the consequences of dishonesty. The long-term fictional timeline is 2006–2026; the first playable slice is September–November 2006.

## Play the browser prototype

[Download prototype v0.4](https://raw.githubusercontent.com/ppotepa/chaotic-evil/main/prototype/index.html) (save as HTML and open locally). [Browse source](prototype/index.html).

No installation, API keys, internet connection or Amigo build required. Choose PL or EN, start a game, follow or skip the tutorial, and use Next Day / Time Skip to progress. All characters, story organizations, messages and telephone interactions are fictional. No real messages or calls are sent.

## Experience

- Desktop-first, 4:3, low-fi arcade visual language inspired by home computers in 2006.
- Polish and US application profiles; shared story logic and persistent history.
- Messenger, mail, browser, virtual documents, calendar and phone.
- Hidden simulation: NPC personalities, knowledge, memory, relationships and institutions.
- Brief EGO arcade overlays depict the protagonist's unreliable subjective reactions, not an objective moral score.
- Future eras and views are extension points, not current production commitments.

## Status

The standalone HTML v0.4 is a playable design reference: 91 calendar days, 14 authored event dates, nine NPCs, 39 authored response options and three endings. It uses local scripted dialogue, not an LLM. The native Amigo mod is still a title-scene stub. Do not equate browser functionality with engine implementation.

## Documentation

| File | Purpose |
|---|---|
| [PROJECT.md](PROJECT.md) | Canonical scope and status |
| [AGENTS.md](AGENTS.md) | Instructions for implementation agents |
| [Story](docs/story.md) | Canon and fictional premise |
| [Game design](docs/game-design.md) | Player experience, time and art direction |
| [Architecture](docs/architecture.md) | Hidden simulation and application contracts |
| [Autumn 2006](docs/seasons/autumn-2006.md) | Season structure and acceptance criteria |
| [Story tree — PL, spoilers](docs/seasons/autumn-2006-story-tree.pl.md) | Original authored dialogue tree |
| [Engine gaps](docs/engine-gaps.md) | Amigo integration backlog |
| [Roadmap](docs/roadmap.md) | Incremental delivery graph |

## Native mod

Target engine: [Amigo](https://github.com/ppotepa/amigo). Intended mount: `mods/chaotic-evil`. Verify the engine's submodule configuration before assuming it is registered. From a correctly configured Amigo checkout:

```sh
cargo run -p amigo-app -- --hosted --mods-root mods --mod=chaotic-evil --scene=main
```

This currently runs the original title scene, not the browser game. The mod owns authored content; reusable engine behavior belongs to Amigo.
