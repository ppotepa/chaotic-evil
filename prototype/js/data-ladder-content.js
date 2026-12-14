'use strict';
/* LADDER_CONTENT_START */
const TOWN={name:"Wierzbin",paper:B("Kurier Wierzbiński","Wierzbin Courier")};

const NAME_FORMS={
  adam:{nom:"Marek",gen:"Marka",dat:"Markowi",acc:"Marka",ins:"Markiem",loc:"Marku"},
  marta:{nom:"Marta",gen:"Marty",dat:"Marcie",acc:"Martę",ins:"Martą",loc:"Marcie"},
  robert:{nom:"Robert",gen:"Roberta",dat:"Robertowi",acc:"Roberta",ins:"Robertem",loc:"Robercie"},
  ania:{nom:"Ania",gen:"Ani",dat:"Ani",acc:"Anię",ins:"Anią",loc:"Ani"},
  piotr:{nom:"Piotr",gen:"Piotra",dat:"Piotrowi",acc:"Piotra",ins:"Piotrem",loc:"Piotrze"},
  kasia:{nom:"Kasia",gen:"Kasi",dat:"Kasi",acc:"Kasię",ins:"Kasią",loc:"Kasi"},
  tomek:{nom:"Tomek",gen:"Tomka",dat:"Tomkowi",acc:"Tomka",ins:"Tomkiem",loc:"Tomku"},
  ewa:{nom:"Ewa",gen:"Ewy",dat:"Ewie",acc:"Ewę",ins:"Ewą",loc:"Ewie"},
  jacek:{nom:"Jacek",gen:"Jacka",dat:"Jackowi",acc:"Jacka",ins:"Jackiem",loc:"Jacku"}
};

const LADDER_TOPIC={
  files:{nom:B("pliki z firmy","the company files"),loc:B("plikach z firmy","the company files")},
  deposit:{nom:B("zaliczka za salę","the hall deposit"),loc:B("zaliczce za salę","the hall deposit")},
  drive:{nom:B("dysk z pudła","the old drive"),loc:B("dysku z pudła","the old drive")},
  photo:{nom:B("zdjęcie z piątku","Friday’s photo"),loc:B("zdjęciu z piątku","Friday’s photo")},
  handover:{nom:B("lista przekazanych plików","the file list"),loc:B("liście przekazanych plików","the file list")},
  rumour:{nom:B("wątek 218","thread 218"),loc:B("wątku 218","thread 218")},
  receipt:{nom:B("kwit z września","the September receipt"),loc:B("kwicie z września","the September receipt")},
  ownership:{nom:B("właściciel dysku","who owns the drive"),loc:B("właścicielu dysku","who owns the drive")},
  meeting:{nom:B("spotkanie klubu","the club meetup"),loc:B("spotkaniu klubu","the club meetup")},
  hall:{nom:B("sala numer 2","room 2"),loc:B("sali numer 2","room 2")},
  copies:{nom:B("stare rozmowy","the old conversations"),loc:B("starych rozmowach","the old conversations")},
  last:{nom:B("ostatni piątek","the last Friday"),loc:B("ostatnim piątku","the last Friday")},
  matter:{nom:B("ta sprawa","this matter"),loc:B("tej sprawie","this matter")},
  after:{nom:B("cisza po tym wszystkim","the quiet afterwards"),loc:B("ciszy po tym wszystkim","the quiet afterwards")}
};

const SPREAD={
  adam:["tomek","piotr","robert","jacek","marta","kasia","ania","ewa"],
  marta:["kasia","ania","piotr","robert","jacek","ewa","tomek","adam"],
  robert:["piotr","jacek","adam","ania","marta","kasia","tomek","ewa"],
  ania:["marta","kasia","piotr","robert","jacek","ewa","adam","tomek"],
  piotr:["robert","adam","ania","marta","kasia","jacek","tomek","ewa"],
  kasia:["marta","ania","ewa","piotr","robert","jacek","tomek","adam"],
  tomek:["adam","robert","piotr","jacek","marta","kasia","ania","ewa"],
  ewa:["kasia","marta","jacek","ania","robert","piotr","tomek","adam"],
  jacek:["robert","piotr","tomek","adam","marta","ania","kasia","ewa"]
};

