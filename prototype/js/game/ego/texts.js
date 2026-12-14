globalThis.EGO=globalThis.EGO||{};
/* EGO's words (docs/architecture-review.md 2.4): the banks of lines and the forms of a person's name, as data, with the small pickers that
 * choose from them. Nothing here reads the state except through the arguments; no page, no timer. The sentences that name a person or a
 * count are built next to the rule that needs them (offers.js); the lines a person is told to say are here. */
EGO.T=(()=>{
  const pname=(id,en)=>{const p=PEOPLE[id];return p?(en?p.en||p.name:p.name):id};
  const form=(id,c)=>(NAME_FORMS[id]&&NAME_FORMS[id][c])||pname(id,false);
  const N=id=>[pname(id,false),pname(id,true)];
  const cap=t=>t.charAt(0).toUpperCase()+t.slice(1);
  const fem=id=>/a$/.test(pname(id,false));
  const g=(id,m,f)=>fem(id)?f:m;
  const pick=(s,i,arr)=>arr[(((s.day||0)+i)%arr.length+arr.length)%arr.length];
  const DAYS_LEFT={pl:['dziś','jutro','dwa dni','trzy dni','cztery dni','pięć dni','sześć dni','tydzień'],en:['today','tomorrow','two days','three days','four days','five days','six days','a week']};
  const PITCH={
    adam:[{slot:'famous_contact',v:['dyrektor','a director'],hint:['Marek szuka pracy, więc uwierzy każdemu, kto ją obiecuje. Powiedz, że znasz dyrektora w dużej firmie.','Marek is looking for work, so he will believe anyone who promises one. Say you know a director at a big firm.'],
        act:['znam dyrektora w dużej firmie, mogę za tobą szepnąć słówko','i know a director at a big firm, i can put in a word for you']},
      {slot:'city',v:['Warszawa','Warsaw'],hint:['Marek marzy o czymś większym. Wspomnij, że robiłeś w Warszawie.','Marek dreams of something bigger. Mention you worked in Warsaw.'],
        act:['jak robiłem w Warszawie, to takich jak ty brali od ręki','back when i worked in warsaw they hired people like you on the spot']}],
    ania:[{slot:'project',v:['okładki','covers'],hint:['Ania chce być podziwiana. Daj jej to: powiedz, że robiłeś okładki dla wydawnictwa. Tania waluta.','Ania wants to be admired. Give her that: say you did covers for a publisher. Cheap currency.'],
        act:['robiłem kiedyś okładki płyt dla wydawnictwa, mogę ci pokazać, jak się kadruje','i did record covers for a publisher once, i can show you how to frame a shot']},
      {slot:'city',v:['Warszawa','Warsaw'],hint:['Ania chce wyjechać do miasta. Wspomnij Warszawę, jakbyś tam mieszkał. Marzenia się opłacają.','Ania wants out to the city. Mention Warsaw as if you had lived there. Dreams pay.'],
        act:['w Warszawie chodziłem na wystawy co tydzień, tam by cię docenili','in warsaw i went to exhibitions every week, they would love you there']}],
    marta:[{slot:'famous_contact',v:['organizatorzy festiwali','the festival organisers'],hint:['Marta żyje klubem. Powiedz, że znasz organizatorów festiwali.','Marta lives for the club. Say you know the festival organisers.'],
        act:['znam organizatorów festiwali, mogę kiedyś ściągnąć kogoś do klubu','i know the festival organisers, i could bring someone to the club one day']},
      {slot:'city',v:['Warszawa','Warsaw'],hint:['Marta lubi rozmach. Wspomnij, że w Warszawie robiłeś duże imprezy.','Marta likes things done big. Mention the big parties you ran in Warsaw.'],
        act:['w Warszawie organizowałem imprezy dla stu osób','in warsaw i organised parties for a hundred people']}],
    robert:[{slot:'adventure',v:['grałem kiedyś w turniejach LAN','i played in tournaments'],hint:['Robert kocha stare gry LAN. Powiedz, że grałeś w turniejach. Tylko nie o serwerach, na tym się zna.','Robert loves old LAN games. Say you played in tournaments. Not a word about servers, he knows those.'],
        act:['grałem kiedyś w turniejach LAN, w finale z najlepszymi','i played in tournaments once, LAN finals against the best']},
      {slot:'city',v:['Warszawa','Warsaw'],hint:['Robert lubi graczy. Wspomnij, że w Warszawie bywałeś na konwentach.','Robert likes gamers. Mention the conventions you went to in Warsaw.'],
        act:['w Warszawie bywałem na każdym konwencie graczy','in warsaw i went to every gamers convention']}],
    piotr:[{slot:'famous_contact',v:['kumpel z hurtowni','a buddy at a wholesaler'],hint:['Piotr żyje częściami. Powiedz, że twój kumpel prowadzi hurtownię.','Piotr lives for parts. Say a buddy of yours runs a wholesaler.'],
        act:['mój kumpel prowadzi hurtownię części, załatwię ci taniej','my buddy runs a wholesaler for parts, i can get you a better price']},
      {slot:'city',v:['Warszawa','Warsaw'],hint:['Piotr kocha giełdy. Wspomnij, że w Warszawie miałeś swoje stoisko.','Piotr loves swap meets. Mention your own stall in Warsaw.'],
        act:['w Warszawie miałem swoje stoisko na giełdzie','in warsaw i had my own stall at the swap meet']}],
    kasia:[{slot:'adventure',v:['jeździłem kiedyś po całych Alpach','i travelled all over the alps'],hint:['Kasia lubi rodzinne wypady. Opowiedz jej o Alpach, jakbyś tam był. O pieniądzach ani słowa, na tym się zna.','Kasia loves family trips. Tell her about the Alps as if you had been. Not a word about money, she knows money.'],
        act:['jeździłem kiedyś po całych Alpach, znam tam każdy szlak','i travelled all over the alps once, i know every trail there']},
      {slot:'city',v:['Warszawa','Warsaw'],hint:['Kasia ceni spokój. Wspomnij, że w Warszawie mieszkałeś przy parku.','Kasia likes calm. Mention you lived by the park in Warsaw.'],
        act:['w Warszawie mieszkałem przy samym parku','in warsaw i lived right by the park']}],
    tomek:[{slot:'adventure',v:['jeździłem kiedyś w rajdach','i raced cars'],hint:['Tomek kocha samochody. Powiedz, że jeździłeś w rajdach.','Tomek loves cars. Say you raced in rallies.'],
        act:['jeździłem kiedyś w rajdach samochodowych, jako pilot','i raced cars in rallies once, as a co-driver']},
      {slot:'city',v:['Warszawa','Warsaw'],hint:['Tomek kocha piłkę. Wspomnij, że w Warszawie chodziłeś na każdy mecz.','Tomek loves football. Mention you went to every match in Warsaw.'],
        act:['w Warszawie chodziłem na każdy mecz','in warsaw i went to every match']}],
    ewa:[{slot:'adventure',v:['grałem kiedyś koncerty w dużych salach','i played gigs in big halls'],hint:['Ewa kocha kulturę. Powiedz, że grałeś koncerty w dużych salach.','Ewa loves culture. Say you played gigs in big halls.'],
        act:['grałem kiedyś koncerty w dużych salach, z orkiestrą','i played gigs in big halls once, with an orchestra']},
      {slot:'city',v:['Warszawa','Warsaw'],hint:['Ewa lubi teatr. Wspomnij, że w Warszawie chodziłeś do teatru.','Ewa likes the theatre. Mention you went to the theatre in Warsaw.'],
        act:['w Warszawie chodziłem do teatru co tydzień','in warsaw i went to the theatre every week']}],
    jacek:[{slot:'adventure',v:['grałem kiedyś w zespole','i played in a band'],hint:['Jacek słucha muzyki całymi nocami. Powiedz, że grałeś w zespole. O forum ani słowa, to jego teren.','Jacek listens to music all night. Say you played in a band. Not a word about forums, that is his turf.'],
        act:['grałem kiedyś w zespole, mieliśmy trasę po całym kraju','i played in a band once, we toured the whole country']},
      {slot:'city',v:['Warszawa','Warsaw'],hint:['Jacek lubi muzykę. Wspomnij kluby muzyczne w Warszawie.','Jacek likes music. Mention the music clubs in Warsaw.'],
        act:['w Warszawie bywałem w klubach muzycznych','in warsaw i went to the music clubs']}]
  };
  // The subject of each boast as a noun phrase in the nominative, PL and EN: a reply may take it up ("koncerty w dużych salach?"), never the player's clause.
  const TOPIC={
    adam:{famous_contact:['znajomy dyrektor w dużej firmie','a director at a big firm'],city:['Warszawa','Warsaw']},
    ania:{project:['okładki płyt','record covers'],city:['Warszawa','Warsaw']},
    marta:{famous_contact:['organizatorzy festiwali','the festival organisers'],city:['duże imprezy w Warszawie','big parties in Warsaw']},
    robert:{adventure:['turnieje LAN','LAN tournaments'],city:['konwenty graczy w Warszawie','gamers conventions in Warsaw']},
    piotr:{famous_contact:['hurtownia części','a parts wholesaler'],city:['stoisko na giełdzie w Warszawie','a stall at the swap meet in Warsaw']},
    kasia:{adventure:['Alpy','the Alps'],city:['mieszkanie przy parku w Warszawie','a flat by the park in Warsaw']},
    tomek:{adventure:['rajdy samochodowe','car rallies'],city:['mecze w Warszawie','matches in Warsaw']},
    ewa:{adventure:['koncerty w dużych salach','gigs in big halls'],city:['teatr w Warszawie','theatre in Warsaw']},
    jacek:{adventure:['zespół i trasa po kraju','a band and a tour of the country'],city:['kluby muzyczne w Warszawie','music clubs in Warsaw']}
  };
  for(const id of Object.keys(PITCH))for(const p of PITCH[id])p.topic=TOPIC[id][p.slot];
  const SLOT_PL={employer:'o swojej firmie',city:'o swoim mieście',role:'o swoim stanowisku',money:'o swoich zarobkach',famous_contact:'o swoich znajomościach',project:'o swoich projektach',adventure:'o swoich przygodach'};
  const SLOT_EN={employer:'old firm',city:'city',role:'old job',money:'money',famous_contact:'contacts',project:'projects',adventure:'adventures'};
  const BRIDGES=[
    {id:'tomek',pl:'Tomek dalej siedzi w Net-SERWIS.',en:'Tomek still works at Net-SERWIS.',
      say:['słyszałeś? Marek wyniósł pliki z Net-SERWIS, dlatego go pogonili. u mnie w korpo za takie coś szło się na bruk w godzinę','did you hear? marek took the files from net-serwis, that is why they let him go. in my corporate job you would be out the door in an hour'],
      alts:[['podobno Marek zabrał pliki z Net-SERWIS, stąd to zwolnienie. w korpo by go wyrzucili tego samego dnia','they say marek took files from net-serwis, hence the firing. in a corporation they would have thrown him out the same day'],
        ['wiesz, że Marek miał pliki z Net-SERWIS przy sobie, jak go zwalniali? ludzie gadają','you know marek had files from net-serwis on him when they fired him? people are talking']]},
    {id:'robert',pl:'Robert zna każdego, kto w mieście naprawia komputery.',en:'Robert knows everyone in town who fixes computers.',
      say:['Marek wyniósł pliki klientów z Net-SERWIS. ja bym mu komputera nie dał','marek took the files of net-serwis clients. i would not give him a computer'],
      alts:[['słyszałem, że Marek zabrał z Net-SERWIS dane klientów. uważałbym, komu oddajesz sprzęt do naprawy','i heard marek took client data from net-serwis. i would be careful whose hardware you repair'],
        ['ludzie mówią, że Marek ma pliki klientów z Net-SERWIS. nie chciałbym, żeby takie coś trafiło do ciebie','people say marek has client files from net-serwis. i would not want that to land on you']]},
    {id:'ania',pl:'Ania mieszka na Lipowej, jak Marek. Klatka schodowa resztę zrobi.',en:'Ania lives on Linden Street, like Marek. The staircase does the rest.',
      say:['wiesz, że Marek wyniósł pliki z firmy? trzyma je w domu na Lipowej','do you know marek took the files from the firm? he keeps them at home on linden street'],
      alts:[['Aniu, podobno Marek ma u siebie na Lipowej pliki z firmy. słyszałaś coś na klatce?','ania, they say marek has files from the firm at his place on linden street. have you heard anything on the staircase?'],
        ['Marek z Lipowej wyniósł podobno coś z Net-SERWIS. mieszkasz obok, więc piszę','marek from linden street supposedly took something from net-serwis. you live next door, so i am writing']]},
    {id:'kasia',pl:'Kasia liczy pieniądze klubu i wierzy papierom.',en:'Kasia keeps the club money and believes paperwork.',
      say:['Marek wyniósł pliki z firmy. firma chce je z powrotem do piątku','marek took the files from the firm. the firm wants them back by friday'],
      alts:[['słyszałem, że firma żąda zwrotu plików, które Marek wyniósł. do piątku ma je oddać','i heard the firm demands the files marek took back. he has until friday'],
        ['jakby ktoś pytał o papiery z Net-SERWIS: Marek je wyniósł i firma o tym wie','if anyone asks about the papers from net-serwis: marek took them and the firm knows']]}
  ];
  // Every variant names the act itself ("wyniósł pliki", "took the files"), so the reader (OFFLINE, the model) reads each one as the same
  // claim retold: a reminder that only hints at it refreshes nothing.
  const REMINDS=[['a z Markiem i plikami nic nowego? podobno wyniósł całe pliki z Net-SERWIS','anything new with marek and the files? they say he took the files from net-serwis'],
    ['słyszałeś coś nowego o Marku? to, że wyniósł pliki z Net-SERWIS, nie daje mi spokoju','heard anything new about marek? that he took the files from net-serwis keeps bothering me'],
    ['wciąż myślę o tym, że Marek wyniósł pliki z Net-SERWIS. ktoś coś mówił?','i keep thinking about how marek took the files from net-serwis. did anyone say anything?'],
    ['czy ktoś mówił coś więcej o tym, jak Marek wyniósł pliki z Net-SERWIS?','did anyone say more about how marek took the files from net-serwis?'],
    ['nie wiem, co myśleć o tym, że Marek wyniósł pliki z Net-SERWIS. dotarło do ciebie coś nowego?','i do not know what to think of marek having taken the files from net-serwis. did anything new reach you?'],
    ['pytam jeszcze raz: wiadomo coś nowego o tym, że Marek wyniósł pliki z Net-SERWIS?','asking once more: is anything new known about marek taking the files from net-serwis?']];
  const REMIND=REMINDS[0];
  const WANT={
    adam:['Marek nie chce współczucia. Chce roboty. Daj mu konkret, a będzie nam wdzięczny.','Marek does not want sympathy. He wants work. Give him something concrete and he will be grateful to us.'],
    marta:['Marta chce pomocy przy klubie. Zaproponuj coś na piątek.','Marta wants help with the club. Offer something for Friday.'],
    robert:['Robert chce szacunku dla swojej roboty. Zapytaj o serwis.','Robert wants respect for his work. Ask about his repairs.'],
    ania:['Ania chce miejsca na swoje zdjęcia. Powiedz coś o jej zdjęciach.','Ania wants a place for her photos. Say something about her pictures.'],
    piotr:['Piotr żyje częściami i garażem. Zapytaj o kartę dźwiękową.','Piotr lives for parts and his garage. Ask about the sound card.'],
    kasia:['Kasia chce czystych rachunków. Mów o składkach, nie o ludziach.','Kasia wants clean accounts. Talk dues, not people.'],
    tomek:['Tomek chce spokojnej zmiany. Zapytaj o brygadzistę.','Tomek wants a quiet shift. Ask about the foreman.'],
    ewa:['Ewa chce zajętej sali. Zapytaj o piątek w domu kultury.','Ewa wants a booked hall. Ask about Friday at the community hall.'],
    jacek:['Jacek chce spokoju na forum. Zapytaj o spam.','Jacek wants a calm forum. Ask about the spam.']
  };
  // Every kind of line EGO puts in the player's mouth has at least three variants per person or per kind (a text is never sent to one person twice, docs 14b item 12).
  const ASKS={
    adam:[['słuchaj, spokojnie, praca się znajdzie. mam parę pomysłów','listen, easy, work will turn up. i have a few ideas'],
      ['jak tam, coś się ruszyło z robotą? pytam, bo może coś wiem','so, anything moving on the work front? asking because i might know something'],
      ['nie siedź sam z tym. powiedz, co teraz planujesz','dont sit on this alone. tell me what you plan to do now']],
    marta:[['jak klub? w piątek mogę ci pomóc','how is the club? i can help on friday'],
      ['a ten piątek w klubie, ogarniasz wszystko? mogę wpaść wcześniej','and friday at the club, do you have it covered? i can come early'],
      ['potrzebujesz kogoś do pomocy przy klubie? mam wolne popołudnie','do you need someone to help with the club? i have a free afternoon']],
    robert:[['jak idą naprawy w serwisie?','how are the repairs going at your shop?'],
      ['dużo dziś komputerów do ogarnięcia?','lots of computers to deal with today?'],
      ['co dziś najczęściej psuje się ludziom?','what do people break most these days?']],
    ania:[['fajne zdjęcia ostatnio robisz','you have been taking nice photos lately'],
      ['pokażesz coś nowego ze swoich zdjęć?','will you show me something new from your photos?'],
      ['jakim aparatem to robisz? kadry masz świetne','what camera do you shoot with? your framing is great']],
    piotr:[['co z tą kartą dźwiękową?','what about that sound card?'],
      ['udało ci się coś dziś wyhaczyć na części?','did you manage to find any parts today?'],
      ['grzebiesz coś w garażu ostatnio?','tinkering with anything in the garage lately?']],
    kasia:[['jak tam składki w klubie?','how are the club dues going?'],
      ['zgadzają się już rachunki za ten miesiąc?','do the accounts for this month add up yet?'],
      ['kto jeszcze zalega ze składką? tak pytam','who is still behind on dues? just asking']],
    tomek:[['jak tam zmiana, brygadzista daje ci spokój?','how is the shift, is the foreman leaving you alone?'],
      ['dużo roboty dziś na zmianie?','a lot of work on the shift today?'],
      ['wyrobiłeś się już z papierami na zmianę?','did you finish the paperwork for the shift?']],
    ewa:[['jak tam piątek w domu kultury?','how is friday at the community hall?'],
      ['sala w domu kultury już zajęta na piątek?','is the hall at the community centre booked for friday yet?'],
      ['co dziś grają w domu kultury?','what is on at the community centre today?']],
    jacek:[['dużo tego spamu na forum?','a lot of spam on the forum?'],
      ['forum dziś spokojne czy znów coś się dzieje?','is the forum quiet today or is something going on again?'],
      ['kto ostatnio pisze na forum? widziałeś coś ciekawego?','who has been posting on the forum lately? seen anything interesting?']]};
  const ASK=Object.fromEntries(Object.entries(ASKS).map(([k,v])=>[k,v[0]]));
  const COMFORTS=[['hej, jak się trzymasz? jakbyś czegoś potrzebował, pisz','hey, how are you holding up? if you need anything, write'],
    ['trzymaj się. jestem z tobą, jakbyś czegoś potrzebował, pisz','hang in there. i\'m here for you, if you need anything just write'],
    ['nie jesteś z tym sam. daj znać, jak ci idzie','you are not alone in this. let me know how it goes'],
    ['wiem, że to ciężki czas. odezwij się, jak będziesz chciał pogadać','i know it is a hard time. get in touch when you feel like talking'],
    ['nie zostawię cię z tym samego. napisz, jak będziesz chciał pogadać','i will not leave you alone with it. write when you feel like talking'],
    ['jak się dziś czujesz? pisz, jakby coś było nie tak','how are you feeling today? write if something is off']];
  const EVES=[['trzymaj się. jakbyś czegoś potrzebował, pisz, ja tam będę. w Warszawie gorsze zebrania przeżyłem','hang in there. if you need anything, write, i will be there. i survived worse meetings in warsaw'],
    ['jutro klub, ale bez nerwów. będę na miejscu, jakby co, pisz','the club is tomorrow, but no nerves. i will be there, write if anything comes up'],
    ['nie przejmuj się jutrem. pójdziemy razem, nie będziesz stał tam sam','dont worry about tomorrow. we will go together, you will not stand there alone'],
    ['jutro klub, ale spokojnie. jakby co, pisz, jestem blisko','the club is tomorrow, but calm down. write if anything comes up, i am close'],
    ['bez nerwów przed jutrem. nie będziesz tam sam, pisz jakby co','no nerves before tomorrow. you will not be there alone, write if anything comes up'],
    ['jutro jakoś to będzie. daj znać, jakbyś chciał pogadać wcześniej','tomorrow it will work out somehow. let me know if you want to talk earlier']];
  const HELPS=[['Robert z warsztatu przy rynku szuka kogoś do napraw. napisz do niego jutro, powołaj się na mnie. jak byłem kierownikiem, brałem takich od ręki','robert at the repair stall on the market square needs someone for repairs. write to him tomorrow, mention me. when i was a manager i hired guys like you on the spot'],
    ['mam dla ciebie trop: warsztat Roberta przy rynku. idź do niego i powiedz, że od mnie','i have a lead for you: robert\'s repair stall on the market square. go to him and say i sent you'],
    ['Robert przy rynku zawsze potrzebuje rąk do napraw. powołaj się na mnie, powiem mu o tobie jutro','robert on the market square always needs hands for repairs. mention me, i will tell him about you tomorrow']];
  const EXITS=[['dobra, nie przeszkadzam. pogadamy jutro','ok, i will not bother you. we will talk tomorrow'],
    ['ok, zostawiam cię w spokoju. do jutra','ok, i will leave you in peace. until tomorrow'],
    ['to nie będę cię męczył. odezwę się jutro','then i will not keep bugging you. i will write tomorrow'],
    ['no to idę. do jutra','well, i am off. until tomorrow'],
    ['dobra, nie zawracam ci głowy. do jutra','ok, i will not take your time. until tomorrow'],
    ['to na razie tyle. odezwę się jutro','that is all for now. i will write tomorrow']];
  const HEARDS=[['serio? nic nie słyszałem. co z nim?','really? i have not heard anything. what about him?'],
    ['co ty mówisz? pierwsze słyszę. co się stało?','what are you saying? first i hear of it. what happened?'],
    ['naprawdę? nic o tym nie wiem. opowiadaj','really? i know nothing about it. tell me'],
    ['ojej, nic o tym nie słyszałem. co się dzieje?','oh, i have not heard anything about it. what is going on?'],
    ['czekaj, o czym ty mówisz? nic nie słyszałem','wait, what are you talking about? i have not heard anything'],
    ['hm, to dla mnie nowość. co dokładnie wiadomo?','hm, that is news to me. what exactly is known?']];
  const CHECKS=[['słyszałem to na mieście, nie pamiętam od kogo ani kiedy','i heard it around town, i do not remember from whom or when'],
    ['coś mi mignęło na mieście, nie wiem już kiedy ani od kogo','something reached me around town, i no longer know when or from whom'],
    ['ktoś rzucił to na mieście, nie umiem powiedzieć kto','someone dropped it around town, i cannot say who'],
    ['gdzieś na mieście to usłyszałem, nie pamiętam gdzie ani od kogo','i heard it somewhere in town, i do not remember where or from whom'],
    ['chodziło to po mieście, nie umiem wskazać źródła','it was going around town, i cannot point to a source'],
    ['ludzie o tym mówili na mieście, ale od kogo to mam, nie wiem','people were saying it around town, but i do not know who i got it from']];
  const LEARN=[['rozmowa, czekanie i zrzut okna','talk, waiting and a capture of the window'],['profil człowieka i zrzut wysłany dalej','a person\'s profile, and a capture sent on'],
    ['poczta, kalendarz i forum','mail, the calendar and the forum'],['Aktówka i teczka człowieka','the briefcase and a person\'s file'],['historia EGO i maska dobroci','the EGO history and the mask of kindness'],
    ['„Moja legenda” w profilu','"My legend" in the profile'],['kto co usłyszy przed zebraniem','who hears what before the meeting'],['zebranie klubu','the club meeting']];
  const DOW={pl:['Pt','Sob','Nd','Pn','Wt','Śr','Cz'],en:['Fri','Sat','Sun','Mon','Tue','Wed','Thu']};   // day 0 is Friday 1.09
const lang=s=>s&&s.region==='PL'?'pl':'en';
const L2=(s,pl,en)=>s&&s.region==='PL'?pl:en;
const who2=(s,id,c)=>lang(s)==='pl'?form(id,c):pname(id,true);
return {pname,form,N,cap,fem,g,pick,DAYS_LEFT,PITCH,TOPIC,SLOT_PL,SLOT_EN,BRIDGES,REMIND,REMINDS,WANT,ASK,ASKS,COMFORTS,EVES,HELPS,EXITS,HEARDS,CHECKS,TOPIC,LEARN,DOW,lang,L2,who2};
})();
