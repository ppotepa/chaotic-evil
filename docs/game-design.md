# Game design

## Experience
The computer is the playable environment. The player opens applications, reads ordinary messages, chooses or types replies, saves conversations as in-world files, checks email, reads forums and advances time. Stories unfold across days; other characters have lives outside the player's attention. The protagonist It is a chronic liar and unreliable narrator, not a clinical diagnosis. Its claims and self-image are not facts. The story depicts the effects of dishonesty without making real-world harm an instruction manual.

## First day
Start menu: New Game, Continue, Settings; two language buttons PL / EN. Default immediate desktop entry; optional boot/login for atmosphere. Contextual, skippable, repeatable tutorial:
1. Open messenger.
2. Select a contact and read a message.
3. Send a reply (authored choice or free text).
4. Save a conversation in Documents.
5. Read mail.
6. Advance a day.
Advance only after the actual action. No mandatory external library; v0.4 uses an embedded tutorial implementation. Allow keyboard navigation, reduced motion and muted audio. Avoid blocking important controls with hint bubbles.

## Time
Next Day is persistent near the taskbar clock. Time Skip offers three days, seven days or next event. Process all scheduled events chronologically; stop at significant story dates and prevent advancement while a reply is pending. No forced daily grind. Save date, messages, choices, pending events, virtual files and tutorial progress. Time moves forward; language changes never reset state. First slice ends November 30, 2006.

## Presentation
Low-fi arcade, 4:3 logical canvas (prototype 960 x 720). Pixel-like icons, limited era palette, readable typography, restrained scanlines, stylized XP-era shell rather than exact branded OS. No photorealism. Use scalable rendering while maintaining legibility. Later eras may change devices, app features and social context, but share the same world contracts; upgrades need not occur automatically.

## EGO
Expressive Gameplay Overlay: transient stylized typography, particles and optional original short arcade sounds. Examples: INTERESTING!, NOTED!, PLOT TWIST!, CHAIN REACTION!, BACKFIRE!, RUINED!!. These are subjective story beats, not a validation of claims or a reward for harm to real people. RUINED!! is a fictional finale reaction; v0.4 has a scripted archive-aware finale rule, not a finalized reputation model. Do not add strategies for increasing real-world damage, targeting vulnerable people, or measuring success by harm. No permanent HUD. Effects must not obscure reading or permanently alter virtual screenshots; allow disabling effects.

## Localization
PL defaults to a Polish application skin (GG, Allegro inspiration); EN defaults to US (AIM, eBay inspiration). Language/region are separate conceptual fields but the initial UI couples them for simplicity. Preserve canonical identity IDs, dates, source-language user messages and captured images. Only presentation and localized authored strings change. Verify historical availability before expanding profiles; use original/fictitious assets or appropriately licensed material.

## Future views
Desktop first. Optional PhoneView, MapView, EnvironmentView, CinematicView must use the same persistent world and communication contracts. No feature is mandatory merely because an extension point exists.