const LADDER_LINES={
  whisper:[
    {c:B("sluchaj, tylko miedzy nami. ktos wspomnial cos o {n.loc} i o {t.loc}. podobno, bez szczegolow","listen, just between us. someone mentioned something about {n} and {t}. supposedly, no details"),
     p:B("Słuchaj, tylko między nami. Ktoś wspomniał coś o {n.loc} i o {t.loc}. Podobno, bez szczegółów.","Listen, just between us. Someone mentioned something about {n} and {t}. Supposedly, no details.")},
    {c:B("nie wiem czy wypada mowic, ale o {n.loc} krazy jakas dziwna wersja. chodzi o {t.loc}","dunno if i should say this, but there's a weird version going around about {n}. it's about {t}"),
     p:B("Nie wiem, czy wypada mówić, ale o {n.loc} krąży jakaś dziwna wersja. Chodzi o {t.loc}.","Not sure I should say this, but a strange version is going around about {n}. It's about {t}.")},
    {c:B("ciszej, ale ludzie zaczynaja pytac o {n.acc}. temat: {t}. nic pewnego, tak tylko mowie","keep it down, but people are starting to ask about {n}. topic: {t}. nothing certain, just saying"),
     p:B("Ciszej, ale ludzie zaczynają pytać o {n.acc}. Temat: {t}. Nic pewnego, tak tylko mówię.","Keep it down, but people are starting to ask about {n}. Topic: {t}. Nothing certain, just saying.")},
    {c:B("moze to nic, ale ktos rzucil w rozmowie imie {n.gen} i slowa o {t.loc}. dziwnie to zabrzmialo","might be nothing, but someone dropped {n}'s name in a chat along with something about {t}. sounded off"),
     p:B("Może to nic, ale ktoś rzucił w rozmowie imię {n.gen} i słowa o {t.loc}. Dziwnie to zabrzmiało.","Might be nothing, but someone dropped {n}'s name in a conversation along with something about {t}. It sounded off.")}
  ],
  gossip:[
    {c:B("teraz juz cala paczka gada o {n.loc}. temat: {t}. kazdy zna inna wersje","now the whole gang is talking about {n}. topic: {t}. everyone has a different version"),
     p:B("Teraz już cała paczka mówi o {n.loc}. Temat: {t}. Każdy zna inną wersję.","Now the whole group is talking about {n}. Topic: {t}. Everyone has a different version.")},
    {c:B("wszyscy znajomi cos juz wiedza o {n.loc} i o {t.loc}. nikt nic nie wie na pewno, ale gadaja","all our friends know something about {n} and {t} by now. nobody knows for sure, but they talk"),
     p:B("Wszyscy znajomi coś już wiedzą o {n.loc} i o {t.loc}. Nikt nie wie nic na pewno, ale mówią.","All our friends know something about {n} and {t} by now. Nobody knows anything for sure, but they talk.")},
    {c:B("dotarlo do mnie to samo co do reszty: {n} i {t}. nie wiem co o tym myslec","it reached me too, same as everyone: {n} and {t}. no idea what to think"),
     p:B("Dotarło do mnie to samo co do reszty: {n} i {t}. Nie wiem, co o tym myśleć.","It reached me too, same as everyone: {n} and {t}. I don't know what to think.")},
    {c:B("w paczce od rana tylko o {n.loc} i o {t.loc}. ciezko sie w tym polapac","the gang's been on about {n} and {t} since morning. hard to keep track"),
     p:B("W paczce od rana tylko o {n.loc} i o {t.loc}. Ciężko się w tym połapać.","The group's been on about {n} and {t} since morning. Hard to keep track.")}
  ],
  talked:[
    {c:B("u nas ludzie rozmawiaja o {n.loc} i o {t.loc}. nie chce niczego oceniac, ale wiesz jak jest","people here are talking about {n} and {t}. not judging anything, but you know how it is"),
     p:B("U nas ludzie rozmawiają o {n.loc} i o {t.loc}. Nie chcę niczego oceniać, ale wiesz, jak jest.","People here are talking about {n} and {t}. I don't want to judge anything, but you know how it is.")},
    {c:B("temat {n.gen} wrocil dzisiaj u nas przy ludziach. {t}. nikt nic nie udowodnil, a gadali dlugo","{n} came up again today in front of everyone. {t}. nobody proved anything, but they talked a long time"),
     p:B("Temat {n.gen} wrócił dzisiaj u nas przy ludziach. {t}. Nikt niczego nie udowodnił, a rozmowa trwała długo.","{n} came up again today in front of everyone. {t}. Nobody proved anything, but the talk went on a long time.")},
    {c:B("dzis kilka osob pytalo mnie o {n.acc} i o {t.loc}. mowie ze nic nie wiem, ale pytaja dalej","a few people asked me about {n} and {t} today. i say i don't know, they keep asking"),
     p:B("Dziś kilka osób pytało mnie o {n.acc} i o {t.loc}. Mówię, że nic nie wiem, ale pytają dalej.","A few people asked me about {n} and {t} today. I say I don't know, but they keep asking.")},
    {c:B("dla jasnosci: {n} jest u nas na ustach, sprawa: {t}. ja sie nie wypowiadam","for the record: {n} is the talk of the place, issue: {t}. i'm staying out of it"),
     p:B("Dla jasności: {n} jest u nas na ustach, sprawa: {t}. Ja się nie wypowiadam.","For the record: {n} is the talk of the place, issue: {t}. I'm staying out of it.")}
  ],
  rift:[
    {c:B("w domu zaczeli pytac o {t.loc}. nie wiem skad, ale juz nie jest spokojnie","they started asking about {t} at home. no idea where from, but it's not calm anymore"),
     p:B("W domu zaczęli pytać o {t.loc}. Nie wiem skąd, ale już nie jest spokojnie.","They started asking about {t} at home. I don't know where from, but it isn't calm anymore.")},
    {c:B("rodzina dopytuje o {t.loc}. przy kolacji robi sie dziwnie cicho. nie wiem co mowic","family keeps asking about {t}. dinner gets weirdly quiet. don't know what to say"),
     p:B("Rodzina dopytuje o {t.loc}. Przy kolacji robi się dziwnie cicho. Nie wiem, co mówić.","My family keeps asking about {t}. Dinner gets strangely quiet. I don't know what to say.")},
    {c:B("w domu atmosfera jak przed burza. pytaja mnie o {t.loc}, a ja nie wiem co odpowiadac","mood at home is like before a storm. they ask me about {t} and i don't know what to answer"),
     p:B("W domu atmosfera jak przed burzą. Pytają mnie o {t.loc}, a ja nie wiem, co odpowiadać.","The mood at home is like before a storm. They ask me about {t} and I don't know what to answer.")},
    {c:B("dzis w domu pytania. ktos z rodziny cos slyszal o {t.loc}. czy mam sie tlumaczyc?","questions at home today. someone in the family heard something about {t}. should i explain myself?"),
     p:B("Dziś w domu same pytania. Ktoś z rodziny coś słyszał o {t.loc}. Czy mam się tłumaczyć?","Nothing but questions at home today. Someone in the family heard something about {t}. Should I explain myself?")}
  ],
  confront:[
    {c:B("musze zapytac wprost: kto zaczal gadac o {t.loc}? ty cos wiesz?","gotta ask straight: who started talking about {t}? do you know anything?"),
     p:B("Muszę zapytać wprost: kto zaczął mówić o {t.loc}? Ty coś wiesz?","I have to ask you straight: who started talking about {t}? Do you know anything?")},
    {needs:'spread',c:B("ktos to rozniosl. {t}. wiesz od kogo to poszlo?","someone spread it. {t}. know where it came from?"),
     p:B("Ktoś to rozniósł. {t}. Wiesz, od kogo to poszło?","Someone spread it. {t}. Do you know where it came from?")},
    {c:B("prosze, powiedz szczerze: skad sie wzielo to wszystko o {t.loc}? kto to zaczal?","please, tell me honestly: where did all this about {t} come from? who started it?"),
     p:B("Proszę, powiedz szczerze: skąd się wzięło to wszystko o {t.loc}? Kto to zaczął?","Please, tell me honestly: where did all this about {t} come from? Who started it?")},
    {c:B("wiem ze rozmawiasz z wieloma ludzmi. kto pierwszy powiedzial cos o {t.loc}?","i know you talk to a lot of people. who was the first to say something about {t}?"),
     p:B("Wiem, że rozmawiasz z wieloma ludźmi. Kto pierwszy powiedział coś o {t.loc}?","I know you talk to a lot of people. Who was the first to say anything about {t}?")}
  ],
  reversal:[
    {needs:'spread',c:B("wszystko wyjasnione, ludzie wierza w moja wersje. dziwne tylko, ze ktos tak dokladnie to roznosil","all cleared up, people believe my side. weird only that someone spread it so carefully"),
     p:B("Wszystko wyjaśnione, ludzie wierzą w moją wersję. Dziwne tylko, że ktoś tak dokładnie to roznosił.","All cleared up, people believe my side. Strange only that someone spread it so carefully.")},
    {needs:'spread',c:B("sprawa o {t.loc} zalatwiona, wszystko sie zgadza. ale ktos chyba chcial, zeby bylo glosno","the thing about {t} is settled, everything checks out. but someone clearly wanted it loud"),
     p:B("Sprawa wyjaśniona, wszystko się zgadza. Ale ktoś chyba chciał, żeby było głośno.","Settled, everything checks out. But someone clearly wanted it loud.")},
    {needs:'spread',c:B("juz po wszystkim, ludzie przepraszaja. tylko dalej nie wiem, kto to puscil w obieg i po co","it's over, people are apologizing. i still don't know who put it out there or why"),
     p:B("Już po wszystkim, ludzie przepraszają. Tylko dalej nie wiem, kto to puścił w obieg i po co.","It's over, people are apologizing. I still don't know who put it out there or why.")},
    {needs:'spread',c:B("okazalo sie ze nie bylo czego ukrywac. za to wyglada na to, ze ktos rozpowiadal to celowo","turns out there was nothing to hide. what's more, looks like somebody spread it on purpose"),
     p:B("Okazało się, że nie było czego ukrywać. Za to wygląda na to, że ktoś rozpowiadał to celowo.","It turned out there was nothing to hide. What's more, it looks like someone spread it on purpose.")},
    {c:B("sprawa o {t.loc} wyjasniona, ludzie juz wiedza, jak jest naprawde. dzieki, ze trzymales moja strone","the thing about {t} is cleared up, people know how it really is now. thanks for taking my side"),
     p:B("Sprawa wyjaśniona, ludzie wiedzą już, jak jest naprawdę. Dziękuję, że stanąłeś po mojej stronie.","It is cleared up, people know how it really is now. Thank you for taking my side.")}
  ],
  busted:[
    {c:B("ten zrzut od ciebie jest ucienty od gory. nie widac od czego zaczela sie rozmowa z {n.ins}","that screenshot from you is cropped at the top. you can't see how the chat with {n} started"),
     p:B("Ten zrzut od ciebie jest ucięty od góry. Nie widać, od czego zaczęła się rozmowa z {n.ins}.","That screenshot from you is cropped at the top. You can't see how the conversation with {n} began.")},
    {c:B("zrzut ekranu bez poczatku rozmowy to zaden dowod. brakuje wszystkiego co bylo przed. w sprawie {n.gen} to zmienia wszystko","a screenshot without the start of the chat proves nothing. everything before is missing. for {n} that changes everything"),
     p:B("Zrzut ekranu bez początku rozmowy to żaden dowód. Brakuje wszystkiego, co było przed. W sprawie {n.gen} to zmienia wszystko.","A screenshot without the start of the conversation proves nothing. Everything before it is missing. For {n} that changes everything.")},
    {c:B("patrze na ten zrzut i brakuje poczatku rozmowy z {n.ins}. ktos go przyciol i nie wyglada to na przypadek","looking at that screenshot and the start of the chat with {n} is missing. somebody trimmed it and it doesn't look accidental"),
     p:B("Patrzę na ten zrzut i brakuje początku rozmowy z {n.ins}. Ktoś go przyciął i nie wygląda to na przypadek.","Looking at that screenshot, the start of the conversation with {n} is missing. Someone trimmed it, and it doesn't look accidental.")},
    {c:B("ten obrazek z rozmowy jest przyciety. widac po pierwszych linijkach ze brakuje kontekstu. nie biore w tym udzialu","that chat image is cropped. first lines show the context is missing. i'm not part of this"),
     p:B("Ten obrazek z rozmowy jest przycięty. Po pierwszych linijkach widać, że brakuje kontekstu. Nie biorę w tym udziału.","That chat image is cropped. The first lines show the context is missing. I'm not taking part in this.")}
  ],
  cutoff:[
    {c:B("od kilku dni nie moge sie dodzwonic do {n.gen}. nie odbiera, nie odpisuje, martwie sie","i haven't been able to reach {n} for days. no answer, no reply, i'm worried"),
     p:B("Od kilku dni nie mogę się dodzwonić do {n.gen}. Nie odbiera, nie odpisuje, martwię się.","I haven't been able to reach {n} for days. No answer, no reply, I'm worried.")},
    {c:B("pisze do {n.gen} na gg i cisza. nie widze {n.gen} na miescie, wiesz cos?","i write to {n} on chat and get silence. i don't see {n} around town, do you know anything?"),
     p:B("Piszę do {n.gen} na GG i cisza. Nie widuję {n.gen} w mieście. Wiesz coś?","I write to {n} on chat and get silence. I don't see {n} around town. Do you know anything?")},
    {c:B("dzwonie do {n.gen} i nic. nie odbiera i nie oddzwania","i keep calling {n} and nothing. no answer and no call back"),
     p:B("Dzwonię do {n.gen} i nic. Nie odbiera i nie oddzwania.","I keep calling {n} and nothing. No answer and no call back.")},
    {c:B("jestem pod drzwiami {n.gen} i nikt nie otwiera. status wylaczony, martwie sie","i'm at {n}'s door and nobody opens. status is off, i'm worried"),
     p:B("Jestem pod drzwiami {n.gen} i nikt nie otwiera. Status wyłączony, martwię się.","I'm at {n}'s door and nobody opens. Status is off, I'm worried.")}
  ],
  ruined:[
    {c:B("wyjezdzam. nic mnie tu juz nie trzyma. {town} juz nie jest moim miejscem","leaving. nothing keeps me here anymore. {town} isn't my place now"),
     p:B("Wyjeżdżam. Nic mnie tu już nie trzyma. {town} już nie jest moim miejscem.","I'm leaving. Nothing keeps me here anymore. {town} isn't my place now.")},
    {c:B("ostatnia wiadomosc stad. jutro rano pierwszy autobus, reszte zalatwi rodzina","last message from here. first bus tomorrow morning, family will sort out the rest"),
     p:B("Ostatnia wiadomość stąd. Jutro rano pierwszy autobus, resztę załatwi rodzina.","Last message from here. First bus tomorrow morning, family will take care of the rest.")},
    {c:B("nie bede nic tlumaczyc. wszystkie drzwi tutaj sa zamkniete, wiec wyjezdzam. dbaj o siebie","won't explain anything. every door here is shut, so i'm going. take care"),
     p:B("Nie będę nic tłumaczyć. Wszystkie drzwi tutaj są zamknięte, więc wyjeżdżam. Dbaj o siebie.","I won't explain anything. Every door here is shut, so I'm going. Take care.")},
    {c:B("wyjazd. tam gdzie jade nikt nie bedzie pytal o {t.loc}. powodzenia","going away. where i'm headed nobody will ask about {t}. good luck"),
     p:B("Wyjazd. Tam, gdzie jadę, nikt nie będzie pytał o {t.loc}. Powodzenia.","Going away. Where I'm headed nobody will ask about {t}. Good luck.")}
  ]
};

