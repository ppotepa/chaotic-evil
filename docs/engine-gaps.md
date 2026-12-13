# Amigo integration gaps

These are candidate requirements, **not verified missing engine features**. Validate each against current Amigo codemap and contracts before implementation. HTML provides design references only.

| ID | Capability | Proposed owner | Priority | Status |
|---|---|---|---|---|
| G01 | Desktop window lifecycle, focus, z-order, taskbar | UI/runtime plugins | P0 | Audit |
| G02 | Application lifecycle and channel contracts | runtime/domain plugins | P0 | Audit |
| G03 | Virtual file storage and capture export | storage/render contracts | P0 | Audit |
| G04 | Persistent event scheduler and save/replay | runtime/session | P0 | Audit |
| G05 | Shared actor identity, knowledge and communication | simulation plugin | P0 | Audit |
| G06 | Localized skins and strings | UI/content contracts | P0 | Audit |
| G07 | Guided tutorial anchors | UI/devtools separation | P0 | Audit |
| G08 | Transient EGO effect and audio | rendering/audio plugins | P0 | Audit |
| G09 | Bounded dialogue provider interface | optional AI plugin | P1 | Audit |
| G10 | Optional phone/map/physical views | scene/view contracts | P2 | Deferred |

For G03, verify that a window or rectangle capture can exclude transient overlays, retain its original language, export a PNG and remain addressable by a fictional mail attachment. The browser reconstructs text and boxes from the game desktop. A future renderer implementation needs its own validation.

The browser Overmind example gives G04 and G05 a joint acceptance case for a future audit. A deposit conversation with Kate reaches Martha the next day and Eve one day later. A save between deliveries must preserve the source chain and produce each message once. Check whether existing Amigo contracts support this before proposing changes. The specific routes, dates and replies belong to Autumn 2006 content.

For G08, compare the prototype with Amigo's existing audio routing, looping, gain controls, voice priority and pause behavior. Verify that a time skip can coalesce alerts and the three ending cues can play once independently of overlay visibility. The authored score, desktop cues and EGO phrases belong to the game. The HTML tests establish browser behavior only.

G09 can use Mark's optional hosted conversation as a test case. Check bounded character knowledge, session cancellation, local recovery and replay of previously accepted lines. Token Harbor and the Worker remain prototype-specific. Native support is unverified.

For each confirmed gap record existing symbols, exact owner, required contract, smallest implementation, validation and affected content. Do not add renderer heuristics or app-host domain behavior. Verify submodule registration separately: prior inspection found only amigo-codemap in Amigo's .gitmodules. No changes to Amigo are part of this update.

G11 (proposed, P1): world-model service with beliefs, life domains and validated external proposals (WCL). Owner and existing symbols not yet verified. See [overmind-llm.md](overmind-llm.md). The browser implements the reference behaviour. A native engine must provide a deterministic validator and a fallback. No change to Amigo is part of this update.
