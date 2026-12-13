# Wierzbin

**Status:** setting definition. The prototype uses the name in the portal banner and in the authored content. The side characters and districts are proposals.

The whole game happens in one fictional Polish town of about 8,000 people, autumn 2006. The player never sees a map. The town feels like a whole world because everything in it is connected to everything else: a remark in a shop reaches the forum, the forum reaches the hall office, the hall office reaches a mother. Overmind drives this, see [overmind-llm.md](overmind-llm.md).

## Circles

Information travels outward through circles. A rumour that stays in the first circle is gossip, one that reaches the institutions has consequences.

1. **Group:** the nine buddies in the messenger.
2. **Home:** family and partners of the nine.
3. **Places:** Pixel Club (room 2 in the community hall), the hall, the former firm, the school.
4. **Institutions:** HR of Net-SERWIS, hall office, club board, the local constable (fictional).
5. **Street:** shop, bus stop, parish, market square. Nameless people, seen only as traces.
6. **Beyond town:** things that pretend to be the outside world, such as a national forum where "someone from our town" posted. Real distance exists only as leaving.

## Places

| Place | Role |
|---|---|
| Market Square (Rynek) | shops, notice board, the Courier's kiosk |
| Lipowa Street | housing estate, neighbours, the bus stop |
| Community hall (Dom Kultury) | hall office, room 2 where Pixel Club meets |
| Net-SERWIS | the firm Mark left, source of the files storyline |
| Elektrobud | local employer, a typical destination for job applications |
| Parish | notices, older generation, source of lustration-era memory |
| School | Ania's former school, photographs, fair |

Real brands appear only as generic references (an auction site, a gadget shop). Any use of a named brand needs the clearance listed in `PROJECT.md`.

## Media

| Medium | Appearance in game |
|---|---|
| **Pixel forum** | threads by the moderator, a post by anyone, many anonymous nicknames |
| **Wierzbin Courier** (*Kurier Wierzbiński*) | weekly local paper, short notes, mentions the matter without stating it as proven |
| **Parish bulletin** | announcements and "what people say" in a polite register |
| **Notice board and shop** | handwritten notes, surfaced as in-game mail |

## Side characters (proposed pool)

A fixed pool of about ten. The model may use them but may not invent more. Each has an id, a role and a link into the graph.

| id | Role | Linked to |
|---|---|---|
| `neighbour_halina` | neighbour on Lipowa, hears everything | adam, ania |
| `boss_elektrobud` | owner of Elektrobud | adam (job search) |
| `priest_henryk` | parish priest | ewa, older generation |
| `shop_irena` | shopkeeper | street circle, kasia |
| `constable_nowak` | local constable | police, institutions |
| `editor_wojcik` | editor of the Courier | institutions, jacek |
| `mother_teresa` | Mark's mother | adam |
| `father_stefan` | Eve's father | ewa, lustration storyline |
| `hr_bielak` | HR clerk at Net-SERWIS | adam, tomek |
| `nick_bartek_w` | anonymous forum user | jacek, robert |

## Later: districts and the outside world

If the town is divided into districts (centre, estate, works), each district becomes a sub-graph with weaker links between them. A rumour that crosses districts is slower but harder to trace. Real outside places (Wrocław, Ireland, the UK) exist only as destinations of departure and as senders of a postcard or a message from someone who left. Not part of the first test-driven milestones.