const LADDER_MAIL={
  doubted:[
    {from:"org",s:B("Prośba o informacje","Request for information"),
     b:B("Dzień dobry,\nDotyczy: {n}, {t}.\nWpłynęły do nas pytania w tej sprawie. Prosimy o przekazanie informacji, którymi Państwo dysponują.\nZ poważaniem","Hello,\nRe: {n}, {t}.\nWe have received questions on this matter. Please share any information you have.\nSincerely")},
    {from:"org",s:B("Wyjaśnienie sprawy","Clarification of a matter"),
     b:B("Dzień dobry,\nChcemy uporządkować informacje o {n.loc} i o {t.loc}. Prosimy o krótką odpowiedź na ten adres.\nPozdrawiamy","Hello,\nWe are trying to sort out the facts about {n} and {t}. Please send a short reply to this address.\nRegards")},
    {from:"org",s:B("Zapytanie w sprawie {n.gen}","Inquiry concerning {n}"),
     b:B("Dzień dobry,\nW związku z pytaniami o {n.acc} zwracamy się o informacje na temat: {t}. Nie wyciągamy żadnych wniosków przed otrzymaniem odpowiedzi.\nDziękujemy","Hello,\nIn light of questions about {n}, we ask for information on: {t}. We draw no conclusions before receiving your reply.\nThank you")}
  ],
  cornered:[
    {from:"org",s:B("Decyzja w sprawie {n.gen}","Decision regarding {n}"),
     b:B("Dzień dobry,\nInformujemy, że dotychczasowe ustalenia z {n.ins} zostają zawieszone do odwołania. Decyzja ma charakter organizacyjny.\nZ poważaniem","Hello,\nWe inform you that existing arrangements with {n} are suspended until further notice. The decision is administrative.\nSincerely")},
    {from:"org",s:B("Zawiadomienie","Notice"),
     b:B("Dzień dobry,\nW związku z wcześniejszą korespondencją o {t.loc} uprawnienia {n.gen} zostają wycofane. Od decyzji można się odwołać na piśmie.\nPozdrawiamy","Hello,\nFollowing earlier correspondence about {t}, the privileges of {n} are withdrawn. The decision may be appealed in writing.\nRegards")},
    {from:"org",s:B("Zakończenie ustaleń","End of arrangements"),
     b:B("Dzień dobry,\nInformujemy o zakończeniu dotychczasowej współpracy, rezerwacji i dostępów związanych z {n.ins}.\nZ poważaniem","Hello,\nWe inform you that existing cooperation, bookings and access related to {n} have ended.\nSincerely")},
    {from:"org",s:B("Wycofanie rezerwacji","Withdrawal of booking"),
     b:B("Dzień dobry,\nRezerwacje i członkostwo {n.gen} zostają wycofane do czasu wyjaśnienia sprawy. Nie jest to ocena, a wyłącznie decyzja porządkowa.\nPozdrawiamy","Hello,\nBookings and membership for {n} are withdrawn pending clarification. This is not a verdict, only a procedural decision.\nRegards")}
  ],
  street:[
    {from:"street",s:B("Tak tylko piszę","Just writing to say"),
     b:B("Ludzie różnie mówią o {n.loc}. Podobno chodzi o {t.loc}. Ja nic nie twierdzę, ale sąsiedzi pytają, więc dla porządku piszę.","People say all sorts of things about {n}. Supposedly it's about {t}. I'm not claiming anything, but neighbors ask, so I'm writing.")},
    {from:"street",s:B("Co mówią w sklepie","What they say at the shop"),
     b:B("Przy kasie słychać rozmowy o {n.loc}. Że niby {t}. Nikt nic nie widział, ale każdy coś słyszał. Ciężka sprawa.","You can hear talk about {n} at the checkout. Something about {t}. Nobody saw anything, but everybody heard something. Awkward business.")},
    {from:"street",s:B("Ogłoszenia parafialne, dopisek","Parish notices, addendum"),
     b:B("Po mszy ludzie rozmawiali o {n.loc}. Przypominamy o wstrzemięźliwości w słowach, zwłaszcza w sprawie: {t}.","After Mass people were talking about {n}. A reminder to be careful with words, especially about: {t}.")},
    {from:"street",s:B("Od sąsiadki z trzeciego","From the neighbor in 3"),
     b:B("Dzień dobry, wolę nie podpisywać się z nazwiska. Mówi się, że z {n.ins} coś jest nie tak, chodzi o {t.loc}. Nie wiem, co o tym myśleć.","Hello, I'd rather not sign my name. People say something is off with {n}, about {t}. I don't know what to think.")}
  ]
};

