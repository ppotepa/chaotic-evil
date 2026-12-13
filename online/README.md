# Online chat with Mark (moved)

The Cloudflare Worker that used to live here is retired. The local Node server in [ruin/](../ruin/server.mjs) now serves the game and brokers the optional Mark chat. Setup, configuration, the API and the privacy notes are in [docs/run-local.md](../docs/run-local.md).

Still true from the Worker edition:

- The chat is opt-in per tab (**Settings → Chat online with Mark**) and starts off on every page load. The standalone [prototype/index.html](../prototype/index.html) never contacts a server.
- Only typed free text to Mark leaves the browser, with up to two earlier exchanges from the same tab. The server owns the world prompt, the model and the limits. Replies are at most 240 characters. No automatic retry. If the provider is unavailable the scripted dialogue continues.
- The model is pinned to `deepseek-v4.1-flash:free`. It never falls back to a paid model or another provider.
- Only fictional text belongs in the chat. Provider handling is subject to the provider's own terms.

Where things went: the broker is [ruin/lib/dialogue.mjs](../ruin/lib/dialogue.mjs), the browser client is [ruin/client/marek.client.js](../ruin/client/marek.client.js), the provider call is [ruin/providers/tokenharbor.mjs](../ruin/providers/tokenharbor.mjs). `online/.dev.vars` is still read as a fallback for `TOKENHARBOR_API_KEY`, but a `.env` in the repository root is preferred.
