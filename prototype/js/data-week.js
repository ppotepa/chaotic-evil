'use strict';
// The week of Chapter 1 (docs/game-model.md section 13): scheduled life events and the Marek openings.
// Day 0 = Friday 1 Sep 2006; the live window is 15:00-01:00 ('00:30' is after midnight of that day's night).
// A row is [day, 'HH:MM', kind, from, pl, en, motive, extra?]; extra holds subject_pl/subject_en, status, if.
const _weekRows=[
// ---- day 0, Fri 1 Sep: the opener ----
[0,'16:20','online','marta','wrocila z pracy','back from work','school office closes at four; she logs on after the commute'],
[0,'16:40','chat','marta','hej, rezerwacja sali 2 na jesien potwierdzona. w piatek 8.09 o 18 spotkanie, wpadniesz?','hi, room 2 is booked for fall. meeting is friday 8 sept at 6pm, you coming?','she organises the club and counts heads early'],
[0,'17:30','chat','piotr','znalazlem na aukcji stara karte dzwiekowa, 15 zl. biore? :P','found an old sound card on an auction site, $5. should i grab it? :P','he collects parts and wants a second opinion'],
[0,'18:10','post','jacek','[Forum Piksel] Przypomnienie: nowe tematy w dziale Sprzet, nie w Offtopie. J.','[Pixel Forum] Reminder: new topics go in Hardware, not Off-topic. J.','moderator tidies the forum before his night shift'],
[0,'18:50','mail','club','Program spotkania w piatek 8.09: omowienie jesiennych planow, skladki, sprawy rozne.','Agenda for Friday 8 Sept: autumn plans, dues, other business.','the club sends its agenda a week ahead','club_agenda',{subject_pl:'Spotkanie klubu 8.09, program',subject_en:'Club meeting 8 Sept, agenda'}],
[0,'19:45','chat','adam','czesc. wywalili mnie z net-serwisu w czwartek. mam jeszcze troche plikow z firmy, czekam az odpisza co moge zatrzymac. moze elektrobud cos znajdzie, ide tam w poniedzialek','hey. got let go from net-serwis thursday. i still have some company files, waiting for them to say what i can keep. maybe elektrobud has something, going there monday','the opener: he has just lost his job and needs to tell someone'],
[0,'20:40','chat','ania','robilam zdjecia z ostatniego spotkania, fajnie wyszly. wrzuce na forum jak sie wyspie :)','been editing photos from the last meeting, they came out nice. will post to the forum after some sleep :)','student with a camera, evenings are hers'],
[0,'21:35','online','ewa','zamknela sale w domu kultury','locked up the community hall','hall coordinator ends her shift at nine'],
[0,'21:50','offline','jacek','idzie na noc do zakladu','heading to the plant for the night shift','night shift at the plant starts at ten'],
[0,'23:10','chat','tomek','przerwa na zmianie, nuda. co tam u ciebie?','break on shift, so bored. what are you up to?','shift worker with a free quarter hour'],
// ---- day 1, Sat 2 Sep ----
[1,'15:20','online','ania','po sobotnich zakupach','back from shopping','Saturday errands done by mid-afternoon'],
[1,'15:45','chat','robert','gram wieczorem w heroes III, jakby ktos chcial :P','playing heroes III tonight, if anyone wants in :P','he fixes PCs all week and plays on Saturday'],
[1,'16:30','status','piotr','porzadki w garazu, znowu pelno czesci','cleaning the garage, parts everywhere','weekend project at his parents house','away'],
[1,'17:10','mail','hall','Potwierdzamy rezerwacje sali 2 na piatek 8.09, godz. 18-21. Prosimy o zwrot klucza do sekretariatu.','We confirm the booking of room 2 for Friday 8 Sept, 6-9 pm. Please return the key to the office.','the hall office answers Marta booking','hall_booking',{subject_pl:'Rezerwacja sali 2',subject_en:'Room 2 booking'}],
[1,'18:30','chat','ewa','tata chce przestawic kanape i oczywiscie czeka az wroce. sobota w domu kultury byla dluga','dad wants the sofa moved and of course waits for me. saturday at the hall was long','family errand after a long hall day'],
[1,'19:15','chat','kasia','maz wrocil na weekend, wiec dzis spokojnie. a skladki: brakuje jeszcze 120 zl od kilku osob','my husband is home for the weekend so a quiet night. dues: still $40 missing from a few people','she keeps the accounts and chases dues gently'],
[1,'20:20','chat','tomek','bielak z kadr pyta mnie o przekazanie projektow z lipca. nie wiem co mam mu powiedziec','bielak from HR is asking me about the july handover. no idea what to tell him','his own job is at stake in the handover questions'],
[1,'22:10','chat','stranger_1','czesc, trafilem na forum Piksel. to ty tu pomagasz z komputerami? mam pytanie o stary dysk','hi, found the pixel forum. are you the one who helps with computers? got a question about an old drive','a stranger from the forum finds a name to write to'],
[1,'23:20','post','robert','[Forum Piksel] Heroes III: turniej w niedziele wieczorem, zapisy w tym temacie.','[Pixel Forum] Heroes III: tournament sunday evening, sign up here.','he wants an opponent as the forum technical admin'],
[1,'00:30','offline','marta','dobranoc','good night','she keeps early hours before the school week'],
// ---- day 2, Sun 3 Sep ----
[2,'15:30','online','ewa','po kosciele i obiedzie u taty','after church and lunch at her dad','Sunday routine: church then family'],
[2,'16:15','chat','ania','mama kazala mi sprzatac, ucieklam na chwile. nudy w niedziele','mom told me to clean, i escaped for a minute. sundays are boring','a student hiding from housework'],
[2,'17:00','mail','club','Skladki za wrzesien: konto klubu u Kasi, prosimy o wplaty do piatku.','September dues: club account is with Kate, please pay by Friday.','the treasurer prompts through the club mail','club_dues',{subject_pl:'Skladki za wrzesien',subject_en:'September dues'}],
[2,'17:45','status','piotr','karta dzwiekowa doszla, dziala!','sound card arrived, works!','a small win from his auction','online'],
[2,'18:30','chat','kasia','kupilam mamie leki w dyzurnej aptece, wszystko ok. a ty co robisz?','picked up mom pills at the late pharmacy, all fine. what are you up to?','she looks after her mother in the same block'],
[2,'19:40','chat','jacek','mam wolne do poniedzialku, wiec sprzatam forum: skasowalem 40 spamow z weekendu','off till monday, so cleaning the forum: deleted 40 spam posts from the weekend','a free night lets the moderator catch up'],
[2,'20:30','post','robert','[Forum Piksel] Wyniki turnieju heroes: 1. rob_pc, 2. tomek_x, 3. nikt sie nie zapisal :P','[Pixel Forum] Heroes tournament results: 1. rob_pc, 2. tomek_x, 3. nobody signed up :P','he enjoys winning in public'],
[2,'21:15','status','tomek','sobota-niedziela w zakladzie, kawa za kawa','weekend at the plant, coffee after coffee','shift worker on a weekend run','away'],
[2,'22:45','chat','marta','jutro szkola od rana. w piatek na spotkaniu pogadamy wszyscy, juz sie ciesze','school from early tomorrow. we will all talk at friday meeting, looking forward','she is organising and a bit anxious'],
[2,'23:50','offline','ewa','idzie spac','going to bed','up early for the hall on Monday'],
// ---- day 3, Mon 4 Sep: consequences ----
[3,'15:25','online','piotr','po robocie, w drodze do garazu','after work, heading to the garage','warehouse shift ends at three on Mondays'],
[3,'15:50','mail','elektrobud','Dziekujemy za zainteresowanie. W tej chwili nie prowadzimy rekrutacji na stanowisko technika.','Thank you for your interest. We are not currently hiring for a technician position.','the shop boss declines after hearing about Marek','elektrobud_no',{subject_pl:'Elektrobud: odpowiedz',subject_en:'Elektrobud: reply',if:'marek_smeared_work'}],
[3,'15:55','mail','elektrobud','Zapraszamy na rozmowe we wtorek o 10:00 w siedzibie firmy, ul. Fabryczna.','We invite you for an interview Tuesday at 10:00 at the company, Fabryczna St.','the boss has heard nothing bad and needs a technician','elektrobud_yes',{subject_pl:'Elektrobud: zaproszenie',subject_en:'Elektrobud: invitation',if:'marek_not_smeared'}],
[3,'16:10','mail','firm','Dzial kadr informuje, ze pliki firmowe pozostajace w posiadaniu b. pracownika podlegaja zwrotowi w ciagu 7 dni. Prosimy o potwierdzenie.','HR informs that company files still held by a former employee must be returned within 7 days. Please confirm.','HR escalates after hearing the files are being talked about','firm_files_hard',{subject_pl:'Kadry: zwrot plikow',subject_en:'HR: return of files',if:'marek_smeared_work'}],
[3,'16:15','mail','firm','Przypominamy o ustaleniu z pracownikiem, ktore pliki moga zostac jako notatki prywatne. Prosimy o kontakt do piatku.','A reminder to agree with the employee which files may stay as private notes. Please contact us by Friday.','HR handles it as routine paperwork','firm_files_soft',{subject_pl:'Kadry: pliki i notatki',subject_en:'HR: files and notes',if:'marek_not_smeared'}],
[3,'16:40','status','adam','szukam pracy','looking for work','after the answer from Elektrobud he states it plainly','online'],
[3,'17:20','chat','marta','odebralam od Ewy klucz, w piatek zaczynamy punktualnie o 18','got the key from Eve, friday we start sharp at 6','organiser logistics'],
[3,'18:00','chat','ania','mam kolokwium we wtorek, ucze sie, nie pisz za duzo :P','got a midterm tuesday, studying, dont write too much :P','a student with an exam looming'],
[3,'20:05','post','jacek','[Forum Piksel] Temat 218 zamkniety: prosze o kulture. Moderator','[Pixel Forum] Thread 218 locked: please keep it civil. Moderator','a heated thread needs a moderator before his shift'],
[3,'21:30','chat','tomek','nowy brygadzista na zmianie, ciezko. u ciebie spokojnie?','new foreman on the shift, rough. quiet over there?','he is tired and wants to talk'],
// ---- day 4, Tue 5 Sep: Marek needs help ----
[4,'15:10','status','adam','szukam pracy, wszystko biore','looking for work, will take anything','a day of calls without result','online'],
[4,'15:40','chat','adam','moge cos napisac? nie wiem do kogo sie zwrocic. nikt nie oddzwania, a mam jeszcze te pliki z firmy. potrzebuje pracy, zwyczajnej','can i write something? dont know who else to ask. nobody calls back and i still have those company files. i need a job, any ordinary job','he is losing and It is the one person who listens','',{}],
[4,'16:15','online','kasia','wyszla z banku','left the bank','bank closes at four, office shift'],
[4,'17:00','chat','kasia','ludzie placa skladki, brakuje juz tylko 60 zl. dzieki za przypomnienie wczesniej','people are paying, only $20 missing. thanks for the earlier nudge','treasurer close to done'],
[4,'18:15','mail','police','Informacja: w rejonie ul. Lipowej odnotowano kradzieze rowerow. Prosimy o oznaczanie sprzetu.','Notice: bicycle thefts were reported near Lipowa St. Please mark your equipment.','the constable posts a routine neighbourhood notice','police_bikes',{subject_pl:'Policja: komunikat',subject_en:'Police: notice'}],
[4,'19:10','chat','piotr','mam ochote odpalic stary komputer z tej karty. wpadnij do garazu jak bedziesz mial czas','want to fire up an old computer with that card. drop by the garage when you can','he wants company for a hobby night'],
[4,'20:20','chat','stranger_2','dobry wieczor. slyszalem ze znasz sie na komputerach, moglbys zerknac na laptopa? zaplace','good evening. heard you know computers, could you look at my laptop? i will pay','a stranger with a broken laptop looks for a helper'],
[4,'21:40','chat','ewa','taka cisza w domu kultury, wszyscy ucichli przed piatkiem. a ja tylko liczbe krzesel sprawdzam','so quiet at the hall, everyone hushed before friday. i am just counting chairs','coordinator preparing the meeting room'],
[4,'22:30','offline','robert','wylogowal sie','signed off','early start tomorrow at the repair desk'],
// ---- day 5, Wed 6 Sep: the town talks ----
[5,'15:20','chat','tomek','slyszales o Marku? podobno cos z tymi plikami w firmie, wszyscy gadaja','did you hear about mark? something about those files at the firm, everybody is talking','he passes on what he heard just so you know','',{if:'marek_smeared_town'}],
[5,'15:45','chat','piotr','Marek cos cichy ostatnio. wiesz co u niego?','mark has been quiet lately. know how he is?','a friend notices the silence, no rumour in him','',{if:'marek_not_smeared'}],
[5,'16:30','chat','kasia','slyszalam od Haliny na schodach cos o Marku. prawda to?','heard something about mark from halina on the stairs. is it true?','a careful treasurer checks before she believes','',{if:'marek_smeared_town'}],
[5,'17:10','chat','robert','jedna rzecz mi nie pasuje w tej historii o Marku: skad ta data z plikami? mozesz mi to wyjasnic?','one thing does not fit in that story about mark: where does the date for the files come from? can you explain?','robert, a careful man, checks one detail of what he heard','',{if:'marek_smeared_town'}],
[5,'17:45','chat','robert','dzwonil do mnie Marek, pytal o prace w naszym warsztacie. daj znac jak cos slyszysz','mark called me, asked about work at our shop. let me know if you hear of anything','he is a colleague and sees Marek honestly','',{if:'marek_not_smeared'}],
[5,'18:30','mail','hall','Prosimy o wyslanie listy uczestnikow spotkania 8.09 do czwartku do godz. 16:00.','Please send the participant list for the 8 Sept meeting by Thursday 4 pm.','the hall office needs the head count','hall_list',{subject_pl:'Lista uczestnikow',subject_en:'Participant list'}],
[5,'19:30','chat','ania','po kolokwium: chyba dobrze poszlo! idziemy z dziewczynami na pizze','after the midterm: i think it went ok! going for pizza with the girls','a student celebrates'],
[5,'20:45','status','jacek','popoludniowka w tym tygodniu, wracam po polnocy','afternoon shift this week, back after midnight','his shift pattern changes every other week','away'],
[5,'22:20','chat','marta','jutro wieczorem przygotowuje salke. w piatek wazny dzien dla klubu','tomorrow evening i prepare the room. friday is a big day for the club','organiser nerves'],
// ---- day 6, Thu 7 Sep: the eve ----
[6,'15:15','chat','adam','jutro klub, nie wiem czy isc. chyba nie mam z kim gadac','club tomorrow, dont know if i should go. not sure who to talk to','on the eve he wavers about facing people'],
[6,'15:50','online','piotr','po robocie, w garazu','after work, in the garage','storekeeper out at three'],
[6,'16:20','chat','kasia','mam gotowe rozliczenie skladek na jutro. nie zapomnij wziac wlasnych 20 zl :)','dues sheet ready for tomorrow. dont forget your $7 :)','the treasurer prepares her report'],
[6,'17:10','chat','tomek','jutro mam wolne po zmianie, moze wpadne na klub. nie lubie tych spotkan, ale ok','free tomorrow after shift, maybe i will come to the club. dont like those meetings but ok','he decides to show up to stay in the loop'],
[6,'18:25','mail','club','Przypomnienie: jutro, 8.09, godz. 18:00, sala 2, dom kultury. Zapraszamy wszystkich.','Reminder: tomorrow, 8 Sept, 6 pm, room 2, community hall. Everyone welcome.','the club sends its reminder the day before','club_eve',{subject_pl:'Jutro spotkanie klubu',subject_en:'Club meeting tomorrow'}],
[6,'19:40','chat','ewa','sala przygotowana, krzesla rozstawione. tata pyta czy moze przyjsc, ale wolalabym nie :P','room ready, chairs set. dad asks if he can come, but i would rather not :P','coordinator with a family issue of her own'],
[6,'20:50','chat','robert','robie dla klubu strone z tematami spotkania, zerknij jak wejdziesz na forum','making a page of meeting topics for the club, take a look on the forum','he does the technical bits before the meeting'],
[6,'22:15','chat','ania','wezme aparat, zrobie zdjecia z jutra. moze pierwsze od lata :)','will bring my camera, pictures tomorrow. maybe the first since summer :)','student keen on the club'],
[6,'23:30','status','marta','jutro 18:00, zobaczymy sie wszyscy','tomorrow 6 pm, see you all','she announces the meeting in her own status','online'],
// ---- day 7, Fri 8 Sep: the club ----
[7,'15:20','online','ania','po zajeciach, jedzie do domu kultury','after class, heading to the hall','a student cuts the day short for the club'],
[7,'15:40','chat','marta','pamietasz o 18? mamy kawe i ciasto od Ewy','remember 6pm? coffee and cake from eve','last friendly nudge before the meeting'],
[7,'16:10','chat','piotr','biore ze soba zasilacz z garazu, moze sie przyda. do zobaczenia','bringing a power supply from the garage, may come in handy. see you','lender of equipment arrives with things'],
[7,'16:40','mail','club','Dzis o 18:00, sala 2, dom kultury. Prosimy o punktualnosc.','Today at 6 pm, room 2, community hall. Please be on time.','the club reminder on the day','club_today',{subject_pl:'Spotkanie klubu: dzis 18:00',subject_en:'Club meeting: today 6 pm'}],
[7,'17:00','chat','jacek','mam wolne, wpadne. nie zapomnij wziac pendrive z archiwum forum','im off, will be there. dont forget the flash drive with the forum archive','the moderator brings the forum archive'],
[7,'17:20','online','kasia','z banku prosto do klubu','from the bank straight to the club','office shift ended at four'],
[7,'17:35','status','tomek','wolne po zmianie. ide na spotkanie','free after shift. going to the meeting','he came after all','online'],
[7,'17:50','chat','ewa','otwieram sale, wchodzcie. pani sekretarka przyniosla klucze ;)','opening the room, come in. the secretary brought the keys ;)','hall coordinator lets people in']
];
const _weekGet=(w,k)=>(w&&w[k])||[];
const _weekBeliefs=s=>_weekGet(s&&s.world,'beliefs').filter(b=>b&&b.subject==='adam'&&(+b.c||0)>=50);
const _weekDeparted=s=>(s&&s.world&&s.world.departed)||{};
const _workCircle=['tomek','robert','hr_bielak','boss_elektrobud'];
const _smearedAt=(s,holders)=>_weekBeliefs(s).some(b=>!_weekDeparted(s)[b.holder]&&(!holders||holders.includes(b.holder)));
const _weekCap=s=>_weekGet(s,'archives').some(a=>a&&(a.npc==='adam'||(Array.isArray(a.owners)&&a.owners.includes('adam'))));
const WEEK={
 days:8,start:{day:0,minute:900},finale:{day:7,minute:1080},
 events:_weekRows.map(r=>{
  const [day,at,kind,from,pl,en,motive,x,y]=r,extra=(y!==undefined?y:(typeof x==='object'?x:{}))||{};
  const e={id:'w'+day+'_'+at.replace(':','')+'_'+from+(typeof x==='string'&&x?'_'+x:''),day,at,kind,from,to:'it',pl,en,motive};
  if(kind==='mail'){e.subject_pl=extra.subject_pl;e.subject_en=extra.subject_en}
  if(kind==='online')e.status='online';else if(kind==='offline')e.status='offline';
  else if(kind==='status')e.status=(typeof x==='string'&&x?x:'online');
  if(extra.if)e.if=extra.if;
  return e;
 }),
 conditions:{
  marek_smeared_work:s=>{try{return _smearedAt(s,_workCircle)}catch(e){return false}},
  marek_smeared_town:s=>{try{return _smearedAt(s,null)}catch(e){return false}},
  marek_not_smeared:s=>{try{return !_smearedAt(s,_workCircle)}catch(e){return false}},
  marek_captured:s=>{try{return _weekCap(s)}catch(e){return false}},
  marek_not_captured:s=>{try{return !_weekCap(s)}catch(e){return false}}
 }
};
if (typeof module !== 'undefined') module.exports = { WEEK };
