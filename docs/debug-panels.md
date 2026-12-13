# Debug side panels

Dev only: they exist with `?dev` in the URL and nowhere else. The player never sees them, and they read the game, never write it (no save, no state change). Owner's brief: left = It's Pip-Boy, right = the Overmind at work, "strictly for debugging".

## Layout

Three columns: left panel 300 px | the 960x720 game frame, scaled to fit the middle (still crisp, centred, no overlap) | right panel 360 px. `debug-panels.js` wraps `resizeFrame` and recomputes `--scale`, `--dbg-left`, `--dbg-top`; `css/debug.css` places the frame. Closing the dev panel (x) removes both panels and the frame returns to the full window. Without `?dev` nothing changes.

## Left: It-Boy (Pip-Boy look)

Green phosphor CRT, scanlines, monospace. Tabs: STAT, OBRAZ, AKTA, CZAS. Refresh once a second, only when the data changed.

| Tab | Shows | Source |
|---|---|---|
| STAT | day, time, max suspicion, who left; town-average image bars (trust, clean_hands, usefulness, closeness); suspicion per person; capture, belief, EGO, event counts | `state`, `WORLD.ensure(state)` (`img`, `suspect`, `beliefs`, `departed`, `log`) |
| OBRAZ | per person: the picture of It (4 bars) next to the truth the engine holds: awareness parameter and the beliefs that person holds about It | `w.img`, contact params, `w.beliefs` |
| AKTA | last captures (shown / cut), life domains opened per person, what It believes | `state.archives`, `w.caps`, `w.domains`, beliefs held by `it` |
| CZAS | day log of the world events, newest first | `w.log` |

## Right: Overmind at work

The first tab ("live") of the dev panel; the older tabs (model, engine, world, ...) stay next to it.

1. **Plan**: last message, recognised tactics, rules plan vs net plan, differing heads highlighted (`OVERMIND_BRIDGE.log`).
2. **Neural flow**: canvas of the net: input features (grouped by family), 96, 96, the 10 heads with the chosen label. A new observation animates activations layer by layer (600 ms): node brightness = activation; edges only for the k = 6 strongest contributions per node (`|weight x input|`), teal positive, orange negative. Below: top features and the head choices with confidence. The input count is the lab's feature count (122 today; `docs/overmind-policy.md` says 121, the schema is the truth). A weights/schema mismatch shows a notice (the rules decide).
3. **Belief network**: ring graph of the town; one arrow per holder to subject pair from `w.beliefs`, width and brightness by confidence; a pair that appears during play flashes for about 0.9 s.

Data function: `OVERMIND_BRIDGE.activations(situation)` (layers, heads), `topEdges`, `headEdges`; same arithmetic as the lab's `NET.forward` (tested in `tests/debug/activations.test.cjs`). The lab files are not changed.

## Performance budget

Left: DOM rebuild at most 1 per second and only on a changed signature. Right: canvases redraw only while animating (a 600 ms flow animation, a 0.9 s flash) via `requestAnimationFrame`, otherwise on a 1 s timer with unchanged content; at most about 1,400 line segments per frame. A forward pass is about 30k multiply-adds, once per message.
