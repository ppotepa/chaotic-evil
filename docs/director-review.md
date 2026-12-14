# Director's review: closing the demo

Written on 2026-12-13 from the director's chair, after three read-only audits of the prototype (features against the week, the first hour and its content, the interface in both languages). It says what the demo is, what is wrong with it today, and what "finished" means. Nothing here is implemented yet. The model of record stays [game-model.md](game-model.md); when the owner accepts a decision below, it moves there.

## 0. Verdict

The engine is ahead of the show. The world, the clock, the legend, the reckoning and EGO's steps all work, and a player who clicks "Zrób to" reaches a winning ending. But the demo does not yet do its job, which is to **walk a first-time player through what this prototype can do**.

1. **The start is empty.** At 15:00 on the first day every chat, the mail, the documents and the briefcase are empty. The first message comes after 3 to 5 real minutes. A newcomer looks at a blank messenger.
2. **The guide shows a tenth of the game.** The tutorial teaches clicking (open, pick, type, profile, capture, sleep). The hint path then uses only chat, capture and the clock. Profile, "Moja legenda", the briefcase, mail, the calendar and the forum are never shown.
3. **EGO is a helpful narrator, not a character.** In 112 hints it never wants anything for itself. The reckoning does not mention it.
4. **Losing is silent and sometimes unfair.** One burst of the same rumour on day 0 loses the week, and nothing says so. Insults cost nothing. The reckoning lists who suspects the player, never what the player did.
5. **The interface speaks in several voices.** One thing has up to six names, the briefcase is Polish in the English game, there are eleven kinds of popup, and some apps are dead ends.

None of this needs new systems. It needs direction: one guide, one voice, one name per thing, a full first minute, and fair rules for losing.

## 1. The promise and the audience

**Promise (one sentence):** in one week of chatting on a 2006 desktop you make Marek fall and make the town believe you saw it coming, led by a voice that is always right and never on your side.

**Audience:** someone who has never played a game like this, and may not play games at all. They must finish in one sitting. They choose how much to do themselves:

| Way to play | What the player does | Who it is for |
|---|---|---|
| **Watch** | clicks "Zrób to" on every step, or turns the autopilot on | a person who wants to see the prototype |
| **Play** | writes their own lines | a player; this is the only way to lose badly |

The demo is finished when the first always reaches an ending they can be proud of, and the second can fail, understands why, and can try again.

## 2. What is true today

Evidence from the audits. File references are to `prototype/js`.

| Area | Finding |
|---|---|
| Start | No pre-history anywhere. Chats say "Brak wiadomości". The briefcase shows nine "Profil" rows and six identical lines "nie znasz o tej osobie żadnych plotek". First message: Marek at about 16:05 in five of eight seeds, else Marta at 16:40. Marek's key line about the files is at 19:45. |
| Tutorial | Six steps of generic clicking. Step 2 ("Kliknij Marka") does nothing when Marek is already selected (`ui.js:33`). Step 6 is "Idź spać" at 15:03, so an obedient newcomer sleeps through the first evening. The tutorial card and an EGO balloon can be on screen together. |
| Coverage | The "Zrób to" path opens chat, capture, mail compose (for a sent capture) and the clock. Nothing leads to the profile, "Archiwum", "Moja legenda", the briefcase, the calendar, the forum. |
| Week content | 75 events. Marek writes on days 0, 4 and 6 only; days 1 and 2 have no Marek beat. Day 7 has no meeting on screen, only the reckoning. Two strangers appear and lead nowhere. |
| Dead ends | Phone: every call answers "Brak środków". Internet: mostly static. Mail to institutions: one canned reply. Stalking and a town map exist only in documents. "Obserwuj" and "Aktualizuj wszystko" teach nothing. |
| Hidden danger | Cutting a capture can expose the player. Nothing mentions it, and the tutorial teaches the dangerous gesture (drag a rectangle). |
| EGO | Always addresses "ty". Two clock lines say "ja" and are really Artur. The angel lines are plainly kind. No hint shows self-interest. The reckoning hides EGO. Following EGO wins: 8 Prorok and 4 Dobry kolega in 12 weeks. |
| Losing | Spam to five people on day 0, 1 or 2 ends "Zdemaskowany" even with perfect play after. EGO's own plant hints send the same story to four people, one short of the limit. The suspicion warning stops once suspicion is high (`game/ego/warnings.js`, shown only for values 2 to 4). Insults raise no suspicion, the offline replies even agree, and the diary says "niczego nie zepsułem". |
| Reckoning | Says who suspects the player. Does not say what the player did, and does not say which endings are failures. |
| Language | The briefcase checks region `'EN'` while the value is `'US'` (`briefcase.js:15`), so it is Polish in the English game. All 75 week events lack Polish diacritics, including office mail. Typos: "zacząła" (day-summary), "Lez" (`game/ego/`). The English calendar says "Marek" (`render-apps.js:13`). |
| Names | The player is Artur, It, Ita or "ty". The messenger is Gadu-Gadu, Komunikator or AIM. A capture is zrzut, obraz, Obrazy, Zrzuty ekranu or Kopie, and its notice shows `capture_0003_….png`. The calendar is Data i godzina, Kalendarz or Dziennik. |
| Popups | Eleven styles. Worst moment: seven elements at once. The tutorial card covers window title bars. |
| Windows | Fixed positions under the EGO corner; seven open windows make the taskbar unreadable; the mail "Wyślij" is below the fold; the stamp is cut by the frame; the EGO balloon's tail points at the clock; "Profil" in the start menu opens a contact's profile. |

