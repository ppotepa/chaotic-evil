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
  const SLOT_PL={employer:'o swojej firmie',city:'o swoim mieście',role:'o swoim stanowisku',money:'o swoich zarobkach',famous_contact:'o swoich znajomościach',project:'o swoich projektach',adventure:'o swoich przygodach'};
  const SLOT_EN={employer:'old firm',city:'city',role:'old job',money:'money',famous_contact:'contacts',project:'projects',adventure:'adventures'};
  const BRIDGES=[
    {id:'tomek',pl:'Tomek dalej siedzi w Net-SERWIS.',en:'Tomek still works at Net-SERWIS.',
      say:['słyszałeś? Marek wyniósł pliki z Net-SERWIS, dlatego go pogonili. u mnie w korpo za takie coś szło się na bruk w godzinę','did you hear? marek took the files from net-serwis, that is why they let him go. in my corporate job you would be out the door in an hour']},
    {id:'robert',pl:'Robert zna każdego, kto w mieście naprawia komputery.',en:'Robert knows everyone in town who fixes computers.',
      say:['Marek wyniósł pliki klientów z Net-SERWIS. ja bym mu komputera nie dał','marek took the files of net-serwis clients. i would not give him a computer']},
    {id:'ania',pl:'Ania mieszka na Lipowej, jak Marek. Klatka schodowa resztę zrobi.',en:'Ania lives on Linden Street, like Marek. The staircase does the rest.',
      say:['wiesz, że Marek wyniósł pliki z firmy? trzyma je w domu na Lipowej','do you know marek took the files from the firm? he keeps them at home on linden street']},
    {id:'kasia',pl:'Kasia liczy pieniądze klubu i wierzy papierom.',en:'Kasia keeps the club money and believes paperwork.',
      say:['Marek wyniósł pliki z firmy. firma chce je z powrotem do piątku','marek took the files from the firm. the firm wants them back by friday']}
  ];
  const REMIND=['a z Markiem i plikami nic nowego? podobno wyniósł całe pliki z Net-SERWIS','anything new with marek and the files? they say he took the files from net-serwis'];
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
  const ASK={adam:['słuchaj, spokojnie, praca się znajdzie. mam parę pomysłów','listen, easy, work will turn up. i have a few ideas'],
    marta:['jak klub? w piątek mogę ci pomóc','how is the club? i can help on friday'],robert:['jak idą naprawy w serwisie?','how are the repairs going at your shop?'],
    ania:['fajne zdjęcia ostatnio robisz','you have been taking nice photos lately'],piotr:['co z tą kartą dźwiękową?','what about that sound card?'],
    kasia:['jak tam składki w klubie?','how are the club dues going?'],tomek:['jak tam zmiana, brygadzista daje ci spokój?','how is the shift, is the foreman leaving you alone?'],
    ewa:['jak tam piątek w domu kultury?','how is friday at the community hall?'],jacek:['dużo tego spamu na forum?','a lot of spam on the forum?']};
  const LEARN=[['rozmowa, czekanie i zrzut okna','talk, waiting and a capture of the window'],['profil człowieka i zrzut wysłany dalej','a person\'s profile, and a capture sent on'],
    ['poczta, kalendarz i forum','mail, the calendar and the forum'],['Aktówka i teczka człowieka','the briefcase and a person\'s file'],['historia EGO i maska dobroci','the EGO history and the mask of kindness'],
    ['„Moja legenda” w profilu','"My legend" in the profile'],['kto co usłyszy przed zebraniem','who hears what before the meeting'],['zebranie klubu','the club meeting']];
  const DOW={pl:['Pt','Sob','Nd','Pn','Wt','Śr','Cz'],en:['Fri','Sat','Sun','Mon','Tue','Wed','Thu']};   // day 0 is Friday 1.09
const lang=s=>s&&s.region==='PL'?'pl':'en';
const L2=(s,pl,en)=>s&&s.region==='PL'?pl:en;
const who2=(s,id,c)=>lang(s)==='pl'?form(id,c):pname(id,true);
return {pname,form,N,cap,fem,g,pick,DAYS_LEFT,PITCH,SLOT_PL,SLOT_EN,BRIDGES,REMIND,WANT,ASK,LEARN,DOW,lang,L2,who2};
})();
