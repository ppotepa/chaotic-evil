'use strict';
const PEOPLE={
 adam:{name:'Marek',en:'Marek',initial:'M',nick:'marek_84',usNick:'marek84',status:'online',params:[76,66,79,63,67,65],role:B('Były technik w firmie, majsterkowicz.','Former company technician, tinkerer.')},
 marta:{name:'Marta',en:'Marta',initial:'M',nick:'marta.k',usNick:'marta.k',status:'online',params:[82,72,84,76,71,55],role:B('Organizuje spotkania klubu Piksel.','Organizes meetings at the Pixel club.')},
 robert:{name:'Robert',en:'Robert',initial:'R',nick:'rob_pc',usNick:'rob_pc',status:'away',params:[50,48,80,83,74,45],role:B('Naprawia komputery, administrator techniczny forum.','Repairs PCs, the forum’s technical admin.')},
 ania:{name:'Ania',en:'Ania',initial:'A',nick:'ania_86',usNick:'ania86',status:'online',params:[86,78,81,66,64,61],role:B('Studentka, fotografuje spotkania.','Student, takes pictures at meetings.')},
 piotr:{name:'Piotr',en:'Piotr',initial:'P',nick:'piotrek',usNick:'piotrek',status:'online',params:[67,60,74,61,68,58],role:B('Pożycza sprzęt, zbiera części.','Lends equipment, collects parts.')},
 kasia:{name:'Kasia',en:'Kasia',initial:'K',nick:'kasia_k',usNick:'kasia_k',status:'away',params:[72,63,88,77,73,53],role:B('Prowadzi finanse małego klubu.','Keeps the small club’s accounts.')},
 tomek:{name:'Tomek',en:'Tomek',initial:'T',nick:'tomek_x',usNick:'tomek_x',status:'online',params:[58,48,71,72,79,49],role:B('Dawny współpracownik Marka, dalej na zmiany w serwisie Net-SERWIS.','Marek’s former coworker, still on shifts at the Net-SERWIS service desk.')},
 ewa:{name:'Ewa',en:'Ewa',initial:'E',nick:'ewa.p',usNick:'ewa.p',status:'offline',params:[81,70,91,85,80,47],role:B('Koordynatorka sali w domu kultury.','Coordinates the community hall.')},
 jacek:{name:'Jacek',en:'Jacek',initial:'J',nick:'j4cek',usNick:'j4cek',status:'away',params:[64,57,79,80,75,51],role:B('Moderator forum, pracuje na zmiany.','Forum moderator, works shifts.')}
};
// Public profile data: what a person shows the town (number, screen name, age, home, work, interests, self-presentation).
// Self-presented lines may boast or hide; they are not the engine's notes. Brands are placeholders.
const PEOPLE_PROFILE={
 adam:{num:4821907,screen:'mark84_tinker',age:22,
  home:B('Wierzbin, ul. Lipowa','Wierzbin, Linden Street'),work:B('Właśnie odszedł z Net-SERWIS, szuka pracy','Just left Net-SERWIS, looking for work'),
  interests:[B('lutowanie i stare radia','soldering and old radios'),B('notatki i skrypty','notes and scripts'),B('piwo w piątek','Friday beer')],
  about:B('Naprawię wszystko, co ma wtyczkę. Szukam czegoś nowego.','I fix anything with a plug. Looking for something new.'),
  knowsIt:B('Od kilku dni pisze z nim na komunikatorze.','Has been chatting with it on the messenger for a few days.')},
 marta:{num:3306145,screen:'martha_pixel',age:31,
  home:B('Wierzbin, osiedle, blisko rynku','Wierzbin, the estate near the market square'),work:B('Biuro w szkole, po godzinach organizatorka w domu kultury','School office clerk, community hall organiser after hours'),
  interests:[B('klub Piksel i spotkania','the Pixel club and its meetings'),B('rośliny na balkonie','balcony plants'),B('niedzielne spacery','Sunday walks')],
  about:B('Wszyscy wiedzą, gdzie mnie szukać: czwartek, klub Piksel!','Everyone knows where to find me: Thursday, Pixel club!'),
  knowsIt:B('Poznała go przez Marka, mniej więcej od miesiąca.','Met it through Marek, about a month ago.')},
 robert:{num:6159382,screen:'rob_pc_fixit',age:29,
  home:B('Wierzbin, osiedle przy rynku','Wierzbin, estate by the market square'),work:B('Naprawa komputerów (stoisko przy rynku), techniczny admin forum','PC repair (a stall on the market square), the forum’s technical admin'),
  interests:[B('overclocking','overclocking'),B('serwery i logi','servers and logs'),B('stare gry LAN','old LAN games')],
  about:B('Komputer nie działa? Pisz. Dane klientów święte (prawie).','PC broken? Write me. Customer data is sacred (almost).'),
  knowsIt:B('Zna go z forum, od zeszłego lata.','Knows it from the forum, since last summer.')},
 ania:{num:2740618,screen:'anna86_lens',age:20,
  home:B('Wierzbin, ul. Lipowa','Wierzbin, Linden Street'),work:B('Studentka, wieczorami w klubie Piksel','Student, evenings at the Pixel club'),
  interests:[B('fotografia','photography'),B('zdjęcia ze spotkań','pictures from the meetings'),B('płyty indie','indie CDs')],
  about:B('Robię zdjęcia, których nikt nie prosił. Uśmiechnij się!','I take pictures nobody asked for. Smile!'),
  knowsIt:B('Poznali się w klubie Piksel kilka tygodni temu.','Met at the Pixel club a few weeks ago.')},
 piotr:{num:5083274,screen:'pete_garage',age:26,
  home:B('Wierzbin, dom na skraju osiedla','Wierzbin, a house at the edge of the estate'),work:B('Warsztat i garaż, dorywcze naprawy','Workshop and garage, odd repair jobs'),
  interests:[B('części i zasilacze','parts and power supplies'),B('rowery','bicycles'),B('wyprzedaże sprzętu','gear sales')],
  about:B('Mam w garażu wszystko. Pytaj, pożyczę.','I have everything in the garage. Ask, I will lend.'),
  knowsIt:B('Pożyczył mu kiedyś kabel; zna go od klubu.','Once lent it a cable; knows it from the club.')},
 kasia:{num:1927456,screen:'kate_ledger',age:33,
  home:B('Wierzbin, blok przy rynku','Wierzbin, a block by the market square'),work:B('Bank (biuro), księgowa małego klubu','Bank office, keeps the small club’s accounts'),
  interests:[B('porządek w papierach','tidy paperwork'),B('rodzinne wypady','family outings'),B('krzyżówki','crosswords')],
  about:B('Rachunek się zgadza albo go szukam.','The books balance, or I find out why.'),
  knowsIt:B('Zna go z klubu, od wiosny.','Knows it from the club, since spring.')},
 tomek:{num:7416039,screen:'tom_x_shift',age:28,
  home:B('Wierzbin, wynajęte mieszkanie koło Net-SERWIS','Wierzbin, a rented flat near Net-SERWIS'),work:B('Obsługa klienta w Net-SERWIS, zmiany','Service desk at Net-SERWIS, shifts'),
  interests:[B('piłka i piwo','football and beer'),B('forum o samochodach','a car forum'),B('spanie po zmianie','sleeping after a shift')],
  about:B('Pracuję, odpoczywam, nie wchodzę w drogę.','I work, I rest, I stay out of the way.'),
  knowsIt:B('Zna go tylko z komunikatora, od niedawna.','Knows it only from the messenger, recently.')},
 ewa:{num:3892760,screen:'eve_hall',age:41,
  home:B('Wierzbin, centrum, z ojcem','Wierzbin, the centre, with her father'),work:B('Koordynatorka sali w domu kultury','Coordinator of the community hall'),
  interests:[B('grafik sali i porządek','the hall schedule and order'),B('niedzielna msza','Sunday mass'),B('ogródek','a small garden')],
  about:B('Sala jest dla wszystkich, ale według grafiku.','The hall is for everyone, but by the schedule.'),
  knowsIt:B('Zna go jako użytkownika sali, od jesieni.','Knows it as a hall user, since autumn.')},
 jacek:{num:8205731,screen:'j4ck_mod',age:30,
  home:B('Wierzbin, mieszkanie na skraju miasta','Wierzbin, a flat on the edge of town'),work:B('Zakład, zmiana nocna; moderator forum','The plant, night shift; forum moderator'),
  interests:[B('kulturalna dyskusja','civil discussion'),B('muzyka w słuchawkach','music on headphones'),B('sen w dzień','sleeping by day')],
  about:B('Kulturalnie. Regulamin jest jeden.','Keep it civil. There is one set of rules.'),
  knowsIt:B('Zna go z forum, od półtora roku.','Knows it from the forum, for a year and a half.')}
};
for(const id of Object.keys(PEOPLE_PROFILE))Object.assign(PEOPLE[id],PEOPLE_PROFILE[id]);
// The file card (Teczka, briefcase.js): when a person is around and how they write, in words. Read-only; it follows PRESENCE.ROUTINE and the style of each person's lines.
const PEOPLE_FILE={
 adam:{want:B('Roboty, nie współczucia. Chce czegoś konkretnego.','Work, not sympathy. He wants something concrete.'),routine:B('Wieczorami przy komputerze; przerwa około 20:30, po 23:30 znika.','At the computer in the evenings; a break around 8:30 pm, gone after 11:30 pm.'),style:B('Krótko, małymi literami, bez polskich znaków.','Short, lowercase, no Polish letters.')},
 marta:{want:B('Pomocy przy klubie.','Help with the club.'),routine:B('W tygodniu zajęta do 19:00, potem na komunikatorze do późna; w weekend do 21:00.','Busy until 7 pm on weekdays, then online until late; weekends until 9 pm.'),style:B('Pełnymi zdaniami, poprawną polszczyzną, zawsze o klubie.','Full sentences, correct Polish, always about the club.')},
 robert:{want:B('Szacunku dla swojej roboty.','Respect for his work.'),routine:B('W tygodniu w sklepie do 20:00, potem online; w weekend cały wieczór.','At the stall until 8 pm on weekdays, then online; all evening at weekends.'),style:B('Sucho i krótko, małymi literami, bez polskich znaków; czasem :P.','Dry and short, lowercase, no Polish letters; sometimes :P.')},
 ania:{want:B('Miejsca na swoje zdjęcia.','A place for her pictures.'),routine:B('W tygodniu online, przerwa około 20:30; w weekend dopiero po 22:00.','Online on weekdays with a break around 8:30 pm; at weekends only after 10 pm.'),style:B('Szybko, małymi literami, z uśmiechami, bez polskich znaków.','Fast, lowercase, with smileys, no Polish letters.')},
 piotr:{want:B('Części i garażu: tym żyje.','Parts and the garage: that is what he lives for.'),routine:B('W tygodniu online do 22:30; w weekend w garażu, online dopiero od 20:00.','Online until 10:30 pm on weekdays; in the garage at weekends, online only from 8 pm.'),style:B('Powoli, małymi literami, bez polskich znaków; lubi :P.','Slowly, lowercase, no Polish letters; likes :P.')},
 kasia:{want:B('Czystych rachunków.','Clean accounts.'),routine:B('W tygodniu po 19:30, z przerwą około 21:00; po 23:00 już jej nie ma.','On weekdays after 7:30 pm with a break around 9 pm; gone after 11 pm.'),style:B('Spokojnie, poprawną polszczyzną, liczy i podaje kwoty.','Calm, correct Polish, counts and gives amounts.')},
 tomek:{want:B('Spokojnej zmiany.','A quiet shift.'),routine:B('Zależy od zmiany: w tygodniu na zmianie jest poza komputerem, wpada późnym wieczorem.','Depends on the shift: off the computer while on shift, drops in late at night.'),style:B('Powoli i krótko, małymi literami, bez polskich znaków, zmęczony.','Slow and short, lowercase, no Polish letters, tired.')},
 ewa:{want:B('Zajętej sali.','A booked hall.'),routine:B('W tygodniu dopiero po 21:00 (sala), w weekend wcześniej; około 22:30 kończy.','On weekdays only after 9 pm (the hall), earlier at weekends; stops around 10:30 pm.'),style:B('Powoli, poprawną polszczyzną, uprzejmie i formalnie.','Slowly, correct Polish, polite and formal.')},
 jacek:{want:B('Spokoju na forum.','A calm forum.'),routine:B('Zależy od zmiany: w tygodniu na zmianie jest poza komputerem, wpada około 22:00.','Depends on the shift: off the computer while on shift, drops in around 10 pm.'),style:B('Szybko i krótko, małymi literami, bez polskich znaków, kulturalnie.','Fast and short, lowercase, no Polish letters, civil.')}
};
// People who write first and are not in the buddy list: the game adds them on their first message (ensureStranger, overmind.js).
const STRANGERS={
 stranger_1:{name:'Darek',en:'Darek',initial:'D',nick:'darek_oldforum',usNick:'darek_oldforum',num:5518204,screen:'darek_stary_piksel',
  role:B('Znajomy znajomego ze starego forum klubu.','A friend of a friend from the club’s old forum.'),
  about:B('Siedzę na starym forum Piksela od lat. Pytam, gdy coś się psuje.','I have been on the club’s old forum for years. I ask when something breaks.')},
 stranger_2:{name:'Krzysiek',en:'Chris',initial:'K',nick:'krzysiek_w',usNick:'chris_w',num:6730915,screen:'k_wrona_77',
  role:B('Ktoś, kto usłyszał plotkę o Marku.','Someone who heard a rumour about Marek.'),
  about:B('Słyszę różne rzeczy. Wolę zapytać wprost.','I hear all sorts of things. I would rather ask directly.')}
};
// It's own account on the messenger.
const itName=()=>IT_PROFILE.nick;
const IT_PROFILE={num:1000042,screen:'artur_pro',get nick(){return (typeof state!=='undefined'&&state&&state.playerName)||'Artur'},about:B('Ex-Warszawa, korpo IT, projekty za miliony. Teraz na chwilę u was. Pytajcie, doradzę.','Ex-big city, corporate IT, million-dollar projects. Here for a while. Ask me, I can advise.')};   // Artur inflates his past, always (game-model 8.3a)
