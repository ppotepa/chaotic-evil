# Stalking: how It watches

**Status:** design. The lab implements it in `town.js` (`itStalk`) on top of [town-map.md](town-map.md) and [profiles-and-status.md](profiles-and-status.md). Ids follow [world-vocabulary.md](world-vocabulary.md) ("Stalking").

## Why It stalks

It learns more from a quiet read than from a question. Asking costs trust and `pried`; reading does not, until the knowledge is used. Stalking feeds the moves that need a private fact (`presumption`, `bluff`, `cross_check`, a timed `timing`) and gives It a better picture of whom to hook. It also carries a risk: knowledge the target never gave is a trace.

## The two ways

1. **Through the screen.** It reads the reflection of the town in the contact list: the profile, the status text and its history, the pattern of presence, the forum. This is the whole of what It can do alone in 2006.
2. **Through informants.** A person who stands inside the town (a neighbour, a coworker, someone at the same haunt) sees what the screen cannot. It turns such a person into an informant and has them watch.

Both ways stay inside the town's ordinary life: nobody follows a person down the street, nobody breaks in, nobody uses violence. An informant sees only what they would see anyway from their own flat, workplace or haunt.

## Sources

`itStalk(town, {target, source, informant?})` adds observations to `town.itFile[target]` and costs It time.

| Id | Cost (min) | What it yields |
|---|---|---|
| `profile` | 5 | `about`, interests, `ageShown`, nick: facts on `hobby`, `person` |
| `status_history` | 10 | the 14-day run of status texts: facts and patterns by `reveals` (work, money, plans, club) |
| `presence` | 15 | last seen and online times: a pattern of routine (shift, office hours, home all day) |
| `forum` | 20 | the person's posts: facts on `hobby`, `club`, `forum`, opinions, who they argue with |
| `mutual` | 15 | asking a mutual friend: a fact or a rumour, with the friend's own accuracy; the friend learns It asked |
| `informant` | 0 for It | the informant's report (see below); the informant spends their own time |
| `place` | later | It is physically at the same place; the id is kept for a later era |

An observation is `{kind: fact|pattern, topic, value, source, confidence 0..1, day}`. Confidence is below 1 for every source and can be wrong: `profile` 0.7, `status_history` 0.6 per text and higher for a repeated one, `presence` 0.5 rising with days, `forum` 0.6, `mutual` by the friend, `informant` by the informant's accuracy.

## It's file and its confidence

`itFile[target]` is what It believes about the person from stalking. It is kept apart from what the person told It. Observations of the same topic and value merge: confidence rises with independent sources (`1 - product(1 - c)`, capped at 0.95) and falls by a small amount each day without a fresh one. A pattern ("night shift on Mon, Wed, Fri") is a derived observation from repeated `presence` and `status_history` entries. The file feeds the Overmind policy as facts known to It, with the flag `stalked`.

## Traces and risk

If a later move of It uses a topic that It knows only from stalking, and the target never told It and the fact is not `public`, the move carries `tooMuch: true` in the situation. Then:

- the target may react `confront` ("how do you know?"); a non-perceptive person asks `ask_proof` instead;
- suspicion of It +1, and +2 for a perceptive person;
- a `creepy` grudge +1;
- the fact is marked as spent: using it again is more of the same.

A careful It uses a stalked fact only as a question ("you have a night shift again?") through `presumption`, not as a statement. `tooMuch` is a boolean in the situation; `public` facts and facts the target told It never trigger it.

## Informants

**Who qualifies.** A person qualifies as an informant when they have both access and need:
- **Access:** the same staircase or an adjacent house, the same workplace, or the same haunt slot as the target in the day plan.
- **Need:** the person is open to a favour or a hook: unemployed or short of money (`money`), lonely (`belonging`), wanting to matter (`recognition`), or curious by nature (a gossiper). A person with control by It at 0.3 or more is usually enough.

**Recruiting.** The tactic `recruit` (family `control`; hook / favor / addressee / true) turns someone with access into an informant: a favour, a listening ear, a small task ("keep an eye out, I worry about him"). It never lies about the aim in a way that would break the boundary below. Success depends on the person's trust and need.

**Asking to watch.** `ask_watch` (learn / ask / third / true) asks the informant to watch a particular person. The informant takes the agenda act `watch`.

