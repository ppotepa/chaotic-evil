# CHAOTIC EVIL

**A neural-rpg demo: a prototype of an LLM-driven social RPG on a lo-fi 2006 desktop.**

This repository is a playable prototype, not a finished game. Its Chapter 1 is the project demo of the **neural-rpg** concept: an engine (the Overmind) simulates people, their plans, beliefs and consequences, and a neural language model gives them voice. The demo is one game week, with dynamic hints. People in the town are simulated by an engine and voiced by a language model; a model is required to play. The plan is [ROADMAP.md](ROADMAP.md).

You play It, an unreliable protagonist who treats the world as an instrument. The story explores the tension between self-image, truth, other people's agency and the consequences of dishonesty. The long-term fictional timeline is 2006–2026; the slice being built now is Chapter 1, about one week from 1 September 2006.

## Play the browser prototype

Get the repository (clone it, or download it as a ZIP and unpack it) and open [prototype/index.html](prototype/index.html) in a browser. The page is not a single file: it loads about a hundred scripts from `prototype/js`, so keep the folder together and do not save the HTML on its own. It opens from disk (`file://`) and needs no build step.

Characters speak through a language model, so **a model is required** for the real game. Recommended: Claude Code CLI or Codex CLI (installed and logged in), or an API key. A local model is a hardware requirement (a GPU and a model file) and may break immersion. Start the local server with `npm start` and pick the engine in Settings; see [docs/run-local.md](docs/run-local.md). Opened from a file without the server, the game runs on scripted text only: a fallback, not the full game. Choose PL or EN, start a game, follow or skip the tutorial, and play the week with the clock: "Czekaj" (wait) and "Idź spać" (go to sleep). All characters, story organizations, messages and telephone interactions are fictional. No real messages or calls are sent.

## Design documents for the LLM Overmind

[Overmind and the LLM](docs/overmind-llm.md) · [WCL context language](docs/wcl.md) · [Rumour catalog](docs/rumour-catalog.md) · [Consequences](docs/consequences.md) · [Wierzbin](docs/town.md) · [It's image](docs/it-image.md) · [Running locally](docs/run-local.md) · [ROADMAP](ROADMAP.md) · [Game model](docs/game-model.md). The browser prototype implements them in the engine; the model of record is [game-model.md](docs/game-model.md).

## Optional online conversation

The [local server guide](online/README.md) explains how to run a Cloudflare Worker for generated replies from Mark. The Worker uses Token Harbor's free route for DeepSeek V4.1 Flash. The browser sends messages only after the player selects **Settings → Chat online with Mark**. Each game keeps its own short conversation context. The rules fallback answers when the provider is unavailable.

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

The LLM RPG prototype runs in the browser with a local server that connects the language model. Chapter 1 is one game week (Friday 1 September to the club meeting on Friday 8 September 2006) with five possible endings and dynamic hints. The open gaps are listed in [gap-review.md](docs/gap-review.md). [Overmind](docs/architecture.md#overmind-in-the-browser-prototype) connects dialogue across chat and mail. The native Amigo mod still contains only the title scene.

## Documentation

| File | Purpose |
|---|---|
| [PROJECT.md](PROJECT.md) | Canonical scope and status |
| [Player guide](prototype/README.md) | The week, time controls, hints, goal, sound and captures |
| [Online chat](online/README.md) | Local Worker setup, conversation isolation, data flow and troubleshooting |
| [AGENTS.md](AGENTS.md) | Instructions for implementation agents |
| [Story](docs/story.md) | Canon and fictional premise |
| [Game design](docs/game-design.md) | Player experience, time and art direction |
| [Architecture](docs/architecture.md) | Hidden simulation and application contracts |
| [Autumn 2006](docs/seasons/autumn-2006.md) | The earlier 91-day season plan (historical) |
| [Story tree — PL, spoilers](docs/seasons/autumn-2006-story-tree.pl.md) | Original authored dialogue tree (historical) |
| [Engine gaps](docs/engine-gaps.md) | Amigo integration backlog |
| [ROADMAP](ROADMAP.md) | **The plan: waves W0–W8, ideas inbox, decisions log. Start here.** |
| [Game model](docs/game-model.md) | The model of record: the whole game in one place |

## Verification

Run the following command from the repository root with Node.js. The tests use built-in Node modules and simulated provider responses. A key and a running server are unnecessary.

```sh
npm test
```

The browser scenarios (`npm run test:browser`) and the QA tour (`npm run qa:tour`) need Chrome or Edge. The tiers of tests and their commands are in [docs/CONTEXT.md](docs/CONTEXT.md).

The earlier [season acceptance checks](docs/seasons/autumn-2006.md#acceptance) are historical; the current test plan is in [ROADMAP.md](ROADMAP.md).

## Native mod

The target engine is [Amigo](https://github.com/ppotepa/amigo). Verify that the mod is mounted at `mods/chaotic-evil` in the Amigo checkout before running the native title scene.

```sh
cargo run -p amigo-app -- --hosted --mods-root mods --mod=chaotic-evil --scene=main
```

The desktop game currently runs in the browser. The mod owns authored content and Amigo owns reusable engine behavior.
