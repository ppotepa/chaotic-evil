# CHAOTIC EVIL

**Autumn 2006 — a lo-fi narrative desktop game.**

You play It, an unreliable protagonist who treats the world as an instrument. The story explores the tension between self-image, truth, other people's agency and the consequences of dishonesty. The long-term fictional timeline is 2006–2026; the first playable slice is September–November 2006.

## Play the browser prototype

Download [the standalone HTML](https://raw.githubusercontent.com/ppotepa/chaotic-evil/main/prototype/index.html), save it as `index.html` and open it in a browser. If you have the repository, open [prototype/index.html](prototype/index.html) directly. The [v0.4 baseline](https://raw.githubusercontent.com/ppotepa/chaotic-evil/7267278e38d7b1a7082c40c30e0d83f382059905/prototype/index.html) is available separately.

No installation, API keys, internet connection or Amigo build required. Choose PL or EN, start a game, follow or skip the tutorial, and use Next Day / Time Skip to progress. All characters, story organizations, messages and telephone interactions are fictional. No real messages or calls are sent.

## Design documents for the LLM Overmind

[Overmind and the LLM](docs/overmind-llm.md) · [WCL context language](docs/wcl.md) · [Rumour catalog](docs/rumour-catalog.md) · [Consequences](docs/consequences.md) · [Wierzbin](docs/town.md) · [It's image](docs/it-image.md) · [Running locally](docs/run-local.md) · [LLM roadmap](docs/llm-roadmap.md). These describe the next stage. The browser prototype implements the screenshot tool and a first ladder of consequences.

## Optional online conversation

The [local server guide](online/README.md) explains how to run a Cloudflare Worker for generated replies from Mark. The Worker uses Token Harbor's free route for DeepSeek V4.1 Flash. The browser sends messages only after the player selects **Settings → Chat online with Mark**. Each game keeps its own short conversation context. The same scripted season remains available when the provider is unavailable.

The repository includes the Worker source and configuration. It contains no service credentials. Running the server locally and publishing a public host are separate steps.

## Experience

- Desktop-first, 4:3, low-fi arcade visual language inspired by home computers in 2006.
- Polish and US application profiles with shared story logic and persistent history.
- Messenger, mail, browser, virtual documents, calendar and phone.
- In-game screenshots of windows or selected areas, with local PNG export and fictional mail attachments.
- Original desktop sounds, a reactive score and an English arcade announcer. Use Settings to preview and mix them independently.
- NPCs can follow up on topics they heard from another club member. Each person has a limited view of the conversation.
- Brief EGO arcade overlays depict the protagonist's unreliable subjective reactions.

## Status

The standalone HTML v0.6-dev builds on the playable Autumn 2006 reference with 91 calendar days, 14 main story dates, nine NPCs, 39 authored response options and three endings. [Overmind](docs/architecture.md#overmind-in-the-browser-prototype) connects local scripted dialogue across chat and mail. The native Amigo mod still contains only the title scene.

## Documentation

| File | Purpose |
|---|---|
| [PROJECT.md](PROJECT.md) | Canonical scope and status |
| [Player guide](prototype/README.md) | Controls, sound, captures, saves and an example conversation |
| [Online chat](online/README.md) | Local Worker setup, conversation isolation, data flow and troubleshooting |
| [AGENTS.md](AGENTS.md) | Instructions for implementation agents |
| [Story](docs/story.md) | Canon and fictional premise |
| [Game design](docs/game-design.md) | Player experience, time and art direction |
| [Architecture](docs/architecture.md) | Hidden simulation and application contracts |
| [Autumn 2006](docs/seasons/autumn-2006.md) | Season structure and acceptance criteria |
| [Story tree — PL, spoilers](docs/seasons/autumn-2006-story-tree.pl.md) | Original authored dialogue tree |
| [Engine gaps](docs/engine-gaps.md) | Amigo integration backlog |
| [Roadmap](docs/roadmap.md) | Incremental delivery graph |

## Verification

Run the following command from the repository root with Node.js. The tests use built-in Node modules and simulated provider responses. A key and a running server are unnecessary.

```sh
node --test tests/overmind.test.cjs tests/audio.test.cjs tests/dialogue.test.mjs
```

The [season acceptance checks](docs/seasons/autumn-2006.md#acceptance) cover both languages, the tutorial, captures, mail, time, endings and optional online play.

## Native mod

The target engine is [Amigo](https://github.com/ppotepa/amigo). Verify that the mod is mounted at `mods/chaotic-evil` in the Amigo checkout before running the native title scene.

```sh
cargo run -p amigo-app -- --hosted --mods-root mods --mod=chaotic-evil --scene=main
```

The desktop game currently runs in the browser. The mod owns authored content and Amigo owns reusable engine behavior.
