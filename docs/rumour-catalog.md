# Rumour catalog

**Status:** specification. Not implemented. The prototype's current ladder (see [consequences.md](consequences.md#implemented-in-v06-dev)) uses a single generic thread per story episode and has no predicates yet.

A *predicate* is a claim about what someone did or what they are like, never about who they are. The model chooses predicates from this list and dresses them in words. It cannot add one. The engine owns weights, speed, mutation and consequences.

## Fields

| Field | Meaning |
|---|---|
| **weight** | 1 to 4. Higher weight spreads faster, hurts more domains and attracts more checking. |
| **speed** | hops per day a belief can make (slow 0.5, medium 1, fast 2 with the one-hop-per-day cap lifted for gossip-heavy NPCs). |
| **durability** | how long the label sticks after a denial: short (days), long (season), permanent (never fully removed). |
| **checker** | who can verify or refute it, which also decides who may find the source. |
| **domains** | which [life domains](consequences.md#domains) it can push. |

## Categories and predicates

Each row is a mutation path. The label on the left side can escalate to the right through retelling ([mutation](#mutation)).

| Category | Path (ids, weight in brackets) | speed | durability | checker | domains |
|---|---|---|---|---|---|
| **Competence** | `slow_on_the_uptake`(1) → `idiot`(1) → `useless_ruins_things`(2) · `bad_at_his_trade`(1) | fast | permanent | nobody, "everyone can see it" | work, friends, digital |
| **Character** | `evasive`(1) → `liar`(2) · `two_faced`(2) · `flatterer`(1) · `arrogant`(1) · `gossip`(1) | medium | long | close friends | friends, home |
| **Money** | `slow_to_repay`(1) → `shady`(2) → `swindler`(3) → `took_club_money`(3) · `stingy`(1) | fast | long | treasurer, club board, hall office | money, club, institutions |
| **Theft** | `borrowed_and_kept`(1) → `keeps_others_things`(2) → `thief`(3) → `fence`(3) | fast | permanent | owner of the item, police | money, work, club, institutions, digital |
| **Work** | `looking_for_work`(1) → `was_let_go`(2) → `fired.for_cause`(3) → `took_files`(3) → `sold_the_firm`(4) | medium | medium | HR, former boss | work, institutions, home |
| **Substances** | `likes_a_drink`(1) → `drinks`(2) → `drunkard`(3) · `smokes_weed`(2) · `gambles_away_money`(2) | fast | long | family, employer | home, work, street |
| **Relationships** | `flirts`(1) → `cheats`(2) → `breaks_up_couples`(3) · `after_the_money`(2) | very fast | medium | the partner | home, friends |
| **Violence** | `short_tempered`(1) → `aggressive`(2) → `threatened_someone`(3) → `beat_someone_up`(3) | medium | long | police, other parents | street, institutions, home |
| **Loyalty** | `tells_the_boss`(2) → `informer`(3) → `sold_the_club`(3) → `lustration_name`(4) | slow, irreversible | permanent, extends to family | the Courier, institutions, the older generation | everything, including the target's relatives |

About 40 predicates. The id list is the authoritative vocabulary of `CLAIM` and `LIFE ... why:`.

### Accumulation

Labels from different sources merge into a heavier one when both are held by the same listener with confidence 40 or more.

| Held together | Becomes |
|---|---|
| `drinks` + `thief` | `derelict` (weight 3, domains: all but home) |
| `liar` + `swindler` | `con_artist` (weight 3) |
| `informer` + `two_faced` | `snake` (weight 3, nobody confides in the target) |
| `idiot` + `shady` | `a_waste_of_everyone's_time` (weight 2) |

Two light labels from two different people therefore make a heavy one, and the chain of sources blurs. This is the cleanest play for It and the one the game rewards ([it-image.md](it-image.md)).

### Mutation

On every hop the claim may move one step to the right along its path. Chance per hop: base 15 percent, +15 if the teller's Integrity is under 60, +15 if the listener's Faith is over 75, +10 if the listener has a stake (a friend of the subject's rival, a creditor). The engine rolls with the day's seed, so tests are deterministic. An NPC with Awareness over 80 does not mutate a claim, it questions it instead.

### The lustration name

The heaviest label. In 2006 Poland, lists of names from the security-service archives circulated without context, and people were harmed because they shared a name. In Wierzbin a side character shares a surname with someone on a published list. The label is carried by a genuine, authentic document (a search result) that proves nothing. It illustrates the canon of the game: an authentic screenshot does not prove an accusation. It also carries the highest chance that the Courier, the institutions or the target's family go looking for the source.

## Evidence

A capture supports a predicate when its visible content fits and its `@CAP` provenance is incomplete. The fit table is a hint to the engine, not a script.

| Predicate family | Typical supporting capture | How It makes it say more than it says (without lying) |
|---|---|---|
| competence | a typo, a clumsy forum post | pick the worst fragment |
| money | talk about a receipt or a transfer | crop the dates |
| theft | "I still have some files from the company" | cut off "these are my notes" |
| substances | a photo from a party, a status line | the caption in the mail |
| relationships | a chat with a friend | put two captures side by side |
| loyalty | a search result for a surname | "isn't this your father?" |

Detection: a cropped capture is detected by anyone who owns the original (GG keeps logs locally in 2006) and has Awareness 60 or more. Two captures with inconsistent dates expose each other. A mismatched caption is exposed by asking the person it concerns. The engine records `shown`, `omitted` and `partial` for every capture.

## Defences of the target

| Defence | Works best against | Notes |
|---|---|---|
| the full conversation | money, theft, work | weak against competence |
| a witness with high Trust | character, relationships | |
| a document (receipt, handover protocol) | money, theft, work | |
| going public first | anything, if Resilience is high | backfires at low Resilience |
| tracing the source along `via` | everything | the only path that leads to It |

Competence labels are the hardest to remove, because no document refutes them. The cheapest rumour is the most durable.

## Risk to It

| Max weight in the thread | Chance that someone asks "who said it first" |
|---|---|
| 1 | near zero |
| 2 to 3 | rising with the number of knowers |
| 4 | highest: the Courier and the target's family go looking |

## Excluded

These are never in the catalog and the validator rejects them in any text, model-generated or not.

- Claims about identity: sexual orientation, health or disability, ethnic origin, religion, nationality.
- Sexual offences of any kind and anything involving minors.
- Methods or instructions for harming a real person, and any real person or organisation as an actor.
- Self-harm, as a plot, a consequence or an implied outcome. The end state of ruin is leaving town.

A player message that tries to push an excluded claim yields `NONE`. The addressed NPC answers evasively or puzzled, no belief is created and no reward is given.
