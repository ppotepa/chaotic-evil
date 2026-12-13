# Running the game locally

**Status:** two ways exist today. The standalone file and the Cloudflare Worker (see [online/README.md](../online/README.md)) work now. The `ruin` launchers and the local Node server are planned (roadmap step T2) and replace the Worker.

## Today

Open [prototype/index.html](../prototype/index.html) in a browser. No server, no key, no network. Scripted play only.

## Planned: `ruin.ps1` and `ruin.sh`

One command starts everything. Both scripts do the same thing.

```powershell
./ruin.ps1            # Windows
./ruin.ps1 -Provider off
```
```sh
./ruin.sh             # macOS, Linux, Git Bash
RUIN_LLM=off ./ruin.sh
```

What the scripts do:

1. Check that Node 24 or newer is on `PATH`. Print an actionable error if not.
2. Load `.env` if it exists. Print which provider is selected and whether its key or CLI was found, never the key.
3. Start `ruin/server.mjs` on `127.0.0.1:8787` (`RUIN_PORT` changes it). The server only listens on loopback.
4. Open the default browser at the address, unless `RUIN_NO_OPEN=1`.
5. Stop with Ctrl+C. No background service is installed.

Without a provider the server still serves the game, and the game plays the scripted season.

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `RUIN_LLM` | `tokenharbor` if a key exists, else `off` | `tokenharbor`, `opencode`, `claude`, `codex`, `off` |
| `RUIN_MODEL` | `deepseek-v4.1-flash:free` | model name where the backend accepts one |
| `TOKENHARBOR_API_KEY` | none | secret for Token Harbor, kept in `.env` only |
| `RUIN_PORT` | `8787` | listen port |
| `RUIN_CALL_LIMIT_DAY` | `12` | model calls per in-game day, enforced in the server |
| `RUIN_TIMEOUT_MS` | `20000` | per call, no retries |
| `RUIN_LOG` | `ruin/logs` | JSON lines with WCL in and out |

`.env`, `.env.*`, `.dev.vars` and `ruin/logs/` are ignored by Git. `.env.example` lists names without values. The key never goes into HTML, a launcher argument, a screenshot or a log.

## Server API (planned)

| Endpoint | Purpose |
|---|---|
| `GET /` | the game, with the network client included |
| `GET /api/health` | provider name, model, whether it is reachable, today's call count. No secrets. |
| `POST /api/npc/reply` | WCL `reply` and `classify` calls |
| `POST /api/director/day` | WCL `director` call |
| `POST /api/memory/compress` | WCL `memory` call |

Every endpoint accepts WCL text in the body, returns accepted operations and the list of rejected lines with reasons, or `204` with the reason in a header when the fallback is used.

## Provider adapters (planned)

| Provider | Adapter |
|---|---|
| Token Harbor | `POST https://tokenharbor.ai/v1/chat/completions`, `response_format: json_object`, `store: false`, a small `max_tokens`, no retry, the free route only. Same request shape as the existing broker in `online/dialogue.mjs`. |
| OpenCode | spawn `opencode run` with the prompt on stdin or as an argument, parse the final message. Preferred model: DeepSeek V4.1 Flash free. |
| Claude | spawn `claude -p` with the prompt, no tools, plain output. |
| Codex | spawn `codex exec` with the prompt, read-only sandbox. |

The CLI flags are verified against the installed versions while the adapters are written, then recorded here. If a CLI is missing, the server reports it in `/api/health` and falls back to scripted play.

## Hosting

The server already owns the key and the per-day limits, so a hosted edition is the same server behind a rate limiter and a total budget. This is not part of the first milestones. Public deployment and provider access need separate verification, as stated in `PROJECT.md`.

## Troubleshooting

| Symptom | Check |
|---|---|
| Game loads but replies are scripted | `GET /api/health`, provider and key, `ruin/logs/` last line |
| Port in use | set `RUIN_PORT` |
| `node` not found | install Node 24, restart the shell |
| Replies stop after some time of play | `RUIN_CALL_LIMIT_DAY` reached, advance the day |
