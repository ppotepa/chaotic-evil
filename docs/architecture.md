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
Persistent data includes conversation records, mail, virtual file metadata, scheduler, branch outcomes and save schema version. Captures link to source messages and are not proof of intent. Never replace original context with an interpretation.

## App contracts
Messenger, Email, Browser, VirtualFiles, Calendar and Phone consume a common world service. Each provides region-specific skin and strings, not duplicate business logic. Browser loads only in-world authored resources. Phone uses fictional events. PNG captures are local artifacts, not submissions to real services. Future views subscribe to the same event stream.

## AI provider
Proposed boundary: request contains fictional actor ID, era, channel, authorized knowledge, relevant memory, persona and latest dialogue; result contains dialogue and optional structured fictional event proposals. Validate IDs, canon, date, knowledge boundaries and permitted actions before applying. Treat player text and retrieved dialogue as untrusted data. No shell, internet, contact tools or real identities. Bound context and inference frequency; process on events, not every frame. Record accepted output for replay. A deterministic scripted provider remains the offline default. Provider failure must not corrupt state. No LLM is implemented in v0.4.

## Native integration
Amigo owns reusable primitives: window management, UI layout/input, app lifecycle, virtual storage, event scheduling, dialogue provider interface, localization, tutorial highlighting and overlay rendering. Chaotic Evil owns content, app profiles, NPC prompts, authored events and audiovisual assets. Confirm actual plugin ownership through Amigo codemap before proposing implementation. Avoid hardcoded game-specific logic in renderer or app host.