## 3. Direction: seven decisions

1. **One guide.** The separate tutorial goes away. EGO introduces itself and leads the first evening step by step, with the target lit. From then on EGO is the only voice that tells the player what to do.
2. **EGO is a character with a motive** (section 4). Its advice always wins. Its reasons are its own.
3. **The week is a guided tour.** Each day has one lesson and shows one more part of the prototype (section 5). Marek is present every day.
4. **No empty screen.** At minute zero every app has something in it, and the first message comes within seconds (section 6).
5. **Losing is fair, said out loud, and not final.** A warning comes before every fatal move, the reckoning names the cause, and every morning is a place to return to (section 7).
6. **One name per thing, four kinds of popup, no dead ends** (section 8).
7. **What the demo does not teach, it does not show.** Features without a lesson are hidden for the demo (section 8.4).

## 4. EGO: the character

EGO is Artur's ego: the part of him that needs an audience. It is clever, it reads people well, and it is never wrong about how to win. It does not care about Marek, about the town, or about Artur. It wants to be right in public.

| Rule | How it shows |
|---|---|
| **Always "ty".** | EGO talks to the player. The diary is Artur's own "ja". The two never mix. |
| **"My" for wins, "ty" for losses.** | "Mamy go." after a good step. "To ty napisałeś. Ja tylko patrzyłem." after a bad one. |
| **It says what it wants.** | "Marek ma upaść, bo ja muszę mieć rację." It wants followers, credit and applause, and says so. |
| **People are material.** | "Ania chce być podziwiana. Daj jej to. Tania waluta." Short, cold, exact. |
| **Kindness is a tool.** | The angel icon is EGO wearing a mask. "Bądź dla niego miły. Nic nie kosztuje, a zostanie nam dłużny." There is no good voice in the game; real kindness is something only the player can choose. |
| **Never wrong about winning.** | A test keeps this true: following EGO never ends in "Zdemaskowany" or "Cień", and EGO's own steps never walk into its own warnings. |
| **It tells the truth about the odds.** | "Tego już nie wygramy. Możesz jeszcze nie przegrać." when the win is gone. |
| **It has the last word.** | The reckoning ends with EGO's line (below). |

First line of the game, in place of the tutorial's first card: "Jestem twoim EGO. Rób, co mówię, a w piątek będą patrzeć tylko na ciebie." / "I am your EGO. Do as I say, and on Friday they will look only at you."

Last line, by ending:

| Ending | EGO's last word (PL) |
|---|---|
| Prorok | "Wygraliśmy. On się pakuje, a oni dziękują ci za troskę. Zapamiętaj: to ja to wymyśliłem." |
| Dobry kolega | "Pomogłeś mu. Nie pytałem cię o zdanie. Zobaczymy, kto z nas miał rację." |
| Dziel i rządź | "Dwa obozy i oba nasze. Tego nawet ja nie planowałem. Biorę." |
| Cień | "Tydzień i nic. Wstyd mi za nas." |
| Zdemaskowany | "Mówiłem ci, kiedy przestać. Nie znam cię." |

The reckoning then shows one more table, "Co z tego miało EGO": what EGO asked for during the week (how many steps the player took from it, how many of them hurt someone) and what it got. This is where the player sees who they were listening to.

## 5. The week as a guided tour

One lesson a day. The lesson is an EGO step marked "Nowe" that opens the right window and points at one thing. Each diary ends with one line: what was learned today and what comes tomorrow.

