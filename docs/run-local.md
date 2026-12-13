# Running the game locally

**Status:** built (roadmap step T2). The local Node server in [ruin/](../ruin/server.mjs) replaces the old Cloudflare Worker, which is removed. The OpenCode, Claude and Codex adapters are built (T6). Still planned: WCL parsing and validation on the three WCL endpoints.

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

Order of precedence: process environment, then `.env` in the repository root. Only for `TOKENHARBOR_API_KEY`, the older `online/.dev.vars` file is read as a last resort. Empty values count as unset.

| Variable | Default | Meaning |
|---|---|---|
| `RUIN_LLM` | `tokenharbor` if a key exists, else `off` | `tokenharbor`, `opencode`, `claude`, `codex`, `stub`, `off`. An unknown name reports `adapter_not_installed` in `/api/health` and behaves as `off`. |
| `RUIN_MODEL` | `deepseek-v4.1-flash:free` (Token Harbor), `opencode/deepseek-v4.1-flash-free` (OpenCode), the CLI default (Claude, Codex) | model name where the backend accepts one |
| `RUIN_OPENCODE_BIN`, `RUIN_CLAUDE_BIN`, `RUIN_CODEX_BIN` | found on `PATH` | path of the CLI binary (tests point these at fake CLIs) |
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
| `POST /api/provider`, `POST /api/provider/test`, `POST /api/engine/key` | Settings: pick the source, test it, save an API key (same origin only; see "Local model") |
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
| OpenCode | built | `opencode run --standalone -m <model> "<fixed message>" -f prompt.txt`, see below. |
| Claude | built | `claude -p --output-format json ...`, prompt on stdin, see below. |
| Codex | built | `codex exec --ephemeral -s read-only ... -`, prompt on stdin, see below. |

### CLI-backed providers (opencode, claude, codex)

Shared code is in [ruin/providers/cli.mjs](../ruin/providers/cli.mjs). The rules hold for all three:

- **No prompt in argv.** The prompt (system text, a divider, the user text and a one-line format reminder) goes through stdin (Claude, Codex) or a file `prompt.txt` in the scratch directory, attached with `-f` (OpenCode). Argv holds only fixed text and the model name.
- **Fresh empty working directory** per call under `os.tmpdir()` (`ruin-cli-*`), never the repository, removed after the call.
- **Allowlisted environment.** The child sees only: `PATH`, `PATHEXT`, `SystemRoot`, `SystemDrive`, `windir`, `ComSpec`, `HOME`, `USERPROFILE`, `HOMEDRIVE`, `HOMEPATH`, `APPDATA`, `LOCALAPPDATA`, `ProgramData`, `ProgramFiles*`, `TEMP`, `TMP`, `TMPDIR`, `LANG`, `LC_ALL`, `TERM`, `XDG_*`, proxy and CA variables (`HTTP_PROXY`, `HTTPS_PROXY`, `NO_PROXY`, `ALL_PROXY`, `SSL_CERT_FILE`, `NODE_EXTRA_CA_CERTS`), `NO_COLOR=1`, plus the CLI's own auth variables: OpenCode `OPENCODE_API_KEY`, `OPENCODE_CONFIG_DIR`, `OPENCODE_SERVER_PASSWORD`; Claude `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `ANTHROPIC_BASE_URL`, `CLAUDE_CODE_OAUTH_TOKEN`, `CLAUDE_CONFIG_DIR`, `CLAUDE_CODE_GIT_BASH_PATH`; Codex `CODEX_HOME`, `OPENAI_API_KEY`, `CODEX_API_KEY`, `OPENAI_BASE_URL`, `OPENAI_ORG_ID`. `TOKENHARBOR_API_KEY` and every other variable are not passed. Logged-in CLIs authenticate from their own files under the home directory.
- **Timeout = the caller's abort signal** (`RUIN_TIMEOUT_MS`). On abort the whole process tree is killed (`taskkill /PID <pid> /T /F` on Windows, process group `SIGKILL` elsewhere). No retries.
- **Windows shims.** `.cmd`/`.bat` binaries are started as `cmd.exe /d /s /c "<bin> <args>"` with a validated command line (arguments containing `"%^&|<>!` are refused). Only fixed text and the validated model name are ever on that line, never the prompt.
- **Caps and cleaning.** stdout plus stderr above 300 KB is `output_too_large`. ANSI sequences are removed, the CLI banner and footer are dropped, stderr is ignored. For `json: true` the first balanced top-level JSON object is extracted (fences and chatter around it are dropped); no object is `bad_output`. For WCL tasks the cleaned text is returned as it is. `maxTokens` has no CLI flag and is not enforced.
- **Errors.** abort or timeout: `AbortError` with `code: 'timeout'` (the guard answers `503`). Missing or unstartable binary: `code: 'unavailable'`. Non-zero exit or an error result: `cli_failed`. Empty or unusable text: `bad_output`. Note: `ruin/lib/guard.mjs` today maps only `timeout`, `network` and `AbortError` to `unavailable`, so `unavailable` and `cli_failed` answer `502`.
- **Health.** `configured: yes` only when the binary is found on `PATH` (or at the `RUIN_*_BIN` path); nothing is executed. Otherwise `configured: no` with `reason: binary_not_found:<binary name>`. No path is ever reported. A model name with characters outside `A-Za-z0-9._:/#@+-` is refused (`bad_model_name`).

