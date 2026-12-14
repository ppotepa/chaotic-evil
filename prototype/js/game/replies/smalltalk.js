'use strict';
/* REPLY_SMALLTALK: what a person says after the player's answer to "how are you" (REPLY_ANSWERS cell smalltalk.plain), written by hand, in their own voice:
 * a short reaction and one or two sentences of their own day, taken from what their profile and the rows of the week already say. No slot is filled from a
 * raw field. At least four lines each, PL and EN. Casual six: lower case, no diacritics (replies.js folds them); Marta, Kasia, Ewa: correct Polish.
 * The lines are merged into REPLY_ANSWERS.BY[person]['smalltalk.plain'] (first in the pools); the generic lines of the cell get no slot either. Pure data. */
(()=>{
const alts=(...xs)=>xs.map(x=>x.split('|'));
const OWN={
 adam:alts('no to dobrze. u mnie dzien na ogloszeniach, a wieczorem cos polutuje, zeby zajac rece|good then. my day is job ads, and in the evening i solder something to keep my hands busy',
  'spoko. ja dzwonie po firmach i czekam na odpowiedz, ktora nie przychodzi|good. i keep calling firms and waiting for an answer that does not come',
  'to dobrze. u mnie jakos leci. ogloszenia rano, a potem dlubie w starych radiach|good. i am getting by. job ads in the morning, then i tinker with old radios',
  'no i fajnie. ja siedze nad ogloszeniami i staram sie nie myslec za duzo|nice. i sit over the job ads and try not to think too much'),
 marta:alts('Cieszę się, że u Ciebie spokojnie. U mnie biuro w szkole, a po południu klub: sala, lista, kawa.|Glad it is calm on your side. Here it is the school office, and in the afternoon the club: the room, the list, the coffee.',
  'To dobrze. Ja po pracy siedzę nad listą obecności na piątek. Dobrze, że to już niedługo.|Good. After work I sit over the attendance list for Friday. Good that it is soon.',
  'Miło słyszeć. U mnie dużo drobnych spraw do klubu, a wieczorem podlewam rośliny na balkonie, żeby się uspokoić.|Nice to hear. I have many small club things, and in the evening I water the balcony plants to calm down.',
  'Dobrze, że spokojnie. Mnie tydzień mija między szkołą a klubem, ale lubię ten pośpiech.|Good that it is calm. My week goes between school and the club, but I like the rush.'),
 robert:alts('no spoko. u mnie stoisko, dwa komputery do naprawy i trzeci, ktory ktos wlasnie przyniosl|good. i have the stall, two computers to repair and a third that somebody just brought',
  'to dobrze. ja dzis naprawiam, a wieczorem pilnuje serwera forum i moze pogram w heroesa|good. i am repairing today, and in the evening i watch the forum server and maybe play some heroes',
  'dobra, u mnie normalnie: klient, kabel, klient, kabel. wieczorem serwer i logi|ok, normal here: customer, cable, customer, cable. server and logs in the evening',
  'fajnie. u mnie na stoisku ruch, a wieczorem zerkam, czy forum jeszcze stoi|nice. the stall is busy, and in the evening i check whether the forum is still up'),
 ania:alts('fajnie! u mnie uczelnia, a wieczorem czasem klub albo zdjecia do przejrzenia :)|nice! i have uni, and in the evening sometimes the club or photos to go through :)',
  'to dobrze :) ja siedze nad zdjeciami ze spotkania i wybieram te najlepsze|good :) i am going through the pictures from the meeting and choosing the best ones',
  'u mnie nic wielkiego. wyklady, mama pyta, czy jadlam, a ja i tak siedze z aparatem|nothing big here. lectures, mom asks if i ate, and i sit with my camera anyway',
  'spoko! ja sie ucze i uciekam od tego w zdjecia :P|good! i am studying and escaping from it into photos :P'),
 piotr:alts('no to dobrze. u mnie garaz, troche lutowania i aukcje czesci. nic wielkiego|good then. garage here, a bit of soldering and parts auctions. nothing big',
  'spoko. ja sortuje w garazu czesci, bo juz nic nie moge znalezc|good. i am sorting parts in the garage because i cannot find anything any more',
  'dobra. u mnie rower do przegladu, a wieczorem aukcje, moze trafi sie cos taniego :P|ok. a bike to service here, and auctions in the evening, maybe something cheap turns up :P',
  'fajnie. ja dlubie przy starym sprzecie, a jak sie nudze, to przegladam aukcje|nice. i tinker with old gear, and when i am bored i browse auctions'),
 kasia:alts('Cieszę się. U mnie dzień w banku, a wieczorem rachunki klubu. Spokojnie, bez niespodzianek.|Glad to hear it. A day at the bank here, and the club accounts in the evening. Calm, no surprises.',
  'To dobrze. Ja po pracy zaglądam jeszcze do mamy, a potem papiery klubu. Zwyczajny dzień.|Good. After work I look in on my mother, then the club papers. An ordinary day.',
  'Miło słyszeć. Mąż wraca na weekendy, więc w tygodniu jest u mnie cicho, ale mam rachunki do pilnowania.|Nice to hear. My husband comes home for the weekends, so it is quiet here in the week, but I have the accounts to watch.',
  'Dobrze, że spokojnie. U mnie biuro w banku, a wieczorem składki klubu. Czasem krzyżówka na uspokojenie.|Good that it is calm. The bank office here, and the club dues in the evening. Sometimes a crossword to unwind.'),
 tomek:alts('no to spoko. u mnie zmiana w net-serwis, klienci, kawa z automatu. potem spanie|good. i have my shift at net-serwis, customers, vending machine coffee. then sleep',
  'dobra. ja siedze na zmianie i licze godziny do konca|ok. i sit on my shift and count the hours to the end',
  'fajnie. u mnie nic nowego, po zmianie piwo, moze jakis mecz|nice. nothing new here, a beer after the shift, maybe a match',
  'to dobrze. po zmianie padam, wiec glownie spie i czasem zagladam na forum o samochodach|good. i crash after the shift, so mostly i sleep and sometimes look at the car forum'),
 ewa:alts('Dziękuję, to dobrze. U mnie grafik sali i kilka telefonów, jak zwykle.|Thank you, good. The hall schedule here and a few phone calls, as usual.',
  'Cieszę się. Ja pilnuję sali, a w domu tata ma swoje pomysły na meble.|Glad to hear it. I keep watch over the hall, and at home my father has his own ideas about the furniture.',
  'Miło słyszeć. U mnie porządek w grafiku, a po południu chwila w ogródku, jeśli pogoda pozwoli.|Nice to hear. Order in the schedule here, and in the afternoon a moment in the garden if the weather allows.',
  'Dobrze. W domu kultury spokojnie, liczę krzesła i sprawdzam klucze.|Good. It is quiet at the hall, I count chairs and check the keys.'),
 jacek:alts('no spoko. u mnie zmiana w zakladzie, a po niej forum i sluchawki|good. i have the shift at the plant, and after it the forum and headphones',
  'dobra. ja po nocce odsypiam, a wieczorem zerkam, co sie na forum dzieje|ok. after the night shift i sleep it off, and in the evening i look at what is going on at the forum',
  'to dobrze. u mnie regulamin, spam i muzyka w sluchawkach. standard|good. rules, spam and music in headphones here. standard',
  'fajnie. ja kasuje spamerow na forum i staram sie z nikim nie klocic|nice. i delete spammers on the forum and try not to quarrel with anyone')
};
const BY=REPLY_ANSWERS.BY;
for(const id of Object.keys(OWN))(BY[id]??={})['smalltalk.plain']=OWN[id];
// the generic lines, for a person with none of their own: no slot
const GENERIC={
 c:alts('no to spoko. u mnie bez rewelacji, dzien jak dzien|good then. nothing special here, a day like any other','to dobrze. ja jakos leci, nic nowego|good. i am getting by, nothing new','fajnie. u mnie po staremu|nice. the same old here','spoko. u mnie spokojnie, bez niespodzianek|good. calm here, no surprises','no to dobrze. u mnie zwyczajnie, nic sie nie dzieje|good then. ordinary here, nothing going on','fajnie. u mnie tak jak zawsze|nice. the same as always here'),
 p:alts('Cieszę się. U mnie bez niespodzianek, dzień jak co dzień.|Glad to hear it. No surprises here, a day like any other.','To dobrze. U mnie po staremu.|Good. The same old here.','Miło słyszeć. U mnie spokojnie.|Nice to hear. Calm here.','Dobrze, że spokojnie. U mnie podobnie.|Good that it is calm. Similar here.','Cieszę się. U mnie zwyczajnie, bez zmian.|Glad to hear it. Ordinary here, no change.','To dobrze. U mnie wszystko po staremu.|Good. Everything as usual here.')
};
Object.assign(REPLY_ANSWERS.CELL['smalltalk.plain'],GENERIC);
})();
