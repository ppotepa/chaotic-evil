# Agent instructions

Start with [docs/CONTEXT.md](docs/CONTEXT.md): file map, APIs, data flow, invariants and how to work cheaply. Then read only the roadmap node and the files you touch. Use PROJECT.md and the design documents it links when a decision depends on them. Check git status before and after changes.

## Non-negotiable boundaries
- Content, scenes, fictional NPC prompts, timelines, app skins and narrative assets belong here.
- Generic desktop/windowing, input, persistence, scheduling, AI provider contracts and renderer effects belong in Amigo plugins/contracts. Log gaps here; do not patch sibling repositories unless explicitly authorized.
- Keep the existing native title scene and manifest functional until the desktop slice replaces them through a validated migration.
- Keep the browser prototype playable offline from `file://`. The model is optional and reached only through the local server (`ruin/`), opt-in per tab; keys live in `.env`, never in the browser or the repository. No actual phone calls, account logins or personal data collection.
- All targets and organizations in the narrative must be fictional. Do not add real-person dossiers, real-world harassment workflows, accusation templates or tooling that optimizes harm. NPCs have agency, can disagree, leave, and correct false claims. Do not equate an authentic excerpt with a proven allegation.
- EGO is a subjective narrative overlay, not a factual judgment or objective harm leaderboard. Keep counter-reactions and consequences.
- Do not expose hidden AI or numeric NPC state to players. Dev diagnostics stay separate and disabled by default.
- Six numeric NPC parameters. The hidden world state (beliefs, life domains, It's image) is the scope extension recorded in PROJECT.md on 2026-12-13 and is never displayed. No new engines or abstractions without a demonstrated gameplay gap.
- P0 is Autumn 2006, PL/EN and Desktop View only. No expansion into 2007–2026 or extra scenes before the vertical slice is validated.

## Workflow
1. Identify exact requirement, owner and acceptance test.
2. Read targeted source and compare against existing contracts.
3. Make the smallest coherent change; preserve save compatibility or document migration.
4. Run relevant checks. For HTML: parse JS with Node, browser smoke tests for PL/EN, tutorial, chat, capture, mail, time and endings. For Amigo: follow its AGENTS.md and targeted cargo checks, only when authorized.
5. Update canonical docs and engine gaps when behavior changes.
6. Report files changed, tests actually run, unresolved risks and integration status.

Use English for technical documentation, PL and EN for player content. Preserve UTF-8. Never claim a native feature exists because it works in HTML. Do not invent historical facts, model quality, test results or release status.

## Working efficiently
- Find code with CodeGraph (`codegraph explore`, `callers`, `impact`) before reading files; `codegraph sync` when the index is stale.
- Shell output goes through RTK; `rtk proxy <cmd>` only for raw output.
- `npm test` (failures and totals only), `npm run test:browser` (Chrome smoke, one line per scenario), `npm run check` (both).
- In a shared working tree never run `git stash`, `git checkout -- <file>`, commit or push; the coordinator does.
- Subagents: one module per agent with its interface given up front; reports of at most 150 words, no questions back, decisions written into the docs. Cheaper models for content, fixtures and docs; stronger ones for engine and integration.
- Update docs/CONTEXT.md when files, APIs or the state of work change.
