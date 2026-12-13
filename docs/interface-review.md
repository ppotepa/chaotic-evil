# Interface review: one game, an LLM-driven social RPG

State on 2026-12-13. A review of every screen of the prototype against what the game now is. Evidence: the owner's screenshots of Settings, the tutorial over the chat and the chat header, and a screenshot tour of every screen (launcher, settings, boot, tutorial, desktop, messenger, mail, internet, documents, phone, calendar, start menu, time menu, next day). Nothing here is implemented yet: the owner decides, then the documents change, then the prototype.

## 1. What the genre asks for

**CHAOTIC EVIL is an LLM-driven social RPG.**
- **Social:** the stakes are people, reputation and belief, not combat.
- **RPG:** It is a character with a state (ego, image, the picture in It's head) that grows, fails and ends in one of several endings. The player plays that character by typing.
- **LLM-driven:** characters speak through a language model.

The engine owns everything that must stay true: who knows what, memory, beliefs, time, consequences, the Overmind's plan. The model only gives that plan a voice.

That gives five rules every screen must follow:

1. **Free text first.** The player talks; the game answers in character. Anything that turns talk into menu picking works against the genre.
2. **The model is the voice and is never trusted with the truth.** Memory and knowledge live in the save, are sent as a view every call, and are validated (WCL). A model may sound bad; it may never leak what a character cannot know.
3. **The player always knows what the game can see.** If It acts on information, the player can find where It got it: a profile, a status, a screenshot, an informant's report.
4. **Diegetic, not a dashboard.** Everything is a window, a file or a message on a 2006 desktop. No meters.
5. **Honest about its engine.** The game says which model voices the characters, warns when that will hurt immersion, and never shows a technical failure as a story event.

## 2. The model setup

**What we see.**
- Settings shows two boxes that contradict each other: "Offline chat. Characters use scripted replies." above "Model-written character replies (local server)" with a source list.
- A failure reads "The local model failed to start (ruin/logs/llama-server.log)": a file path, shown to the player.
- The README promises "no installation, API keys or internet". The scripted offline game is not complete enough to stand on its own.

**Why it matters.** The scripted game carries the story only on a narrow path; everywhere else the characters repeat. Selling it as a full mode sets the wrong expectation.

**Proposal.**
- **A model is required.** The first launch opens an **Engine** screen (diegetic: an installer, "Kreator połączenia", in the 2006 style) with four choices:

  | Choice | Needs | Label |
  |---|---|---|
  | Claude Code CLI | `claude` installed and logged in | Recommended |
  | Codex CLI | `codex` installed and logged in | Recommended |
  | API key | a key pasted once (OpenAI-compatible, Anthropic, Token Harbor) | Recommended, costs per call |
  | Local model | a GPU and a model file | Experimental |

- **The local model carries a clear warning:** "A small local model often writes out of character, too long, or in the wrong register. It can break immersion. Use it for testing or offline play." The warning stays next to the choice in Settings too.
- **A "Test" button** sends one real reply through the full path (prompt, model, WCL) and shows the line, the time it took, and whether it passed. This replaces guessing.
- **A key typed in the game** goes to the local server and into `.env`, and is never sent back to the page. Only the choice of source is kept in the browser.
- **Scripted replies stay as a safety net, not a mode.** When the model fails, the contact goes "away" ("zaraz wracam") instead of a canned line. The cause shows only in the dev panel.
- **Failures in words, not paths:** "The local model did not start. Another program may be using it; restart the game." The log path belongs in the dev panel.
- **A taken port must say so.** In a test run, a second `llama-server` held port 8788 and the game only said "failed". The server should detect the busy port and report it, or pick a free one.
- **An API user should see what play costs:** calls today, calls in all, in Settings.

**Context and memory.** The model keeps nothing between calls. CLIs can resume sessions, but a shared session would let one character learn what another said. Memory therefore stays in the engine (character memory, recent messages, beliefs, plan) and is sent each call. Switching the engine mid-game loses nothing.

## 3. Settings

**What we see (owner's screenshot):**
- labels on the left and controls on the right do not share a grid;
- the source list is wider than its box;
- the checkbox, the list and the status line pile up;
- the "Offline chat" box repeats the model box;
- "Internet and phone work only inside the game" floats under the sound panel;
- several things cannot be set at all.

**Proposal.**
- **One form with a two-column grid** (label, control) and these sections:
  - **Engine:** source, model, Test, warning, usage;
  - **Language:** PL, EN;
  - **Play:**
    - reply speed: realistic, or 20x faster;
    - text size;
    - EGO overlays: on, reduced, off;
    - intro and login;
  - **Sound:** as now;
  - **Tutorial:** replay.
- **Missing settings to add:**
  - reply speed (presence speed today is only a dev value);
  - text size;
  - EGO overlay intensity;
  - the engine choices above;
  - a "dev mode" switch instead of `?dev` in the address.
- **Status lines in one place** (under the engine section), short, never a file path.

## 4. Tutorial

**What we see.**
- The tutorial card (step 2) covers the chat history it asks the player to read (owner's screenshot).
- "Skip" on any step ends the whole tutorial: one click on step 1 sets it to the end.
- "Complete the action" does not say which action.
- The tutorial teaches clicking, not talking. The most important verb of the genre, typing a free message, is never taught.

**Proposal.**
- **Hints live in the tutorial and only there.** No loose hints elsewhere.
- **The card docks beside the window it points at, never over its content.**
  - In the messenger it sits outside the window (left of the contact list, or under the window).
  - The focus ring highlights the target, and the rest is dimmed.
  - Below a minimum free width, the card becomes a thin bar at the bottom of the desktop.
- **Two buttons:** "Skip this step" and "End tutorial". The second asks for confirmation.
- **The action is named in the card:** "Click Marek in the contact list."
- **Steps follow the genre:**
  1. open the messenger;
  2. pick a contact;
  3. **type your own message** (the quick replies are introduced as optional);
  4. open a contact's profile and the Archive;
  5. take a screenshot;
  6. end the day and read the day's summary.
- **Every step can be replayed** from Settings, one by one.

## 5. Messenger

**What we see.**
- The header ("Mark · mark84 · Available") is not clickable. The player cannot see what It could see or know about Mark (owner's screenshot).
- The first date separator ("9/1/2006") is half hidden under the header.
- The "INTERESTING!" overlay sits on top of the last messages. [game-design.md](game-design.md) itself says overlays "must not obscure reading".
- Three authored quick replies sit above the input in every conversation.
- There is no typing indicator while the model works, so a 5-second wait looks like a freeze.

**Proposal.**
- **The header, the avatar and the contact list open the profile** (section 6). Right-click on a contact: Profile, Archive, Screenshot of conversation.
- **The date separator scrolls with the history** and never sits under the header.
- **EGO overlays play in the empty desktop area or at the window's edge,** never over text. They are short and can be turned down in Settings.
- **Quick replies collapse by default** into a "Suggestions" button. In a free-text game they are help, not the way to play.
- **"Marek pisze…"** shows while a reply is being written, timed by presence, so the model's delay reads as a person typing.
- **A length cap the player can see:** 2006 messengers had one, and it keeps prompts small.

## 6. Profiles: what the world shows, what It believes, what is true

The owner asks for a profile for every character that is both It's archive and the character's real profile. Three layers, already partly designed in [profiles-and-status.md](profiles-and-status.md) and [stalking.md](stalking.md):

| Layer | What it is | Where the player sees it | Source |
|---|---|---|---|
| **Public profile** | nick, avatar, "about", interests, status text and its history, last seen | messenger: click the header or the contact | the town (map, routine, mood): [profiles-and-status.md](profiles-and-status.md) |
| **Archiwum IT** | everything It has gathered: notes, where each fact came from, how sure It is, screenshots, informants' reports, what It told whom | Profile window, tab "Archiwum IT"; and the Archive app, a folder per person | It's file from stalking and talks; **It's biased picture**, not the truth |
| **True profile** | the character's real sheet: needs, fears, beliefs, what they know about It | hidden in play; revealed at the season's reckoning, in the epilogue, and in dev mode | the engine's state |

**Rules.**
- **"Archiwum IT" can be wrong.** It shows It's confidence ("pewne", "chyba", "plotka") and its source, never the truth. The reckoning shows the difference, which is the egocentric twist of the game.
- **Using something from the Archive that the person never told It** can trigger "skąd ty to wiesz?" (the `tooMuch` rule). The Archive therefore shows where each fact came from, so the player can judge the risk.
- **"Moje dokumenty" becomes the Archive:** "Obrazy" (screenshots), and a folder per person with their file. Today it is an empty "Obrazy" folder.

**The universal view: Aktówka (the Windows Briefcase).** Windows 95 to XP had a [Briefcase](https://en.wikipedia.org/wiki/Briefcase_(Microsoft_Windows)) ("Aktówka" in Polish Windows): a folder that kept copies of files and showed, for each copy, its state against the original. The states were "Up-to-date", "Needs updating" and "Orphan" (original gone). This is the game's central idea in a 2006 object: It carries copies of people, and the originals live in the town.

- **One Aktówka per person, or one for everybody with a row per person.** It gathers everything It holds about that person in one list:
  - the public profile;
  - the Archive notes;
  - screenshots;
  - mails;
  - conversation logs;
  - informants' reports.
- **The status column is It's confidence and freshness, in Briefcase words:**
  - **"Aktualny"**: seen or told recently, from a good source;
  - **"Wymaga aktualizacji"**: old, second-hand, or contradicted by something newer. The town has moved on, and It does not know how;
  - **"Sierota"**: the original is gone. The person left town, the forum post was deleted, or the informant turned.
- **"Aktualizuj wszystko" (Update All)** is a diegetic action: It goes stalking (profile, status, presence, forum), spending time with the stalking costs. Some copies cannot be updated without talking to someone or asking an informant.
- **The Briefcase never shows the truth.** "Aktualny" means It believes the copy is current. At the season's reckoning the Briefcase "synchronises" with the originals: every wrong copy is shown next to the truth. That is the reckoning screen itself, in the same window.
- **It opens from:**
  - the desktop icon;
  - a contact's right-click menu ("Pokaż w Aktówce");
  - the Profile window's "Archiwum IT" tab, which is the Briefcase filtered to one person.

## 7. Desktop and the other apps

**Real brands.** The game shows real products and trademarks:
- Gadu-Gadu, and AIM in English;
- Internet Explorer;
- Onet and Allegro;
- a Windows XP style start button.

They place the player in 2006, but they are real brands. Fictional equivalents keep the period and the feel without the risk:
- "GaduGadacz", "Hello" or a town name for the messenger;
- "Eksplorator" for the browser;
- "Wierzbin.pl" for the portal;
- "Kupnet" for the auction site.

This is a decision for the owner.

**Mail.** One letter from Marta. Mail should carry the town:
- newsletters;
- the club's minutes;
- replies to It;
- later, anonymous letters, which belong to the lies family.

**Internet.**
- The "Kurier Wierzbiński" says "Brak nowych ogłoszeń" and the forum has no posts. This is finding F2: the town writes no street posts.
- The internet is where stalking happens: forum profiles and posts, the club page.
- Without content it teaches the player that it is empty.

**Phone.** Parked by decision. It shows a full dialer with numbers that do nothing. Until speech returns, hide it or show it as "Brak zasięgu" (no signal) in the fiction.

**Time controls.** There are three ways to move time, with different words:
- "NASTĘPNY DZIEŃ" in the taskbar;
- "▸▸" (30 minutes to the next event);
- "Zakończ dzień" in the calendar.

They also give different results: "next day" lands at 18:15 with only a "Nowy dzień" toast.

Proposal:
- one "End day" in the taskbar, with the skip menu next to it;
- the calendar shows dates and events only;
- each day ends with **a day summary** in It's diary: what It did, what It thinks it achieved (the biased picture), and what changed in the town as It saw it.

**The dev panel** (`?dev`) overlaps the desktop's right edge in the owner's screenshot. It should take its own column, or float over the game only when opened.

## 8. Words and languages

- **English dates:** "9/1/2006" is US style, while the fiction is Polish. Show "1 Sep 2006" in English and "1.09.2006" in Polish.
- **Translated names:** in English, Marek becomes "Mark" and Marta "Martha". Keep this, but the model must use the same forms: the prompt gets the name forms of the current language.
- **The title screen shows "v0.6-dev"**, a version label. Per the owner's rule (no version labels), it should show the season ("Jesień 2006") only.
- **Tone of the UI:** the UI speaks as 2006 software ("Wpisz numer", "Połączono"). Engine and dev words stay in the dev panel only: "model", "provider", "local server", "scripted".

## 9. Documents that say something else

| Document | Says | Should say |
|---|---|---|
| README.md | no keys, offline, scripted | a model is required; how to choose one |
| PROJECT.md | runs offline with scripted dialogue; the `online/` experiment | the engine choices; `online/` is out of the plan |
| game-design.md | overlays never obscure reading | stays; the prototype must follow it |
| messenger-presence.md | "away" means busy at the computer | match town-map.md ("away" also means at work at a computer) |

## 10. Order of work

| Priority | Item | Why first |
|---|---|---|
| P0 | Engine screen, required model, local-model warning, Test button, plain failure messages | without it the game is not honest about what it is |
| P0 | Tutorial card docked beside, never over; step skip vs end; teach typing | first five minutes |
| P0 | Overlays never over text; date separator fix | reading is the game |
| P1 | Profile window (public profile, Archiwum IT) from header and contacts; Aktówka as the universal view with Briefcase states; Archive app with a folder per person | rule 3: the player knows what It knows |
| P1 | Settings as one grid; missing settings | |
| P1 | "Pisze…" indicator; suggestions collapsed | free text first |
| P1 | One "End day"; day summary in the diary | the RPG loop: act, see, reckon |
| P2 | Fictional brands | owner decision |
| P2 | Mail, forum and newspaper content (F2) | the town must be visible to be stalked |
| P2 | Phone hidden or "no signal"; dev panel column; dates; version label | |

## 11. Owner decisions (2026-12-13)

1. **Engines.** CLI (Claude Code, Codex) and an API key are the recommended engines. The local model is a choice with a hardware requirement (a GPU and a model file) and a warning that it can break immersion.
2. **Brands.** The real names stay for now; they are placeholders, to be replaced later.
3. **Debug side panels.** During play, two panels flank the desktop, for debugging only (dev mode). On the left, a Pip-Boy for It: It's state, picture and file. On the right, the Overmind at work: the plan, the net's neurons firing layer by layer, and the town's belief network building up over time. Design: [debug-panels.md](debug-panels.md).
4. **Quick replies.** They leave the messenger. The tutorial teaches typing by simulating input: the text types itself into the box (virtual typing) and is sent as a normal message.
5. **Phone.** Until speech returns, it says "Brak środków na koncie" (no credit on the account).
6. **Aktówka.** One Briefcase for all characters and the links between them: It's mind map, its crime map. It shows what people know about each other, what It knows, and where It is sure or not. From it It sees where to strike. Design: [briefcase.md](briefcase.md).
