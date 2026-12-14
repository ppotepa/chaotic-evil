'use strict';
// The week of Chapter 1 (docs/game-model.md section 13): scheduled life events and the Marek openings.
// Day 0 = Friday 1 Sep 2006; the live window is 15:00-01:00 ('00:30' is after midnight of that day's night).
// A row is [day, 'HH:MM', kind, from, pl, en, motive, extra?]; extra holds subject_pl/subject_en, status, if.
const _weekRows=[
// ---- day 0, Fri 1 Sep: the opener ----
[0,'15:01','chat','adam','czesc! masz chwile? mam dzis dziwny dzien i nie wiem do kogo napisac. moge cos ci powiedziec?','hi! got a minute? kind of a strange day and i dont know who else to write to. can i tell you something?','the first line of the game: he has just lost his job and needs someone to answer','',{asks:'talk',id:'d0_adam_hi'}],
[0,'15:40','chat','adam','dobra, powiem od razu. wywalili mnie z net-serwisu w czwartek. mam jeszcze troche plikow z firmy, czekam az odpisza co moge zatrzymac. moze elektrobud cos znajdzie, ide tam w poniedzialek','ok, i will just say it. got let go from net-serwis thursday. i still have some company files, waiting for them to say what i can keep. maybe elektrobud has something, going there monday','the opener: he has just lost his job and needs to tell someone','',{follows:'d0_adam_hi',id:'w0_1945_adam',forms:{open:{pl:'no wiec tak. wywalili mnie z net-serwisu w czwartek. mam jeszcze troche plikow z firmy, czekam az odpisza co moge zatrzymac. moze elektrobud cos znajdzie, ide tam w poniedzialek',en:'so, here it is. got let go from net-serwis thursday. i still have some company files, waiting for them to say what i can keep. maybe elektrobud has something, going there monday'}}}],
[0,'16:20','online','marta','wróciła z pracy','back from work','school office closes at four; she logs on after the commute'],
[0,'19:10','chat','marta','Hej, rezerwacja sali 2 na jesień potwierdzona. W piątek 8.09 o 18:00 spotkanie, wpadniesz?','hi, room 2 is booked for fall. meeting is friday 8 sept at 6pm, you coming?','she organises the club and counts heads early','',{asks:'invite',forms:{open:{pl:'Rezerwacja sali 2 na jesień potwierdzona. W piątek 8.09 o 18:00 spotkanie, wpadniesz?',en:'room 2 is booked for fall. meeting is friday 8 sept at 6pm, you coming?'}}}],
[0,'17:30','chat','piotr','znalazlem na aukcji stara karte dzwiekowa, 15 zl. biore? :P','found an old sound card on an auction site, $5. should i grab it? :P','he collects parts and wants a second opinion','',{asks:'opinion',until:'19:00'}],
[0,'18:10','post','jacek','[Forum Piksel] Przypomnienie: nowe tematy w dziale Sprzet, nie w Offtopie. J.','[Pixel Forum] Reminder: new topics go in Hardware, not Off-topic. J.','moderator tidies the forum before his night shift'],
[0,'18:50','mail','club','Program spotkania w piątek 8.09: omówienie jesiennych planów, składki, sprawy różne.','Agenda for Friday 8 Sept: autumn plans, dues, other business.','the club sends its agenda a week ahead','club_agenda',{subject_pl:'Spotkanie klubu 8.09, program',subject_en:'Club meeting 8 Sept, agenda'}],
[0,'20:15','chat','ania','robilam zdjecia z ostatniego spotkania, fajnie wyszly. wrzuce na forum jak sie wyspie :)','been editing photos from the last meeting, they came out nice. will post to the forum after some sleep :)','student with a camera, evenings are hers'],
[0,'21:35','online','ewa','zamknęła salę w domu kultury','locked up the community hall','hall coordinator ends her shift at nine'],
[0,'21:50','offline','jacek','idzie na noc do zakladu','heading to the plant for the night shift','night shift at the plant starts at ten'],
[0,'23:10','chat','tomek','przerwa na zmianie, nuda. co tam u ciebie?','break on shift, so bored. what are you up to?','shift worker with a free quarter hour','',{asks:'smalltalk',until:'23:40'}],
// ---- day 1, Sat 2 Sep ----
[1,'15:10','chat','adam','sobota i cisza. przegladam ogloszenia o prace, nic sensownego. jakbys cos slyszal, daj znac, dobra?','saturday and quiet. going through job ads, nothing decent. if you hear of anything let me know, ok?','a Marek beat: he keeps looking and keeps the one listener close'],
[1,'15:20','online','ania','po sobotnich zakupach','back from shopping','Saturday errands done by mid-afternoon'],
[1,'16:30','status','piotr','porzadki w garazu, znowu pelno czesci','cleaning the garage, parts everywhere','weekend project at his parents house','away'],
[1,'17:10','mail','hall','Potwierdzamy rezerwację sali 2 na piątek 8.09, godz. 18–21. Prosimy o zwrot klucza do sekretariatu.','We confirm the booking of room 2 for Friday 8 Sept, 6-9 pm. Please return the key to the office.','the hall office answers Marta booking','hall_booking',{subject_pl:'Rezerwacja sali 2',subject_en:'Room 2 booking'}],
[1,'18:00','chat','ewa','Tata chce przestawić kanapę i oczywiście czeka, aż wrócę. Sobota w domu kultury była długa.','dad wants the sofa moved and of course waits for me. saturday at the hall was long','family errand after a long hall day'],
[1,'19:10','chat','robert','gram wieczorem w heroes III, jakby ktos chcial :P','playing heroes III tonight, if anyone wants in :P','he fixes PCs all week and plays on Saturday',{until:'00:00'}],
[1,'20:40','chat','kasia','Mąż wrócił na weekend, więc dziś spokojnie. A składki: brakuje jeszcze 120 zł od kilku osób.','my husband is home for the weekend so a quiet night. dues: still $40 missing from a few people','she keeps the accounts and chases dues gently'],
[1,'20:20','chat','tomek','bielak z kadr pyta mnie o przekazanie projektow z lipca. nie wiem co mam mu powiedziec','bielak from HR is asking me about the july handover. no idea what to tell him','his own job is at stake in the handover questions'],
[1,'23:20','post','robert','[Forum Piksel] Heroes III: turniej w niedziele wieczorem, zapisy w tym temacie.','[Pixel Forum] Heroes III: tournament sunday evening, sign up here.','he wants an opponent as the forum technical admin'],
[1,'00:30','offline','marta','dobranoc','good night','she keeps early hours before the school week'],
// ---- day 2, Sun 3 Sep ----
[2,'15:30','online','ewa','po kościele i obiedzie u taty','after church and lunch at her dad','Sunday routine: church then family'],
[2,'22:10','chat','ania','mama kazala mi sprzatac, ucieklam na chwile. nudy w niedziele','mom told me to clean, i escaped for a minute. sundays are boring','a student hiding from housework',{until:'22:40'}],
[2,'16:50','status','adam','niedziela, lutuje stare radio','sunday, soldering an old radio','a Marek beat: his hands busy while his head is not','online'],
[2,'17:00','mail','club','Składki za wrzesień: konto klubu u Kasi, prosimy o wpłaty do piątku.','September dues: club account is with Kasia, please pay by Friday.','the treasurer prompts through the club mail','club_dues',{subject_pl:'Składki za wrzesień',subject_en:'September dues'}],
[2,'17:30','post','robert','Robert: watek o spotkaniu w piatek, kto sie wybiera? wpisujcie sie','Robert: thread about the Friday meeting, who is coming? Sign up here.','the forum admin starts the thread the town talks in','tw1',{subject_pl:'Piątek w klubie: kto przyjdzie?',subject_en:'Friday at the club: who is coming?',thread:'d2_talk',if:'marek_not_smeared_town'}],
[2,'18:10','post','piotr','Piotr: ja bede, zabieram zasilacz. a Marek cichy ostatnio, ktos cos wie?','Piotr: i will be there, bringing a power supply. Marek has been quiet lately, anyone know anything?','a friend notices the silence, no rumour in him','tw2',{subject_pl:'Piątek w klubie: kto przyjdzie?',subject_en:'Friday at the club: who is coming?',thread:'d2_talk',if:'marek_not_smeared_town'}],
[2,'20:15','post','marta','Marta: Marka zapraszam osobno, niech przyjdzie. Kawa i ciasto będą.','Marta: i will invite Marek myself, he should come. Coffee and cake are on.','the organiser keeps the door open','tw3',{subject_pl:'Piątek w klubie: kto przyjdzie?',subject_en:'Friday at the club: who is coming?',thread:'d2_talk',if:'marek_not_smeared_town'}],
[2,'21:20','post','jacek','Jacek: kulturalnie i na temat. lista zapisanych w pierwszym poscie','Jacek: keep it civil and on topic. List of names is in the first post.','the moderator tidies up before bed','tw4',{subject_pl:'Piątek w klubie: kto przyjdzie?',subject_en:'Friday at the club: who is coming?',thread:'d2_talk',if:'marek_not_smeared_town'}],
[2,'17:30','post','tomek','Tomek: slyszalem ze Marek zatrzymal pliki z firmy. podobno to prawda','Tomek: heard Marek kept files from the firm. Supposedly it is true.','he passes on what he heard, in the forum, as plain talk','ts1',{subject_pl:'Co z Markiem?',subject_en:'What about Marek?',thread:'d2_talk',if:'marek_smeared_town'}],
[2,'18:10','post','kasia','Kasia: skąd to wiesz? Ktoś to widział, czy ktoś komuś powtórzył?','Kasia: how do you know? Did anyone see it, or did someone repeat it to someone?','the careful treasurer asks for a source','ts2',{subject_pl:'Co z Markiem?',subject_en:'What about Marek?',thread:'d2_talk',if:'marek_smeared_town'}],
[2,'20:15','post','piotr','Piotr: ja slyszalem to samo od dwoch osob, wiec cos w tym jest','Piotr: i heard the same from two people, so there is something in it.','the same story, now second-hand and firmer','ts3',{subject_pl:'Co z Markiem?',subject_en:'What about Marek?',thread:'d2_talk',if:'marek_smeared_town'}],
[2,'21:20','post','jacek','Jacek: bez nazwisk w watku, prosze. kto ma dowod, niech pisze do mnie','Jacek: no names in the thread, please. Whoever has proof, write to me.','the moderator cools it, but the talk has moved','ts4',{subject_pl:'Co z Markiem?',subject_en:'What about Marek?',thread:'d2_talk',if:'marek_smeared_town'}],
[2,'20:40','chat','kasia','Kupiłam mamie leki w dyżurnej aptece, wszystko OK. A ty co robisz?','picked up mom pills at the late pharmacy, all fine. what are you up to?','she looks after her mother in the same block','',{asks:'smalltalk',until:'21:10'}],
[2,'22:10','chat','jacek','mam wolne do poniedzialku, wiec sprzatam forum: skasowalem 40 spamow z weekendu','off till monday, so cleaning the forum: deleted 40 spam posts from the weekend','a free night lets the moderator catch up'],
[2,'20:30','post','robert','[Forum Piksel] Wyniki turnieju heroes: 1. rob_pc, 2. tomek_x, 3. nikt sie nie zapisal :P','[Pixel Forum] Heroes tournament results: 1. rob_pc, 2. tomek_x, 3. nobody signed up :P','he enjoys winning in public'],
[2,'21:15','status','tomek','sobota-niedziela w zakladzie, kawa za kawa','weekend at the plant, coffee after coffee','shift worker on a weekend run','away'],
[2,'20:45','chat','marta','Jutro szkoła od rana. W piątek na spotkaniu pogadamy wszyscy, już się cieszę.','school from early tomorrow. we will all talk at friday meeting, looking forward','she is organising and a bit anxious'],
[2,'23:50','offline','ewa','idzie spać','going to bed','up early for the hall on Monday'],
// ---- day 3, Mon 4 Sep: consequences ----
[3,'15:25','online','piotr','po robocie, w drodze do garazu','after work, heading to the garage','warehouse shift ends at three on Mondays'],
[3,'15:50','mail','elektrobud','Dziękujemy za zainteresowanie. W tej chwili nie prowadzimy rekrutacji na stanowisko technika.','Thank you for your interest. We are not currently hiring for a technician position.','the shop boss declines after hearing about Marek','elektrobud_no',{subject_pl:'Elektrobud: odpowiedź',subject_en:'Elektrobud: reply',if:'marek_smeared_work'}],
[3,'15:55','mail','elektrobud','Zapraszamy na rozmowę we wtorek o 10:00 w siedzibie firmy, ul. Fabryczna.','We invite you for an interview Tuesday at 10:00 at the company, Fabryczna St.','the boss has heard nothing bad and needs a technician','elektrobud_yes',{subject_pl:'Elektrobud: zaproszenie',subject_en:'Elektrobud: invitation',if:'marek_not_smeared'}],
[3,'16:10','mail','firm','Dział kadr informuje, że pliki firmowe pozostające w posiadaniu byłego pracownika podlegają zwrotowi w ciągu 7 dni. Prosimy o potwierdzenie.','HR informs that company files still held by a former employee must be returned within 7 days. Please confirm.','HR escalates after hearing the files are being talked about','firm_files_hard',{subject_pl:'Kadry: zwrot plików',subject_en:'HR: return of files',if:'marek_smeared_work'}],
[3,'16:15','mail','firm','Przypominamy o ustaleniu z pracownikiem, które pliki mogą zostać jako notatki prywatne. Prosimy o kontakt do piątku.','A reminder to agree with the employee which files may stay as private notes. Please contact us by Friday.','HR handles it as routine paperwork','firm_files_soft',{subject_pl:'Kadry: pliki i notatki',subject_en:'HR: files and notes',if:'marek_not_smeared'}],
[3,'16:40','status','adam','szukam pracy','looking for work','after the answer from Elektrobud he states it plainly','online'],
[3,'19:10','chat','marta','Odebrałam od Ewy klucz, w piątek zaczynamy punktualnie o 18.','got the key from Ewa, friday we start sharp at 6','organiser logistics'],
[3,'18:00','chat','ania','mam kolokwium we wtorek, ucze sie, nie pisz za duzo :P','got a midterm tuesday, studying, dont write too much :P','a student with an exam looming'],
[3,'20:05','post','jacek','[Forum Piksel] Temat 218 zamkniety: prosze o kulture. Moderator','[Pixel Forum] Thread 218 locked: please keep it civil. Moderator','a heated thread needs a moderator before his shift'],
[3,'22:25','chat','tomek','nowy brygadzista na zmianie, ciezko. u ciebie spokojnie?','new foreman on the shift, rough. quiet over there?','he is tired and wants to talk','',{asks:'smalltalk',until:'22:55'}],
// ---- day 4, Tue 5 Sep: Marek needs help ----
[4,'15:10','status','adam','szukam pracy, wszystko biore','looking for work, will take anything','a day of calls without result','online'],
[4,'15:40','chat','adam','moge cos napisac? nie wiem do kogo sie zwrocic. nikt nie oddzwania, a mam jeszcze te pliki z firmy. potrzebuje pracy, zwyczajnej','can i write something? dont know who else to ask. nobody calls back and i still have those company files. i need a job, any ordinary job','he is losing and Artur is the one person who listens','',{forms:{open:{pl:'nikt nie oddzwania, a mam jeszcze te pliki z firmy. potrzebuje pracy, zwyczajnej',en:'nobody calls back and i still have those company files. i need a job, any ordinary job'}}}],
[4,'16:15','online','kasia','wyszła z banku','left the bank','bank closes at four, office shift'],
[4,'19:40','chat','kasia','Ludzie płacą składki, brakuje już tylko 60 zł. Dzięki za wcześniejsze przypomnienie.','people are paying, only $20 missing. thanks for the earlier nudge','treasurer close to done; she thanks for a nudge only when Artur wrote to her','',{forms:{when:'wrote_kasia',plain:{pl:'Ludzie płacą składki, brakuje już tylko 60 zł. Jeszcze kilka osób i będzie komplet.',en:'people are paying, only $20 missing. a few more and it is complete'}}}],
[4,'18:15','mail','police','Informacja: w rejonie ul. Lipowej odnotowano kradzieże rowerów. Prosimy o oznaczanie sprzętu.','Notice: bicycle thefts were reported near Lipowa St. Please mark your equipment.','the constable posts a routine neighbourhood notice','police_bikes',{subject_pl:'Policja: komunikat',subject_en:'Police: notice'}],
[4,'19:10','chat','piotr','mam ochote odpalic stary komputer z tej karty. wpadnij do garazu jak bedziesz mial czas','want to fire up an old computer with that card. drop by the garage when you can','he wants company for a hobby night',{until:'00:30'}],
[4,'21:40','chat','ewa','Taka cisza w domu kultury, wszyscy ucichli przed piątkiem. A ja tylko liczę krzesła.','so quiet at the hall, everyone hushed before friday. i am just counting chairs','coordinator preparing the meeting room'],
[4,'22:30','offline','robert','wylogowal sie','signed off','early start tomorrow at the repair desk'],
// ---- day 5, Wed 6 Sep: the town talks ----
[5,'22:25','chat','tomek','slyszales o Marku? podobno cos z tymi plikami w firmie, wszyscy gadaja','did you hear about Marek? something about those files at the firm, everybody is talking','he passes on what he heard just so you know','',{asks:'marek',if:'marek_smeared_town',forms:{about:'adam',covered:{pl:'ludzie w firmie gadaja juz o tym, co mi mowiles o Marku i tych plikach. rozeszlo sie szybko',en:'people at work are already talking about what you told me about Marek and those files. it spread fast'}}}],
[5,'15:45','chat','piotr','Marek cos cichy ostatnio. wiesz co u niego?','Marek has been quiet lately. know how he is?','a friend notices the silence, no rumour in him','',{asks:'marek',if:'marek_not_smeared'}],
[5,'19:40','chat','kasia','Słyszałam od Haliny na schodach coś o Marku. Prawda to?','heard something about Marek from Halina on the stairs. is it true?','a careful treasurer checks before she believes: only when Halina knows the story','',{asks:'check',if:'halina_knows',forms:{about:'adam',covered:{pl:'Halina na schodach mówiła o Marku to samo, co od ciebie słyszałam. Skąd ty to właściwie wiesz?',en:'Halina on the stairs said the same about Marek as what i heard from you. how do you actually know it?'}}}],
[5,'20:10','chat','robert','jedna rzecz mi nie pasuje w tej historii o Marku: skad ta data z plikami? mozesz mi to wyjasnic?','one thing does not fit in that story about Marek: where does the date for the files come from? can you explain?','robert, a careful man, checks one detail of what he heard: only when the story reached him','',{asks:'check',if:'robert_heard'}],
[5,'20:45','chat','robert','dzwonil do mnie Marek, pytal o prace w naszym warsztacie. daj znac jak cos slyszysz','Marek called me, asked about work at our shop. let me know if you hear of anything','he is a colleague and sees Marek honestly: only when Artur sent Marek to the shop and Marek agreed to write','',{if:'robert_marek_called'}],
[5,'18:30','mail','hall','Prosimy o wysłanie listy uczestników spotkania 8.09 do czwartku do godz. 16:00.','Please send the participant list for the 8 Sept meeting by Thursday 4 pm.','the hall office needs the head count','hall_list',{subject_pl:'Lista uczestników',subject_en:'Participant list'}],
[5,'19:30','chat','ania','po kolokwium: chyba dobrze poszlo! idziemy z dziewczynami na pizze','after the midterm: i think it went ok! going for pizza with the girls','a student celebrates'],
[5,'20:45','status','jacek','popoludniowka w tym tygodniu, wracam po polnocy','afternoon shift this week, back after midnight','his shift pattern changes every other week','away'],
[5,'21:10','chat','adam','dzwonie po ogloszeniach, nic z tego. wolalbym zeby sie cos ruszylo przed piatkiem. co o tym myslisz?','calling around about the ads, nothing. i wish something would move before friday. what do you think?','a Marek beat: the week is running out and he asks for a view','',{asks:'opinion'}],
[5,'22:20','chat','marta','Jutro wieczorem przygotowuję salkę. W piątek ważny dzień dla klubu.','tomorrow evening i prepare the room. friday is a big day for the club','organiser nerves'],
// ---- day 6, Thu 7 Sep: the eve ----
[6,'15:15','chat','adam','jutro klub, nie wiem czy isc. chyba nie mam z kim gadac','club tomorrow, dont know if i should go. not sure who to talk to','on the eve he wavers about facing people'],
[6,'15:50','online','piotr','po robocie, w garazu','after work, in the garage','storekeeper out at three'],
[6,'19:40','chat','kasia','Mam gotowe rozliczenie składek na jutro. Nie zapomnij wziąć własnych 20 zł :)','dues sheet ready for tomorrow. dont forget your $7 :)','the treasurer prepares her report'],
[6,'22:25','chat','tomek','jutro mam wolne po zmianie, moze wpadne na klub. nie lubie tych spotkan, ale ok','free tomorrow after shift, maybe i will come to the club. dont like those meetings but ok','he decides to show up to stay in the loop'],
[6,'18:25','mail','club','Przypomnienie: jutro, 8.09, godz. 18:00, sala 2, dom kultury. Zapraszamy wszystkich.','Reminder: tomorrow, 8 Sept, 6 pm, room 2, community hall. Everyone welcome.','the club sends its reminder the day before','club_eve',{subject_pl:'Jutro spotkanie klubu',subject_en:'Club meeting tomorrow'}],
[6,'21:10','chat','ewa','Sala przygotowana, krzesła rozstawione. Tata pyta, czy może przyjść, ale wolałabym nie :P','room ready, chairs set. dad asks if he can come, but i would rather not :P','coordinator with a family issue of her own'],
[6,'20:50','chat','robert','robie dla klubu strone z tematami spotkania, zerknij jak wejdziesz na forum','making a page of meeting topics for the club, take a look on the forum','he does the technical bits before the meeting',{until:'00:30'}],
[6,'22:15','chat','ania','wezme aparat, zrobie zdjecia z jutra. moze pierwsze od lata :)','will bring my camera, pictures tomorrow. maybe the first since summer :)','student keen on the club'],
[6,'23:30','status','marta','Jutro 18:00, zobaczymy się wszyscy','tomorrow 6 pm, see you all','she announces the meeting in her own status','online'],
// ---- day 7, Fri 8 Sep: the club ----
[7,'15:20','online','ania','po zajeciach, jedzie do domu kultury','after class, heading to the hall','a student cuts the day short for the club'],
[7,'15:40','chat','marta','Pamiętasz o 18? Mamy kawę i ciasto od Ewy.','remember 6pm? coffee and cake from Ewa','last friendly nudge before the meeting','',{asks:'invite'}],
[7,'16:10','chat','piotr','biore ze soba zasilacz z garazu, moze sie przyda. do zobaczenia','bringing a power supply from the garage, may come in handy. see you','lender of equipment arrives with things'],
[7,'16:30','status','adam','ide na klub, chociaz nie wiem po co','going to the club, though i dont know why','a Marek beat: he decides to face the room','online'],
[7,'16:40','mail','club','Dziś o 18:00, sala 2, dom kultury. Prosimy o punktualność.','Today at 6 pm, room 2, community hall. Please be on time.','the club reminder on the day','club_today',{subject_pl:'Spotkanie klubu: dziś 18:00',subject_en:'Club meeting: today 6 pm'}],
[7,'17:00','chat','jacek','mam wolne, wpadne. wezme pendrive z archiwum forum, jakby ktos chcial','im off, will be there. i will bring the flash drive with the forum archive, in case anyone wants it','the moderator brings the forum archive'],
[7,'17:20','online','kasia','z banku prosto do klubu','from the bank straight to the club','office shift ended at four'],
[7,'17:35','status','tomek','wolne po zmianie. ide na spotkanie','free after shift. going to the meeting','he came after all','online'],
[7,'17:50','chat','ewa','Otwieram salę, wchodźcie. Pani sekretarka przyniosła klucze ;)','opening the room, come in. the secretary brought the keys ;)','hall coordinator lets people in'],
// the meeting on screen, 17:30-17:58: a live thread in the forum; people repeat what they hold
[7,'17:30','post','marta','Marta: zaczynamy za chwilę, siadajcie. Najpierw plany na jesień.','Marta: we start in a moment, take a seat. Autumn plans first.','the organiser opens the live thread','m1',{subject_pl:'Zebranie klubu, na żywo',subject_en:'Club meeting, live',thread:'d7_live'}],
[7,'17:38','post','kasia','Kasia: rozliczenie składek gotowe, wszystko się zgadza. Zostało pytanie o Marka.','Kasia: dues sheet is done, it all adds up. One question left, about Marek.','the treasurer reports and raises the open matter','ms2',{subject_pl:'Zebranie klubu, na żywo',subject_en:'Club meeting, live',thread:'d7_live',if:'marek_smeared_town'}],
[7,'17:38','post','kasia','Kasia: rozliczenie składek gotowe, wszystko się zgadza. Dziękuję za wpłaty.','Kasia: dues sheet is done, it all adds up. Thank you for paying.','the treasurer reports','mn2',{subject_pl:'Zebranie klubu, na żywo',subject_en:'Club meeting, live',thread:'d7_live',if:'marek_not_smeared_town'}],
[7,'17:45','post','tomek','Tomek: ja tylko powtarzam co slyszalem o plikach Marka. nic wiecej nie wiem','Tomek: i am only repeating what i heard about Marek and the files. nothing more.','he repeats what he holds, no more','ms3',{subject_pl:'Zebranie klubu, na żywo',subject_en:'Club meeting, live',thread:'d7_live',if:'marek_smeared_town'}],
[7,'17:45','post','piotr','Piotr: zasilacz jest na stole, kto potrzebuje niech bierze. a Marek wpadnie?','Piotr: the power supply is on the table, take it if you need it. Will Marek come?','a friend keeps a place for him','mn3',{subject_pl:'Zebranie klubu, na żywo',subject_en:'Club meeting, live',thread:'d7_live',if:'marek_not_smeared_town'}],
[7,'17:52','post','robert','Robert: skad ta data z plikami? zanim ktos wyda wyrok niech pokaze skad to wie','Robert: where does the date for the files come from? Before anyone passes judgement, show where it comes from.','the careful man asks for the source','ms4',{subject_pl:'Zebranie klubu, na żywo',subject_en:'Club meeting, live',thread:'d7_live',if:'marek_smeared_town'}],
[7,'17:52','post','jacek','Jacek: archiwum forum na pendrive, kto chce niech przepisze. zdjecia robi Ania','Jacek: forum archive is on the flash drive, copy it if you want. Ania is taking the pictures.','the moderator brings what he promised','mn4',{subject_pl:'Zebranie klubu, na żywo',subject_en:'Club meeting, live',thread:'d7_live',if:'marek_not_smeared_town'}],
[7,'17:58','post','ewa','Ewa: proszę o ciszę, zaczynamy. Sala jest dla wszystkich, ale według grafiku.','Ewa: quiet please, we start. The hall is for everyone, but by the schedule.','the coordinator closes the pre-talk and the room settles','m5',{subject_pl:'Zebranie klubu, na żywo',subject_en:'Club meeting, live',thread:'d7_live'}]
];
const _weekGet=(w,k)=>(w&&w[k])||[];
const _weekBeliefs=s=>_weekGet(s&&s.world,'beliefs').filter(b=>b&&b.subject==='adam'&&(+b.c||0)>=50);
const _weekDeparted=s=>(s&&s.world&&s.world.departed)||{};
const _workCircle=['tomek','robert','hr_bielak','boss_elektrobud'];
const _smearedAt=(s,holders)=>_weekBeliefs(s).some(b=>!_weekDeparted(s)[b.holder]&&(!holders||holders.includes(b.holder)));
const _norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
// Does this person hold a belief about Marek (what the world recorded: who heard what)?
const _holds=(s,id,min=30)=>!_weekDeparted(s)[id]&&_weekGet(s&&s.world,'beliefs').some(b=>b&&b.holder===id&&b.subject==='adam'&&(+b.c||0)>=min);
// Did Artur tell Marek to go to Robert's shop, and did Marek agree to something after that?
const _sentToRobert=s=>_weekGet(s&&s.chats,'adam').some(m=>m&&m.who==='it'&&(m.day||0)>=3&&/robert|warsztat/.test(_norm(m.text??m.pl??m.us)))&&_weekGet(s&&s.world,'log').some(e=>e&&e.type==='agree'&&e.npc==='adam'&&e.day>=3);
const _wrote=(s,id)=>_weekGet(s&&s.chats,id).some(m=>m&&m.who==='it');
const _weekCap=s=>_weekGet(s,'archives').some(a=>a&&(a.npc==='adam'||(Array.isArray(a.owners)&&a.owners.includes('adam'))));
const WEEK={
 days:8,start:{day:0,minute:900},finale:{day:7,minute:1080},
 events:_weekRows.map(r=>{
  const [day,at,kind,from,pl,en,motive,x,y]=r,extra=(y!==undefined?y:(typeof x==='object'?x:{}))||{};
  const e={id:'w'+day+'_'+at.replace(':','')+'_'+from+(typeof x==='string'&&x?'_'+x:''),day,at,kind,from,to:'it',pl,en,motive};
  if(kind==='mail'||kind==='post'){e.subject_pl=extra.subject_pl;e.subject_en=extra.subject_en}
  if(extra.thread)e.thread=extra.thread;
  if(extra.id)e.id=extra.id;
  if(kind==='online')e.status='online';else if(kind==='offline')e.status='offline';
  else if(kind==='status')e.status=(typeof x==='string'&&x?x:'online');
  if(extra.if)e.if=extra.if;
  if(extra.asks)e.asks=extra.asks;       // what the row asks the player: smalltalk | invite | opinion | marek | check | talk (replies/acts.js asksOf)
  if(extra.follows)e.follows=extra.follows;   // the row that asked: an answer "I am here, go on" to it brings this line as the reply
  if(extra.forms)e.forms=extra.forms;
  if(extra.until)e.until=extra.until;   // 'HH:MM' of the same day: the line expects an answer by then (EGO's matters)   // {open, covered, about}: TALK_ORDER.form picks the text at delivery
  return e;
 }),
 conditions:{
  marek_smeared_work:s=>{try{return _smearedAt(s,_workCircle)}catch(e){return false}},
  marek_smeared_town:s=>{try{return _smearedAt(s,null)}catch(e){return false}},
  marek_not_smeared_town:s=>{try{return !_smearedAt(s,null)}catch(e){return true}},
  marek_not_smeared:s=>{try{return !_smearedAt(s,_workCircle)}catch(e){return false}},
  robert_heard:s=>{try{return _holds(s,'robert')}catch(e){return false}},
  halina_knows:s=>{try{return _holds(s,'neighbour_halina')}catch(e){return false}},
  robert_marek_called:s=>{try{return _smearedAt(s,_workCircle)===false&&_sentToRobert(s)}catch(e){return false}},
  wrote_kasia:s=>{try{return _wrote(s,'kasia')}catch(e){return false}},
  marek_captured:s=>{try{return _weekCap(s)}catch(e){return false}},
  marek_not_captured:s=>{try{return !_weekCap(s)}catch(e){return false}}
 }
};
if (typeof module !== 'undefined') module.exports = { WEEK };   // UMD: Node tests require this file