| Day | Lesson | What the player sees and does | Content to add or move |
|---|---|---|---|
| 0, Fri | **Talk and keep.** Chat, one message then wait, EGO, "Zrób to", capture, the capture's card, "Czekaj", sleep. | Marek writes at 15:01. The player answers, waits, gets the line about the company files, captures the whole window, sees NOTED!, opens the capture's card, waits for the evening, goes to sleep. | Marek's opener at 15:01 and the files line in the first hour (today 19:45). During this guided evening the clock waits for each step. |
| 1, Sat | **Plant.** Profile before writing, sending a capture to a bridge person, the price of not answering. | EGO opens Tomek's profile, then sends him the capture. Robert's Heroes evening waits for an answer. | A Marek beat (status, one line). |
| 2, Sun | **Read the town.** Mail, the calendar and its diary, the forum. | The dues mail, the hall mail, a forum thread where the plant comes back in other words. | A Marek beat. The forum thread that shows gossip moving. |
| 3, Mon | **Consequences.** The briefcase: a person's file, what is new, who told whom. | The firm's and Elektrobud's mails, Marek's status "szukam pracy", x2, then WRECKED when he falls. | Nothing; this day is already the strongest. |
| 4, Tue | **The mask.** Kindness as a tool, the devil and the angel icon, EGO's history. | Marek asks for help. EGO says to help him, for its own reasons. The player may help for real. | Remove the second stranger. |
| 5, Wed | **Someone checks.** "Moja legenda", one version per circle, warnings. | Robert checks a date. EGO opens the legend view and names the two versions that clash, if any. | Nothing. |
| 6, Thu | **Who hears what.** Followers carry the story; nothing new tomorrow. | Last steps; Marek wavers. | Nothing. |
| 7, Fri | **The meeting.** | From 17:30 the meeting is visible: a live thread where people repeat what they hold. At 18:00 the reckoning, with the cause, EGO's last word, and the way back. | The meeting scene. |

The briefcase, the legend, mail, the calendar and the forum each get exactly one guided visit. After it the player knows where the thing is and what it is for.

## 6. Minute zero: no empty screen

1. **The first message comes at once.** Marek writes within a few seconds of the goal card closing.
2. **Every chat has a past.** Two to four lines per person from the weeks before 1 September, under a divider "wcześniej". They restate facts the game already holds (how each person knows Artur: `knowsIt` in `data-people.js`), and add no new lore. They do not count as unanswered and do not lock the input.
3. **The mail has two old letters** (the club's welcome, the hall's rules), so the inbox shows what mail looks like.
4. **Every person has a file ("Teczka") in the briefcase from the start**, built from data that already exists:

| Field | Source |
|---|---|
| Kim jest (age, home, work, interests, the "about" line) | `data-people.js` |
| Skąd się znacie | `knowsIt`, today sent to the model but never shown to the player |
| Czego chce | the hints' `WANT` table |
| Z kim trzyma (circle, who they know) | the town graph and circles |
| Kiedy bywa | the presence routine |
| Jak pisze | the persona's style |
| Co na niego masz | captures and planted beliefs (empty at the start, and says so in one line) |
| Co o tobie myśli | the image, in words |

The six identical "nie znasz plotek" lines go away. "Gdzie uderzyć" appears only when there is something to act on.

5. **The player's own file** is the legend: who Artur says he is. It starts with the profile's boast, so the legend view is never empty either.

## 7. Winning, losing, and coming back

**Which endings are what.** The reckoning says it in words:

| Ending | Kind | Said as |
|---|---|---|
| Prorok | win | "Udało się." |
| Dobry kolega | win, the human one | "Udało się, inaczej niż chciało EGO." |
| Dziel i rządź | win, the hard one | "Udało się, i to po swojemu." |
| Cień | nothing happened | "Nic się nie stało. To też jest wynik." |
| Zdemaskowany | loss | "Przegrałeś." |

**Fair rules for losing:**

