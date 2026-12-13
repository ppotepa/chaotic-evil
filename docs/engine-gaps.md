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

For each confirmed gap record existing symbols, exact owner, required contract, smallest implementation, validation and affected content. Do not add renderer heuristics or app-host domain behavior. Verify submodule registration separately: prior inspection found only amigo-codemap in Amigo's .gitmodules. No changes to Amigo are part of this update.
