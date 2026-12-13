# WCL: Wierzbin Context Language

**Status:** specification v0, implemented in `prototype/js/wcl.js` (see [Reference implementation](#reference-implementation)). The script is shared by the browser, the local server and the tests ([llm-roadmap.md](llm-roadmap.md), step T3).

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
| `@LAST` | the last messages with It, oldest first, speaker marked `<` (NPC) or `>` (It) | `@LAST <adam 19:37 "have you heard anything about me?"` |
| `@TOWN` | director only: calendar, open threads, domains above stage 1 | `@TOWN d34 events:meeting_d56 threads:3` |

Order and presence are fixed per task. A task includes only the records the NPC (or the director) is allowed to see.

## Output operations (model to engine)

Every operation is proposed. The engine executes it only if every rule in the *Validation* column holds.

| Op | Form | Validation |
|---|---|---|
| `SAY` | `SAY <npc> "<text>" [mood:<m>]` | `npc` is the addressed NPC (`reply`) or an NPC allowed to write to It (`director`). Text 1..220 characters, plain text, no markup, no URLs, correct language. May mention only persons and places from the supplied context. Contains no excluded terms. |
| `CLAIM` | `CLAIM <from>><to> <subject> <predicate> [ev:<cap>] [frame:"<text>"]` | `predicate` is in the [catalog](rumour-catalog.md). `from` knows the claim or is `it`. `ev` exists and its subject matches. Otherwise `NONE` is returned. |
| `SPREAD` | `SPREAD <subject> <predicate> <a>><b>` | `a` holds this belief with confidence 30 or more. `a` and `b` are adjacent in the town graph. At most one hop per belief per day. The engine applies mutation on arrival ([rumour-catalog.md](rumour-catalog.md#mutation)). |
| `LIFE` | `LIFE <npc> <domain>:<stage> why:<predicate>` | The change is exactly +1 on that domain. The predicate's weight allows that stage. At most two changes per NPC per day, none after a stage the NPC has reversed. Never beyond the final stage of a domain, which ends in leaving town. |
| `SUSPECT` | `SUSPECT <npc> it <delta>` | `delta` -1..+2. The NPC has Awareness 60 or more, or a detection event occurred. At most one per NPC per day. |
| `IMG` | `IMG <npc>>it <dim> <delta>` | Dimension is one of the four. `abs(delta)` at most 10 per day per dimension. |
| `EXPOSE` | `EXPOSE <npc> <cap> original:<owner>` | The NPC owns or can reach the original, or compared two captures with mismatched dates. Marks the capture as manipulated for that NPC and propagates a `SUSPECT`. |
| `MEM` | `MEM <npc> "<capsule>"` | At most 240 characters, plain text, no excluded content (no language or name check: capsules are engine notes, the example below is English in a Polish game). Replaces the capsule. Only for the addressed NPC or in a `memory` task. |
| `POST` | `POST forum\|paper "<title>" "<body>" re:<subject>:<predicate>` | At most two per day. `re:` names the open thread it refers to (rejected if no such thread is open). Title at most 80, body at most 280. States nothing as proven. |
| `MAIL` | `MAIL <org\|street\|npc> "<subject>" "<body>"` | Sender is an institution of the subject, a side character, or an NPC allowed to write. At most two per day. |
| `NONE` | `NONE` | Valid answer of `classify`: the text contains no catalog claim. |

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

`prototype/js/wcl.js`: UMD classic script (`module.exports` under Node, `window.WCL` in a page), no DOM, no dependencies. Tests: `tests/wcl/` (`node --test "tests/wcl/*.test.cjs"`).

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