const LADDER_STREET={
  forum:[
    {t:B("Co się dzieje z {n.ins}?","What's going on with {n}?"),
     p:B("Ludzie piszą o {n.loc} i o {t.loc}. Nic nie jest potwierdzone. Prosimy o spokój i o niepodawanie nazwisk bez pewności. Moderacja.","People are posting about {n} and {t}. Nothing is confirmed. Please stay calm and don't name names without certainty. Moderation.")},
    {t:B("Wątek: sprawa {n.gen}","Thread: the {n} matter"),
     p:B("Kolejny wątek o {n.loc}. Zamykam komentarze po północy. Przypominam, że nikt tu niczego nie udowodnił, a temat to: {t}.","Another thread about {n}. Comments close after midnight. Reminder: nobody here has proved anything, and the topic is: {t}.")},
    {t:B("Czy ktoś coś wie o {n.loc}?","Does anyone know anything about {n}?"),
     p:B("Pytanie bez odpowiedzi. Padają różne wersje o {t.loc}, żadna bez zastrzeżeń. Proszę o rozsądek i o nieudostępnianie cudzych rozmów.","A question with no answer. Various versions about {t} are posted, none without caveats. Please be sensible and don't share other people's chats.")}
  ],
  paper:[
    {t:B("Głosy z miasta","Voices from town"),
     p:B("Do redakcji napływają listy w sprawie {n.gen}. Redakcja nie ocenia, nie potwierdza i prosi o ostrożność w słowach.","Letters about {n} are reaching the editors. The paper does not judge or confirm anything and asks for care in words.")},
    {t:B("Plotki nie są faktami","Rumors are not facts"),
     p:B("W Wierzbinie od tygodni mówi się o {n.loc}. Nie ma żadnego rozstrzygnięcia w sprawie: {t}. Prosimy o spokój.","In Wierzbin people have been talking about {n} for weeks. There is no ruling on: {t}. We ask for calm.")},
    {t:B("Listy do redakcji","Letters to the editor"),
     p:B("Czytelnicy pytają o {n.acc} i o {t.loc}. Nie publikujemy domysłów. Sprawa pozostaje otwarta.","Readers ask about {n} and {t}. We don't print guesses. The matter remains open.")}
  ],
  ruinedForum:[
    {t:B("Pożegnanie: {n}","Farewell: {n}"),
     p:B("Dowiedzieliśmy się, że {n} opuszcza {town}. Niech każdy zastanowi się, co powiedział, zanim napisze coś więcej.","We hear that {n} is leaving {town}. Everyone may think about what they said before posting more.")},
    {t:B("{n} już tu nie mieszka","{n} no longer lives here"),
     p:B("Informacja bez komentarza: {n} wyjeżdża z miasta. Wątki o {n.loc} zostają zamknięte. Moderacja.","For the record, without comment: {n} is leaving town. Threads about {n} are closed. Moderation.")},
    {t:B("Koniec dyskusji","End of discussion"),
     p:B("Wątek zamknięty. {n} podobno już wyjeżdża, a teraz nikt nie chce rozmawiać o {t.loc}. Szkoda.","Thread closed. {n} is apparently leaving, and now nobody wants to talk about {t}. A pity.")}
  ]
};

