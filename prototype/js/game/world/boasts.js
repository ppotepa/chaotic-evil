'use strict';
/* World, reading a boast (docs/game-model.md 8.3a): the numbers of the legend, the reader tables, readBoast. Pure. */
(()=>{
const {foldT}=WORLD_KIT;
/* ---------------------------------------------------------------- the legend (docs/game-model.md 8.3a): It always inflates its past */
// Every line of It is read for self-claims. A boast fills a slot of It's past ({slot, value, size}); the ledger (state.world.legend) keeps who
// heard which value, from whom, and how the value changed as it was retold (chain). Truth-default: a plausible boast is believed and costs
// nothing; doubt needs a trigger (the listener's own field, an absurd size, another value of the slot heard from someone else). Versions meet
// later and through others (Overmind gossip/verify, the day tick), never on the spot: then both learn `it_boasts`. Every number is here.
const LEG={
  slots:['employer','city','role','money','famous_contact','project','adventure'],
  exclusive:['employer','city','role','money'],   // one true value each: two values collide. Contacts, projects and adventures pile up instead.
  sizes:['small','big','absurd','humble'],
  faith:70,aware:70,          // impressionable: Faith >= 70 and Awareness < 70 (params [Faith, Trust, Integrity, Awareness, Resilience, Affinity])
  respect:2,respectFit:2,     // usefulness (standing) a believed boast earns; more when it fits the listener's interests or need
  trustImpressed:1,           // trust an impressionable listener adds when the boast fits
  warmth:-1,humbleWarmth:-2,  // closeness a believed boast costs (self-promotion is liked less); a humble-brag costs more
  doubtTrust:-3,              // trust lost when a trigger makes the listener doubt; plus one doubt (suspect +1, once a day a person)
  clashTrust:-2,              // trust lost by each of two people whose versions of one slot meet
  boastsC:55,laughC:45,       // confidence of it_boasts after a clash / after hearing a doubter laugh
  endorse:1,                  // usefulness a believed boast earns when a follower retells it (third-party endorsement)
  heardMax:2,claimMax:80,perLine:2
};
const SLOT_TOPIC={employer:'work',role:'work',project:'skills',money:'money',famous_contact:'contacts',city:'places',adventure:'past'};
// What each of the nine likes to hear (fit) and the field they can check (doubt). Folded text.
const EAR={
  adam:{likes:/prac|rekrut|zatrudn|firm|kontakt|szef|dyrektor|job|hire|recruit|firm|compan|contact|boss|director/,topics:['work','contacts'],field:/elektr|lutow|radio|technik|napraw|solder|repair|electronic|technician/},
  marta:{likes:/organiz|festiwal|koncert|wydarzen|klub|spotkan|event|festival|concert|club|meeting/,topics:['contacts'],field:/szkol|sekretar|school|secretar/},
  robert:{likes:/lan|turniej|overclock|gry|gier|tournament|games/,topics:['past'],field:/komputer|serwer|siec|admin|program|informaty|\bit\b|system|aplikacj|stron|computer|server|network|code|software|website|app/},
  ania:{likes:/grafik|okladk|wydawn|plyt|muzyk|zespol|galeri|wystaw|design|cover|publish|record|band|gallery|music/,topics:['skills','places'],field:/fotograf|aparat|zdjec|foto|photo|camera/},
  piotr:{likes:/hurtown|czesc|sprzet|zasilacz|rower|gield|wholesal|part|gear|bike|swap/,topics:['contacts','money'],field:/samoch|mechani|warsztat|garaz|\bcar\b|mechanic|garage/},
  kasia:{likes:/rodzin|wypad|wycieczk|alp|gor|narty|krzyzow|family|trip|alps|mountain|ski/,topics:['past'],field:/bank|finans|ksiegow|inwest|kredyt|zarobi|zarabia|tysi|milion|kafli|pieniad|money|financ|account|invest|loan|earn|made|grand|thousand|million/},
  tomek:{likes:/pilk|mecz|samoch|rajd|auto|football|match|\bcar|rally/,topics:['past','places'],field:/net-?serwis|obslug|helpdesk|infolini|support|call ?center|service desk/},
  ewa:{likes:/kultur|koncert|orkiestr|sala|teatr|culture|concert|orchestra|hall|theatre|theater/,topics:['past'],field:/dom kultury|rezerwac|urzad|community hall|booking/},
  jacek:{likes:/muzyk|zespol|tras|sluchawk|music|band|tour|headphone/,topics:['past'],field:/forum|moderat|internet|zaklad|fabryk|factory|night shift/}
};
// Canonical values per slot and language: [prefix of the folded word, value]. Forms of Polish values for the lines (loc, ins, acc).
const VAL={
  pl:{
    city:[[/^(?:warszaw|stolic)/,'Warszawa'],[/^krak/,'Kraków'],[/^londyn/,'Londyn'],[/^berlin/,'Berlin'],[/^wroclaw/,'Wrocław'],[/^gdansk/,'Gdańsk'],[/^pozna/,'Poznań'],
      [/^dublin/,'Dublin'],[/^niem/,'Niemcy'],[/^angli/,'Anglia'],[/^(?:ameryk|ameryc|stan)/,'Ameryka'],[/^(?:nowym|nowego|nowy) jork/,'Nowy Jork']],
    employer:[[/^korp/,'korpo'],[/^(?:duz|wielk)/,'duża firma'],[/^miedzynarod/,'międzynarodowa firma'],[/^agencj/,'agencja reklamowa'],[/^bank/,'bank'],[/^wydawn/,'wydawnictwo'],
      [/^telewiz/,'telewizja'],[/^radi/,'radio'],[/^gazet/,'gazeta'],[/^startup/,'startup'],[/^software/,'software house']],
    role:[[/^kierown/,'kierownik'],[/^szef/,'szef'],[/^dyrektor/,'dyrektor'],[/^(?:menedzer|manager)/,'menedżer'],[/^programist/,'programista'],[/^grafik/,'grafik'],[/^informatyk/,'informatyk'],
      [/^konsultant/,'konsultant'],[/^admin/,'admin'],[/^(?:lider|team)/,'lider zespołu'],[/^specjalist/,'specjalista'],[/^projektant/,'projektant'],[/^fotograf/,'fotograf'],
      [/^dziennikar/,'dziennikarz'],[/^handlow/,'handlowiec'],[/^prezes/,'prezes'],[/^wlasciciel/,'właściciel'],[/^(?:ekspert|specjal|zawodow|profesjonal)/,'ekspert']],
    famous_contact:[[/^prezes/,'prezes'],[/^dyrektor/,'dyrektor'],[/^szef/,'szef'],[/^wlasciciel/,'właściciel'],[/^wydawc/,'wydawca'],[/^minist/,'minister'],[/^posl/,'poseł'],
      [/^burmistrz/,'burmistrz'],[/^redaktor/,'redaktor'],[/^gwiazd/,'gwiazda'],[/^muzyk/,'muzyk'],[/^pilkarz/,'piłkarz'],[/^producent/,'producent'],[/^organizator/,'organizatorzy festiwali'],
      [/^wszystk/,'wszyscy'],[/^pol miasta/,'pół miasta'],[/^hurtown/,'kumpel z hurtowni'],[/^(?:sklep|firm|serwis|warsztat)/,'kumpel z branży']],
    project:[[/^okladk/,'okładki'],[/^stron/,'strony'],[/^system/,'systemy'],[/^kampani/,'kampanie'],[/^reklam/,'reklamy'],[/^teledysk/,'teledyski'],[/^aplikacj/,'aplikacje'],
      [/^(?:gr[aey]$|gier)/,'gry'],[/^logo/,'logo'],[/^plakat/,'plakaty'],[/^siec/,'sieci'],[/^serwer/,'serwery']]
  },
  en:{
    city:[[/^(?:warsaw|the capital)/,'Warsaw'],[/^(?:krakow|cracow)/,'Krakow'],[/^london/,'London'],[/^berlin/,'Berlin'],[/^wroclaw/,'Wroclaw'],[/^gdansk/,'Gdansk'],[/^poznan/,'Poznan'],
      [/^dublin/,'Dublin'],[/^germany/,'Germany'],[/^england/,'England'],[/^(?:america|the states)/,'America'],[/^new york/,'New York'],[/^(?:the )?big city/,'the big city']],
    employer:[[/^corporat/,'a corporation'],[/^big/,'a big firm'],[/^international/,'an international firm'],[/^(?:ad )?agency/,'an ad agency'],[/^bank/,'a bank'],[/^publish/,'a publisher'],
      [/^tv/,'a TV station'],[/^radio/,'a radio station'],[/^newspaper/,'a newspaper'],[/^startup/,'a startup']],
    role:[[/^(?:manager|head)/,'a manager'],[/^boss/,'the boss'],[/^director/,'a director'],[/^(?:team lead|lead)/,'a team lead'],[/^(?:programmer|developer)/,'a programmer'],[/^designer/,'a designer'],
      [/^consultant/,'a consultant'],[/^admin/,'an admin'],[/^specialist/,'a specialist'],[/^photographer/,'a photographer'],[/^journalist/,'a journalist'],[/^salesman/,'a salesman'],
      [/^ceo/,'the CEO'],[/^owner/,'the owner'],[/^(?:expert|pro)/,'an expert']],
    famous_contact:[[/^ceo/,'the CEO'],[/^director/,'a director'],[/^boss/,'the boss'],[/^owner/,'the owner'],[/^publisher/,'a publisher'],[/^minister/,'a minister'],[/^mayor/,'the mayor'],
      [/^editor/,'an editor'],[/^star/,'a star'],[/^musician/,'a musician'],[/^footballer/,'a footballer'],[/^producer/,'a producer'],[/^(?:festival )?organi[sz]er/,'the festival organisers'],
      [/^everyone/,'everyone'],[/^half the city/,'half the city'],[/^wholesal/,'a buddy at a wholesaler'],[/^(?:shop|firm|garage)/,'a buddy in the trade']],
    project:[[/^cover/,'covers'],[/^(?:website|site)/,'websites'],[/^system/,'systems'],[/^campaign/,'campaigns'],[/^ads/,'ads'],[/^music video/,'music videos'],[/^app/,'apps'],
      [/^game/,'games'],[/^logo/,'logos'],[/^poster/,'posters'],[/^network/,'networks'],[/^server/,'servers']]
  }
};
const FORMS={Warszawa:{loc:'Warszawie'},Kraków:{loc:'Krakowie'},Londyn:{loc:'Londynie'},Berlin:{loc:'Berlinie'},Wrocław:{loc:'Wrocławiu'},Gdańsk:{loc:'Gdańsku'},Poznań:{loc:'Poznaniu'},
  Dublin:{loc:'Dublinie'},Niemcy:{loc:'Niemczech'},Anglia:{loc:'Anglii'},Ameryka:{loc:'Ameryce'},'Nowy Jork':{loc:'Nowym Jorku'},
  korpo:{loc:'korpo'},'duża firma':{loc:'dużej firmie'},'międzynarodowa firma':{loc:'międzynarodowej firmie'},'agencja reklamowa':{loc:'agencji reklamowej'},bank:{loc:'banku'},
  wydawnictwo:{loc:'wydawnictwie'},telewizja:{loc:'telewizji'},radio:{loc:'radiu'},gazeta:{loc:'gazecie'},startup:{loc:'startupie'},'software house':{loc:'software housie'},
  kierownik:{ins:'kierownikiem'},szef:{ins:'szefem',acc:'szefa'},dyrektor:{ins:'dyrektorem',acc:'dyrektora'},menedżer:{ins:'menedżerem'},programista:{ins:'programistą'},grafik:{ins:'grafikiem'},
  informatyk:{ins:'informatykiem'},konsultant:{ins:'konsultantem'},admin:{ins:'adminem'},'lider zespołu':{ins:'liderem zespołu'},specjalista:{ins:'specjalistą'},projektant:{ins:'projektantem'},
  fotograf:{ins:'fotografem'},dziennikarz:{ins:'dziennikarzem'},handlowiec:{ins:'handlowcem'},prezes:{ins:'prezesem',acc:'prezesa'},właściciel:{ins:'właścicielem',acc:'właściciela'},ekspert:{ins:'ekspertem'},
  wydawca:{acc:'wydawcę'},minister:{acc:'ministra'},poseł:{acc:'posła'},burmistrz:{acc:'burmistrza'},redaktor:{acc:'redaktora'},gwiazda:{acc:'gwiazdę'},muzyk:{acc:'muzyka'},piłkarz:{acc:'piłkarza'},
  producent:{acc:'producenta'},'organizatorzy festiwali':{acc:'organizatorów festiwali'},wszyscy:{acc:'wszystkich'},'kumpel z hurtowni':{acc:'kumpla z hurtowni'},'kumpel z branży':{acc:'kumpla z branży'},
  systemy:{acc:'systemy'},kampanie:{acc:'kampanie'}};
const formOf=(v,k)=>(FORMS[v]&&FORMS[v][k])||v;
// The reader: [slot, lang, regex on folded text (group 1 = the value word, or the whole phrase for adventure), {fp: needs a first-person
// marker in the sentence, val: fixed value}]. First match per slot, at most LEG.perLine slots a line.
const RULES=[
  ['city','pl',/\b(?:w|we|z|ze|do) (warszaw\w*|stolic\w*|krakow\w*|londyn\w*|berlin\w*|wroclaw\w*|gdansk\w*|poznani\w*|dublin\w*|niemcze\w*|niemiec|angli\w*|ameryc\w*|ameryk\w*|stanach|nowym jorku|nowego jorku)\b/,{fp:true}],
  ['city','pl',/\bex-?(warszaw\w*)/,{}],
  ['employer','pl',/\b(?:pracowalem|robilem|siedzialem|bylem|harowalem) (?:\S+ ){0,3}?(?:w|we) (korpo\w*|korporacji|(?:duzej|wielkiej) (?:firmie|korporacji)|miedzynarodowej firmie|agencji(?: reklamowej)?|banku|wydawnictwie|telewizji|radiu|gazecie|startupie|software ?housie)(?![\p{L}])/u,{}],
  ['employer','pl',/\b(?:w|z|dla) (korpo)(?![\p{L}])/u,{fp:true}],
  ['role','pl',/\b(?:bylem|pracowalem jako|robilem jako|bylem tam) (kierownik\w*|szef\w*|dyrektor\w*|menedzer\w*|manager\w*|programist\w*|grafik\w*|informatyk\w*|konsultant\w*|admin\w*|lider\w*|team ?leader\w*|specjalist\w*|projektant\w*|fotograf\w*|dziennikar\w*|handlow\w*|prezes\w*|wlasciciel\w*|ekspert\w*)/,{}],
  ['role','pl',/\b(?:kierowalem|zarzadzalem|szefowalem|prowadzilem) (zespol\w*|dzial\w*|firm\w*|ludzmi|projekt\w*)/,{val:'kierownik'}],
  ['role','pl',/\b(?:jestem|bylem) (?:\S+ )?(ekspert\w*|zawodowc\w*|profesjonalist\w*)\b/,{val:'ekspert'}],
  ['role','pl',/\b(?:mam (?:\S+ )?(doswiadczeni\w*)|znam sie na \S+)/,{val:'ekspert'}],
  ['money','pl',/\b(?:zarobilem|zarabialem|wyciagalem|dostawalem|bralem|zgarnialem) (?:\S+ ){0,2}?((?:\d[\d ]*|kilka|kilkanascie|kilkadziesiat|dziesiec|dwadziescia|sto) ?(?:tys\w*|k\b|kafli|patyk\w*)|milion\w*|miliard\w*|fortun\w*|grube pieniadze|kokosy)/,{}],
  ['money','pl',/\bprojekt\w* za (milion\w*|miliard\w*|grube pieniadze)/,{}],
  ['famous_contact','pl',/\bznam (?:osobiscie |dobrze |sie (?:dobrze )?z )?(prezes\w*|dyrektor\w*|szef\w*|wlasciciel\w*|wydawc\w*|ministr\w*|posl\w*|burmistrz\w*|redaktor\w*|gwiazd\w*|muzyk\w*|pilkarz\w*|producent\w*|organizator\w*|wszystkich|pol miasta)/,{}],
  ['famous_contact','pl',/\bmoj (?:kumpel|znajomy|ziomek|kolega|kuzyn) (?:to |jest |prowadzi |ma )?(prezes\w*|dyrektor\w*|szef\w*|wlasciciel\w*|wydawc\w*|minist\w*|posl\w*|redaktor\w*|muzyk\w*|pilkarz\w*|producent\w*|hurtowni\w*|sklep\w*|firm\w*|serwis\w*|warsztat\w*)/,{}],
  ['project','pl',/\b(?:robilem|zrobilem|projektowalem|zaprojektowalem|postawilem|stawialem|napisalem|pisalem|krecilem|wdrazalem|wdrozylem|budowalem|zbudowalem) (?:\S+ )?(okladk\w*|stron\w*|system\w*|kampani\w*|reklam\w*|teledysk\w*|aplikacj\w*|gr[aey]\b|gier|logo\w*|plakat\w*|siec\w*|serwer\w*)/,{}],
  ['adventure','pl',/\b(jezdzilem (?:kiedys |juz |tez )?(?:po|w|na) \S+(?: \S+){0,2}|skakalem ze spadochronem|plywalem (?:po|na) \S+(?: \S+)?|przezylem (?:juz )?\S+(?: \S+)?|widzialem juz (?:wszystko|takie rzeczy|gorsze rzeczy)|gralem (?:kiedys |juz |tez )?(?:w|na|z) (?:zespole|turniej\S*|koncert\S*)(?: \S+){0,2}|gralem (?:kiedys |juz |tez )?koncert\S*(?: \S+){0,3}|bylem na (?:wyprawie|kontrakcie|trasie|statku)(?: \S+)?)/,{}],
  ['city','en',/\b(?:in|from|to) (warsaw|the capital|krakow|cracow|london|berlin|wroclaw|gdansk|poznan|dublin|germany|england|america|the states|new york|the big city)\b/,{fp:true}],
  ['city','en',/\bex-?(warsaw|big city)/,{}],
  ['employer','en',/\bi (?:worked|used to work|was working|slaved) (?:\S+ ){0,2}?(?:at|for|in) (?:a |an |the )?(corporat\w*|big (?:firm|company|corporation)|international (?:firm|company)|(?:ad )?agency|bank|publish\w*(?: house)?|tv station|radio(?: station)?|newspaper|startup)\b/,{}],
  ['employer','en',/\b(corporate) (?:it|job|world)\b/,{fp:true}],
  ['role','en',/\bi was (?:a |an |the )?(?:\S+ )??(manager|boss|director|head|team lead|lead|programmer|developer|designer|consultant|admin|specialist|photographer|journalist|salesman|ceo|owner|expert)\b/,{}],
  ['role','en',/\bi (?:ran|managed|led|headed) (?:a |the )?(team|department|company|people|projects?)\b/,{val:'a manager'}],
  ['role','en',/\b(?:i'?m an? (expert|pro|professional)|i have (?:\S+ )?(?:years of )?(experience))\b/,{val:'an expert'}],
  ['money','en',/\bi (?:made|earned|was making|was earning|pulled in|got paid) (?:\S+ ){0,2}?(\d[\d,]* ?(?:k\b|grand|thousand)|thousands|millions?|billions?|a fortune|six figures|big money)/,{}],
  ['money','en',/\b(million|billion)-dollar projects?|\bprojects? worth (millions?|billions?)/,{}],
  ['famous_contact','en',/\bi know (?:the |a |personally )?(ceo|director|boss|owner|publisher|minister|mayor|editor|star|musician|footballer|producer|festival organi[sz]ers|organi[sz]ers|everyone|half the city)\b/,{}],
  ['famous_contact','en',/\bmy (?:buddy|friend|mate|pal|cousin) (?:is |runs |owns |has )?(?:a |an |the )?(ceo|director|boss|owner|publisher|minister|mayor|editor|musician|footballer|producer|wholesal\w*|shop|firm|garage)\b/,{}],
  ['project','en',/\bi (?:did|made|built|designed|wrote|set up|shot) (?:the |some |a few )?(?:\S+ )?(covers?|websites?|sites?|systems?|campaigns?|ads|music videos?|apps?|games?|logos?|posters?|networks?|servers?)\b/,{}],
  ['adventure','en',/\b(i (?:travelled|traveled|toured|drove|rode) (?:all over |across |in |around )\S+(?: \S+)?|i'?ve seen (?:it all|everything|worse)|been there,? done that|i (?:jumped|skydived)\S*(?: \S+)?|i played (?:in a band|gigs|in tournaments|with \S+)(?: \S+){0,3}|i (?:sailed|raced) \S+(?: \S+){0,3})/,{}]
];
const FP_RE=/\b(?:ja|mnie|mi|mam|jestem|znam|\S+lem|i|me|my|i'?ve|i'?m)\b/;
const NEG_RE=/(?:\bnie|\bnever|\bnot|n't|\bnigdy) (?:\S+ )?$/;
const HUMBLE_RE=/\b(?:ech|eh|niestety|znowu|ciagle|wiecznie|meczy mnie|mam dosc|nudzi mnie|ugh|sigh|again|keep (?:calling|asking|begging)|tired of)\b/;
const ABSURD_RE=/miliard|billion|minist|prezydent|president|posl[a-z]*\b|gwiazd|\bstar\b|caly swiat|cala polska|whole world|najlepsz\w* w (?:polsce|europie|kraju|swiecie)|best in the (?:country|world)|fortun|setki ludzi|hundreds of people|hollywood|nasa\b/;
const BIG_RE=/korpo|corporat|duz\w* firm|wielk\w* firm|big (?:firm|company)|miedzynarod|international|dyrektor|director|prezes|\bceo\b|kierown|manager|menedzer|milion|million|warszaw|warsaw|stolic|capital|londyn|london|berlin|ameryk|ameryc|america|niemc|germany|angli|england|jork|new york|za granic|abroad|tysiec|tysiac|thousand|grand|\d{3,}|ekspert|expert|wszystk|everyone|pol miasta|half the city|wydawc|publisher|telewiz|tv station/;
// Never a boast (game-model 8.3a limits): health, identity, crimes, sexual matters.
const BANNED_RE=/chor|lekarz|szpital|lekow|terapi|zdrow|religi|gej|orientac|narodow|ukradl|krad|wlam|przemyt|dilowal|narkot|zabil|pobil|wiezien|seks|\bsex|kochank|uwiodl|health|doctor|hospital|therap|religio|\bgay\b|stole|steal|smuggl|drug|prison|jail|killed|beat up|lover|slept with/;
const canonVal=(slot,lang,key)=>{const t=(VAL[lang]||{})[slot];if(t)for(const [re,v] of t)if(re.test(key))return v;return null};
const sentenceAt=(f,i)=>{const a=Math.max(f.lastIndexOf('.',i-1),f.lastIndexOf('!',i-1),f.lastIndexOf('?',i-1),f.lastIndexOf(';',i-1),f.lastIndexOf('\n',i-1))+1;
  const ends=['.','!','?',';','\n'].map(c=>f.indexOf(c,i)).filter(x=>x>=0);return [a,ends.length?Math.min(...ends):f.length]};
const shortClaim=(raw,f,i,end)=>{const src=raw.length===f.length?raw:f;return src.slice(i,end).trim().split(/\s+/).slice(0,10).join(' ').replace(/[\s,.;:!?-]+$/,'').slice(0,LEG.claimMax)};
// readBoast(text, lang?) -> [{slot, topic, value, size, claim, lang}] (empty when the line holds no self-claim). Pure.
function readBoast(text,lang){
  const raw=String(text||'');
  if(!raw.trim()||WCL.excludedContent(raw,null))return [];
  const f=foldT(raw),out=[],seen=new Set();
  const hits=[];
  for(const [slot,lg,re,o] of RULES){
    if(lang&&lg!==lang||seen.has(slot))continue;
    const m=re.exec(f);if(!m)continue;
    const [s0,s1]=sentenceAt(f,m.index),sent=f.slice(s0,s1);
    if(BANNED_RE.test(sent)||NEG_RE.test(f.slice(s0,m.index)))continue;
    if(o.fp&&!FP_RE.test(sent)&&!HUMBLE_RE.test(sent))continue;
    const key=(m.slice(1).find(Boolean)||m[0]).trim();
    let value=o.val||canonVal(slot,lg,key);
    if(!value){const j=m.index+m[0].lastIndexOf(key);value=(raw.length===f.length?raw.slice(j,j+key.length):key).trim()}
    if(slot==='money'&&!o.val)value=(raw.length===f.length?raw.substr(m.index+m[0].lastIndexOf(key),key.length):key).trim();
    seen.add(slot);
    const size=ABSURD_RE.test(sent)?'absurd':HUMBLE_RE.test(sent)?'humble':BIG_RE.test(sent)?'big':'small';
    hits.push({at:m.index,slot,topic:SLOT_TOPIC[slot],value:String(value).split(/[,.;!?]/)[0].trim().slice(0,40),size,claim:shortClaim(raw,f,s0,s1),lang:lg});
  }
  hits.sort((a,b)=>a.at-b.at);
  for(const h of hits.slice(0,LEG.perLine)){delete h.at;out.push(h)}
  return out;
}
Object.assign(WORLD_KIT,{LEG,SLOT_TOPIC,EAR,formOf,BANNED_RE,readBoast});
})();
