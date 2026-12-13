# The town map

**Status:** design. The map is a module of the lab (`map.js`), generated from the seed; the cast gets fixed anchors. Ids follow [world-vocabulary.md](world-vocabulary.md). The setting itself is in [town.md](town.md).

## The principle

The town is the source; the contact list is its reflection. Wierzbin is a simulation the player never sees. The messenger shows only the people in It's contacts, and what it shows about them (status, status text, profile) is computed from where they are and what happens to them in the town. Nothing in the contact list is authored separately from the town: a man on the night shift at the plant is offline in the morning because he is asleep in his flat, and writes "znowu nocka" because the roster says so.

Two consequences follow. First, the player can learn about the town only by reading the reflection ([profiles-and-status.md](profiles-and-status.md)) or by using people who stand inside the town ([stalking.md](stalking.md)). Second, a later town view (a street map, a "who is near" panel) is only another window onto the same state, with no new rules (see the last section).

## Districts

| Id | Character | Typical buildings |
|---|---|---|
| `centrum` | the market square and the streets around it | kamienice (old tenement houses), shops, offices, the hall, the church, the bank |
| `osiedle` | the housing estate | blocks of flats with 2-4 staircases, kiosks, a school, bus stops, a pharmacy |
| `lipowa` | ul. Lipowa and its side streets | houses and small blocks, a small shop, a bus stop, gardens |
| `przemyslowa` | works and warehouses | the plant, workshops, garages, warehouses, a canteen bar |

Districts are sub-graphs of the town: people of one district meet more often, and a rumour that crosses a district is slower (as in [town.md](town.md), "Later: districts").

## Streets

About twelve, each in one district. Street names are plain nouns, never the names of real people: Lipowa, Kwiatowa, Szkolna, Kolejowa, Polna, Ogrodowa, Krotka, Dluga, Mlynska, Fabryczna, Parkowa, Rynek. A street id is its lowercase name; `lipowa` is both the street and the district's main street (a place id and a street id may coincide, see the vocabulary: an id is unique within its type).

| Street | District |
|---|---|
| Rynek, Dluga, Krotka | `centrum` |
| Szkolna, Kwiatowa, Parkowa, Ogrodowa | `osiedle` |
| Lipowa, Polna, Mlynska | `lipowa` |
| Fabryczna, Kolejowa | `przemyslowa` |

## Buildings, units and addresses

- **Building:** `{id: 'b_<street>_<no>', street, no, kind, district, staircases, floors}`. Kinds: `blok` (staircases 2-4), `kamienica`, `dom`, `lokal` (a shop or office premises), `zaklad` (a works), `instytucja` (hall, school, church, post). Everything except a blok has one staircase.
- **Unit** (a flat or premises): `{id: 'u_<building>_<staircase>_<flat>', building, staircase, floor, flat}`.
- **Address string:** PL `ul. Lipowa 12/4`; EN `12/4 Lipowa St`. The address is town data; whether anyone says it in the messenger is a content matter (a person may name the street, not the flat, unless close).

Neighbours are people who share a staircase of a blok, or live in the same or an adjacent house on a street. This is the relation that gives access to a target ([stalking.md](stalking.md)).

## Places

About 100 places: `{id: 'pl_<n>' or a fixed anchor id, name PL/EN, kind, building, hours: [openMin, closeMin], days: 'mon-fri'|'mon-sat'|'all', jobs: [{role, shift: day|evening|night|office, count}]}`. Hours are minutes from midnight. Shifts: `day` (06:00-14:00 or 08:00-16:00), `evening` (14:00-22:00), `night` (22:00-06:00), `office` (08:00-16:00).

| Kind | Count | Typical hours | Days | Typical jobs |
|---|---|---|---|---|
| shop | 20 | 07:00-20:00 | mon-sat | seller (day, evening), manager (day) |
| workshop | 9 | 07:00-16:00 | mon-fri | mechanic, fitter, welder (day) |
| office | 10 | 08:00-16:00 | mon-fri | clerk, administrator, technician (office) |
| school | 3 | 07:30-16:00 | mon-fri | teacher, caretaker (office, day) |
| clinic | 2 | 07:00-18:00 | mon-fri | nurse, receptionist (day) |
| plant | 1 | 00:00-24:00 | all | operator, loader, guard (day, evening, night) |
| bar | 7 | 11:00-23:00 | all | barmaid, cook (day, evening) |
| church | 2 | 06:00-19:00 | all | priest, sacristan (day) |
| club | 2 | 15:00-22:00 | all | organiser (evening) |
| hall | 2 | 09:00-21:00 | mon-sat | coordinator, caretaker (day, evening) |
| post | 2 | 08:00-17:00 | mon-fri | postal clerk, courier (day) |
| bus_stop | 12 | 00:00-24:00 | all | none |
| park | 3 | 00:00-24:00 | all | none |
| market | 2 | 06:00-14:00 | mon-sat | stallholder (day) |
| bank | 3 | 09:00-16:00 | mon-fri | teller, advisor (office) |
| library | 1 | 10:00-18:00 | mon-fri | librarian (day) |
| pharmacy | 2 | 08:00-19:00 | mon-sat | pharmacist (day, evening) |
| hairdresser | 3 | 09:00-18:00 | mon-sat | hairdresser (day) |
| garage | 4 | 07:00-17:00 | mon-sat | mechanic (day) |
| bakery | 3 | 05:00-17:00 | mon-sat | baker (night, day), seller (day) |
| kiosk | 7 | 06:00-19:00 | all | seller (day, evening) |

