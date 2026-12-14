# Architecture

## Minimal layers
```mermaid
flowchart TD
  V[Desktop / optional future views] --> A[Application contracts]
  A --> W[World Core]
  W --> AI[AI Core: bounded dialogue proposals]
  W --> P[Persistence]
  W --> E[EGO presentation events]
  D[Developer tools] -. read-only diagnostics .-> W
```

World Core is authoritative; applications never own duplicate character state. AI Core is a hidden provider abstraction, not a GUI. Browser simulation is an independent design reference. Native implementation should follow Amigo's thin host, domain plugin, neutral contract and backend execution boundaries.

## NPC model
Exactly six normalized fictional parameters (0–100): Faith (belief in human goodness), Trust (general trust), Integrity (commitment to principles), Awareness (critical evaluation), Resilience (response to stress), Affinity (attitude toward It). Identity, history, voice and preferences are authored prose/metaprompt, not extra sliders. Store stable ID, identity, six values, bounded personal memory and knowledge. Affinity is not compliance; high trust does not imply gullibility. Subjective relationship impressions are not objective measures of a person. No diagnostic labels or real-world profiling.

## World and institutions
One event stream with stable event IDs, fictional date, actors, source and visibility. Distinguish authored facts, statements, uncertain beliefs and interpretations. NPCs only see events they have access to. Institutions are fictional organizations with a role, authored procedures, staff IDs and availability; use common communication contracts. No actual external actions.
Persistent data includes conversation records, mail, virtual file metadata, scheduler, branch outcomes and save schema version. Captures link to source messages and are not proof of intent. A rectangle capture records the messages inside its frame and the number of same-day messages it leaves out, so later replies can react to missing context. Never replace original context with an interpretation.

## Overmind in the browser prototype

Overmind is a directed graph of conversations in the standalone HTML. It uses the existing actor IDs for It and the nine NPCs. Each of eight topics has a start episode, a closing episode and an explicit set of directed NPC links. Authored lines describe what each recipient can say. The graph uses no inference service, learned weights, extra character parameters or player-facing diagnostics.

The first mention on a directed link creates a `topic` record in `state.events`. Its ID is derived from the topic, sender and recipient. The record carries the fictional day, channel and a source reference to a choice, chat message, sent mail or prior topic record. Each link carries a topic once per game across all channels. The graph stores no copies of private text or attachments. A record means that someone discussed a subject. It establishes no facts about that subject.

Each simulated day processes the previous day's records, one hop at a time. A permitted transfer creates one localized incoming chat message. While the topic is open, its recipient can recall the exchange in chat or mail. The closing episode takes precedence over a transfer due that day. Earlier records remain available to authored callbacks. Time Skip uses the same daily loop. The v4 save log is sufficient to resume a chain after reload, without replaying old conversations.

## Prototype file layout

`prototype/index.html` holds markup and styles only. The game code lives in plain classic scripts under `prototype/js/`, loaded by `<script src>` tags in dependence order, so the page opens from disk (`file://`, where JavaScript modules do not load). Top-level declarations share the global scope. The code is in four layers: `kernel/` (the bus, game time, settings), `game/` (the rules: talk, world, frame language, replies, EGO), `shell/` (the desktop, `OS`) and `adapters/` (the real timer, storage); apps, data and developer files sit beside them in `prototype/js`. [CONTEXT.md](CONTEXT.md) has the map and [architecture-review.md](architecture-review.md) the reasons. The scripts marked `data-headless` never touch the DOM at load time; the page shell (`shell/page.js`, `ui.js`, `main.js`) binds the page. `tests/helpers/load-game.cjs` concatenates the `data-headless` files in page order into a vm context and adds the recording shell, so tests run the same files as the page.

## App contracts
Messenger, Email, Browser, VirtualFiles, Calendar and Phone consume a common world service. Each provides region-specific skin and strings, not duplicate business logic. Browser loads only in-world authored resources. Phone uses fictional events. PNG captures are local artifacts, not submissions to real services. Future views subscribe to the same event stream.

