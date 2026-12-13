# Game design

> The current plan is [ROADMAP.md](../ROADMAP.md). This page describes the earlier 91-day season as a plan; where it differs, ROADMAP.md and the [game model](game-model.md) win.

Parts of this page (quick replies, Next Day / Time Skip, three endings, the 30 November end) describe the earlier season. The current time controls are "Czekaj" and "Idź spać"; there are five endings.

## Experience
The computer is the playable environment. The player opens applications, reads ordinary messages, chooses or types replies, saves conversations as in-world files, checks email, reads forums and advances time. Stories unfold across days; other characters have lives outside the player's attention. The protagonist It is a chronic liar and unreliable narrator, not a clinical diagnosis. Its claims and self-image are not facts. The story depicts the effects of dishonesty without making real-world harm an instruction manual.

## First day
Start menu: New Game, Continue, Settings; two language buttons PL / EN. Default immediate desktop entry; optional boot/login for atmosphere. Contextual, skippable, repeatable tutorial:
1. Open messenger.
2. Select a contact and read a message.
3. Send a reply (authored choice or free text).
4. Capture a window or selected area and review it in Documents.
5. Read mail.
6. Advance a day.
Advance only after the actual action. The tutorial is embedded in the HTML. Allow keyboard navigation, reduced motion and muted audio. Avoid blocking important controls with hint bubbles.

## Capturing context

The tray's **PrtSc** button opens the capture tool. Clicking a window keeps its visible area. Dragging a rectangle lets the player choose an excerpt. The tool ignores transient EGO, tutorial and toast overlays. A capture can omit important context. The original conversation remains in the messenger. The player can review a picture, export it as a PNG or attach it to fictional mail. A capture alone establishes no allegation.

## Conversations between club members

Some subjects come up again through other people. Asking about the files on September 1 can prompt a message from a former coworker the next day. Players discover these connections through normal chat and mail. No relationship map or knowledge meter appears on the desktop.

For supported scenes, the first two quick replies bring up the episode topic. Changing the subject leaves it alone. Free text in Polish or English can also start a conversation through a small keyword list. The prototype picks one active topic relevant to that contact, checking a mail body before its subject. Institutions and attachments do not participate. Only authored choices, including typed matches in chat, count toward the three endings.

In offline chat, each contact answers a direct question about their name in the selected language. An introduction leaves the current choice open and starts no topic. Settings identifies editions that use only scripted replies.

In the configured hosted experiment, Settings offers a per-page opt-in for free-form conversation with Mark. Players see which providers receive the messages before enabling it. Both languages support the same story. A generated line is preserved verbatim when switching profiles. Prepared replies, mail, calendar and endings always use the local rules.

## Time
Next Day is persistent near the taskbar clock. Time Skip offers three days, seven days or next event. Process all scheduled events chronologically; stop at significant story dates and prevent advancement while a reply is pending. No forced daily grind. Save date, messages, choices, pending events, virtual files and tutorial progress. Time moves forward; language changes never reset state. First slice ends November 30, 2006.

## Screenshots as the central act
The tray button PrtSc (or the Print Screen key) dims the desktop. The player drags a rectangle over any part of it, or clicks a window to keep all of it. The image is reconstructed from the game desktop and stored in My Documents. Every capture records what is inside the frame and what was left out. The rest of the game is built on this record: see [it-image.md](it-image.md) and [rumour-catalog.md](rumour-catalog.md).

## Presentation
Low-fi arcade, 4:3 logical canvas (prototype 960 x 720). Pixel-like icons, limited era palette, readable typography, restrained scanlines, stylized XP-era shell rather than exact branded OS. No photorealism. Use scalable rendering while maintaining legibility. Later eras may change devices, app features and social context, but share the same world contracts; upgrades need not occur automatically.

## EGO
Expressive Gameplay Overlay: transient stylized typography, particles and optional original short arcade sounds. Examples: INTERESTING!, NOTED!, PLOT TWIST!, CHAIN REACTION!, BACKFIRE!, RUINED!!. These are subjective story beats, not a validation of claims or a reward for harm to real people. RUINED!! is a fictional finale reaction; the finale rule is scripted and archive-aware, not a finalized reputation model. Do not add strategies for increasing real-world damage, targeting vulnerable people, or measuring success by harm. No permanent HUD. Overlays play beside the active window or on its title bar, never over messages or the input, and Settings offers full, reduced or off. Effects must not obscure reading or permanently alter virtual screenshots; allow disabling effects.

## Audio

The desktop has a quiet computer hum, short app cues and separate incoming chat and mail signals. A time skip produces one transition and at most one arrival alert. A conversation passed between club members can bring back two notes of the title theme when the music channel is free. Ordinary reading leaves room for silence.

The four-note menu motif returns in short cues for discoveries, disagreements and later consequences. The three endings have separate arrangements. EGO speaks fixed English arcade lines in both languages. These lines express It's perspective. The voice briefly lowers the score and takes priority over repeated capture announcements. A finale clears any waiting line.

Sound starts enabled for a fresh player after interaction. The tray speaker and settings control the master switch. Independent music, desktop and voice sliders allow a silent playthrough, audio without animated overlays, or effects without speech.

## Localization
PL defaults to a Polish application skin (GG, Allegro inspiration); EN defaults to US (AIM, eBay inspiration). Language/region are separate conceptual fields but the initial UI couples them for simplicity. Preserve canonical identity IDs, dates, source-language user messages and captured images. Only presentation and localized authored strings change. Verify historical availability before expanding profiles; use original/fictitious assets or appropriately licensed material.

## Future views
Desktop first. Optional PhoneView, MapView, EnvironmentView, CinematicView must use the same persistent world and communication contracts. No feature is mandatory merely because an extension point exists.