const LADDER_DESC={
  cutoff:[B("...","..."),B("nie ma mnie","not here"),B("proszę o spokój","need some quiet"),B("poza zasięgiem","out of range")],
  ruined:[B("wyjazd","gone"),B("tu mnie już nie ma","not here anymore"),B("do zobaczenia kiedyś","see you someday"),B("daleko stąd","far from here")]
};

const LADDER_EPILOGUE=[
  B("{n} mieszka teraz we Wrocławiu u siostry. Listy do {town} przestały przychodzić.","{n} now lives in Wrocław with a sister. Letters to {town} stopped coming."),
  B("{n} pracuje w Irlandii, w Dublinie, przy remontach. Telefon z Polski odbiera rzadko.","{n} works in Ireland, in Dublin, in construction. Rarely answers calls from Poland."),
  B("{n} jest w Anglii z kolegą z liceum, praca na magazynie. W {town} nikt nie pyta.","{n} left for England with a high school friend, warehouse work. In {town} nobody asks."),
  B("{n} zaczyna od nowa w Warszawie, na wynajętym pokoju. Do {town} wraca tylko na święta, jeśli w ogóle.","{n} starts over in Warsaw, in a rented room. Comes back to {town} only for holidays, if at all."),
  B("{n} pracuje w Niemczech u dalekiej rodziny. Wysyła kartki, ale bez nadawcy.","{n} works in Germany for distant relatives. Sends postcards, but with no return address.")
];