## Prototype audio

One Web Audio context starts on user input. The HTML creates mono PCM for the score and effects on first use and caches it for the session. A looping menu theme gives way to the desktop fan. The mixer keeps one live voice, one waiting line and separate music, desktop and voice gains. Muting or hiding the page clears pending playback. Only the sound switch and the three channel levels persist. Loading a save never replays the event log as audio.

The embedded bank contains 18 fixed English phrases synthesized locally with Microsoft David Desktop at rate +1. The source was trimmed, filtered and compressed, then sampled at 7,350 Hz. Each byte holds two adaptive four-bit differences, high nibble first, with a bias of seven. Playback reconstructs a 22,050 Hz signal with pitch variation and two short echoes. No player text, NPC chat, external speech provider or runtime system voice participates. This is a stylized arcade treatment for the prototype. Production voice clearance remains open.

## AI provider

The [hosted Mark experiment](../online/README.md) implements a dialogue-only path. The Worker serves the HTML with a client for the same-origin `/api/npc-dialogue` endpoint when configured. The local HTML has no fetch client. The internal ID `adam` denotes Marek / Mark. Only his free-form chat is eligible after explicit opt-in. The server creates a dated prompt from a fixed persona, language, fictional day and a bounded Overmind flag. Each browser tab supplies up to two successful exchanges from its current run as untrusted dialogue. Neither saved history nor another NPC's messages seed this context.

One Worker brokers all games. It keeps no conversation store, account identifiers or shared message history. It validates each request, applies a shared quota and sends the world prompt and dialogue to DeepSeek V4.1 Flash via Token Harbor Chat Completions. It accepts a short reply from a completed JSON message. The model has no game-state write path or tools. Accepted lines are stored in the original language. Structural checks cannot guarantee narrative accuracy. Timeout, invalid output and provider errors use local dialogue. While online chat is enabled, a brief notice identifies local replies to free text sent to Mark.

A new game cancels the previous request and clears the conversation buffer. A reload finishes interrupted free-text chat locally once and clears the opt-in and buffer. The configured edition also keeps a v4 snapshot in sessionStorage so a tab can resume its own run after another tab saves. The latest localStorage save remains the shared Continue slot for fresh tabs and the fallback if sessionStorage is unavailable. The standalone save format is unchanged.

Proposed boundary: request contains fictional actor ID, era, channel, authorized knowledge, relevant memory, persona and latest dialogue; result contains dialogue and optional structured fictional event proposals. Validate IDs, canon, date, knowledge boundaries and permitted actions before applying. Treat player text and retrieved dialogue as untrusted data. No shell, internet, contact tools or real identities. Bound context and inference frequency; process on events, not every frame. Record accepted output for replay. A deterministic scripted provider remains the offline default. Provider failure must not corrupt state. The browser prototype implements no LLM path of its own; the model is optional and reached only through the local server.

## Native integration
Amigo owns reusable primitives: window management, UI layout/input, app lifecycle, virtual storage, event scheduling, dialogue provider interface, localization, tutorial highlighting and overlay rendering. Chaotic Evil owns content, app profiles, NPC prompts, authored events and audiovisual assets. Confirm actual plugin ownership through Amigo codemap before proposing implementation. Avoid hardcoded game-specific logic in renderer or app host.

## LLM Overmind (planned)
A local Node server holds the provider key and the per-day call limits and exposes a small API. The engine encodes state as [WCL](wcl.md), a configurable model (Token Harbor, OpenCode, Claude or Codex) answers with proposed operations, and a validator executes only the allowed ones. Scripted content is the fallback for every call. Details: [overmind-llm.md](overmind-llm.md), [run-local.md](run-local.md), [llm-roadmap.md](llm-roadmap.md). The browser script is planned to be split into plain script files so the browser, the server and the tests share one source.
