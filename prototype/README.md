# Browser prototype v0.6-dev

Open [index.html](index.html) locally in a modern browser. The Autumn 2006 prototype is `index.html` (markup and styles) plus plain scripts in [js/](js/), loaded in order with `<script src>`, so it opens straight from disk. Keep the `js` folder next to the HTML file.

- PL / EN, optional intro, six-step tutorial.
- Desktop, messenger, email, virtual internet, files, phone, calendar.
- Next Day and Time Skip, 14 event dates and three endings.
- A first ladder of consequences: doubt choices can lead a person from rumour to leaving the town of Wierzbin; see [consequences](../docs/consequences.md). Local forum and Courier notes appear in the browser.
- Local scripted NPC replies and the Overmind topic graph. No LLM or external APIs.
- Local browser storage. Save behavior for file URLs varies by browser.
- EGO animations are fictional subjective reactions.

## Sound

On a fresh save, click **Menu theme** or use the keyboard to start audio. Starting the game directly plays the login cue. The speaker beside the clock mutes or restores the mix. In Settings, use the three sliders and their Test buttons to audition music, desktop sounds and EGO speech. Set an individual level to zero to silence that layer. The arcade animation checkbox controls visuals independently.

The English voice plays in both profiles. Speech, music and desktop audio need no downloads or system voice at runtime. Play remains possible with Web Audio unavailable.

## Capture and mail

1. Select **PrtSc** beside the clock. The Print Screen key also works when the browser receives it. Only the fictional desktop is captured.
2. Drag a rectangle over the area you want to keep, or click a window to capture the whole window. Press Esc to cancel.
3. Open **My Documents** to review the saved image and export a PNG. Switching language leaves the saved picture unchanged. Repeating an identical capture on the same game day keeps one copy.
4. Compose an in-game email and select a saved picture in the attachment list. The game records a reference to the picture. No email leaves the browser.

## Try a conversation

On September 1, ask Mark about the files. Advance one day and open Tom’s conversation. Ask him about the files too. Check his messages on October 20. In another game, choose to change the subject on September 1. Tom should receive no such lead from Mark.

Direct questions such as “What is your name?” and “Jak masz na imię?” work offline for all nine contacts. Only an authored choice, including a matching typed reply, commits a story decision. The [optional server edition](../online/README.md) can generate free-text replies from Mark after opt-in. The standalone download needs no configuration.

Run `npm test` (which is `node --test "tests/**/*.test.{cjs,mjs}"`) from the repository root for offline model, audio signal and playback checks. See the [season acceptance criteria](../docs/seasons/autumn-2006.md#acceptance) for browser checks.

## Compatibility

The storage key and save schema remain at v4. Earlier saves keep their sound switch, including the previous default of off. Missing channel levels start at 42% music, 68% desktop and 78% voice. A new game keeps these preferences. Saves predating Overmind start with no recorded topic transfers. Only new conversations can trigger them. The original HTML is preserved in Git at `7267278e:prototype/index.html` with SHA-256 `d3d6748a9d457359d1e97fe598e58bab968a76dc8a7e12b92f2a8ad3eb80b6a9` for the LF blob.