// Who a thread belongs to, who types casually, and the filler that puts names and topics into the authored lines.
const LADDER_ORG={adam:'firm',tomek:'firm',kasia:'club',marta:'club',piotr:'club',ania:'club',ewa:'hall',jacek:'club',robert:'club'};
const LADDER_PLACE=new Set(['marta','kasia','jacek','robert','ewa','tomek']);
const LADDER_CASUAL=new Set(['adam','robert','piotr','tomek','jacek','ania']);
const ladderSubject=key=>key==='handover'?'adam':STORY.find(e=>e.key===key)?.focus;
function ladderFill(pair,ctx){
  const out=[0,1].map(i=>String(pair[i]??'').replace(/\{(n|k|t|town)(?:\.(\w+))?\}/g,(m,w,c)=>{
    if(w==='town')return TOWN.name;
    if(w==='t'){const t=LADDER_TOPIC[ctx.key];return t?(c==='loc'?t.loc:t.nom)[i]:m}
    const id=w==='n'?ctx.n:ctx.k,person=state.contacts[id];
    if(!person)return m;
    return i===0?(NAME_FORMS[id]?.[c||'nom']??person.name):person.en;
  }));
  return B(out[0],out[1]);
}
// Deterministic rotation by subject, stage and episode. c = casual speaker, p = proper speaker.
function ladderPick(list,th,speaker,ctx={}){
  const pool=list.filter(e=>!e.needs||(e.needs==='spread'&&ctx.spread)),free=list.filter(e=>!e.needs),use=pool.length?pool:free.length?free:list;
  const i=Object.keys(PEOPLE).indexOf(th.subject)+th.stage+STORY.findIndex(e=>e.key===th.key);
  const e=use[((i%use.length)+use.length)%use.length];
  return e.c?(LADDER_CASUAL.has(speaker)?e.c:e.p??e.c):e;
}
/* LADDER_CONTENT_END */
