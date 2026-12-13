# Autumn 2006

> The current plan is [ROADMAP.md](../../ROADMAP.md). This page describes the earlier 91-day season as a plan; where it differs, ROADMAP.md and the [game model](../game-model.md) win.

**Scope:** 1 September–30 November 2006, 91 calendar days. Nine fictional NPCs, 14 authored event dates, 13 decision nodes with three authored responses each, three endings. Local branches converge onto a shared calendar; this is not a fully divergent simulation.

## Story structure
A small computer club and its members navigate work, equipment, venue bookings, finances, friendships and unresolved misunderstandings. Ordinary conversation supplies historical texture; later context changes how events are understood. The narrative explores the protagonist's unreliable self-image and independent reactions of other people.

## Cast
Marek/Mark (former technician), Marta/Martha (club organizer), Robert (computer repair), Ania/Anna (student and photographer), Piotr/Peter (equipment), Kasia/Kate (club finances), Tomek/Tom (former colleague), Ewa/Eve (venue coordinator), Jacek/Jack (forum moderator). Stable internal IDs are in the prototype. Polish and US presentation do not create different canonical timelines.

## Calendar
September: initial conversations, club preparations, equipment and documentation. October: follow-up records, forum discussion and group disagreement. November: final meetings, changed relationships and resolution. Full original authoring tree: [Polish transcript — spoilers](autumn-2006-story-tree.pl.md).

### Additional conversations

These are optional replies between the main story dates. The original authoring tree remains unchanged.

| Topic | NPC path after It raises the subject | Active from | Closes before replies on |
|---|---|---|---|
| Files | Mark → Tom | Sep 1 | Oct 20 |
| Deposit | Kate → Martha → Eve | Sep 8 | Oct 13 |
| Drive | Robert → Peter | Sep 15 | Oct 20 |
| Photo | Anna → Jack | Sep 22 | Nov 10 |
| Handover | Tom → Mark | Sep 29 | Oct 20 |
| Forum thread | Jack → Robert | Oct 6 | Nov 10 |
| Meeting | Martha → Eve | Oct 27 | Nov 17 |
| Hall booking | Eve → Martha | Nov 3 | Nov 17 |

On October 20, Tom follows up about his July list only if he heard about the files from Mark and discussed them directly with It. This adds context to his earlier uncertainty.

## Endings
Continuation of a smaller group, division of the club, or winter break. No ending establishes that every allegation is true. Preserve NPC autonomy and the possibility that later records correct earlier assumptions.

## Acceptance
- Complete season using Next Day and Time Skip without losing scheduled events.
- All nine NPCs have stable identities across app and locale changes.
- Earlier choices affect later authored dialogue; no duplicate event injection.
- Ask Kate about the deposit on September 8. Martha responds on September 9 and Eve on September 10. A reload between the two replies and a single time skip must produce the same history.
- Repeating a topic across chat and mail sends no second copy. Changing the subject, an unrelated contact or a closed topic produces no transfer.
- Tutorial can be completed or skipped; no exposed AI statistics.
- Original and localized messages remain distinguishable; PNG export works.
- Cancel a capture with Esc. Select a rectangle across part of a conversation, then capture a whole window. Verify both images in Documents, export a PNG, switch language and check that the picture is unchanged. Attach an image to in-game mail and check the sent item.
- The standalone edition makes no network calls. Neither edition requires a player account. On a configured host, only opted-in free text to Mark may request an online response.
- In the hosted experiment, verify that Mark has no October confirmation on September 1. Reject late replies after restarting and complete a timed-out turn using the local script.
- Start two games in separate tabs on the same host. Give each PC a different nickname and ask Mark to recall it. Each outbound history must include only the current game's earlier exchange. Reload both tabs and verify that each keeps its own visible transcript and starts with online chat off.
- All three endings remain reachable through authored play.
- Test the music, desktop and voice levels independently in PL and EN. With animations off, the first chat can still trigger the English EGO line. A previously muted save stays silent until enabled.
- Verify one arrival alert per time skip, one voice at a time and a distinct arrangement for each finale. Reloading on November 30 must not repeat the announcement.

### Acceptance for the town and LLM Overmind (planned)
- A rectangle capture, a window capture and the Print Screen key work in PL and EN and the capture appears in My Documents with a PNG export.
- An all-context run creates no ruin. An all-doubt run ends with at least one departure. Both complete without a model.
- With a mock model the season is state-identical to the scripted season except for text.
- Every model line passes validation or is dropped. No accepted line names an unknown person, skips a stage or carries an excluded claim ([rumour-catalog.md](../rumour-catalog.md#excluded)).
- Ruin ends in leaving town and never in self-harm. No meter, stage name or score is visible.
- Full criteria and order of work: [llm-roadmap.md](../llm-roadmap.md).
