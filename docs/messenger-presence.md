# Messenger presence: realistic replies

Goal: the messenger behaves like Gadu-Gadu in 2006. Nobody answers on cue. There were no read receipts, so silence is ambiguous, and that is part of the game.

## Status comes from the person's day
Each person has a routine with a weekday, a weekend and, for shift workers, a shift variant. Their status follows the game clock: the live window runs from 15:00 to 01:00 and one game minute lasts 3 seconds of play (three beats). A seeded jitter of a few minutes keeps days from being identical.

| Status | Shown as | Meaning |
|---|---|---|
| online | green, "Dostępny" | at the computer |
| away | yellow, "Zaraz wracam" | at the computer but busy (dinner, phone, kids), or at work at a computer job ([town-map.md](town-map.md)) |
| offline | grey, "Niedostępny" | not logged in (work, shift, out) |
| invisible | grey, like offline | logged in, hidden: reads, may answer suddenly or stay silent |

The world changes it, without any visible meter:
- a person who has left town is always offline;
- a person who has grown wary of It (suspicion ≥ 3) goes invisible towards It;
- someone who has just written is online.

## What happens after It sends a message

| Their status | Reply |
|---|---|
| online | They notice after a few to ~25 seconds (faster for close friends). Then "pisze..." lasts in proportion to the length of the reply and the person's typing speed. |
| away | Silence. The message waits until they are back in their routine; then they turn green and answer, often with an excuse. |
| offline | The message waits until they next log in, possibly the next day; they answer everything at once. |
| invisible | They read it. They may answer quickly ("bylem niewidoczny"), late, or not at all when they avoid It. |

Rules for every status:
- **Batching.** Several quick messages get one answer. Writing while they are typing makes them stop and start again.
- **No answer.** A person can leave a message unanswered, rarely, and only with a bad relationship or while invisible.
- **First contact.** When someone comes back online with something on their mind, they may write first.

## Model and time
- **Online replies.** The model is asked as soon as the person notices the message. Its latency (5–15 s) hides inside the natural wait, and "pisze..." lasts at least as long as the answer takes.
- **Away and offline replies.** The model is asked when the person comes back, so the answer knows the current state of the world.
- **Presence context for the model.** The model gets the presence context: how late the answer is and how many messages are unanswered. The dataset records it.
- **Time skips.** A skip (+30 min, +1 h, next day, ▸▸) runs the same ticks fast and stops at the minute a reply to It is due: the person is at the computer and the answer's due minute has come. The clock then waits under the `reply` hold, with a visible "czekam…" on the time button, until the words are there (a few seconds with a model; the hold only applies with a model on). Presence keeps running under the hold: the person notices, types and sends. If the words are not there after 20 beats, the offline voice answers, so the game never hangs. The reply is stamped with its due minute, not with the minute the words arrived. A reply due while the person is away or offline does not stop a skip; it lands when they are back. The night still runs offstage.

- **Follow-ups and weekly rows.** A follow-up for being ignored is sent only when its author is online: it comes at the first minute of the evening the routine has them at the computer, or not at all that day. Every chat row of the week lies inside one of its author's online ranges, except on the day of the meeting (`tests/week/routine-fit.test.cjs`).

## What the player sees of a routine
- A person's profile shows the usual hours at the computer, for weekdays and for the weekend ("zwykle przy komputerze: …"), without the daily jitter.
- EGO's line "Teraz dostępni" may name any of the nine people.
- One person, Jacek the forum moderator, is a night owl: online only from 22:00, every day.
- The weekend has its own shapes: Ewa is there in the afternoon (15:00 to 18:30, and half an hour around 22:00), Robert only from 19:00, Tomek comes and goes (15:00 to 16:30, then 20:00 to 23:00).

## People talk to each other in real time
Inside a turn, people exchange messages without It: a rumour moves while It watches the clock. It sees only traces of these talks:
- a status description;
- a forum post;
- someone saying "Marta mi mowila...";
- a capture someone forwards.

Groups have a **shared knowledge context**: what the group knows, each piece with its source chain. A member answering It draws on it. That is why a lie told to one member of the club can come back from another member. This builds on the beliefs and spread of the world model; the presence layer only decides **when** the talk happens.

## Implementation: presence.js (headless, deterministic)

| Function | Returns |
|---|---|
| `status(state, id)` | the true status |
| `shown(state, id)` | the status It sees |
| `noticeDelay` | reply schedule |
| `typingMs` | reply schedule |
| `backAt(state, id)` | the next minute the person is back |
| `tick(state)` | updates `state.contacts[id].status` and releases due replies |

- **Save state.** Pending replies live in `state.presence.queue`, an additive field of save schema v5 (`PRESENCE.ensure` creates it; no version bump). A message still awaiting an answer after a reload goes back to the queue.
- **Dev panel.** The panel shows the routines, the queue and who answers when.

## Waves
1. Routines and statuses; time skips of +30 min and +1 h. **Done.**
2. Online: notice delay, typing time, batching, the model asked early. **Done.**
3. Away and offline: deferred replies with excuses, resolved during time skips and day changes. **Partly done:** replies wait until the person is back by routine (also across days); excuses need the presence context in WCL (wave 5).
4. Invisible, avoidance of It, unanswered messages, people writing first.
5. Presence context in WCL and in the dataset; dev panel tab; browser tests.
6. Conversations between people in real time and shared group knowledge (needs the world model's spread to run on the clock).