Verified on this machine (2026-12-13) with `--help` and `--version` only, no prompt was sent:

| CLI | Version | Flags used | Notes |
|---|---|---|---|
| `opencode` | v2.0.18 | `run --standalone -m opencode/deepseek-v4.1-flash-free "<fixed message>" -f prompt.txt`, env `OPENCODE_CONFIG_CONTENT` (deny `edit`, `bash`, `webfetch`, `external_directory`, `doom_loop`; no autoupdate, no share), `OPENCODE_DISABLE_AUTOUPDATE=1` | `opencode models` lists `opencode/deepseek-v4.1-flash-free`, so that is the default; `RUIN_MODEL` overrides it (format `provider/model`). `--standalone` starts a private server, so the permission config applies (a background service would ignore it). `--auto` is never passed. `run --help` documents no stdin and no tool-restriction flag, so the prompt is attached as a file and the deny policy is set through the config env. The plain output (`--format default`) is cleaned by dropping banner lines (`> build · model`). **Not confirmed live:** the exact plain-output layout and that this config schema is accepted; the opt-in live test is the check. |
| `claude` | 2.1.346 | `-p --output-format json --no-session-persistence --tools "" --safe-mode --strict-mcp-config --disable-slash-commands --permission-mode dontAsk --system-prompt "<fixed text>" [--model <m>]`, prompt on stdin | `--tools ""` means no built-in tools. `--safe-mode` disables CLAUDE.md, hooks, MCP, plugins and skills but keeps auth. `--bare` is not used because it ignores OAuth. The answer is the `result` field of the JSON result (`is_error: true` is a failure). No default model: Claude's own default, `RUIN_MODEL` is passed as `--model`. |
| `codex` | codex-cli 0.177.3 | `exec --ephemeral --skip-git-repo-check --ignore-user-config --ignore-rules -s read-only --color never -o last.txt [-m <m>] -`, prompt on stdin | `-` makes `exec` read the instructions from stdin (documented in `exec --help`). The final message is read from `last.txt` (`-o`), stdout is the fallback. `--ignore-user-config` keeps `config.toml` out (auth still uses `CODEX_HOME`). No default model: Codex's own default. |

No CLI lacked a safe non-interactive mode. OpenCode is the least certain (no tool-restriction flag), which is why the deny policy, the empty scratch directory and the missing `--auto` all stack.

Live check, opt in (one real request per installed CLI, uses your logged-in CLIs): `RUIN_LIVE=1 node --test tests/providers/live.test.mjs`. Without `RUIN_LIVE=1` the three tests are reported as skipped. The rest of the suite uses fake CLIs from `tests/providers/fixtures/` (wrappers generated at test time), recorded raw outputs, and no network.

### Model-written replies in the browser