The police post (`police`) has kind `office` with hours 00:00-24:00 on `all` days and one constable; the courier's paper office (`courier`) is an `office` with `office` shift.

## Fixed anchors

These ids exist in every generated town; the generator places them but never drops or renames them. The vocabulary's place list (`home`, `rynek`, `lipowa`, ... `outside`) stays as it is.

| Id | Kind | District | Role in the story |
|---|---|---|---|
| `rynek` | market | `centrum` | the market square, notice board, the Courier's kiosk |
| `lipowa` | street | `lipowa` | the street where Marek lives; neighbours |
| `dom_kultury` | hall | `centrum` | the community hall, hall office, ewa and marta |
| `net_serwis` | office (IT) | `centrum` | the firm Marek left; robert, hr_bielak |
| `elektrobud` | shop | `przemyslowa` | local employer, boss_elektrobud |
| `piksel` | club room | `centrum` | room 2 in the hall, the club meets here |
| `shop` | shop | `lipowa` | Irena's shop, the street circle's hub |
| `church` | church | `centrum` | priest_henryk |
| `school` | school | `osiedle` | Ania's former school, marta's day job |
| `plant` | plant | `przemyslowa` | the works; tomek, jacek (night shift) |
| `courier` | office | `centrum` | the local paper, editor_wojcik |
| `police` | office | `centrum` | the constable's post, constable_nowak |

## Residents and neighbours

Every cast person and about 300 background residents: `{id, name, age, home: unitId, job: {place, role, shift} | null, haunts: [placeId x2-4]}`. A null job means unemployed, retired or a student. Background residents are nameless in play (shop faces, voices at a bus stop, neighbours on a staircase) and appear as people only through an informant's report or a forum post; minors exist only as background and are never a target.

## The test-cast anchors

The generator is free everywhere except these, which are fixed so tests and authored scenes hold.

| Person | Home | Work or day | Haunts |
|---|---|---|---|
| `adam` (Marek) | small blok on Lipowa, shared unit with `mother_teresa` | none (lost his job at `net_serwis`) | `lipowa`, `shop`, `piksel` |
| `mother_teresa` | same unit as adam | retired | `church`, `shop` |
| `neighbour_halina` | same staircase as adam | unemployed, home all day | `shop`, `church` |
| `ania` | Lipowa | student, evenings at the club | `piksel`, `lipowa` |
| `tomek` | `osiedle` | `plant`, shifts (former coworker of the old firm) | `bar`, `plant` |
| `kasia` | `centrum` | `bank` (office); keeps the club's accounts | `piksel`, `bank` |
| `marta` | `osiedle` | `school` (office) and organiser at `dom_kultury` | `dom_kultury`, `piksel` |
| `robert` | `centrum` | `net_serwis` (repairs; technical admin of the forum) | `net_serwis`, `piksel` |
| `piotr` | `osiedle` | garage or workshop (day) | `garage`, `bar` |
| `ewa` | `centrum` | `dom_kultury` (coordinator); father `father_stefan` retired at home | `dom_kultury`, `church` |
| `jacek` | `przemyslowa` | `plant`, night shift; forum moderator | `plant`, home |
| side pool | `shop_irena` runs `shop`; `boss_elektrobud` runs `elektrobud`; `priest_henryk` at `church`; `constable_nowak` at `police`; `editor_wojcik` at `courier`; `hr_bielak` in the `net_serwis` office | | |

The persons' addresses are generated, except for what is fixed in the table.

## The generator and its determinism

`generateTown(seed)` builds, in order: districts, streets, buildings, units, places (with the anchors forced), residents (cast first, then background), job assignments, haunts. Every random draw comes from `mulberry32(seed|<step>|<ids>)`, so the same seed gives the same town, byte for byte. A cast from [cast-generator.md](cast-generator.md) is placed by the same rules: a person who needs a job is given a place whose jobs have room; a person who needs a neighbour is given a unit on the same staircase.

Constraints that tests check: every anchor exists; every resident has a home unit; every job refers to a place with free `count`; the test-cast table holds; no street name is a person's name; the same seed gives the same town.

## Day plans and presence

`dayPlan(town, personId, day)` returns slots `[{from, to, place, activity, atComputer}]` with minutes 0..1440. It is deterministic (seed, day, id), differs between weekdays and weekends, follows shifts, and keeps the unemployed at home most of the day. Presence then follows from the slot:

| Slot | Presence shown |
|---|---|
| home, at the computer | online |
| home, not at the computer (dinner, phone, the family) | away |
| work at a computer job (`office`, `net_serwis`) | away |
| work elsewhere (plant, shop, school, garage) | offline |
| haunt (bar, club, church, park) | offline |
| commute | offline |
| sleep | offline |

`invisible` does not come from the map; it comes from suspicion of It ([messenger-presence.md](messenger-presence.md)). The status text and `lastSeen` are derived from the same slots and the day's events ([profiles-and-status.md](profiles-and-status.md)). A shift worker's pattern is the most readable trace of a routine, which is why `presence` is a stalking source.

## A town view is just another window

The map holds no rule that the messenger needs and the messenger does not own. A later "town view" (a street map showing where known people are, or the Courier's notices by street) reads the same `town`, `dayPlan` and `profileOf` outputs and shows more or less of them depending on the era and on what the player may know. It adds no state. In a later era the same state can feed a `wall` or a map of who is near, with the same boundary: the player sees what the contact list reflects, never the whole town, and no feature follows a person outside the town's ordinary life.