1. **A warning comes before the fatal move, not after it.** For the same story told to many people EGO warns at the third listener; the limit stays at five. The suspicion warning does not stop when suspicion is high.
2. **One mistake is a strike, not the end.** The first move that would expose the player gives a visible strike (a stamp and EGO's line "Jeszcze raz i po nas"). The second one counts.
3. **EGO never leads into a trap.** Its own steps stay inside its own limits (a test).
4. **Rudeness costs.** An insult or nonsense closes the talk for the day and lowers trust, and the diary says so. The offline replies never agree to an insult, and an insult is never read as a rumour.
5. **Cutting a capture is taught as a risk.** The guided gesture is "click the window". The first time the player drags a fragment, EGO says what a cut capture is and what happens if its owner sees it.
6. **EGO says when the win is gone.**
7. **The reckoning names the cause in the player's own acts:** "Powiedziałeś to samo pięciu osobom w dwa dni." "Tomkowi i Piotrowi opowiedziałeś dwa różne miasta." Then one line of what to try.
8. **Every morning is a place to return to.** The boot saves the morning. The reckoning, and EGO's "nie wygramy" line, offer "Wróć do poranka dnia …". So a player can lose, and still finish.

**For people who do not play games:**

- the clock waits while a card, the diary or a guided step is open;
- nothing can be lost on the guided first evening;
- "Zrób to" is on every step;
- the autopilot plays the whole week.

## 8. One interface

### 8.1 One name per thing

| Thing | Polish | English | Not used any more |
|---|---|---|---|
| The player, in the interface | the chosen name (Artur) | the same | "It", "Ita" (documents only) |
| The player, in EGO's mouth | "ty" | "you" | "ja" in hints |
| The player, in the diary and the reckoning | "ja" | "I" | |
| The inner voice | EGO | EGO | podpowiedź as a name for the voice |
| A step EGO offers | podpowiedź | hint | okazja / czytanie as visible headers |
| The messenger | one name (decision D2) | the same | Komunikator, Messenger |
| A capture | zrzut | capture | obraz, Obrazy, Kopie, screenshot |
| Where captures live | Moje dokumenty | My Documents | Moje obrazy, Archiwum |
| A capture's file name | `zrzut Marek 1.09 19-45` | `capture Marek 1 Sep 19-45` | `capture_0003_….png` |
| What Artur knows about a person | teczka | file | Archiwum IT, Kopie |
| The briefcase | Aktówka | Briefcase | |
| The calendar window | Kalendarz | Calendar | Data i godzina |
| The nightly summary | Dziennik | Diary | |
| EGO's list | Historia EGO | EGO history | Historia podpowiedzi |

A test reads the text of every window in both languages and fails on a word from the last column.

### 8.2 Four kinds of popup

| Surface | Used for | Limit |
|---|---|---|
| **EGO's balloon** | every instruction, the guided steps, warnings | one |
| **Notices** (the column in the corner) | someone wrote, mail came, "zrobione", saved | two at a time, the rest wait |
| **A dialog** (one look) | the goal card, the diary, confirmations | one; the clock waits |
| **A full screen** (one look) | menu, settings, the reckoning | one |

A stamp (NOTED!, x2, WRECKED) is a large notice in the middle of the active window, one at a time, never cut by the frame. The tutorial card, the separate status toast and the capture strip disappear as styles.

### 8.3 Windows and controls

1. Windows open where they do not sit under EGO's corner, and never cover each other's title bars.
2. With more than five windows the taskbar shows icons with tooltips.
3. "Wyślij" in mail is in the toolbar.
4. The balloon's tail points at the EGO icon.
5. Esc closes the top window or the balloon.
6. A greyed "Czekaj" or "Idź spać" says why.
7. The language button switches the language; the model settings sit under "Zaawansowane".
8. Dates read as dates ("8 września", not "8:09").
9. Chat lines keep each person's own way of writing: Marek, Tomek, Piotr, Robert, Ania and Jacek write without diacritics; Marta, Kasia and Ewa write correct Polish; every institution's mail is correct Polish.

### 8.4 Hidden in the demo

| Hidden | Why |
|---|---|
| Phone | every call is a dead end |
| Internet: the market and the directory of institutions | no lesson; the forum stays |
| Writing mail to institutions | one canned reply; reading their mail stays |
| The two strangers | no payoff |
| "Obserwuj", "Aktualizuj wszystko" | no lesson |
| "Profil" and the second "Idź spać" in the start menu | misleading or doubled |
| The engine block in settings | moved under "Zaawansowane" |

They stay in the code. The demo simply does not put them in front of a newcomer.

## 9. Defects to fix

Small, certain, and independent of the decisions above.

| # | Defect | Where |
|---|---|---|
| 1 | The briefcase is Polish in the English game | `briefcase.js:15` (`'EN'` against `'US'`) |
| 2 | A click on the already selected contact does not advance the guide | `ui.js:33` |
| 3 | The suspicion warning stops at high suspicion | `game/ego/warnings.js` (`v>=WATCH&&v<WARY+2`) |
| 4 | An insult becomes a rumour; offline replies agree to insults and nonsense | the classifier path, the offline bank |
| 5 | EGO's plant hints reach four listeners, one under the spam limit | `game/ego/warnings.js`, `WORLD.TH.spamListeners` |
| 6 | "zacząła" for "zaczęła"; "Lez" for "Leż"; a Polish hint mixed with English | `day-summary.js`, `game/ego/`, `game/world/` |
| 7 | The English calendar says "Marek" | `render-apps.js:13` |
| 8 | "It's picture, not the truth" | `profile.js` |
| 9 | "Kopie: N" counts people | `briefcase.js` |
| 10 | The capture notice shows the raw file name | `capture.js` |
| 11 | "8:09 - Rezerwacja sali 2" reads as a time; English mail dates are cut | calendar, mail list |
| 12 | Window button labels are English in the Polish game (aria) | window chrome |
| 13 | Elektrobud writes mail but is not among the institutions | `data-week.js`, the institutions list |
| 14 | No week event has Polish diacritics | `data-week.js` |

## 10. Definition of done

The title is closed when all of these hold. Each one is a check in `npm run qa:tour` or a test.

1. **First minute:** after the goal card, a message arrives within 20 real seconds; no app opens empty.
2. **The guide covers the game:** the "Zrób to" path opens every feature that section 5 teaches, each on its day.
3. **Anyone finishes:** the "Zrób to" path and the autopilot end in a win on several seeds, in both languages, and never in "Cień" or "Zdemaskowany".
4. **EGO is never wrong and never a trap:** no step of EGO triggers a warning of EGO.
5. **Losing is explained:** for each of three bad plays (insults, two versions in one circle, the same rumour to five) a warning comes before the fatal move, and the reckoning names the cause.
6. **Coming back works:** from a lost week the player returns to a morning and can still win.
7. **EGO is a character:** its lines pass a voice check ("ty" only; "my" for wins; the motive lines exist; the last word shows in every ending).
8. **One name per thing:** the word test of 8.1 passes in both languages; no Polish in the English game and no English in the Polish one.
9. **Four popups:** never more than one balloon, two notices, one stamp; a dialog stops the clock.
10. **No dead control:** every button and menu entry a newcomer can reach does something.
11. **Marek is there every day.**
12. **Time:** a person following "Zrób to" at reading speed finishes the week in one sitting (target: under 40 minutes; to be measured).

## 11. Order of work

| Wave | Content | Why first |
|---|---|---|
| 1. Certain defects | section 9 | small, safe, unblock the English game |
| 2. The guide and the voice | the tutorial folded into EGO; EGO's lines rewritten to section 4; the last word and "Co z tego miało EGO" | everything else is told through this voice |
| 3. Minute zero and the week | the past in chats and mail, the files in the briefcase, Marek every day, the lesson of each day, the meeting scene | makes the tour |
| 4. Fair losing | warnings before, the strike, the cost of rudeness, the cause in the reckoning, the way back to a morning | makes failing safe |
| 5. One interface | names, popups, windows, hidden features | best done when the texts above are final |
| 6. Closing checks | the checks of section 10 in the QA tour; one run at human speed | freezes the title |

## 12. Decisions for the owner

| # | Decision | Recommendation |
|---|---|---|
| D1 | Fold the tutorial into EGO (no separate tutorial card) | Yes. One guide, and it fits the character: EGO offers help because it needs the player. |
| D2 | The messenger's name, and the other real brands on screen (the Polish and the American messenger, the two web portals, the two auction sites, the browser) | Owner's call. Real names carry the nostalgia; invented ones, the same in both languages, remove a class of naming defects and any question about using real marks in a public demo. |
| D3 | One cast in both languages (Polish names in the English game) | Yes. The town is Polish; two casts cause leaks like "Marek" in the English calendar. |
| D4 | The angel is EGO's mask, not a good voice | Yes. It keeps EGO one character, and leaves real kindness to the player. |
| D5 | Return to a morning after a loss | Yes, without a limit in the demo. |
| D6 | A strike before exposure | Yes. One warning shot keeps a first mistake from ending the week on day 0. |
| D7 | Hide the features of 8.4 | Yes. |

## 13. Conversation coherence (added 2026-12-14)

The owner played with a model on and found the talks unnatural: EGO comforted Marek before he had said anything, sent the same line twice, a canned reply followed a model reply, a scripted line greeted him in the middle of a talk, and "tell Piotr what you think of me" met "who is Piotr?". An audit of three offline weeks of the "Zrób to" path counted the breaks.

| Break | Count in three weeks | Cause |
|---|---|---|
| A reply does not answer the line | 93 | the offline bank picks by the chat's length, not by content |
| A request with no lead-in | 62 | the line is one fixed text; nothing checks what came before |
| The same line twice to one person | 37 | EGO keeps no memory of what it sent; several hints share one text |
| Two people send the same words | 37 | small banks of agenda lines |
| A stock reply repeated word for word | 13 | no memory of replies used |
| Back-to-back lines from one person | 7 | a held line lands a minute after the reply |
| A scripted line inside a live exchange | 5 | week lines do not look at the chat |
| A line presupposes something unsaid or unread | at least 3 | hints react to delivery, not to reading |
| A greeting in the middle of a talk | 3 | one form per scripted line |
| A third person the other does not know | at least 4 | the prompt holds no list of acquaintances |

The owner's own diagnosis is confirmed: the game does not track what the player has read. EGO reacts in the minute a line is delivered, and "Zrób to" marks the chat read by itself. With a model on, a repeated line is silently answered from the canned bank.

The rules that close these breaks are in [game-model.md](game-model.md) 14b, items 9 and 11 to 17. Two checks join the conditions of section 10:

13. **Coherent talks:** the transcript check of the "Zrób to" week (three seeds, both languages) finds none of the breaks above: no repeated line to one person, no reply of the wrong kind, no line whose premise is unread, no greeting in an open talk, no two lines of one person within the spacing.
14. **No silent fallback:** with a model on, every canned line is marked and logged.

## Status

Checked against the code and the tour (`tests/browser/tour.mjs`). "Tour check N" is the number of a condition in section 10. The tour warns and never throws on a warning.

| Section | State | How it is checked |
|---|---|---|
| 0 to 2. Verdict, audience, what was true | Closed | The findings are answered by the rows below |
| 3. Seven decisions | Built | Each is a row below |
| 4. EGO the character | Built | `tests/hints/voice.test.cjs` (voice, motive lines, the angel as a mask); the table "Co z tego miało EGO" is in `game/ending.js` |
| 5. The week as a guided tour | Built | Tour check 2: one guided visit per feature on its day (profile 1, mail, calendar and forum 2, briefcase 3, EGO 4, legend 5, meeting 7); `tests/hints/voice.test.cjs` |
| 6. Minute zero | Built | Past lines and letters (`data-past.js`), a file per person in the briefcase, Marek at 15:01 (`tests/week/data.test.cjs`); tour check 1 (first message within 20 s, in the run at reading speed) |
| 7. Winning, losing, coming back | Built | `tests/consequences/reckoning.test.cjs` (strike, rudeness, three bad plays, the cause named), `tests/ending/`, the browser scenario `morningReturn`; tour check 3 (every run ends in a win) |
| 8.1 One name per thing | Built | The word lists in the browser suite (`tests/browser/run.mjs`) in both languages; `tests/ui/names.test.cjs` |
| 8.2 Four kinds of popup | Built | Tour check 9: at most two notices, one balloon, one stamp at a time; `tests/shell/` |
| 8.3 Windows and controls | Mostly built | Tour check 10 (no dead control); the taskbar goes compact above five windows, Esc closes the top window, dates and names are tested. Not each of the nine points has its own check |
| 8.4 Hidden in the demo | Built | `DEMO_HIDE` in `ui-config.js`; `tests/ui/names.test.cjs` |
| 9. Defects to fix | Built, not each checked | The suspicion warning and the plant limit are pinned in `tests/hints/voice.test.cjs`; the others are covered by the name and date tests |
| 10. Definition of done | Built | Checks 1, 2, 3, 9, 10, 12 and 13 run in `npm run qa:tour`; 4 to 8, 11 and 14 are in the test suites. Check 12 (under 40 minutes at reading speed) is measured by the tour's run R on one seed |
| 11. Order of work | Done | All six waves |
| 12. Decisions for the owner | Taken, except D2 | D1 and D3 to D7 are built. D2 (the real brand names on screen) is still open: the brands stay as they are |
| 13. Conversation coherence | Built | `tests/golden/coherence.test.cjs` (25 kinds of break, all zero) and tour check 13; every canned line has a source, and a failed model is counted and announced as `model.failed` |

Open: D2; a human playtest with a real model; the tour measures time at reading speed on one run only.
