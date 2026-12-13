# CHAOTIC EVIL: neural-rpg demo (browser prototype)

This is the playable demo of an LLM-driven social RPG. People in the town of Wierzbin are simulated by the engine and voiced by a language model. The plan is [ROADMAP.md](../ROADMAP.md).

## How to run

**A language model is required to play.** Start the local server from the repository root with `npm start`, open the page it prints, and pick the model engine in Settings. Setup, engines and the options are in [run-local.md](../docs/run-local.md). If you open [index.html](index.html) straight from disk, only the rules fallback runs: scripted text, not the full game. Keep the `js` folder next to the HTML file.

## The game

- You play It: you have no name, and in town you use a mask name. The game is one week: from Friday 1 September 2006 to the club meeting on Friday 8 September at 18:00.
- Each day is live from 15:00 to 01:00. One game minute lasts 3 real seconds.
- **Czekaj** (wait) lets time pass until something happens. **Idź spać** (go to sleep) closes the day. The morning shows what happened overnight.
- Talk to people in the messenger and by mail, read the forum, use files, phone and calendar. Type what you want to say. There are no preset answers.
- Dynamic hints suggest a next step. They follow what you have done and carry you through the week without a manual.
- The goal is stated when a new game starts. There are no meters or scores.
- The week ends at the club meeting. The reckoning screen shows the truth beside the picture of It that the town holds. One of five outcomes follows: Prorok, Dobry kolega, Dziel i rządź, Cień or Zdemaskowany. Then you can play again.
- PL / EN, optional intro, tutorial. Local browser storage; save behavior for file URLs varies by browser.
- EGO animations are fictional subjective reactions.

## Sound

On a fresh save, click **Menu theme** or use the keyboard to start audio. Starting the game directly plays the login cue. The speaker beside the clock mutes or restores the mix. In Settings, use the three sliders and their Test buttons to audition music, desktop sounds and EGO speech. Set an individual level to zero to silence that layer. The arcade animation checkbox controls visuals independently.

The English voice plays in both profiles. Speech, music and desktop audio need no downloads or system voice at runtime. Play remains possible with Web Audio unavailable.

## Capture and mail

1. Select **PrtSc** beside the clock. The Print Screen key also works when the browser receives it. Only the fictional desktop is captured.
2. Drag a rectangle over the area you want to keep, or click a window to capture the whole window. Press Esc to cancel.
3. Open **My Documents** to review the saved image and export a PNG. Switching language leaves the saved picture unchanged. Repeating an identical capture on the same game day keeps one copy.
4. Compose an in-game email and select a saved picture in the attachment list. The game records a reference to the picture. No email leaves the browser.

## Tests

Run `npm test` from the repository root for the offline suite (rules, audio, engine, week, ending, hints, providers). `npm run test:browser` runs the Chrome smoke suite.

## Compatibility

Missing channel levels start at 42% music, 68% desktop and 78% voice. A new game keeps these preferences. The original HTML is preserved in Git at `7267278e:prototype/index.html` with SHA-256 `d3d6748a9d457359d1e97fe598e58bab968a76dc8a7e12b92f2a8ad3eb80b6a9` for the LF blob.
