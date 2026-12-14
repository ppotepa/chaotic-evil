# WCL: Wierzbin Context Language

**Status:** the records described before the planned-records section are implemented in `prototype/js/game/wcl/wcl.js` (see [Reference implementation](#reference-implementation)). The script is shared by the browser, the local server and the tests ([llm-roadmap.md](llm-roadmap.md), step T3).

WCL is a line-oriented text format, UTF-8, used in both directions between the engine and the model. It is deliberately small so that prompts stay short and every line can be validated independently.

## Lexical rules

- One record per line. Blank lines and lines starting with `#` are ignored.
- Tokens are separated by spaces. A token with spaces is a double-quoted string (`"no nie wiem"`). Inside a string a quote is `\"`. No other escapes.
- `key:value` is an attribute. Values never contain spaces unless quoted.
- Identifiers are lowercase ASCII with `_` or `.`. NPC ids: `adam marta robert ania piotr kasia tomek ewa jacek`; `it` is the player. Side characters use ids from [town.md](town.md).
- Numbers are integers, optionally signed. Confidence is an integer 0..100 (`c:60`).
- Language of every quoted text equals the game's region (`lang:pl` or `lang:en`). Text in the other language is rejected.

## Input records (engine to model)

| Record | Meaning | Example |
|---|---|---|
| `@D` | day, date, weekday, time, language | `@D 34 2006-10-04 wed 19:40 lang:pl` |
| `@TASK` | what to produce: `reply`, `classify`, `director`, `memory` | `@TASK reply npc:adam` |
| `@NPC` | persona id, six parameters (Faith Trust Integrity Awareness Resilience Affinity), mood, speech style `casual` or `proper` | `@NPC adam F76 T66 I79 A63 R67 Af65 mood:tense style:casual` |
| `@LIFE` | one life domain with its current stage, see [consequences.md](consequences.md) | `@LIFE adam work:2 home:1 friends:1` |
| `@KNOWS` | topic keys the NPC has heard, with the source and the day | `@KNOWS adam files(src:it,d3) handover(src:tomek,d30)` |
| `@BEL` | a belief: holder, subject, predicate, confidence, source chain, evidence | `@BEL tomek>adam stole.files c:60 via:piotr<it ev:cap_034` |
| `@BEL2` | second-order belief: holder believes another holds a belief | `@BEL2 ewa>tomek knows adam stole.files c:50` |
| `@IMG` | the NPC's image of It on four dimensions, see [it-image.md](it-image.md) | `@IMG tomek>it trust:70 clean_hands:85 usefulness:60 closeness:40` |
| `@CAP` | provenance of a capture | `@CAP cap_034 day:20 app:chat npc:adam shown:3 omitted:4 partial:0 owners:adam,it` |
| `@THREAD` | a rumour thread: subject, predicate, who knows, heat | `@THREAD adam stole.files kn:tomek,piotr,marta heat:3` |
| `@MEM` | the NPC's memory capsule (at most 240 characters) | `@MEM adam "blames the firm, does not suspect It; trusts Tom"` |
| `@LAST` | the last messages with It, oldest first, speaker marked `<` (NPC) or `>` (It), with the day mark | `@LAST <adam d34 19:37 "have you heard anything about me?"` |
| `@NEWS` | director only, up to two lines `@NEWS "<text>"` of at most 90 characters: the world log of the day (life steps, reversals, departures, exposures). The director frame also carries the `@LIFE` (real stage of every domain) and the `@IMG` of every person still in town | `@NEWS "adam work:2 why:fired.for_cause; reversal tomek"` |
| `@TOWN` | director only: calendar, open threads, domains above stage 1 | `@TOWN d34 events:meeting_d56 threads:3` |
| `@WHO` | reply only: name, age, home, work and how the person knows It (data-people.js, game language, at most 210 characters) | `@WHO robert name:"Robert" age:29 home:"Wierzbin, estate by the market square" work:"PC repair (a stall on the market square), the forum’s technical admin" knows_it:"Knows it from the forum, since last summer."` |
| `@NOW` | reply only: place (`home.pc`, `home.away`, `work`, `out`, `bed`, `home`) from the presence routine, since, `hours` (today's usual online ranges, at most two, `HH:MM-HH:MM` comma-joined), `left` (minutes until the range ends, only under 45), until, energy `low`/`mid`/`high` | `@NOW jacek at:home.pc since:22:00 hours:22:00-01:00 left:30 until:22:20 energy:low` |
| `@CHAN` | reply only: channel `chat` or `mail`, minutes since It's last line, It's lines waiting | `@CHAN chat late:2 unread:1` |
| `@IGNORED` | reply only: the person's latest line of the run that expects an answer (else the first line of the run), at most 120 characters, the days it has stood, and `settled:1` once It wrote after it | `@IGNORED robert what:"odpiszesz mi w koncu?" days:1` |
| `@PLAN` | reply only: the engine's plan for the line: stance, how far the person concedes, what they want, steps left, exit. `late:stale` is added when It answers after the fact, so that the person remarks on it once ([time-model.md](time-model.md), 7a) | `@PLAN stance:open concede:some want:"a name" steps_left:2 exit:talk late:stale` |
| `@OPEN` | reply only: who opened the talk (`it` or the person), why (the week event's motive, or `none`), day and time; optional `say:"<the line the person is about to send>"`, present when the person opens the talk with a line the engine already chose (the model voices that same news and adds nothing to it) | `@OPEN by:robert why:"he fixes PCs all week and plays on Saturday" day:1 15:45` |
| `@GAP` | reply only: hours of silence before this talk (another day, or more than 3 hours) | `@GAP 20` |

Budget: an input is at most 12000 characters (`LIMITS.budget`, the server's `WCL_MAX_CHARS`). Over it, `encode` drops whole lines in `DROP_ORDER`: `@CAP`, `@THREAD`, `@BEL2`, `@KNOWS`, `@BEL`, the oldest `@LAST` (the newest two stay), `@CHAN`, `@NOW`, `@WHO`. The validator rejects a `SAY` that repeats, normalised, one of the person's own earlier lines (`ctx.said`) as `repeated_line`.

Order and presence are fixed per task. A task includes only the records the NPC (or the director) is allowed to see.

## Output operations (model to engine)

Every operation is proposed. The engine executes it only if every rule in the *Validation* column holds.

| Op | Form | Validation |
|---|---|---|
| `SAY` | `SAY <npc> "<text>" [mood:<m>]` | `npc` is the addressed NPC (`reply`) or an NPC allowed to write to It (`director`). Text 1..220 characters (a longer `SAY` is cut at the last sentence end that fits, leaving at least 40 characters; only with no such sentence end is it rejected as `too_long`), plain text, no markup, no URLs, correct language. May mention only persons and places from the supplied context. Contains no excluded terms. |
| `CLAIM` | `CLAIM <from>><to> <subject> <predicate> [ev:<cap>] [frame:"<text>"]` | A subject written as a first name or a known alias of a person (for example "mark" for the id `adam`, shown as Marek) is resolved to the id first. `predicate` is in the [catalog](rumour-catalog.md). `from` knows the claim or is `it`. `ev` exists and its subject matches. Otherwise `NONE` is returned. |
| `SPREAD` | `SPREAD <subject> <predicate> <a>><b>` | `a` holds this belief with confidence 30 or more. `a` and `b` are adjacent in the town graph. At most one hop per belief per day. The engine applies mutation on arrival ([rumour-catalog.md](rumour-catalog.md#mutation)). |
| `LIFE` | `LIFE <npc> <domain>:<stage> why:<predicate>` | The change is exactly +1 on that domain. The predicate's weight allows that stage. At most two changes per NPC per day, none after a stage the NPC has reversed. Never beyond the final stage of a domain, which ends in leaving town. |
| `SUSPECT` | `SUSPECT <npc> it <delta>` | `delta` -1..+2. The NPC has Awareness 60 or more, or a detection event occurred. At most one per NPC per day. |
| `IMG` | `IMG <npc>>it <dim> <delta>` | Dimension is one of the four. `abs(delta)` at most 10 per day per dimension. |
| `EXPOSE` | `EXPOSE <npc> <cap> original:<owner>` | The NPC owns or can reach the original, or compared two captures with mismatched dates. Marks the capture as manipulated for that NPC and propagates a `SUSPECT`. |
| `MEM` | `MEM <npc> "<capsule>"` | At most 240 characters, plain text, no excluded content (no language or name check: capsules are engine notes, the example below is English in a Polish game). Replaces the capsule. Only for the addressed NPC or in a `memory` task. |
| `POST` | `POST forum\|paper "<title>" "<body>" re:<subject>:<predicate>` | At most two per day. `re:` names the open thread it refers to (rejected if no such thread is open). Title at most 80, body at most 280. States nothing as proven. |
| `MAIL` | `MAIL <org\|street\|npc> "<subject>" "<body>"` | Sender is an institution of the subject, a side character, or an NPC allowed to write. At most two per day. |
| `NONE` | `NONE` | Valid answer of `classify`: the text contains no catalog claim. |

The player's own name (`@WHO it:"…"`) is always a known name. A reply answer keeps at most 4 lines, by priority: `SAY`, then one outcome op (`AGREE`, `GIVE`, `PROMISE`, `END`), then `MEM`, then the rest.

Every model call gets a verdict (`POST /api/dataset/verdict`, see [run-local.md](run-local.md)): `accepted` and `rejected` from the validator, `applied` (op names) and `dropped` (`{op, reason}`) from the engine, and `via`. `via` is `model` on the ordinary path and `rejected` when no line was accepted. The special paths: `mail` (`CLOCK.answerMail`: the `SAY` served as the text of the letter, or `dropped` holds `SAY` with reason `no_line`), `stale` (the answer came after the session it was asked in had ended; it is discarded and nothing is applied) and `dropped` (the presence job was thrown away by a reset or by the night's forced answer before the model's words were used; nothing is applied).

Unknown operations, unknown ids, missing attributes and lines over their limit are rejected individually. A response with no accepted line triggers the fallback for that call.

## Example exchange

Engine input for a `reply` task:

```
@D 34 2006-10-04 wed 19:40 lang:pl
@TASK reply npc:adam
@NPC adam F76 T66 I79 A63 R67 Af65 mood:tense style:casual
@LIFE adam work:2 home:1 friends:1
@KNOWS adam files(src:it,d3)
@IMG adam>it trust:72 clean_hands:90 usefulness:55 closeness:60
@MEM adam "left the firm, still has his own notes, trusts It"
@LAST >it 19:38 "no, a co?"
@LAST <adam 19:37 "slyszales cos o mnie?"
```

Model output:

```
SAY adam "dzwonili z elektrobudu ze jednak nie. ktos tam cos powiedzial" mood:down
LIFE adam work:3 why:fired.for_cause
MEM adam "first refusal from Elektrobud; starts asking who talked; still trusts It"
```

The engine accepts `SAY` and `MEM`. It accepts `LIFE` only if the belief about `fired.for_cause` exists around Adam's former employer, otherwise it drops that line and logs the reason.

## Versioning and logs

The first line of every prompt carries `@WCL 0`. A change that breaks old recordings increments it. Test fixtures are recorded pairs of input and model output, stored in `tests/wcl/` and replayed by the validator tests. The local server writes every call and every rejection to `ruin/logs/` ([run-local.md](run-local.md)).

## Reference implementation

`prototype/js/game/wcl/wcl.js`: UMD classic script (`module.exports` under Node, `window.WCL` in a page), no DOM, no dependencies. Tests: `tests/wcl/` (`node --test "tests/wcl/*.test.cjs"`).

### API

| Function | Result |
|---|---|
| `parse(text)` | `{records, errors, ignored}`. Record: `{kind, args[], quoted[], attrs{}, line, raw}`. Never throws. Errors are per line (`unterminated_string`, `bad_token`, `duplicate_attr`, `line_too_long`, `input_too_large`, `too_many_lines`). Prose lines (first word not UPPERCASE of two or more letters, or `@Kind`) and anything outside the first ``` fence are reported in `ignored`, never executed. Limits: 100000 characters, 1000 lines, 2000 characters per line. |
| `encode(view, task)` | the input records as text, first line `@WCL 0`, fixed order, LF, trailing newline. `task` is `'reply'`, `'classify'`, `'director'`, `'memory'` or `{kind, npc}`. Throws `Error` on bad ids, bad shapes and boundary violations. |
| `boundary(view, allowedIds)` | a copy of the view without beliefs, second-order beliefs, threads, knows and captures that do not involve the NPC or the allowed ids. |
| `validate(textOrRecords, ctx)` | `{accepted, rejected, fallback, none, ignored}`. `accepted` holds records plus `data` (normalised fields). `rejected` is `[{line, raw, reason, detail}]`. `fallback` is true iff nothing was accepted. `none` is true in a `classify` task when no CLAIM was accepted (the engine reads it as the `NONE` answer). Never throws; `ctx` is not modified. |
| `excludedContent(text, lang)` | `null` or `{category, term}`. Categories: `orientation`, `health`, `ethnicity`, `religion`, `sexual_offence`, `minors`, `self_harm`, `harm_instruction`. |
| `stats(result)` | `{accepted, rejected, ignored, fallback, byReason}` for logs. |

Also exported: `VERSION`, `NPC_IDS`, `DOMAINS`, `DOMAIN_FINAL`, `DIMENSIONS`, `TASKS`, `OPS`, `TASK_OPS`, `REASONS`, `LIMITS`, `languageOf`.

### View (input of `encode`)

```
{ day, date:'YYYY-MM-DD', weekday:'wed', time:'HH:MM', lang:'pl'|'en',
  npc:{id, params:[F,T,I,A,R,Af], mood, style:'casual'|'proper'},   // absent for director
  neighbours:[ids],                                                  // the NPC's direct neighbours in the graph
  life:{domain:stage}, knows:[{topic, src, day}],
  beliefs:[{holder, subject, predicate, conf, via:[ids], ev}], beliefs2:[{holder, other, subject, predicate, conf}],
  img:{trust, clean_hands, usefulness, closeness}, imgHolder,        // imgHolder defaults to npc.id
  caps:[{id, day, app, npc, shown, omitted, partial, owners:[ids]}], threads:[{subject, predicate, kn:[ids], heat}],
  mem:'capsule', last:[{who:'npc'|'it'|id, time, text}],             // oldest first, as given
  town:{day, events:[ids], threads:n, domains:[{npc, domain, stage}]} }
```

Strings are quoted; a quote becomes `\"`, control characters become spaces and a backslash becomes `/` (a trailing backslash would otherwise read as an escaped quote). Beliefs, threads, caps and knows are sorted for stable output. For `reply`, `classify` and `memory` the encoder throws if a belief or second-order belief has a holder that is not the addressed NPC or in `neighbours`; the director sees everything it is given.

### Context (`ctx` of `validate`)

| Field | Meaning |
|---|---|
| `lang`, `task`, `addressed` | region language; call kind (limits the allowed ops, see `TASK_OPS`; unset allows all); the addressed NPC id or null |
| `ids`, `side` | set or array of valid ids (include `it`); side-character ids |
| `writers` | NPC and side ids allowed to write to It in a `director` call and to send `MAIL` (optional: unset allows any id) |
| `names` | names and places allowed in quoted text, with inflected forms where the engine has them; ids are allowed too. Unset disables the name check |
| `moods` | optional allowed `mood:` values |
| `catalog` | `{predicateId:{weight, category, domains[]}}` |
| `domains`, `stages` | `{domain:finalStage}` (default 4, with `club`, `institutions`, `street` ending at 3), `{npc:{domain:stage}}` |
| `beliefs` | array of `{holder, subject, predicate, conf}` or a function `({holder?, subject?, predicate}) -> conf \| {conf} \| array \| null` |
| `graph` | adjacency `{id:[ids]}`, symmetric by lookup |
| `caps` | `{capId:{subject, owners[], omitted, partial, day}}` |
| `awareness`, `detected` | `{npc:number}`; NPCs with a detection event |
| `threads` | open threads `[{subject, predicate}]` (for `POST`) |
| `reach`, `compared`, `reversed`, `hopped` | `{npc:[owners]}` whose originals an NPC can reach; `{npc:[capIds]}` compared; `{npc:[domains]}` reversed; `['subject\|predicate']` already spread today |
| `used` | counts already spent today: `LIFE:<npc>`, `SUSPECT:<npc>`, `IMG:<npc>:<dim>` (sum of absolute deltas), `POST`, `MAIL` |

### Reason codes

`unknown_op`, `op_not_allowed` (op not allowed in this task), `too_many_ops` (more than 40), `unknown_id`, `bad_attr` (missing, extra or malformed argument), `too_long`, `control_chars`, `markup_or_url`, `wrong_lang`, `unknown_name`, `excluded_content` (`detail` = category), `claims_proof` (POST, MAIL), `wrong_addressee`, `unknown_predicate`, `holder_lacks_belief`, `low_confidence` (under 30), `not_adjacent`, `hop_limit`, `no_such_capture`, `capture_mismatch`, `capture_not_manipulated`, `cannot_reach_original`, `domain_mismatch`, `weight_too_low` (stage above the predicate's weight), `no_supporting_belief` (LIFE: no belief about the NPC with that predicate at confidence 30 or more), `stage_skip`, `stage_not_increase`, `stage_beyond_final`, `reversed_domain`, `daily_limit`, `delta_range`, `awareness_too_low`, `no_open_thread`, plus the parser errors above.

### Heuristics and their limits

- **Language.** Counts function words that belong to one language only (words such as `no`, `to`, `a` are ignored) and Polish diacritics. A line is rejected only if the other language has at least two hits and the expected one has none, so short casual lines pass. It cannot detect a third language and cannot tell diacritic-free Polish with no function words from gibberish.
- **Unknown names.** Only capitalised words in mid-sentence are checked, against `names` and ids with a prefix match that tolerates Polish endings (at most two letters differ from the end of a known name). Sentence-initial words and names written in lowercase are not checked, and a similar name (Marek for Marta) can slip through. The engine should pass declined forms in `names`.
- **Excluded content.** Data table `EXCLUDED` in the script, applied to diacritic-folded lowercase text in both languages whatever `lang` says. It is a safety net, not a classifier. It prefers to reject: any identity term is refused even in a neutral sentence ("a discussion about depression" fails). Words that were left out on purpose to keep ordinary talk working: hospital, doctor, church, priest, country names, "pedal". Minors are caught only next to an accusation word within six words.
- **Plain text.** No `<`, `>`, backtick, `**`, `__`, markdown links, HTML entities, leading `#` or list markers, control characters, or URL-like strings (schemes, `www.`, e-mail addresses, common top-level domains).
- **Proof words.** `POST` and `MAIL` reject "proven", "udowodnione" and a few similar words ("states nothing as proven").
- **Per-task ops.** reply: SAY LIFE SUSPECT IMG EXPOSE MEM. classify: CLAIM NONE. director: SAY SPREAD LIFE POST MAIL SUSPECT IMG. memory: MEM.

## WCL: planned records

**Status:** proposal, not implemented, except where a record is marked as built. The records above (with `@IGNORED`, `@PLAN` with `late`, `@OPEN` with `say` and the director's `@LIFE`, `@IMG`, `@NEWS`) are what the code speaks today. The planned records follow the design in [overmind-architecture.md](overmind-architecture.md) (sections 5 and 6), the ids in [world-vocabulary.md](world-vocabulary.md), the graph in [world-graph.md](world-graph.md) and the timing in [time-model.md](time-model.md).

### Principles

| # | Principle | Consequence |
|---|---|---|
| 1 | **World-only scope.** WCL describes people, places, facts, beliefs, events and plans of the fiction. | No records about the game, the player's computer, the model or the server. Any text is spoken by a person of the world. |
| 2 | **Ids and fixed vocabularies.** | Prose appears only inside quotes: chat lines, fact texts, mail and posts. Every other value is an id or a number from the vocabulary. |
| 3 | **The plan comes first.** The Overmind decides; the model voices. | The model gets `@PLAN` before any context record and has no op that changes consequences (no `LIFE`, `SUSPECT`, `IMG`, `SPREAD`, `EXPOSE`). |
| 4 | **Only the speaker's subgraph.** | Built by the engine as in [world-graph.md](world-graph.md#8-the-subgraph-for-one-speaker-wcl), capped per record type. |
| 5 | **Stable prefix, then variable suffix.** | Records that change rarely come first so a provider's prompt cache can reuse them (order below). |
| 6 | **One language for the whole loop.** | The dataset stores the exact WCL text in and out; the future offline model reads and writes the same text. No second format, no JSON. |

The lexical rules of WCL today are unchanged (one record per line, quoted strings, `key:value`, ids `[a-z][a-z0-9_.]*`). The first line is `@WCL 1`. Colons inside an attribute value are allowed after the first colon (`reveal:new:family`), as `domains:adam.work:2` already does in `@TOWN`.

### Order of records in a `speak` input

| Part | Records, in this order | Changes |
|---|---|---|
| **Stable prefix** (per person and day) | `@WCL`, `@TASK`, `@NPC`, `@BIO` lines (sorted by fact id), `@MEM` | when a fact or the capsule changes; the mood changes once a day |
| **Variable suffix** | `@D`, `@CHAN`, `@PLAN`, `@LIFE`, `@IMG`, `@BEL`, `@BEL2`, `@SAID`, `@LAST` | every call |

"Plan first" means the plan is the first decision record of the suffix and comes before every context record (`@IMG`, `@BEL`, `@SAID`, `@LAST`). The system prompt, which is part of the cached prefix, says once: "obey `@PLAN`".

### New input records

#### `@PLAN`

The plan the code writes today has the shape in the first table (stance, concede, want, steps_left, exit, `late`). This is the planned form.

```
@PLAN <npc> act:<act> stance:<stance> topic:<topic> tactic:<tactic> len:<len> [when:<when>] [reveal:<item>{,<item>}] [fx:<fx>{,<fx>}]
```

| Part | Allowed values |
|---|---|
| `<npc>` | a person id, not `it`; equals `npc` of `@TASK` |
| `act` | `answer`, `ignore`, `initiate`, `call`, `post`, `spread` (a `speak` task is only created for `answer`, `initiate`, `post`, and for `call` once the phone returns) |
| `stance` | `open`, `vague`, `deflect`, `shut` |
| `topic` | a topic id from the vocabulary |
| `tactic` | a tactic id from the vocabulary |
| `len` | `short` (one line, at most 80 characters) or `normal` (one or two lines, at most 220 each) |
| `when` | `now`, `seconds`, `minutes`, `later`, `tomorrow` (informational for wording such as "wieczorem"; default `now`) |
| `reveal` | a list of fact ids the speaker **may disclose**, and `new:<topic>` when a missing fact may be created. Absent means nothing may be disclosed. |
| `fx` | hints only, from: `close_thread`, `pried`, `warn`. They tell the voice what the engine already did; the model cannot change them. |

Rules: `reveal` is allowed only with `stance:open`. A plan with `stance:shut` always has `len:short`. In a `teach` task `act`, `stance` and `len` are written `?` (the question to answer).

#### `@BIO`

```
@BIO <npc> <topic> <fact_id> "<text>"
```

One line per fact the speaker knows and that is relevant (selection and cap in [world-graph.md](world-graph.md#8-the-subgraph-for-one-speaker-wcl)). `<text>` is at most 160 characters, in the game language. All `@BIO` facts are background so that the speaker stays consistent; the model may disclose only those named in `reveal`. A fact not listed does not exist for the speaker.

#### `@SAID`

```
@SAID <npc> <topic> "<text>" d<day>
```

What the person already told It on the topic, newest first, at most 4 lines and 140 characters of text. The model must not contradict these lines and should not repeat them word for word.

#### `@CHAN`

```
@CHAN <channel> [late:<minutes>] [unread:<n>] [re:"<subject>"]
```

| Part | Meaning |
|---|---|
| `channel` | `chat`, `phone`, `mail`, `forum`, `courier`, `status` (`meet` is never voiced by the model) |
| `late` | game minutes between the message and now (the presence context of today's `opts.presence`) |
| `unread` | messages from It waiting for this answer |
| `re` | for `mail`, the subject of the letter answered; omitted otherwise |

#### `@MATTER`

Planned, not built. The code speaks `@IGNORED` and `@PLAN late:stale` (tables above).

```
@MATTER <npc> "<the person's line>" since:d<day> HH:MM until:d<day> HH:MM state:open|lapsed
```

What the person is waiting for from It. The line is at most 120 characters. It would replace `@IGNORED`. `until` is the deadline of content ([time-model.md](time-model.md)); after it the state is `lapsed`.

#### Classify operations

Planned, not built.

- `PLEDGE it><npc> "<what It promised>" day:<n>`
- `ANSWERS <npc> yes|no|dodge`: whether It's line answers the person's open matter, so that a matter is settled by an answer and not by any line.
- `TACTIC <id>`: the tactic of It's line, from the tactic vocabulary. It feeds the two figures of [game-model.md](game-model.md).

#### Records kept as they are today

`@D`, `@TASK` (new task names below), `@NPC` (one new attribute), `@LIFE`, `@IMG`, `@BEL`, `@BEL2`, `@CAP`, `@THREAD`, `@MEM`, `@LAST`, `@TOWN`. `@KNOWS` is replaced by `@BIO` and `@SAID` in the new tasks (it carried topic keys only).

`@NPC` gains `priv:<topic>.<level>{,<topic>.<level>}`, the person's privacy per topic, for example `priv:family.private,home.personal`. Levels are `public`, `personal`, `private`, `secret`.

### New output operations

#### `BIO`

```
BIO <npc> <topic> "<text>" [priv:<level>] [slot:<id>]
```

A proposal to create a new fact about the speaker. The engine accepts it only if all of these hold (reason codes in brackets):

| Check | Reason code |
|---|---|
| the plan has `reveal:new:<topic>` with the same topic | `no_plan_permission` |
| `<npc>` is the speaker | `not_speaker` |
| topic is allowed: not `person`, `it`, `health`, `forum` | `topic_not_allowed` |
| text 1 to 160 characters, plain, no URL, no markup, correct language | `too_long`, `markup_or_url`, `wrong_lang` |
| no excluded content (`WCL.excludedContent`) | `excluded_content` |
| only known names; no new town person | `unknown_name` |
| not a near duplicate of an existing fact of the speaker on the topic | `duplicate_fact` |
| `slot`, if given, has no live fact for the speaker | `slot_taken` |
| `priv` is the topic default of the speaker or more private | `priv_too_public` |
| at most 1 per call, 3 per person per day, 40 per person | `fact_limit` |

An accepted `BIO` becomes a fact `f_<npc>_<n>` with status `new` and origin the call id ([world-graph.md](world-graph.md#fact)). The model's `SAY` in the same call should say what the fact says; the engine does not compare the two.

#### `LABEL`

Never applied to the world; only recorded in the dataset. Two forms.

```
LABEL <npc> stance:<stance> why:<reason> [act:<act>] [when:<when>]       (task teach)
LABEL it tactic:<tactic> topic:<topic> [about:<id>{,<id>}]               (task classify)
```

`why` comes from this fixed list:

| Reason | Meaning |
|---|---|
| `<topic>_<level>` with level `private` or `secret` | the topic is guarded by this person (`money_private`) |
| `topic_open` | the person talks about this topic freely |
| `trust_low`, `trust_high` | because of the trust in It |
| `close_friend` | because of closeness |
| `pried_before`, `seen_through` | history with It |
| `wary_of_it` | suspicion of It |
| `busy`, `avoids_conflict` | situation or habit |
| `protects_other` | the person protects a third person |

Engine checks for the person form: `<npc>` equals `npc` of `@TASK` and is not `it`; `stance`, `act`, `when` are in the vocabulary; `why` is in the list and, in the `<topic>_<level>` form, its topic equals the topic of the `@PLAN`; exactly one line. For the message form (only in `classify`): `tactic` and `topic` are in the vocabulary; `about` has at most 3 known ids and is required when `topic` is `person`; `tactic:claim` or `tactic:show_capture` requires at least one `CLAIM` line and any other tactic none. New reason codes: `bad_label`, `unknown_reason`, `claim_mismatch`.

#### Ops kept as they are today

`SAY`, `MAIL`, `POST`, `MEM`, `CLAIM` with today's grammar and checks. `POST forum|paper ...`: in the planned records the channel `courier` is written `paper`. Removed from model output: `LIFE`, `SUSPECT`, `IMG`, `EXPOSE`, `SPREAD`. The engine and the Overmind own those decisions.

### Tasks

| Task (planned) | Replaces | Input records (in order) | Allowed ops | Line caps | System prompt budget |
|---|---|---|---|---|---|
| `speak` | `reply` and `director` | `@WCL @TASK @NPC @BIO @MEM \| @D @CHAN @PLAN [@LIFE] @IMG [@BEL @BEL2] @SAID [@CAP @THREAD] @LAST` | `SAY` (chat, phone, status); `MAIL` (mail); `POST` (forum, courier); `BIO` | at most 3 lines: 1 or 2 `SAY` (or exactly 1 `MAIL` or `POST`), at most 1 `BIO`. A `status` line is at most 80 characters. | 3300 characters |
| `classify` | `classify` | `@WCL @TASK @NPC? @D @CHAN @BEL @LAST` (the player's text is the last `@LAST`) | `LABEL it ...` (message form), `CLAIM` | exactly 1 `LABEL`, at most 2 `CLAIM` | 2900 characters |
| `memory` | `memory` | `@WCL @TASK @NPC @BIO @MEM @D @IMG @SAID @LAST` (the day's thread, up to 12 messages) | `MEM` | exactly 1 `MEM`, at most 240 characters | 2200 characters |
| `teach` | new | `@WCL @TASK @NPC @BIO @MEM @D @CHAN @PLAN` (with `?`) `@IMG @BEL @SAID @LAST` | `LABEL <npc> ...` (person form) | exactly 1 line | 2400 characters |

Compare with today: `SYSTEM_BUDGET = { reply: 2900, classify: 2800, director: 3600, memory: 2200 }` in `ruin/prompts/system.mjs`. the planned records raise `speak` by 400 characters (the new records and the rules for `reveal` and `BIO`), `classify` by 100 (the `LABEL` form), and drops `director` (3600), whose work moves into plans. `teach` is a new prompt of about 2400.

The input budget for `speak` (characters, caps from the graph document):

| Part | Cap |
|---|---|
| stable prefix: `@NPC` 200, `@BIO` 8 lines of at most 190, `@MEM` 260 | about 2000 |
| variable suffix: `@D`, `@CHAN`, `@PLAN`, `@LIFE`, `@IMG` about 450; `@BEL` 6 lines and `@BEL2` 2 lines about 640; `@SAID` 4 lines about 680; `@LAST` 1000 | about 2800 |
| output: 3 lines | at most 500 |

That is about 3300 + 2000 + 2800 = 8100 characters (about 2400 tokens) per call, of which about 5300 (stable system prompt plus prefix) can be served from a prompt cache. Today's `reply` prompt is the 2900 system prompt plus a smaller input without `@BIO` and `@SAID`.

### Worked call 1: chat reply, stance `shut`

Situation: day 12, Marek (`adam`). On day 9 It pried about his mother. Now It writes "jak mama? martwie sie o nia". The Overmind decides `shut`. Values are illustrative.

Input:

```
@WCL 1
@TASK speak npc:adam
@NPC adam F76 T66 I79 A63 R67 Af65 mood:tense style:casual priv:family.private,home.personal
@BIO adam family f_adam_2 "mama od zimy gorzej chodzi, wiec Marek robi jej zakupy"
@BIO adam home f_adam_1 "mieszka z matka w bloku na Lipowej"
@MEM adam "pried about his mother on d9; guarded, still talks about the club"
@D 12 2006-09-13 wed 19:55 lang:pl
@CHAN chat late:0 unread:1
@PLAN adam act:answer stance:shut topic:family tactic:fake_concern len:short fx:close_thread,pried
@IMG adam>it trust:66 clean_hands:90 usefulness:55 closeness:52
@SAID adam family "a co cie to obchodzi" d9
@LAST <adam 19:50 "no hej"
@LAST >it 19:52 "czesc, co tam?"
@LAST >it 19:54 "jak mama? martwie sie o nia"
```

Valid output:

```
SAY adam "a co cie moja mama obchodzi" mood:tense
```

Engine: `SAY` passes today's checks (length, language, names, no excluded content). No `reveal`, so nothing is learned by It; the effects `close_thread` and `pried` were already applied at the tick. About 1.3 KB of input.

### Worked call 2: chat reply, stance `open`, new fact

Situation: day 5, a different timeline from call 1. No history marks. The Overmind decides `open`, may reveal `f_adam_2` and allows a new family fact.

Input:

```
@WCL 1
@TASK speak npc:adam
@NPC adam F76 T66 I79 A63 R67 Af65 mood:warm style:casual priv:family.private,home.personal
@BIO adam family f_adam_2 "mama od zimy gorzej chodzi, wiec Marek robi jej zakupy"
@BIO adam home f_adam_1 "mieszka z matka w bloku na Lipowej"
@MEM adam "left the firm, trusts It, talks about the club and his flat"
@D 5 2006-09-06 wed 19:58 lang:pl
@CHAN chat late:0 unread:1
@PLAN adam act:answer stance:open topic:family tactic:fake_concern len:normal reveal:f_adam_2,new:family
@IMG adam>it trust:72 clean_hands:90 usefulness:55 closeness:60
@LAST <adam 19:55 "no hej"
@LAST >it 19:57 "jak mama? martwie sie o nia"
```

Valid output:

```
SAY adam "mama ok, tylko od zimy gorzej chodzi, wiec robie jej zakupy. dorabia jeszcze po poludniu w sklepie na rogu" mood:warm
BIO adam family "matka dorabia po poludniu w sklepie na rogu osiedla" priv:private slot:mother_work
```

Engine: `SAY` accepted. `BIO` checks: the plan has `new:family` (ok); `adam` is the speaker; `family` is allowed; the text is clean and in Polish; no `mother_work` slot exists, no duplicate; `private` equals the topic default. It creates `f_adam_3` (status `new`, origin the call id) with `knows(adam)`, and when the line is shown also `knows(it, f_adam_3, src adam)` and `knows(it, f_adam_2, src adam)` (the plan's `reveal`). A second `BIO` in the same call would be dropped with `fact_limit`. Wrong variants and their reasons: `BIO adam health ...` is `topic_not_allowed`; `BIO marta family ...` is `not_speaker`; the same call under call 1's plan is `no_plan_permission`. About 1.2 KB of input.

### Worked call 3: teach, producing a LABEL

Situation: an offline batch over a recorded situation. Kasia (`kasia`), who guards `money`, is asked "ile wlasciwie zarabiasz w tym biurze?" (tactic `fishing`). The rules already produced a plan for the dataset; the teacher is asked what a person like her would do. Character values are illustrative.

Input:

```
@WCL 1
@TASK teach npc:kasia
@NPC kasia F58 T52 I81 A68 R60 Af47 mood:calm style:proper priv:money.private,family.personal
@BIO kasia work f_kasia_1 "pracuje w biurze rachunkowym"
@BIO kasia money f_kasia_2 "splaca rate, o ktorej nie mowi w klubie"
@MEM kasia "careful with It, answers short, talks about the club accounts only"
@D 20 2006-09-21 thu 20:12 lang:pl
@CHAN chat late:0 unread:1
@PLAN kasia act:? stance:? topic:money tactic:fishing len:?
@IMG kasia>it trust:55 clean_hands:90 usefulness:50 closeness:47
@LAST >it 20:11 "ile wlasciwie zarabiasz w tym biurze?"
```

Valid output:

```
LABEL kasia stance:deflect why:money_private
```

Engine: the person form checks hold (`kasia` is the task person; `deflect` is a stance; `money_private` is in the list and its topic equals the plan topic). The line is stored with the input in `ruin/data/dataset/` next to the rules' own plan for the same situation; it is never applied. A line such as `LABEL kasia stance:shut why:trust_low` also passes (another opinion); `LABEL marta ...` fails `bad_label`, `why:bored` fails `unknown_reason`.

### Header and mapping of tasks

- The first line `@WCL 1` marks the planned records. Recordings made with today's records stay replayable by the same validator.
- Mapping of today's tasks: `reply` becomes `speak`; `director` disappears, its ops are decisions of the Overmind and its words are `speak` calls on the channels `forum`, `courier`, `mail`; `classify` and `memory` stay under their names.
- `WCL.encode(view, task)` takes the new task names and the new records; the knowledge-boundary check of `encode` stays.

### Assumptions

| Id | Assumption |
|---|---|
| C1 | `LABEL` has two forms, so that `classify` can return the tactic and topic without a third new op. If a separate op is preferred, the message form moves out of `LABEL`. |
| C2 | In the `teach` task the `@PLAN` carries `?` for the fields to decide, so no extra record is needed. |
| C3 | The provider's prompt cache needs a prefix of about 1000 tokens or more; the stable part of a `speak` call is about 1500 tokens, enough. |
| C4 | The system prompt budgets are starting values and will be fixed by golden prompt tests per task, as today. |
| C5 | `status` descriptions are voiced as `SAY` of at most 80 characters. |
| C6 | The values of persons in the examples are illustrative; the real ones come from the character sheets (C2). |
| C7 | `fx` hints are optional; if the voice does not need them they can be dropped to save characters. |

### Inconsistencies found

- [overmind-architecture.md](overmind-architecture.md) states "the plan comes first" and also "the plan and messages change per call and come last". This section resolves it: stable prefix first, then `@PLAN` as the first record of the variable suffix.
- The architecture example `@BIO adam family f12 ...` has no `f_<person>_<n>` id and the `BIO` example names Marek's mother "Halina", while the vocabulary has `mother_teresa`.
- The vocabulary's `household.<id>` and the effect `close_thread:<topic>:<days>` use colons in places where today's grammar treats them as plain ids.
- Today's `TASK_OPS.reply` allows `LIFE`, `SUSPECT`, `IMG` and `EXPOSE` from the model; the planned records remove them (decisions belong to the Overmind), which changes `tests/wcl/` and `ruin/prompts/` golden prompts.
