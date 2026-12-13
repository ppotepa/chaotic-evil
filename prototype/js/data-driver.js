'use strict';
/* Data of the offline driver (docs/consequences.md "What the driver maps", docs/world-model.md). Pure data, no DOM, no state.
 * The driver (offline.js) and the pipeline (pipeline.js) read these tables; a model never sees them.
 * Globals used by the readers: STORY, NAME_FORMS, LADDER_*, CATALOG_DATA, WORLD. */
const DRIVER={
  // Story episode key -> the claim that a `doubt` choice makes. subject = who it is about, pred = a catalog predicate,
  // to = who It tells (the Overmind link target when there is one, else the focus person or a neighbour of the subject).
  // last and after are null: the closing episodes carry no claim. A `context` choice makes none and defends the subject instead.
  claims:{
    files:{subject:'adam',pred:'took_files',to:'tomek'},
    deposit:{subject:'kasia',pred:'slow_to_repay',to:'marta'},
    drive:{subject:'robert',pred:'keeps_others_things',to:'piotr'},
    photo:{subject:'ania',pred:'evasive',to:'jacek'},
    handover:{subject:'adam',pred:'was_let_go',to:'tomek'},
    rumour:{subject:'jacek',pred:'gossip',to:'robert'},
    receipt:{subject:'kasia',pred:'shady',to:'marta'},
    ownership:{subject:'piotr',pred:'keeps_others_things',to:'robert'},
    meeting:{subject:'marta',pred:'two_faced',to:'ewa'},
    hall:{subject:'ewa',pred:'evasive',to:'marta'},
    copies:{subject:'adam',pred:'liar',to:'tomek'},
    last:null,
    after:null
  },
  // A mail to an institution is heard by its side character (docs/town.md); marta and ewa are the club and the hall.
  orgListener:{firm:'hr_bielak',police:'constable_nowak',club:'marta',hall:'ewa'},
  // Free text -> predicate. Applied to the folded text (lowercase, no diacritics), first match wins, heavier and more specific first.
  // Only catalog predicates; the excluded categories (rumour-catalog.md#excluded) are refused before this table is read.
  words:[
    ['lustration_name',/\b(?:lustracj\w*|lustration)\b/],
    ['sold_the_firm',/(?:sprzedal\w* (?:firme|tajemnic\w*|dane|projekt\w*)|sold (?:out )?(?:the )?(?:firm|company)|sold (?:company|firm) secrets)/],
    ['took_club_money',/(?:pieniadze klubu|kase klubu|klubowa kase|klubowe pieniadze|club money)/],
    ['fired.for_cause',/(?:wywalon\w*|zwolnion\w* dyscyplinarnie|fired for cause|fired for)/],
    ['took_files',/(?:(?:zabral\w*|wzial\w*|ukradl\w*|wyniosl\w*) (?:\w+ )?(?:plik\w*|notatk\w*)|(?:plik\w*|notatk\w*) (?:z firmy )?(?:zabral\w*|wzial\w*)|took (?:the |some |all )?(?:company )?(?:files|notes)|(?:files|notes) (?:he|she) took)/],
    ['con_artist',/(?:naciagacz\w*|con artist|conman)/],
    ['swindler',/(?:oszust\w*|oszukal\w*|swindl\w*|scam\w*|cheated (?:the )?(?:club|me|us))/],
    ['fence',/(?:paser\w*|sprzedaje kradzion\w*|sells stolen)/],
    ['thief',/(?:zlodziej\w*|ukradl\w*|kradnie|stole\b|stolen|\bthief\b|steals)/],
    ['keeps_others_things',/(?:zatrzymal\w* (?:cudze|moj\w*|nasz\w*)|cudze rzeczy|nie oddaje (?:dysku|sprzetu|rzeczy)|keeps (?:other|someone)\w*(?: people.s)? (?:things|stuff)|keeps what isn.t his)/],
    ['borrowed_and_kept',/(?:pozyczyl\w* i nie|borrowed and (?:never|kept))/],
    ['shady',/(?:szemran\w*|lewy (?:kwit|przelew)|podejrzan\w* (?:kwit|przelew|rozliczen\w*)|shady|dodgy)/],
    ['slow_to_repay',/(?:nie oddaje|nie oddal\w*|nie zwrocil\w*|dlugo nie odda\w*|slow to repay|still owes|doesn.t pay back)/],
    ['stingy',/(?:skapy|skapiec|skapi\b|stingy)/],
    ['informer',/(?:donosiciel\w*|konfident\w*|informer|snitch)/],
    ['tells_the_boss',/(?:donosi szefowi|tells the boss|ran to the boss)/],
    ['sold_the_club',/(?:sprzedal\w* klub|sold the club)/],
    ['beat_someone_up',/(?:pobil\w*|bije|beat (?:him|her|someone) up)/],
    ['threatened_someone',/(?:grozil\w*|threatened)/],
    ['aggressive',/(?:agresywn\w*|aggressive)/],
    ['short_tempered',/(?:wybuchow\w*|short.tempered|hot.headed)/],
    ['breaks_up_couples',/(?:rozbija zwiazki|breaks up couples)/],
    ['cheats',/(?:zdradza|zdradzal\w*|cheats on|cheating on)/],
    ['after_the_money',/(?:leci na kase|after the money|gold digger)/],
    ['flirts',/(?:flirtuje|flirts)/],
    ['gambles_away_money',/(?:przepuszcza (?:pieniadze|kase)|hazard\w*|gambles)/],
    ['smokes_weed',/(?:pali trawke|smokes weed)/],
    ['drunkard',/(?:pijak\w*|drunkard)/],
    ['drinks',/(?:\bpije\b|\bdrinks\b)/],
    ['likes_a_drink',/(?:lubi wypic|likes a drink)/],
    ['was_let_go',/(?:zwolnion\w*|wylali|let go|laid off)/],
    ['looking_for_work',/(?:szuka pracy|looking for (?:a )?(?:job|work))/],
    ['useless_ruins_things',/(?:wszystko psuje|ruins things|breaks everything)/],
    ['bad_at_his_trade',/(?:nie umie (?:pracowac|sie za to)|kiepski (?:fachowiec|technik)|bad at (?:his|her) (?:job|trade)|incompetent)/],
    ['idiot',/(?:\bidiot\w*|glup\w*|kretyn\w*|\bdumb\b|\bstupid\b)/],
    ['slow_on_the_uptake',/(?:wolno kojarz\w*|nie kuma|slow on the uptake)/],
    ['liar',/(?:klamie|klamal\w*|klamca\w*|oklamal\w*|\bliar\b|\blies\b|\blied\b)/],
    ['two_faced',/(?:dwulicow\w*|two.faced|behind (?:your|my|our) back)/],
    ['flatterer',/(?:podlizuje|pochlebc\w*|flatter\w*)/],
    ['arrogant',/(?:arogan\w*|zarozumial\w*|arrogant)/],
    ['gossip',/(?:plotkuje|plotkarz\w*|plotkar\w*|\bgossip\w*)/],
    ['evasive',/(?:\bunika\b|wykreca|wymigu\w*|\bevasive\b|\bdodges\b|avoids (?:answering|the question))/]
  ],
  // Second person: "you ..." spoken to someone is a claim about the person addressed.
  secondPerson:/\b(?:ty|ciebie|cie|tobie|toba|twoj\w*|you|your|youre)\b/,

  // What a domain reaching a stage looks like on screen. kind -> an authored LADDER_* list; who = who speaks or writes.
  // These are the old ladder's stages mapped onto the domains (docs/consequences.md). A reversal and a departure have their own rows below.
  // 'knower' = the strongest holder of the belief that carried the move (never the subject), 'knower2' = the second, 'place' = a holder from
  // LADDER_PLACE, 'subject' = the person themselves, 'org' = the subject's institution (LADDER_ORG), 'street' = an anonymous letter.
  trace:[
    {domain:'friends',stage:1,kind:'whisper',via:'say',who:'knower'},
    {domain:'friends',stage:2,kind:'gossip',via:'say',who:'knower2'},
    {domain:'club',stage:1,kind:'talked',via:'say',who:'place',ego:'CHAIN REACTION!'},
    {domain:'home',stage:1,kind:'rift',via:'say',who:'subject'},
    {domain:'home',stage:2,kind:'confront',via:'say',who:'subject'},
    {domain:'institutions',stage:1,kind:'doubted',via:'mail',who:'org'},
    {domain:'work',stage:3,kind:'cutoff',via:'say',who:'knower',cut:true},
    {domain:'friends',stage:3,kind:'cutoff',via:'say',who:'knower',cut:true},
    {domain:'institutions',stage:3,kind:'cornered',via:'mail',who:'org'},
    {domain:'street',stage:2,kind:'forum+paper',via:'post'},
    {domain:'street',stage:3,kind:'street',via:'mail',who:'street'}
  ],
  // Day-by-day limits of the director so a model call and the offline driver stay inside the same budget (WORLD.TH has the hard limits).
  budget:{say:6,post:2,mail:2}
};
