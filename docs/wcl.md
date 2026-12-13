# WCL: Wierzbin Context Language

**Status:** specification v0. Not implemented. The parser, encoder and validator will live in a shared script used by the browser, the local server and the tests (see [llm-roadmap.md](llm-roadmap.md), step T3).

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
| `MEM` | `MEM <npc> "<capsule>"` | At most 240 characters. Replaces the capsule. Only for the addressed NPC or in a `memory` task. |
| `POST` | `POST forum\|paper "<title>" "<body>"` | At most two per day. Must reference an open thread. Title at most 80, body at most 280. States nothing as proven. |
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