With a provider configured, open Settings and tick **Model-written character replies (local server)**. The option is off on every page load, is never saved, and is unavailable on `file://` or when `GET /api/health` reports `configured: no` or provider `off`. Turning it off cancels requests in flight. Details: [overmind-llm.md](overmind-llm.md#browser-client).

### Local model (`RUIN_LLM=local`)

A model on this machine through [llama.cpp](https://github.com/ggml-org/llama.cpp)'s `llama-server`: no key, no network, no cost per call, and every call still goes to the dataset. It is the model for testing, and the base for the offline model later.

**Chosen models** (2026-12, one bilingual family, Polish and English):

| Model | File (unsloth GGUF) | Use |
|---|---|---|
| Qwen3.5-35B-A3B | `Qwen3.5-35B-A3B-UD-Q4_K_XL.gguf` (22 GB) | default: the best voices; MoE, only ~3B active, experts in system memory |
| Qwen3.5-9B | `Qwen3.5-9B-UD-Q4_K_XL.gguf` (6 GB) | fast iteration: whole model on the card |

**Setup on the owner's machine** (RTX 3070 Ti 8 GB, 128 GB RAM): models in `D:\models`, the CUDA build of llama.cpp in `D:\tools\llama-cuda` (the `winget` package is Vulkan only, about half the speed). Lines for `.env`:

```
RUIN_LLM=local
RUIN_LOCAL_MODEL=D:/models/Qwen3.5-35B-A3B-UD-Q4_K_XL.gguf
RUIN_LLAMA_BIN=D:/tools/llama-cuda/llama-server.exe
RUIN_LOCAL_CPU_MOE=34
```

| Variable | Default | Meaning |
|---|---|---|
| `RUIN_LOCAL_MODEL` | none | GGUF path; the game server starts `llama-server` with it and stops it on exit |
| `RUIN_LOCAL_URL` | none | instead of a path: an OpenAI-compatible server already running (llama-server, LM Studio); nothing is started |
| `RUIN_LLAMA_BIN` | `llama-server` | the binary |
| `RUIN_LOCAL_PORT` | 8788 | loopback port of `llama-server` |
| `RUIN_LOCAL_CTX` | 8192 | context, shared by `RUIN_LOCAL_SLOTS` (2) parallel slots |
| `RUIN_LOCAL_GPU_LAYERS` | 99 | layers on the card |
| `RUIN_LOCAL_CPU_MOE` | `auto` | MoE experts in system memory: `auto` (all for files over 7 GB, none below), `all`, `0`, or a number of layers |

With a local model the call limits rise to 1000 a day and 100000 in all, and the timeout to 45 s. Thinking is off on every call (`enable_thinking: false`), and a stray `<think>` block is removed.

**Loading.** The server starts `llama-server` as soon as it listens. `GET /api/health` reports `state: loading` with the seconds so far, then `ready` after a one-token warm-up call, or `error` with a code (`port_busy`, `binary_not_found`, `exited_<code>`, `load_timeout`; details in `ruin/logs/llama-server.log`). Calls made while loading answer 503 with `fallback`, so the game plays scripted text. In the browser, the client re-asks every 2 s and turns on by itself when ready; three bars pulse in the tray while the model loads and stay still while it answers.

**Choosing the source in the game.** A model is required; there is no "no model" mode (the game still falls back to scripted text, silently, when one call fails). The server offers every source it can use: the one in `RUIN_LLM`, the API when a key exists, the local model when `RUIN_LOCAL_MODEL` or `RUIN_LOCAL_URL` is set, and `claude` and `codex` when their CLI is found (on `PATH`, or `RUIN_CLAUDE_BIN` / `RUIN_CODEX_BIN`). `GET /api/health` lists them in `choices` (name, tier, model, configured, state). The tier is `recommended` (the CLIs and the API) or `hardware` (the local model, which needs a GPU and a model file). In Settings, **Silnik rozmów** (Engine) has one list grouped "Zalecane" and "Wymaga sprzętu"; picking a source calls `POST /api/provider {name}` (same origin only). The choice is remembered in `localStorage` (`ce.llm.source`) and applied at the next load. Leaving the local model stops `llama-server` and frees its memory; choosing it again loads it again. For the local model Settings shows a warning: a small model often writes out of character, too long or in the wrong tone, and can break immersion.

**Test.** `POST /api/provider/test` (same origin) sends one real reply for the active source through the whole path (prompt, model, cleaning, `WCL.validate`) on a fixed small input and answers `{ok, ms, line, valid}` (`line` is the first SAY text, at most 120 characters; `ok:false` with `error` when the engine fails). It counts against the call limits. The "Sprawdź" button in Settings shows the time, the line and whether the game accepted it.

**API key from the game.** With no key, choosing the API in Settings shows a password field and "Zapisz klucz". `POST /api/engine/key {provider:"tokenharbor", key}` (same origin, key matches `[A-Za-z0-9_.-]{16,200}`) writes `TOKENHARBOR_API_KEY=` into `.env` at the repository root (replacing that line, or appending it; other lines are kept and never read back), then the API source appears in `choices`. The key is never returned, logged or kept in the browser; the field is cleared on send. A key in the process environment wins over `.env` at the next start.

**Failures in words.** Settings never shows a file path. `port_busy` (another program holds `RUIN_LOCAL_PORT`; the server checks the port before it spawns `llama-server`) reads "Model lokalny nie wystartował: port jest zajęty przez inny program. Zamknij go albo uruchom grę ponownie."; a missing binary, an early exit or a load timeout reads "Model lokalny nie wystartował. Szczegóły w trybie deweloperskim."; a CLI that is not logged in or fails reads "Silnik nie odpowiada. Sprawdź, czy jesteś zalogowany w CLI." The log path (`ruin/logs/llama-server.log`) is for the dev panel. Settings also shows "Wywołania: dziś N, razem N" from `health.calls`.

**Is everything loaded?** The title screen shows one line under the menu: `Gra wczytana ✓ · Model lokalny (Qwen3.5-35B-A3B): wczytywanie… 12 s`, then `gotowy ✓`, or why the game plays scripted text (no server, no model, failed). In play, the tray bars say the same.

**Safety.** A started `llama-server` listens on loopback only and answers only with a random token made for that run (passed in its environment, never on the command line); web pages in the browser get 401. Its pid is kept in `ruin/logs/llama-server.pid`: after a hard kill of the game server, the next start stops the leftover, and only when that pid is still a `llama-server`.

**Bench.** `npm run llm:bench -- --url http://127.0.0.1:8788 --label <name>` sends 16 situations built from a real game state (9 characters, Polish and English, one tactic each; classify; director) through the game's own prompt, cleaning and `WCL.validate`, and saves `ruin/data/bench/<label>.json`. First results (2026-12-13):

| Model | Reply median | All lines valid | Casual Polish without diacritics | Classify |
|---|---|---|---|---|
| Qwen3.5-9B, Vulkan | 1.2 s | 75% | 33% | 67% |
| Qwen3.5-35B-A3B, CUDA, experts in RAM | 9.3 s | 69% | 67% | 67% |
| Qwen3.5-35B-A3B, CUDA, `CPU_MOE=34`, batch 2048 | 5.0 s | 75% | 50% | 100% |

Both models share the same faults, which belong to the prompts, not the model: proper characters (Marta) write too long, formal characters address It as "Pan", casual characters still use diacritics, and the director's lines often break the format.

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

## Overmind dev panel

`./ruin.ps1 -Provider opencode -Dev` (or `RUIN_LLM=opencode ./ruin.sh --dev`) sets `RUIN_DEV=1` and opens the game with `?dev`. The game frame moves to the left; the rest of the screen shows:

- **model:** every call, newest first: the WCL the game sent, the system and user prompt the provider saw, the raw model answer, what the server kept, and what `WCL.validate` accepted or rejected (with the reason).
- **engine:** every op applied through `PIPE.apply` (model or offline), with ✔ or the drop reason, and the world log.
- **world:** the hidden state per person (It's image, suspicion, life domains, beliefs about them, last memory) and the belief list with confidence and source chain.
- **server:** provider, model and call counters.

The header turns the model on or off for the tab. Without `RUIN_DEV=1` the server answers 404 on `/api/dev/trace` and the panel shows only the browser side. The prompt and answers stay in memory (the last 60 calls) and are never written to the logs unless `RUIN_LOG_WCL=1`. The panel is a developer tool: nothing in it reaches the player or the save.

## Dataset (training data for the offline model)

The model is **on by default**: when the local server has a working provider, every tab enables it at load (Settings can turn it off; that choice is remembered in `localStorage` as `ce.llm = off`). Every model call is recorded so that a small offline game model can be trained on it later.

- **Where:** `ruin/data/dataset/calls-YYYY-MM-DD.jsonl` (git-ignored; stays on this machine). Distinct system prompts once each in `ruin/data/dataset/system/<id>.txt`.
- **A `call` line:** id, session, task, provider and model, game day, language, outcome, ms, the WCL the game sent, the system prompt id, the user prompt, the raw model answer, and what the server kept.
- **A `verdict` line** (same id, sent by the browser): which ops `WCL.validate` accepted, which it rejected and why, which ops the engine applied (`PIPE` through `LLMHOOK.done`), and which it dropped. Applied answers are the positive examples; rejected ones are useful negatives.
- **Export:** `npm run dataset:export` writes `ruin/data/train.jsonl` (applied answers only; `-- --all` keeps everything) and prints counts per task.
- **Off:** `RUIN_DATASET=0`. Other directory: `RUIN_DATASET_DIR`.
- **Privacy:** the lines hold the game state and the player's own messages (the `@LAST` records), never keys or headers. Do not commit or share the folder without reading it.
- **Limits:** the per-day call limit (`RUIN_CALL_LIMIT_DAY`, default 60 calls per game day) and the total (`RUIN_CALL_LIMIT_TOTAL`, 5000 per server run) still apply. Lower them with those variables when the provider is paid.