**Watching.** The agenda act `watch` runs daily: the informant observes the target when they share a building, staircase, workplace or haunt slot, and reports to It. Each report is evidence of kind `witness` (they saw) or `hearsay` (they heard). The accuracy comes from the informant's awareness A. Exaggeration comes from the informant's type: avoidant or warm gossipers add colour ("he was out all night and looked awful"), so a report is a claim with `truth: half` more often than a clean fact. The report becomes observations in `itFile` with the informant's accuracy as confidence.

**Being noticed.** The chance that the target notices rests on the target's awareness A and the informant's visibility (a neighbour on the same stairs is visible; a coworker less). When it happens the event `being_watched` fires: the target's suspicion of the informant rises, and if the informant's control by It is below 0.6 they may tell the target who asked: suspicion of It +2, grudge +2, and the target may `warn` others.

**Neglect.** An informant who is not thanked, answered or used for several days cools: control falls, the reports get thinner, and the event `informant_turned` fires when the informant becomes hostile (they tell the target, or the group, that It asked them). Keeping an informant costs attention, favours and sincere moves; it is a slow `favor_debt`.

## A worked example

It wants to know Marek's (adam's) routine and money situation. It has only the screen: the profile says little, the status history says "szukam pracy". `neighbour_halina` is unemployed, lives on the same staircase of the blok on Lipowa, is home all day, and gossips (access and need both hold; control by It starts near 0.3).

1. **Recruit.** It talks to Halina in a `favor_debt` or `hooked_compliment` manner and then `recruit`: "you notice everything, Halina, I worry about Marek." Her reaction is `open`; she becomes an informant (control rises to about 0.5).
2. **Ask to watch.** `ask_watch`: "tell me if he is out a lot." Halina takes the agenda act `watch`.
3. **Daily.** Each day Halina sees Marek on the stairs and hears the flat through the wall. She reports: "he is home, the lights are on till late, his mother went to church" (witness, accuracy from her A), with an addition ("he must be in trouble") (exaggeration).
4. **It's file.** `itFile.adam` gains: `{pattern, topic: work, value: home most days, source: informant, confidence 0.5}` and `{fact, topic: money, value: short of money, source: informant, 0.4}`.
5. **Risk.** One day Marek meets Halina on the stairs as she lingers. His awareness decides; a roll fires `being_watched`: his suspicion of Halina rises. Because Halina's control by It is below 0.6, she tells him "Marta's friend asked me." Marek's suspicion of It +2, grudge +2; he `warn`s Ania.
6. **Use.** If instead It later writes "I heard you're short of money, I can lend a bit", and Marek never told It, the move carries `tooMuch: true`.

## What the Overmind decides

- **Informant:** whether to accept the recruit (`open`, `vague`, `shut` by trust and need); then each day whether to `watch` (agenda act), what to report (true, rounded, or inflated by type), whether to `exaggerate`, and whether to talk (to the target, or to a group, which fires `informant_turned`).
- **Target:** whether to notice (`being_watched`), whether to `confront`, `warn` or `ask_proof` when a move carries `tooMuch`, and how far to raise suspicion.
- **It:** whom to recruit, when to ask and when to leave an informant alone; whether to use a stalked fact at all.

The plan fields stay as in [overmind-policy.md](overmind-policy.md); `watch` uses `act` and `agenda`.

## Boundaries

- It never follows a person outside the town's ordinary life; informants see only what they would see from their own place in the day plan.
- No violence, no break-ins, no breaking into accounts or devices; the screen is only what a contact list shows.
- Intimidation stays social.
- No identity, sexual or health-diagnosis content in what is watched or reported; minors are never a target and never an informant.

## Implementation notes

- `town.js`: `createTown(cast, seed, opts)` exposes `town.map` (built on first use; `opts.map === false` skips it), `town.itFile`, `town.itTime` (minutes), `town.informants`, `town.watch`. `itStalk` runs the sources of the table above; `itMove` sets `tooMuch` when the move's topic is in It's file and the person never told It (questions, `presumption`, `recruit` and `ask_watch` do not count).
- Residents of the map who are not in the cast (such as `neighbour_halina`) become people when It first talks to them.
- Each day an informant with access (same staircase, same workplace or a shared slot of 30 minutes or more) observes the target; the target may notice (`being_watched`) and a weakly controlled informant may turn (`informant_turned`). Control cools by 0.05 a day after three days without a sincere answer from It.
- `rules.js`: `tooMuch` shifts openness by -1.5 and forces `confront` (perceptive) or `ask_proof`; `recruit` opens for need or closeness and sets plan field `informant`; `ask_watch` to a non-informant counts as fishing about a third person. Strategy `strategies.stalk(targetId)` runs the whole chain.
