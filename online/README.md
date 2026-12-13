# Optional online chat with Mark

One Cloudflare Worker serves the browser game and brokers messages to [DeepSeek V4.1 Flash through Token Harbor](https://tokenharbor.ai/models/deepseek-v4.1-flash%3Afree). The prototype pins `deepseek-v4.1-flash:free`. It never retries with a paid model or a second provider. If the free route is unavailable, the season remains playable with scripted dialogue.

The [standalone HTML](../prototype/index.html) works offline. Opening it directly never activates the broker. The repository contains the server code. Public hosting is a separate step.

## Run locally

Only the developer running the Worker needs Node.js and Wrangler. Local checks used Node.js 24 and Wrangler 4.173.1. Players only need a browser.

1. In the repository root, create `online/.dev.vars` beside `wrangler.jsonc`. Put `TOKENHARBOR_API_KEY=` on one line and append the key after the equals sign in your editor. Save as UTF-8. Leave the file absent to test scripted play. Git ignores the file. Keep keys out of HTML, the Wrangler config, screenshots and command lines.
2. Start the server from the repository root. Restart after changing the local key.

```sh
npx wrangler@4.173.1 dev --config online/wrangler.jsonc --local --ip 127.0.0.1 --port 8787
```

3. Open [the local game](http://127.0.0.1:8787/). Select **Settings → Chat online with Mark** or **Ustawienia → Rozmowa online z Markiem**. This option starts off on each page load.
4. Start a game and type a message to Mark. Try “What are you thinking of doing after leaving work?” or “Co teraz planujesz po odejściu z pracy?”. Use fictional details only. Local development still sends opted-in text to the provider.
5. Stop the foreground server with Ctrl+C. To return to the standalone game, open `prototype/index.html`. The two addresses use separate browser storage.

## One broker, separate games

```mermaid
flowchart LR
  A[Game A in tab A] -->|A's last two exchanges| W[Worker]
  B[Game B in tab B] -->|B's last two exchanges| W
  W -->|One prompt per request| T[Token Harbor]
  T --> D[DeepSeek V4.1 Flash Free]
```

The same server key can serve every game. The Worker has no conversation database, shared transcript or provider thread ID. The browser builds the context for each request. The only shared runtime limit is the request quota.

| Event | Visible game history | Context available for the next online message |
|---|---|---|
| Successful online reply | The original line is saved in its original language. | Up to two successful exchanges from this game and tab. |
| Scripted reply, mail or another contact | Saved by the local game. | No additional online history. |
| Disable online chat | Existing lines stay visible. | Cleared. An outstanding request is cancelled. |
| New Game | A fresh campaign replaces the current one. | Cleared. Late replies are discarded. The current tab's opt-in is kept. |
| Refresh and Continue | The tab resumes its v4 snapshot. An interrupted turn finishes locally once. | Empty. Opt in again. Saved messages are never resubmitted. |

The configured edition keeps a snapshot per tab in `sessionStorage` and the latest v4 save in `localStorage`. A fresh tab can continue the latest shared save. Start **New Game** in each tab for independent runs. Closing all tabs leaves one continuing save per browser profile and origin. If tab storage is unavailable, only the shared save can be restored. Separate browser profiles are appropriate for separate players sharing a computer.

## What crosses the network

- [worker.mjs](worker.mjs) serves `/` and `/index.html`. It inserts [marek.client.js](marek.client.js) only with a configured secret and rate limiter. No secret is interpolated into the page.
- Only typed free text to Mark can reach the same-origin `POST /api/npc-dialogue`. The request contains `actor` (Mark's internal ID `adam`), `region` (`PL` or `US`), season `day` (0–90), `handover` (an Overmind flag), `message` (up to 500 characters) and `history` (up to two pairs of `it` and `reply`). Quick replies, typed matches for story choices, mail, files, saves and other NPC conversations stay local.
- [dialogue.mjs](dialogue.mjs) validates the request and creates the world prompt from the fictional date, language, Mark's persona and his current knowledge. It sends dialogue as untrusted text to [Token Harbor Chat Completions](https://tokenharbor.ai/docs/api/curl). The browser cannot select a model, endpoint or system prompt.
- The broker accepts a completed JSON response containing a short chat line of at most 240 characters. It returns only `{"reply":"…"}` or a generic `{"fallback":true}`. The model cannot advance time, resolve a choice or change an ending. Generated dialogue can still contain mistakes.
- The server stops waiting after 6.5 seconds and the client after 8 seconds. No automatic retry occurs. The Worker requests `store: false` and does not log prompts or answers. Provider handling is subject to its own terms. Never enter private data.

## Troubleshooting

| Symptom | Check |
|---|---|
| Settings shows only offline chat | Open the Worker URL. Check the local variable name and `DIALOGUE_LIMIT` binding. Restart Wrangler and refresh. |
| Mark replies locally after opt-in | Check the free allowance, route availability and connection. A long message, filtered input, timeout, invalid response or rate limit also causes local play. The game shows a short notice. |
| No request appears in the browser | Confirm the message was typed to Mark after opt-in and did not match a story choice. |
| Previous messages remain visible but the model does not recall them | Reload, opt-out and New Game clear the short context. Earlier lines remain local to the save. |

## Checks and future hosting

From the repository root, run the tests and a build without publishing. The tests simulate provider responses and need no key.

```sh
node --test tests/dialogue.test.mjs tests/overmind.test.cjs tests/audio.test.cjs
npx wrangler@4.173.1 deploy --config online/wrangler.jsonc --dry-run
```

For a live isolation check, start two fresh games, nickname the PC Bursztyn in one and Comet in the other, then ask Mark to recall the nickname. Inspect each request's history and reload both tabs. See the [season checks](../docs/seasons/autumn-2006.md#acceptance) for the other paths.

For a future public host, review the provider's terms and free allowance, create a dedicated key and configure it as a [Worker secret](https://developers.cloudflare.com/workers/configuration/secrets/) named `TOKENHARBOR_API_KEY` in the intended environment. Never upload the local secrets file. Verify that removing the secret serves the scripted game. The [rate limit](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) in [wrangler.jsonc](wrangler.jsonc) allows approximately 12 requests per minute shared across games at each Cloudflare location. It cannot guarantee a global cap or fair use per player. Review abuse controls before sharing a public URL.
