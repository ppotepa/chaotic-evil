# Delivery graph

> The current plan is [ROADMAP.md](../ROADMAP.md). This page records the earlier plan for the native mod; only the browser prototype is built now.

```mermaid
flowchart TD
  P0[Browser baseline] --> P1[Audit and acceptance fixtures]
  P1 --> P2[Amigo contract audit]
  P2 --> P3[Native desktop and localized shell]
  P3 --> P4[Messenger + shared world + persistence]
  P4 --> P5[Autumn 2006 event content]
  P5 --> P6[Tutorial + time + EGO]
  P6 --> P7[Native vertical slice acceptance]
  P7 --> P8[Optional bounded AI provider]
  P7 --> P9[Evaluate extra views and later eras]
```

1. **Baseline:** preserve the exact baseline reference and original story tree; document status.
2. **Fixtures:** make browser smoke tests reproducible; verify all endings, storage reload, locale switching, time controls, keyboard access and no outbound connections.
3. **Audit:** check Amigo ownership, submodule registration, scene/UI contracts and reuse opportunities. Record gaps, do not implement blindly.
4. **Native slice:** desktop windowing, one messenger, world event state, persistence, PL/EN skins. Build incrementally with targeted checks.
5. **Season:** port authored data and remaining apps using shared contracts. Validate chronology and context preservation.
6. **UX:** tutorial, next day, time skip, accessibility and EGO. Verify no hidden diagnostics exposed.
7. **Acceptance:** compare player experience against browser baseline and confirm offline functionality.
8. **Optional AI:** only after deterministic gameplay works; evaluate bounded dialogue quality and canon consistency with fictional fixtures.
9. **Expansion:** decide later-era content or extra scenes based on resources and playtesting.

No parallel production engine inside the mod. No new numeric NPC dimensions by default. Each milestone must have an owner, test and explicit exit criteria. Keep current scope narrow.

The LLM Overmind, WCL and town design (step 8 above in detail) is tracked in [llm-roadmap.md](llm-roadmap.md).
