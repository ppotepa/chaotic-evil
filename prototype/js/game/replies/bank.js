'use strict';
/* REPLY_BANK: the offline voice of the nine (open answers here; the outcomes in bank-outcomes.js), by what the player's line does (REPLY_ACTS) and what the plan decides (docs/game-model.md 14b item 15).
 * Two registers: c = casual (Marek, Tomek, Piotr, Robert, Ania, Jacek: lowercase, no diacritics in Polish), p = proper (Marta, Kasia, Ewa: correct
 * Polish, full sentences). Every entry is [pl, en]. Slots: {x} {x:gen|dat|acc|ins|loc} a third person, {v} what a boast is about, {want} {wacc} {wloc}
 * the person's own want, {want_nom} the same as a plain name (after a colon), {work} {home} {hobby} {hobby2} {age} {about} the person's own data (data-people.js), {fact} one fact about {x}.
 * An entry that holds a slot the line cannot fill is skipped. This file: the open answers (the plan is open or vague), the registers. Pure data. */
const REPLY_BANK=(()=>{
const PROPER=new Set(['marta','kasia','ewa']);
const reg=id=>PROPER.has(id)?'p':'c';

const OPEN={
greeting:{
 c:[['hej! co tam u ciebie?','hey! what’s up with you?'],['siema. cos nowego?','hi. anything new?'],['czesc, dobrze ze piszesz. co slychac?','hey, good that you wrote. how are things?'],['no hej :) jak leci?','well hi :) how’s it going?'],['elo. mam chwile, wiec pisz','yo. i’ve got a minute, go ahead'],['hej hej. co dzis u ciebie?','hey hey. what’s up on your side today?']],
 p:[['Cześć! Miło, że się odezwałeś. Co u Ciebie?','Hello! Nice that you wrote. How are you?'],['Witaj. Wszystko w porządku? U mnie spokojnie.','Hi there. Everything all right? It’s quiet here.'],['Hej, dobrze Cię widzieć na komunikatorze. Jak minął dzień?','Hi, good to see you on the messenger. How was your day?'],['Cześć. Mam chwilę, więc pisz śmiało.','Hello. I have a moment, so go ahead.'],['Hej! Co słychać?','Hi! How are things?'],['Hej. Co Cię sprowadza?','Hi. What brings you here?']]},
'ask_self':{
 c:[['u mnie po staremu, bez rewelacji. a ty jak?','same as ever here, nothing special. and you?'],['jakos leci z dnia na dzien. nic wielkiego sie nie dzieje','it goes day by day. nothing big going on'],['ogolnie dobrze, tylko dzien byl dlugi','good overall, just a long day'],['no spoko. troche roboty, troche netu. a ty?','all good. a bit of work, a bit of net. you?'],['moglo byc gorzej :) a co, pytasz z ciekawosci?','could be worse :) why, just curious?'],['nic specjalnego, siedze przy kompie. a u ciebie?','nothing special, sitting at the computer. and you?']],
 p:[['Dziękuję, w porządku. Dzień był długi, ale spokojny.','Thank you, I’m fine. It was a long day, but a quiet one.'],['U mnie bez zmian, wszystko po staremu. A u Ciebie?','No change here, all as usual. And you?'],['Dobrze, choć mam sporo na głowie. Dziękuję, że pytasz.','Well, though I have a lot on my mind. Thank you for asking.'],['Nie narzekam. Zwykły dzień, zwykłe sprawy.','Can’t complain. An ordinary day, ordinary matters.'],['Trochę zabiegana dzisiaj, ale w porządku. A Ty?','A bit rushed today, but fine. And you?'],['Spokojnie, dziękuję. Co u Ciebie słychać?','Quietly, thank you. What’s new with you?']]},
'ask_self.how':{
 c:[['jak zwykle. {about}','as usual. {about}'],['po staremu. {about} a ty?','the usual. {about} and you?'],['dzien jak dzien. {about}','day like any day. {about}']],
 p:[['Jak zawsze. {about}','As always. {about}'],['Bez zmian. {about} A Ty?','No change. {about} And you?'],['Zwyczajnie. {about}','Ordinarily. {about}']]},
'ask_self.work':{
 c:[['z roboty: {work}.','work-wise: {work}.'],['jesli o prace pytasz: {work}. a ty?','if it’s work you ask about: {work}. and you?'],['no wiec: {work}. nic wiecej do dodania','so: {work}. nothing more to add']],
 p:[['Jeśli chodzi o pracę: {work}.','As for work: {work}.'],['Pracuję tak: {work}. A Ty?','This is my work: {work}. And you?'],['Krótko mówiąc: {work}.','In short: {work}.']]},
'ask_self.hobby':{
 c:[['wolny czas? {hobby}, czasem {hobby2}','free time? {hobby}, sometimes {hobby2}'],['glownie {hobby}. a czasem {hobby2}','mostly {hobby}. and sometimes {hobby2}'],['no, {hobby}. albo {hobby2}. a ty?','well, {hobby}. or {hobby2}. you?']],
 p:[['W wolnym czasie: {hobby}, czasem {hobby2}.','In my free time: {hobby}, sometimes {hobby2}.'],['Najczęściej {hobby}. Czasem {hobby2}.','Mostly {hobby}. Sometimes {hobby2}.'],['Lubię {hobby}, a także {hobby2}. A Ty?','I like {hobby}, and also {hobby2}. And you?']]},
'ask_self.home':{
 c:[['{home}. a co, wpadasz?','{home}. why, coming by?'],['mieszkam tu: {home}','i live here: {home}'],['{home}. nic ciekawego','{home}. nothing exciting']],
 p:[['Mieszkam tutaj: {home}.','I live here: {home}.'],['{home}. Dlaczego pytasz?','{home}. Why do you ask?'],['{home}. Niewiele się tu zmienia.','{home}. Little changes here.']]},
'ask_self.age':{
 c:[['mam {age} {lat}. a ty?','i’m {age}. and you?'],['{age} {lat}, a co?','{age}, why?'],['{age}. dosc, zeby wiedziec, co robie','{age}. old enough to know what i’m doing']],
 p:[['Mam {age} {lat}. A Ty?','I’m {age}. And you?'],['{age} {lat}. Dlaczego pytasz?','{age}. Why do you ask?'],['Mam {age} {lat}, to chyba nie tajemnica.','I’m {age}, that’s hardly a secret.']]},
'ask_other':{
 c:[['{x}? znamy sie, ale niewiele moge powiedziec','{x}? we know each other, but I can’t say much'],['z {x:ins} rzadko pisze. czemu pytasz?','i rarely write with {x}. why do you ask?'],['a co konkretnie chcesz wiedziec o {x:loc}?','what exactly do you want to know about {x}?'],['nie bede za {x:acc} gadac, spytaj wprost','i won’t speak for {x}, ask directly'],['a co z {x:ins}? cos sie stalo?','what about {x}? did something happen?'],['{x}? {fact}','{x}? {fact}']],
 p:[['{x}? Znamy się, ale niewiele mogę o {x:loc} powiedzieć.','{x}? We know each other, but I can’t say much about them.'],['Dlaczego pytasz o {x:acc}? Coś się stało?','Why do you ask about {x}? Did something happen?'],['Nie lubię mówić za innych. O {x:acc} zapytaj lepiej wprost.','I don’t like speaking for others. Ask {x} directly.'],['Widuję {x:acc} od czasu do czasu, nic więcej.','I see {x} now and then, nothing more.'],['Co dokładnie chcesz wiedzieć o {x:loc}?','What exactly do you want to know about {x}?'],['{x}? {fact}','{x}? {fact}']]},
'ask_other.unknown':{
 c:[['{x}? nie znam za dobrze, nie bede zgadywac','{x}? i don’t know them well, i won’t guess'],['z {x:ins} nie mam kontaktu, nic ci nie powiem','i’m not in touch with {x}, can’t tell you anything'],['hm, {x:acc} ledwo kojarze. czemu pytasz?','hm, i barely know {x}. why do you ask?']],
 p:[['{x}? Nie znam tej osoby dobrze, nie będę zgadywać.','{x}? I don’t know them well, I won’t guess.'],['Nie mam kontaktu z {x:ins}, nic nie powiem.','I’m not in touch with {x}, I can’t tell you anything.'],['Ledwie kojarzę {x:acc}. Dlaczego pytasz?','I barely know {x}. Why do you ask?']]},
proposal:{
 c:[['brzmi ciekawie, ale daj mi sie zastanowic','sounds interesting, but let me think about it'],['hmm, a co z tego wyjdzie?','hmm, what would come of it?'],['moze. powiedz wiecej, bo na razie to za malo','maybe. tell me more, it’s not enough yet'],['nie mowie nie, ale nie mowie tez tak. kiedy to mialoby byc?','i’m not saying no, but not yes either. when would it be?'],['ok, ale nie dzis. wroc do tego jutro','ok, but not today. come back to it tomorrow'],['sluchaj, w tej chwili mysle o {wloc}. jak to sie ma do tego?','listen, right now i’m thinking about {want}. how does this fit?']],
 p:[['Brzmi interesująco, ale muszę to przemyśleć.','Sounds interesting, but I need to think about it.'],['Hm, a co z tego wyniknie?','Hm, what would come of it?'],['Może. Powiedz coś więcej, bo na razie to za mało.','Maybe. Tell me more, it’s not enough yet.'],['Nie mówię nie, ale nie mówię też tak. Kiedy miałoby to być?','I’m not saying no, but not yes either. When would it be?'],['Dobrze, ale nie dziś. Wróćmy do tego jutro.','All right, but not today. Let’s come back to it tomorrow.'],['W tej chwili myślę o {wloc}. Jak to się z tym wiąże?','Right now I’m thinking about {want}. How does this fit?']]},
favour:{
 c:[['zalezy co dokladnie. powiedz wiecej','depends on what exactly. tell me more'],['hmm, to nie jest takie proste. o co konkretnie chodzi?','hmm, it’s not that simple. what exactly is it about?'],['moze, ale najpierw musze wiedziec po co','maybe, but first i need to know what for'],['nie obiecuje. opowiedz, jak to widzisz','i’m not promising. tell me how you see it'],['pomyslimy. ale zadnych cudow nie licz','we’ll see. but don’t count on miracles']],
 p:[['To zależy, o co dokładnie chodzi. Powiedz więcej.','That depends on what exactly it is. Tell me more.'],['Hm, to nie jest takie proste. O co konkretnie prosisz?','Hm, it’s not that simple. What exactly are you asking for?'],['Może, ale najpierw muszę wiedzieć, po co.','Maybe, but first I need to know what for.'],['Niczego nie obiecuję. Opowiedz, jak to widzisz.','I’m not promising anything. Tell me how you see it.'],['Zastanowię się. Ale nie licz na cuda.','I’ll think about it. But don’t count on miracles.']]},
'favour.about':{
 c:[['mam pogadac z {x:ins}? po co dokladnie?','i’m to talk to {x}? what for, exactly?'],['z {x:ins} sie znamy, ale nie wiem, czy to dobry pomysl','i know {x}, but i’m not sure it’s a good idea'],['a co mam niby powiedziec {x:dat}? niczego nie wymysle','and what am i supposed to tell {x}? i won’t make things up'],['{x:dat} moge cos wspomniec, jesli powiesz mi po co','i can mention it to {x} if you tell me why'],['nie wiem, czy wypada mi sie wtracac w sprawy {x:gen}','i don’t know if it’s my place to step into {x}’s business']],
 p:[['Mam porozmawiać z {x:ins}? Po co dokładnie?','I’m to talk to {x}? What for, exactly?'],['Znam {x:acc}, ale nie wiem, czy to dobry pomysł.','I know {x}, but I’m not sure it’s a good idea.'],['Co mam niby powiedzieć {x:dat}? Niczego nie wymyślę.','What am I supposed to tell {x}? I won’t make things up.'],['Mogę wspomnieć {x:dat}, jeśli powiesz mi, po co.','I can mention it to {x} if you tell me why.'],['Nie wiem, czy wypada mi się wtrącać w sprawy {x:gen}.','I don’t know if it’s my place to step into {x}’s business.']]},
offer:{
 c:[['dzieki za trop. {x}? znam, moze sie odezwe','thanks for the lead. {x}? i know them, maybe i’ll get in touch'],['no, to by sie przydalo. napisze do {x:gen} jutro i powiem, ze od ciebie','that would help. i’ll write to {x} tomorrow and mention you'],['czyli mam napisac do {x:gen}? dobra, rozwaze to','so i should write to {x}? ok, i’ll think it over'],['dzieki, ze o mnie pomyslales. a co dokladnie to za robota?','thanks for thinking of me. what exactly is the job?'],['hm, brzmi sensownie. daj mi dzien, zanim sie odezwe','hm, sounds sensible. give me a day before i get in touch']],
 p:[['Dziękuję za wskazówkę. {x}? Znam, może się odezwę.','Thank you for the tip. {x}? I know them, maybe I’ll get in touch.'],['To by się przydało. Napiszę do {x:gen} jutro i powołam się na Ciebie.','That would help. I’ll write to {x} tomorrow and mention you.'],['Mam więc napisać do {x:gen}? Dobrze, rozważę to.','So I should write to {x}? All right, I’ll think it over.'],['Dziękuję, że o mnie pomyślałeś. Co to dokładnie za sprawa?','Thank you for thinking of me. What exactly is it about?'],['Brzmi rozsądnie. Daj mi dzień, zanim się odezwę.','Sounds sensible. Give me a day before I get in touch.']]},
answer:{
 c:[['no dobra, rozumiem. dzieki','ok, i see. thanks'],['aha, czyli tak to wyglada','aha, so that’s how it is'],['ok, przyjmuje do wiadomosci','ok, noted'],['dobra, dzieki za odpowiedz','ok, thanks for the answer'],['hm, ciekawe. to ma sens','hm, interesting. that makes sense'],['mhm, jasne. zapamietam','mhm, sure. i’ll remember']],
 p:[['Dobrze, rozumiem. Dziękuję.','All right, I see. Thank you.'],['Aha, czyli tak to wygląda.','Aha, so that’s how it is.'],['Przyjmuję do wiadomości.','Noted.'],['Dziękuję za odpowiedź.','Thank you for the answer.'],['Hm, ciekawe. To ma sens.','Hm, interesting. That makes sense.'],['Tak, jasne. Zapamiętam.','Yes, sure. I’ll remember.']]},
boast:{
 c:[['no no, niezle :) a ja tu normalnie, bez rewelacji','well well, not bad :) and i’m just normal here, nothing special'],['hehe, no popisales sie. dobrze, ze ci wyszlo','heh, you showed off. good that it worked out'],['ciekawe. nie wiedzialem, ze az tak','interesting. i didn’t know it was that much'],['dobra, dobra, uwierze, jak zobacze :)','ok, ok, i’ll believe it when i see it :)'],['gratki. a co teraz planujesz?','congrats. what are you planning now?']],
 p:[['No proszę, nieźle. Ja mam tu raczej zwyczajne sprawy.','Well, not bad. I have rather ordinary matters here.'],['Gratuluję, jeśli tak jest. Chętnie usłyszałabym więcej.','Congratulations, if that is so. I’d like to hear more.'],['Ciekawe. Nie wiedziałam, że aż tak.','Interesting. I didn’t know it was that much.'],['Dobrze, uwierzę, kiedy zobaczę. Ale brzmi imponująco.','All right, I’ll believe it when I see it. But it sounds impressive.'],['Miło słyszeć. Co zamierzasz robić dalej?','Nice to hear. What do you intend to do next?']]},
'boast.value':{
 c:[['{v}? to brzmi mocno. jak do tego doszlo?','{v}? that sounds big. how did it come about?'],['no prosze, {v}. zaskoczyles mnie','well, {v}. you surprised me'],['{v}, tak? opowiedz wiecej, bo ciekawe','{v}, huh? tell me more, sounds interesting']],
 p:[['{v}? To brzmi poważnie. Jak do tego doszło?','{v}? That sounds serious. How did it come about?'],['No proszę, {v}. Zaskoczyłeś mnie.','Well, {v}. You surprised me.'],['{v}, tak? Opowiedz więcej, to ciekawe.','{v}, is that so? Tell me more, it’s interesting.']]},
comfort:{
 c:[['dzieki, doceniam. jakos to bedzie','thanks, i appreciate it. it will work out somehow'],['milo, ze o tym piszesz. dam rade','nice of you to write about it. i’ll manage'],['dzieki za dobre slowo, serio','thanks for the kind word, really'],['no, bywalo lepiej, ale nie narzekam. dzieki','well, it’s been better, but i won’t complain. thanks'],['dzieki. dobrze wiedziec, ze ktos o mnie mysli','thanks. good to know someone is thinking of me'],['dzieki, to naprawde mile','thanks, that is really kind']],
 p:[['Dziękuję, to miłe. Jakoś sobie poradzę.','Thank you, that is kind. I’ll manage somehow.'],['Doceniam to, naprawdę. Dobrze, że napisałeś.','I appreciate it, really. Good that you wrote.'],['Dziękuję za dobre słowo, to wiele znaczy.','Thank you for the kind word, it means a lot.'],['Bywało lepiej, ale dam radę. Dziękuję.','It’s been better, but I’ll manage. Thank you.'],['Miło, że o mnie pamiętasz. Dziękuję.','Nice that you remember me. Thank you.'],['Dziękuję, to naprawdę miłe.','Thank you, that is really kind.']]},
news:{
 c:[['serio? nic o tym nie slyszalem','really? i haven’t heard anything about it'],['hm, {x}? nie chce plotkowac. skad to wiesz?','hm, {x}? i don’t want to gossip. how do you know?'],['nie wiem, czy mozna w to wierzyc. masz cos pewnego?','i don’t know if it can be believed. do you have anything solid?'],['to dziwne, nie wyglada mi to na {x:acc}','that’s odd, it doesn’t look like {x} to me'],['poczekajmy, zanim ktos zacznie to rozpowiadac. skad to masz?','let’s wait before anyone starts spreading it. where did you get it?'],['hm, to brzmi dziwnie. kto ci to powiedzial?','hm, that sounds odd. who told you that?']],
 p:[['Naprawdę? Nic o tym nie słyszałam.','Really? I haven’t heard anything about it.'],['Hm, {x}? Nie chcę plotkować. Skąd to wiesz?','Hm, {x}? I don’t want to gossip. How do you know?'],['Nie wiem, czy można w to wierzyć. Masz coś pewnego?','I don’t know if it can be believed. Do you have anything solid?'],['To dziwne, nie wygląda mi to na {x:acc}.','That’s odd, it doesn’t look like {x} to me.'],['Poczekajmy, zanim ktoś zacznie to rozpowiadać. Skąd to masz?','Let’s wait before anyone starts spreading it. Where did you get it?'],['Hm, brzmi to dziwnie. Kto Ci to powiedział?','Hm, that sounds odd. Who told you that?']]},
accusation:{
 c:[['co ty gadasz? nie mam z tym nic wspolnego','what are you on about? i have nothing to do with it'],['to nie tak. nie przesadzaj','it’s not like that. don’t overdo it'],['nie podoba mi sie ten ton. wyjasnijmy to spokojnie','i don’t like that tone. let’s clear it up calmly'],['nie wiem, skad to wziales, ale to nieprawda','i don’t know where you got that, but it’s not true'],['daj spokoj, nie mam z tym nic wspolnego','come on, i have nothing to do with it']],
 p:[['To nieprawda i nie podoba mi się taki ton.','That’s not true and I don’t like that tone.'],['Nie mam z tym nic wspólnego. Skąd w ogóle taki pomysł?','I have nothing to do with it. Where did you get that idea?'],['Rozumiem, że jesteś zdenerwowany, ale to pomyłka.','I understand you’re upset, but that is a mistake.'],['Proszę, nie oskarżaj mnie bez powodu. Porozmawiajmy spokojnie.','Please don’t accuse me without reason. Let’s talk calmly.'],['Nie wiem, skąd to wziąłeś, ale to nie tak.','I don’t know where you got that, but it’s not like that.']]},
'thanks.thanks':{
 c:[['nie ma sprawy','no problem'],['spoko, polecam sie','sure, any time'],['luz, od tego sa znajomi','no worries, that’s what friends are for'],['drobiazg','it’s nothing'],['nie ma za co','don’t mention it']],
 p:[['Nie ma za co.','You’re welcome.'],['Cała przyjemność po mojej stronie.','The pleasure is mine.'],['Drobiazg, proszę bardzo.','It’s nothing, you’re welcome.'],['Cieszę się, że mogłam pomóc.','Glad I could help.'],['Nie ma sprawy, proszę.','No problem, you’re welcome.']]},
'thanks.bye':{
 c:[['spoko, do uslyszenia','ok, talk to you later'],['dobra, na razie','ok, see you'],['to pa. odezwij sie jutro','bye then. write tomorrow'],['jasne, pisz jak cos','sure, write if anything comes up'],['trzymaj sie, nara','take care, bye']],
 p:[['Do usłyszenia. Miłego wieczoru.','Talk soon. Have a nice evening.'],['Dobrze, do jutra.','All right, until tomorrow.'],['Trzymaj się, do zobaczenia.','Take care, see you.'],['Pa, odezwij się jutro.','Bye, write tomorrow.'],['Dobrze, odezwę się, gdyby coś się zmieniło.','All right, I’ll write if anything changes.']]},
other:{
 c:[['aha, rozumiem. i co dalej?','aha, i see. and then what?'],['no tak, bywa. a z czym wlasciwie piszesz?','well, it happens. what are you writing about, exactly?'],['hm, ciekawe. mow dalej, o co chodzi','hm, interesting. go on, what is it about'],['mhm. nie bardzo wiem, do czego zmierzasz','mhm. i’m not sure what you’re getting at'],['ok, przyjalem. cos jeszcze?','ok, got it. anything else?']],
 p:[['Rozumiem. Powiesz coś więcej?','I see. Will you say more?'],['Hm, ciekawe. Do czego zmierzasz?','Hm, interesting. What are you getting at?'],['Przyjmuję do wiadomości. Coś jeszcze?','Noted. Anything else?'],['Tak, wiem, o co chodzi. Co dalej?','Yes, I see what you mean. What next?'],['Aha. A po co mi o tym piszesz?','Aha. And why are you telling me?']]}
};

// More variants, so that a person has six and more of each open answer for one day.
const MORE={
answer:{c:['no tak, to wiele tlumaczy|well yes, that explains a lot','dobra, zapisalem sobie|ok, noted','czyli tak. dzieki, ze mowisz|so that’s it. thanks for telling me','hmm, no dobrze. niech tak bedzie|hmm, all right. so be it'],
  p:['No tak, to wiele tłumaczy.|Well yes, that explains a lot.','Dobrze, zanotowałam sobie.|All right, I made a note.','Czyli tak. Dziękuję, że mówisz.|So that’s it. Thank you for telling me.','Hm, no dobrze. Niech tak będzie.|Hm, all right. So be it.']},
favour:{c:['no, zalezy. co dokladnie mialbym zrobic?|well, it depends. what exactly would i have to do?','hmm, a co ja z tego mam? tak pytam wprost|hmm, and what do i get out of it? just asking'],
  p:['Zależy. Co dokładnie miałabym zrobić?|It depends. What exactly would I have to do?','Hm, a co ja z tego będę miała? Pytam wprost.|Hm, and what do I get out of it? Just asking.']},
boast:{c:['no prosze. a kto to potwierdzi?|well well. and who will confirm it?','hehe, brzmi jak niezla historia|heh, sounds like a good story'],
  p:['No proszę. A kto to potwierdzi?|Well, well. And who will confirm it?','Brzmi jak niezła historia.|Sounds like a good story.']},
comfort:{c:['dzieki, to wiele znaczy. serio|thanks, it means a lot. really','no, dzieki. jakos to przetrwam|well, thanks. i’ll get through somehow'],
  p:['Dziękuję, to wiele znaczy. Naprawdę.|Thank you, it means a lot. Really.','Dziękuję. Jakoś to przetrwam.|Thank you. I’ll get through somehow.']},
news:{c:['hm, ciekawe. a kto jeszcze o tym wie?|hm, interesting. and who else knows?','nie wiem, co o tym myslec. daj mi sie zastanowic|i don’t know what to think. let me think'],
  p:['Hm, ciekawe. A kto jeszcze o tym wie?|Hm, interesting. And who else knows?','Nie wiem, co o tym myśleć. Daj mi się zastanowić.|I don’t know what to think. Let me think.']},
accusation:{c:['przestan, to nie ja|stop it, it wasn’t me','nie wiem, o co ci chodzi, ale to nie fair|i don’t know what you mean, but it’s not fair'],
  p:['Przestań, to nie ja.|Stop it, it wasn’t me.','Nie wiem, o co Ci chodzi, ale to niesprawiedliwe.|I don’t know what you mean, but it’s unfair.']},
'thanks.thanks':{c:['jasne, w razie czego pisz|sure, write if you need anything','nie ma o czym mowic|nothing to mention'],
  p:['Oczywiście, w razie czego pisz.|Of course, write if you need anything.','Nie ma o czym mówić.|Nothing to mention.']},
'thanks.bye':{c:['to na razie. odezwij sie|see you then. write','spoko, do nastepnego|sure, until the next time'],
  p:['Do następnego razu.|Until next time.','Dobrze, to do usłyszenia.|All right, talk soon.']},
other:{c:['dobra, a konkretnie? bo nie lapie|ok, but specifically? i’m not following','hm, mow jasniej, prosze|hm, say it more clearly, please'],
  p:['Dobrze, a konkretnie? Nie nadążam.|All right, but specifically? I’m not following.','Hm, powiedz jaśniej, proszę.|Hm, say it more clearly, please.']},
'ask_other.unknown':{c:['{x}? to nie moj krag, nie wiem nic konkretnego|{x}? not my circle, i don’t know anything specific','o {x:loc} nic ci nie powiem, nie znam|i can’t tell you anything about {x}, i don’t know them','nie obracam sie w tym towarzystwie. {x}? nie wiem|i don’t move in those circles. {x}? no idea'],
  p:['{x}? To nie mój krąg, nie wiem nic konkretnego.|{x}? Not my circle, I don’t know anything specific.','O {x:loc} nic Ci nie powiem, nie znam.|I can’t tell you anything about {x}, I don’t know them.','Nie obracam się w tym towarzystwie. {x}? Nie wiem.|I don’t move in those circles. {x}? No idea.']},
offer:{c:['hm, kto mnie tam zna? nie wiem, czy to ma sens|hm, who knows me there? i don’t know if it makes sense','dobra, zapamietam ten trop|ok, i’ll remember that lead'],
  p:['Hm, kto mnie tam zna? Nie wiem, czy to ma sens.|Hm, who knows me there? I don’t know if it makes sense.','Dobrze, zapamiętam tę wskazówkę.|All right, I’ll remember that tip.']}
};
for(const k of Object.keys(MORE))for(const r of ['c','p'])OPEN[k][r].push(...MORE[k][r].map(x=>x.split('|')));

// The person's own words for what they want, in the cases the lines need (accusative, locative, and the plain name), PL then EN.
const WANT={
 adam:{acc:'jakas robote',loc:'jakiejs robocie',nom:'praca',en:'work'},
 marta:{acc:'pomoc w klubie',loc:'pomocy w klubie',nom:'pomoc w klubie',en:'help with the club'},
 robert:{acc:'szacunek dla mojej roboty',loc:'szacunku dla mojej roboty',nom:'szacunek dla mojej roboty',en:'respect for my work'},
 ania:{acc:'miejsce na moje zdjecia',loc:'miejscu na moje zdjecia',nom:'miejsce na moje zdjecia',en:'a place for my photos'},
 piotr:{acc:'czesci i fuchy',loc:'czesciach i fuchach',nom:'czesci i fuchy',en:'parts and odd jobs'},
 kasia:{acc:'czyste rachunki',loc:'czystych rachunkach',nom:'czyste rachunki',en:'clean accounts'},
 tomek:{acc:'spokojna zmiane',loc:'spokojnej zmianie',nom:'spokojna zmiana',en:'a quiet shift'},
 ewa:{acc:'zarezerwowaną salę',loc:'zarezerwowanej sali',nom:'zarezerwowana sala',en:'a booked hall'},
 jacek:{acc:'spokojne forum',loc:'spokojnym forum',nom:'spokojne forum',en:'a calm forum'}
};
// Where a person works, in their own words, when data-people.js describes them from outside (Marek).
const WORK_OWN={adam:['wlasnie odszedlem z Net-SERWIS, szukam czegos nowego','just left Net-SERWIS, looking for something new']};
return {PROPER,reg,OPEN,WANT,WORK_OWN};
})();
