# Running the game locally

**Status:** built (roadmap step T2). The local Node server in [ruin/](../ruin/server.mjs) replaces the old Cloudflare Worker, which is removed. Still planned: the OpenCode, Claude and Codex adapters and WCL parsing and validation on the three WCL endpoints.

## Without a server

Open [prototype/index.html](../prototype/index.html) in a browser. No server, no key, no network. Scripted play only.

## `ruin.ps1` and `ruin.sh`

One command starts everything. Both scripts do the same thing.

```powershell
./ruin.ps1                       # Windows
./ruin.ps1 -Provider off -Port 9000
```
```sh
./ruin.sh                        # macOS, Linux, Git Bash
RUIN_LLM=off ./ruin.sh
```

What they do:

1. Check that Node 24 or newer is on `PATH`. Print an actionable error if not.
2. Say whether a `.env` exists. The server then prints the selected provider and whether a key was found, never the key. `.env` is read by the server itself.
3. Start `node ruin/server.mjs` on `127.0.0.1:8787` (`RUIN_PORT` or `-Port` changes it). The server only listens on loopback and rejects any other `Host` header.
4. The server opens the default browser at the address (Windows `start`, macOS `open`, Linux `xdg-open`), unless `RUIN_NO_OPEN=1`.
5. Stop with Ctrl+C. No background service is installed.

Without a provider the server still serves the game, and the game plays the scripted season.

## Configuration

Order of precedence: process environment, then `.env` in the repository root. Only for `TOKENHARBOR_API_KEY`, the legacy `online/.dev.vars` is read as a last resort. Empty values count as unset.

| Variable | Default | Meaning |
|---|---|---|
| `RUIN_LLM` | `tokenharbor` if a key exists, else `off` | `tokenharbor`, `stub`, `off` today. `opencode`, `claude`, `codex` are planned: until their adapter exists, selecting one reports `adapter_not_installed` in `/api/health` and behaves as `off`. |
| `RUIN_MODEL` | `deepseek-v4.1-flash:free` | model name where the backend accepts one |
| `TOKENHARBOR_API_KEY` | none | secret for Token Harbor, kept in `.env` only |
| `RUIN_PORT` | `8787` | listen port (`0` picks a free one) |
| `RUIN_CALL_LIMIT_DAY` | `12` | model calls per in-game day, counted by the `day` the client sends (body field, or header `X-Ruin-Day` on the WCL endpoints). Calls without a valid day share one bucket. |
| `RUIN_CALL_LIMIT_TOTAL` | `500` | hard cap on model calls per server process |
| `RUIN_TIMEOUT_MS` | `20000` | per call, no retries |
| `RUIN_LOG` | `ruin/logs` | one `YYYY-MM-DD.jsonl` file per day |
| `RUIN_LOG_WCL` | unset | `1` also writes the WCL text into the log |
| `RUIN_NO_OPEN` | unset | `1` does not open the browser |
| `RUIN_ROOT`, `RUIN_STATIC_DIR`, `RUIN_CLIENT_FILE` | repository root, `prototype/`, `ruin/client/marek.client.js` | test hooks that relocate where `.env`, static files and the hosted client are read from |
| `RUIN_STUB_TEXT`, `RUIN_STUB_DELAY_MS` | unset | canned text and delay of the `stub` provider (tests) |

`.env`, `.env.*` (except `.env.example`), `.dev.vars` and `ruin/logs/` are ignored by Git. `.env.example` lists names without values. The key never goes into HTML, a launcher argument, a screenshot or a log. A log line holds: timestamp, endpoint, provider, model, in-game day, HTTP status, outcome, latency, WCL length in and out, accepted and rejected counts. No headers and no request bodies, unless `RUIN_LOG_WCL=1`, which adds the WCL text.

## Server API

| Endpoint | Purpose |
|---|---|
| `GET /`, `GET /index.html` | the game. When a provider is configured, the line `// HOSTED_MAREK` in the HTML or in any served `.js` file is replaced by `ruin/client/marek.client.js` (the opt-in Mark chat client). |
| `GET /js/*` and other files under `prototype/` | static files with content types. Only known extensions, no dotfiles, no traversal. `HEAD` works, any other method is `405`. HTML gets a CSP (`script-src 'self' 'unsafe-inline'`, `connect-src 'self'`). |
| `GET /api/health` | `provider`, `model`, `configured` (`yes`/`no`), `reason`, `reachable: "not_probed"` (the server never probes the provider), and the call counts per in-game day. No secrets. |
| `POST /api/npc-dialogue` | the Mark chat. Same request and response shape as the old Worker: `{reply}` on `200`, `{fallback:true}` otherwise (`400` invalid, `403` other origin, `413`, `415`, `429` limit, `502` bad provider output, `503` provider off, timeout or network). |
| `POST /api/npc/reply` | WCL `reply` and `classify` calls |
| `POST /api/director/day` | WCL `director` call |
| `POST /api/memory/compress` | WCL `memory` call |

The three WCL endpoints take `{"wcl": "<text>", "task": "<reply|classify|director|memory>", "day": <optional number>}`. They already pass through limits, timeout and logging. Today they return `{"ok":true,"raw":"<provider text>"}`; the hook `handleWcl(task, wcl, provider)` in [ruin/lib/wcl-endpoints.mjs](../ruin/lib/wcl-endpoints.mjs) is where WCL parsing and validation plug in (planned). A hook that returns nothing makes the endpoint answer `501 {"error":"not_implemented"}`. With the provider off they answer `503 {"error":"provider_off"}`; a limit answers `429`, a timeout or network failure `503`, anything else `502`.

## Provider adapters

Interface: `async complete({system, user, json, maxTokens, signal}) -> {text, model}`, registered in [ruin/providers/index.mjs](../ruin/providers/index.mjs) with `registerProvider(name, factory)`. New adapters add a file in `ruin/providers/` and one `registerProvider` line.

| Provider | Status | Adapter |
|---|---|---|
| Token Harbor | built | `POST https://tokenharbor.ai/v1/chat/completions`, `response_format: json_object` when JSON is requested, `store: false`, a small `max_tokens`, no retry, the free route only, never another model. Upstream error text is never forwarded. |
| `stub` | built | deterministic canned text for tests |
| OpenCode | planned | spawn `opencode run` with the prompt on stdin or as an argument, parse the final message. Preferred model: DeepSeek V4.1 Flash free. |
| Claude | planned | spawn `claude -p` with the prompt, no tools, plain output. |
| Codex | planned | spawn `codex exec` with the prompt, read-only sandbox. |

The CLI flags are verified against the installed versions while those adapters are written, then recorded here.

## Hosting

The server already owns the key and the per-day limits, so a hosted edition is the same server behind a rate limiter and a total budget. This is not part of the first milestones. Public deployment and provider access need separate verification, as stated in `PROJECT.md`.

## Tests

`node --test "tests/server/*.test.mjs"` spawns the server on an ephemeral port with the stub provider, a temp log directory and a temp root. No network, no key.

## Troubleshooting

| Symptom | Check |
|---|---|
| Game loads but replies are scripted | `GET /api/health`, provider and key, `ruin/logs/` last line |
| Port in use | set `RUIN_PORT` |
| `node` not found | install Node 24, restart the shell |
| Replies stop after some time of play | `RUIN_CALL_LIMIT_DAY` reached, advance the day |
