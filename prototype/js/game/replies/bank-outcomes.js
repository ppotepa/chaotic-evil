'use strict';
/* The outcomes the plan asks for, added to REPLY_BANK (bank.js): YES (an agreement, only to a proposal or a request), PART (a part is given), DEFLECT, SHUT, BYE
 * (the talk ends), NEUTRAL (the line of a person whose model gave nothing: it agrees to nothing), WANT (the person's own want), WORK_OWN. [pl, en]; same slots and
 * registers as bank.js. Pure data. */
Object.assign(REPLY_BANK,(()=>{
// An agreement: only to a proposal or a request. {x} lines come first when the request names a third person.
const YES={
proposal:{
 c:[['dobra, wchodze w to','ok, i’m in'],['jasne, bierz mnie. zgoda','sure, count me in. deal'],['no to ustalone, pasuje mi','settled then, suits me'],['tak, zgadzam sie. dawaj dalej','yes, i agree. go on'],['git, umowa stoi','good, deal']],
 p:[['Dobrze, zgadzam się.','All right, I agree.'],['Tak, to mi odpowiada. Umowa stoi.','Yes, that suits me. It’s a deal.'],['Chętnie, to brzmi rozsądnie. Zgoda.','Gladly, it sounds sensible. Agreed.'],['Dobrze, wchodzę w to.','Fine, I’m in.'],['Zgoda. Dajmy sobie znać, co dalej.','Agreed. Let’s keep each other posted.']]},
favour:{
 c:[['jasne, zrobie to','sure, i’ll do it'],['ok, pomoge. nie ma sprawy','ok, i’ll help. no problem'],['dobra, zalatwie to. daj znac, co dalej','fine, i’ll take care of it. let me know what next'],['spoko, mozesz na mnie liczyc','sure, you can count on me'],['niech bedzie, zrobie to jutro','all right, i’ll do it tomorrow']],
 p:[['Dobrze, zrobię to.','All right, I’ll do it.'],['Oczywiście, pomogę. Nie ma sprawy.','Of course, I’ll help. No problem.'],['Dobrze, zajmę się tym. Daj znać, co dalej.','Fine, I’ll take care of it. Let me know what next.'],['Możesz na mnie liczyć.','You can count on me.'],['Niech będzie, zrobię to jutro.','All right, I’ll do it tomorrow.']]},
offer:{
 c:[['dzieki, napisze do {x:gen} jutro','thanks, i’ll write to {x} tomorrow'],['dobra, biore ten kontakt. odezwe sie do {x:gen} i powiem, ze od ciebie','ok, i’ll take the contact. i’ll get in touch with {x} and mention you'],['super, dzieki za trop. pogadam z {x:ins} jeszcze dzis','great, thanks for the lead. i’ll talk to {x} today'],['jasne, skorzystam. dzieki, ze o mnie pomyslales','sure, i’ll take it. thanks for thinking of me']],
 p:[['Dziękuję, napiszę do {x:gen} jutro.','Thank you, I’ll write to {x} tomorrow.'],['Dobrze, biorę ten kontakt. Odezwę się do {x:gen} i powołam się na Ciebie.','All right, I’ll take the contact. I’ll get in touch with {x} and mention you.'],['Świetnie, dziękuję za wskazówkę. Porozmawiam z {x:ins} jeszcze dziś.','Great, thank you for the tip. I’ll talk to {x} today.'],['Chętnie skorzystam. Dziękuję, że o mnie pomyślałeś.','I’ll gladly take it. Thank you for thinking of me.']]},
'favour.about':{
 c:[['dobra, pogadam z {x:ins}','ok, i’ll talk to {x}'],['jasne, powiem {x:dat}, co o tobie mysle','sure, i’ll tell {x} what i think of you'],['niech bedzie, odezwe sie do {x:gen}','all right, i’ll get in touch with {x}'],['ok, wspomne o tym {x:dat}','ok, i’ll mention it to {x}']],
 p:[['Dobrze, porozmawiam z {x:ins}.','All right, I’ll talk to {x}.'],['Oczywiście, powiem {x:dat}, co o Tobie myślę.','Of course, I’ll tell {x} what I think of you.'],['Niech będzie, odezwę się do {x:gen}.','All right, I’ll get in touch with {x}.'],['Dobrze, wspomnę o tym {x:dat}.','Fine, I’ll mention it to {x}.']]}
};

// The plan gives a part (GIVE): a reaction and the person's own want. Three groups of acts: questions, proposals and requests, the rest.
const PART={
Q:{
 c:[['dobra, odpowiem. ostatnio mysle glownie o {wloc}','ok, i’ll answer. lately i mostly think about {want}'],['sluchaj, powiem ci cos: chodzi mi o {wacc}. na tym mi teraz zalezy','listen, i’ll tell you something: it’s {want} that matters to me now'],['jak pytasz, to prawda jest taka: chodzi mi o {wacc}','if you ask, the truth is: it’s {want} i care about'],['szczerze? teraz mysle o {wloc}','honestly? right now i’m thinking about {want}']],
 p:[['Dobrze, odpowiem. Ostatnio myślę głównie o {wloc}.','All right, I’ll answer. Lately I mostly think about {want}.'],['Powiem Ci coś: chodzi mi o {wacc}. Na tym mi teraz zależy.','I’ll tell you something: it’s {want} that matters to me now.'],['Skoro pytasz, prawda jest taka: chodzi mi o {wacc}.','Since you ask, the truth is: it’s {want} I care about.'],['Szczerze? Teraz myślę o {wloc}.','Honestly? Right now I’m thinking about {want}.']]},
P:{
 c:[['moze sie dogadamy, jesli pomozesz mi z jednym: {wloc}','maybe we can agree, if you help me with one thing: {want}'],['dobra, ale ja potrzebuje czegos w zamian: chodzi o {wacc}','ok, but i need something in return: it’s {want}'],['pomysl ok, ale najpierw {wacc}. od tego zalezy reszta','the idea is ok, but first {want}. the rest depends on it'],['rozwaze to. wiesz, o co mi chodzi: o {wacc}','i’ll consider it. you know what i care about: {want}']],
 p:[['Może się dogadamy, jeśli pomożesz mi w jednej sprawie: {wloc}.','Maybe we can agree, if you help me with one thing: {want}.'],['Dobrze, ale potrzebuję czegoś w zamian: chodzi o {wacc}.','All right, but I need something in return: it’s {want}.'],['Pomysł jest dobry, ale najpierw {wacc}. Od tego zależy reszta.','The idea is good, but first {want}. The rest depends on it.'],['Rozważę to. Wiesz, na czym mi zależy: {wloc}.','I’ll consider it. You know what I care about: {want}.']]},
offer:{
 c:[['dzieki za trop do {x:gen}. a ja mysle teraz glownie o {wloc}','thanks for the lead to {x}. as for me, i mostly think about {want} now'],['trop do {x:gen} sie przyda, ale najpierw {wacc}. od tego zalezy reszta','the lead to {x} will help, but first {want}. the rest depends on it'],['dzieki za kontakt. u mnie teraz liczy sie {want_nom}','thanks for the contact. for me what counts now is {want}'],['dzieki, ze pomyslales. ale mnie teraz zajmuje glownie {want_nom}','thanks for thinking of me. but what occupies me now is {want}']],
 p:[['Dziękuję za wskazówkę do {x:gen}. A ja myślę teraz głównie o {wloc}.','Thank you for the tip about {x}. As for me, I mostly think about {want} now.'],['Kontakt do {x:gen} się przyda, ale najpierw {wacc}. Od tego zależy reszta.','The contact with {x} will help, but first {want}. The rest depends on it.'],['Dziękuję za kontakt. U mnie teraz liczy się {want_nom}.','Thank you for the contact. For me what counts now is {want}.'],['Dziękuję, że pomyślałeś. Ale mnie teraz zajmuje głównie {want_nom}.','Thank you for thinking of me. But what occupies me now is {want}.']]},
S:{
 c:[['a ja ostatnio mysle glownie o {wloc}','as for me, lately i mostly think about {want}'],['u mnie teraz liczy sie {want_nom}','for me what counts now is {want}'],['mnie teraz zajmuje glownie {want_nom}','what occupies me most now is {want}'],['pogadalbym raczej o {wloc}','i’d rather talk about {want}']],
 p:[['A ja ostatnio myślę głównie o {wloc}.','As for me, lately I mostly think about {want}.'],['U mnie teraz liczy się {want_nom}.','For me what counts now is {want}.'],['Mnie teraz zajmuje głównie {want_nom}.','What occupies me most now is {want}.'],['Chętniej porozmawiam o {wloc}.','I’d rather talk about {want}.']]}
};
// The first words of a part given to a line that is not a question or a proposal: a reaction to what the line did, then the tail of PART.S.
const REACT={
 boast:{c:[['no no, niezle.','well well, not bad.'],['ciekawe.','interesting.'],['hehe, no prosze.','heh, well well.']],p:[['No proszę, nieźle.','Well, not bad.'],['Ciekawe.','Interesting.'],['Miło słyszeć.','Nice to hear.']]},
 news:{c:[['hm, nie wiem, czy w to wierzyc.','hm, i don’t know if i believe that.'],['to dziwne.','that’s odd.'],['serio?','really?']],p:[['Hm, nie wiem, czy w to wierzyć.','Hm, I don’t know if I believe that.'],['To dziwne.','That’s odd.'],['Naprawdę?','Really?']]},
 comfort:{c:[['dzieki, to mile.','thanks, that’s kind.'],['dzieki za dobre slowo.','thanks for the kind word.'],['doceniam.','i appreciate it.']],p:[['Dziękuję, to miłe.','Thank you, that is kind.'],['Dziękuję za dobre słowo.','Thank you for the kind word.'],['Doceniam to.','I appreciate it.']]},
 answer:{c:[['no dobra, rozumiem.','ok, i see.'],['aha, jasne.','aha, sure.'],['ok, dzieki za odpowiedz.','ok, thanks for the answer.']],p:[['Dobrze, rozumiem.','All right, I see.'],['Aha, jasne.','Aha, sure.'],['Dziękuję za odpowiedź.','Thank you for the answer.']]},
 greeting:{c:[['hej.','hi.'],['czesc.','hello.'],['siema.','hey.']],p:[['Witaj.','Hello.'],['Cześć.','Hi.'],['Hej.','Hey.']]},
 thanks:{c:[['spoko.','sure.'],['jasne.','of course.'],['no dobra.','well, ok.']],p:[['Dobrze.','All right.'],['Oczywiście.','Of course.'],['Tak.','Yes.']]},
 accusation:{c:[['sluchaj, nie podoba mi sie ten ton.','listen, i don’t like that tone.'],['nie wiem, o co ci chodzi.','i don’t know what you mean.'],['spokojnie.','easy.']],p:[['Posłuchaj, nie podoba mi się ten ton.','Listen, I don’t like that tone.'],['Nie wiem, o co Ci chodzi.','I don’t know what you mean.'],['Spokojnie.','Calm down.']]},
 offer:{c:[['dzieki za trop.','thanks for the lead.'],['no, to sie przyda.','well, that will help.'],['dzieki, ze pomyslales.','thanks for thinking of me.']],p:[['Dziękuję za wskazówkę.','Thank you for the tip.'],['To się przyda.','That will help.'],['Dziękuję, że pomyślałeś.','Thank you for thinking of me.']]},
 other:{c:[['aha.','aha.'],['rozumiem.','i see.'],['no tak.','well, yes.']],p:[['Rozumiem.','I see.'],['Tak.','Yes.'],['Hm.','Hm.']]}
};
// GROUP: the table of PART and YES (Q questions, P proposals and requests, offer an offer of help; S the rest: a reaction, then the person's own want).
// TABLE: the table of DEFLECT and SHUT, one per act: a refusal always reads as an answer to that act (a boast is doubted, an offer is turned down, an answer is not believed).
const GROUP={greeting:'S',ask_self:'Q',ask_other:'Q',proposal:'P',favour:'P',offer:'offer',answer:'S',boast:'S',comfort:'S',news:'S',accusation:'S',thanks:'S',other:'S'};
const TABLE={greeting:'greeting',ask_self:'Q',ask_other:'Q',proposal:'P',favour:'P',offer:'offer',answer:'answer',boast:'boast',comfort:'comfort',news:'news',accusation:'accusation',thanks:'thanks',other:'other'};
// A table from lines 'pl|en' for the casual (c) and proper (p) register.
const T=(c,p)=>({c:c.map(x=>x.split('|')),p:p.map(x=>x.split('|'))});

// A deflection: the person does not give it away, but the words still answer the act.
const DEFLECT={
Q:{c:[['hmm, nie wiem, czemu pytasz. moze o czyms innym?','hmm, i don’t know why you ask. maybe something else?'],['nie mam teraz glowy do takich pytan','i’m not in the mood for such questions now'],['zmienmy temat, dobra?','let’s change the subject, ok?'],['to dluga historia, nie teraz','that’s a long story, not now']],
   p:[['Hm, nie wiem, dlaczego pytasz. Może porozmawiajmy o czymś innym?','Hm, I don’t know why you ask. Maybe let’s talk about something else?'],['Nie mam teraz głowy do takich pytań.','I’m not in the mood for such questions now.'],['Zmieńmy temat, dobrze?','Let’s change the subject, shall we?'],['To długa historia, nie teraz.','That’s a long story, not now.']]},
P:{c:[['nie wiem, czy to dobry moment na takie rzeczy','i don’t know if it’s a good time for such things'],['hmm, nie teraz. moze kiedy indziej','hmm, not now. maybe another time'],['daj mi spokoj z tym na dzis','leave me alone with it for today'],['to nie dla mnie, ale dzieki, ze pytasz','it’s not for me, but thanks for asking']],
   p:[['Nie wiem, czy to dobry moment na takie sprawy.','I don’t know if it’s a good time for such matters.'],['Hm, nie teraz. Może kiedy indziej.','Hm, not now. Maybe another time.'],['Daj mi dziś spokój z tym tematem.','Leave me alone with this topic for today.'],['To nie dla mnie, ale dziękuję, że pytasz.','It’s not for me, but thank you for asking.']]},
offer:T(['dzieki, ale nie wiem, czy to dla mnie|thanks, but i’m not sure it’s for me','hm, {x}? nie wiem, czy mam ochote tam isc|hm, {x}? i don’t know if i feel like going there','dzieki za pamiec, ale nie teraz|thanks for remembering me, but not now','zastanowie sie. na razie nic nie obiecuje|i’ll think about it. no promises for now'],
  ['Dziękuję, ale nie wiem, czy to dla mnie.|Thank you, but I’m not sure it’s for me.','Hm, {x}? Nie wiem, czy mam ochotę tam iść.|Hm, {x}? I don’t know if I feel like going there.','Dziękuję za pamięć, ale nie teraz.|Thank you for remembering me, but not now.','Zastanowię się. Na razie niczego nie obiecuję.|I’ll think about it. No promises for now.']),
answer:T(['hmm, nie wiem, czy ci wierze|hmm, i don’t know if i believe you','to brzmi troche za gladko|that sounds a bit too smooth','mhm. sprawdze to, zanim uznam za pewne|mhm. i’ll check it before i take it as fact','no nie wiem, cos mi tu nie gra|i don’t know, something’s off here'],
  ['Hm, nie wiem, czy Ci wierzę.|Hm, I don’t know if I believe you.','To brzmi trochę zbyt gładko.|That sounds a bit too smooth.','Mhm. Sprawdzę to, zanim uznam za pewne.|Mhm. I’ll check it before I take it as fact.','Nie wiem, coś mi tu nie gra.|I don’t know, something’s off here.']),
boast:T(['no no. ciekawe, ale jakos trudno mi uwierzyc|well well. interesting, but hard for me to believe','to brzmi tak dobrze, ze az podejrzanie|it sounds so good it’s suspicious','mhm, i masz na to jakis dowod?|mhm, and do you have any proof?','{v}? akurat. pokaz mi to kiedys|{v}? sure. show me some day'],
  ['Ciekawe, ale trudno mi w to uwierzyć.|Interesting, but hard for me to believe.','To brzmi tak dobrze, że aż podejrzanie.|It sounds so good it’s suspicious.','Mhm. Masz na to jakiś dowód?|Mhm. Do you have any proof?','{v}? Pokaż mi to kiedyś.|{v}? Show me some day.']),
news:T(['nie chce plotkowac, sorry|i don’t want to gossip, sorry','to nie moja sprawa. zapytaj kogos innego|it’s not my business. ask someone else','nie wiem nic na ten temat i nie bede zgadywac|i don’t know anything about it and i won’t guess'],
  ['Nie chcę plotkować, przepraszam.|I don’t want to gossip, sorry.','To nie moja sprawa. Zapytaj kogoś innego.|It’s not my business. Ask someone else.','Nic na ten temat nie wiem i nie będę zgadywać.|I don’t know anything about it and I won’t guess.']),
comfort:T(['dzieki, ale nie chce o tym gadac|thanks, but i don’t want to talk about it','mile z twojej strony, ale daj mi chwile|nice of you, but give me a moment','dzieki. nie rozdrapujmy tego|thanks. let’s not pick at it'],
  ['Dziękuję, ale nie chcę o tym rozmawiać.|Thank you, but I don’t want to talk about it.','Miło z Twojej strony, ale daj mi chwilę.|Nice of you, but give me a moment.','Dziękuję. Nie rozdrapujmy tego.|Thank you. Let’s not pick at it.']),
greeting:T(['hej. mam teraz niewiele czasu|hi. i don’t have much time now','czesc. nie mam teraz nastroju na pogaduszki|hello. i’m not in the mood to chat now','siema. pisz krotko, bo mam co robic|hi. keep it short, i’ve got things to do'],
  ['Cześć. Mam teraz niewiele czasu.|Hello. I don’t have much time now.','Witaj. Nie mam teraz nastroju na pogawędki.|Hello. I’m not in the mood to chat now.','Hej. Pisz krótko, bo mam sporo do zrobienia.|Hi. Keep it short, I have a lot to do.']),
accusation:T(['nie bede sie z toba klocic. wyjasnij, o co chodzi|i won’t argue with you. explain what this is about','to nie jest rozmowa na teraz|that’s not a talk for now','nie rozumiem, o co ci chodzi, i nie mam sily dociekac|i don’t understand what you mean and i have no strength to dig'],
  ['Nie będę się z Tobą kłócić. Wyjaśnij, o co chodzi.|I won’t argue with you. Explain what this is about.','To nie jest rozmowa na teraz.|That’s not a talk for now.','Nie rozumiem, o co Ci chodzi, i nie mam siły dociekać.|I don’t understand what you mean and I have no strength to dig.']),
thanks:T(['aha. spoko|aha. sure','mhm, nie ma o czym mowic|mhm, nothing to talk about','ok, pozniej pogadamy|ok, we’ll talk later'],
  ['Aha. Dobrze.|Aha. All right.','Mhm, nie ma o czym mówić.|Mhm, nothing to talk about.','Dobrze, porozmawiamy później.|All right, we’ll talk later.']),
other:{c:[['no tak. ale pogadajmy o czyms innym','well, yes. but let’s talk about something else'],['nie wiem, do czego zmierzasz','i don’t know what you’re getting at'],['hmm. nie teraz','hmm. not now'],['mhm. nie mam sily na to dzis','mhm. i don’t have the energy for it today']],
   p:[['Tak. Ale porozmawiajmy o czymś innym.','Yes. But let’s talk about something else.'],['Nie wiem, do czego zmierzasz.','I don’t know what you’re getting at.'],['Hm. Nie teraz.','Hm. Not now.'],['Mhm. Nie mam dziś siły na ten temat.','Mhm. I don’t have the energy for this today.']]}
};
// A refusal: the person closes the subject, in words that still answer the act.
const SHUT={
Q:{c:[['nie mam ochoty o tym gadac','i don’t feel like talking about it'],['nie odpowiem na to','i won’t answer that'],['daj spokoj z takimi pytaniami','leave it with such questions'],['nie.','no.']],
   p:[['Nie mam ochoty o tym rozmawiać.','I don’t feel like talking about it.'],['Nie odpowiem na to pytanie.','I won’t answer that question.'],['Proszę, daruj sobie takie pytania.','Please spare me such questions.'],['Nie.','No.']]},
P:{c:[['nie. nie bedzie z tego nic','no. nothing will come of it'],['nie interesuje mnie to. koniec tematu','not interested. end of topic'],['nie, i nie wracaj do tego','no, and don’t come back to it'],['daj spokoj','leave it']],
   p:[['Nie. Nic z tego nie będzie.','No. Nothing will come of it.'],['To mnie nie interesuje. Koniec tematu.','It doesn’t interest me. End of topic.'],['Nie, i proszę, nie wracaj do tego.','No, and please don’t come back to it.'],['Proszę, daruj sobie.','Please, spare me.']]},
offer:T(['nie, dziekuje. nie potrzebuje twojej pomocy|no, thanks. i don’t need your help','nie pojde tam. nie szukaj mi roboty|i won’t go there. don’t look for work for me','dzieki, nie. zalatwie to bez ciebie|thanks, no. i’ll sort it out without you','nie chce zadnych kontaktow od ciebie|i don’t want any contacts from you'],
  ['Nie, dziękuję. Nie potrzebuję Twojej pomocy.|No, thank you. I don’t need your help.','Nie pójdę tam. Nie szukaj mi pracy.|I won’t go there. Don’t look for work for me.','Dziękuję, nie. Załatwię to bez Ciebie.|Thanks, no. I’ll sort it out without you.','Nie chcę żadnych kontaktów od Ciebie.|I don’t want any contacts from you.']),
answer:T(['nie wierze ci. koniec tematu|i don’t believe you. end of topic','to nieprawda i oboje o tym wiemy|that’s not true and we both know it','nie, to sie nie trzyma kupy. nie wracajmy do tego|no, that doesn’t add up. let’s not go back to it','nie wierze w ani jedno slowo|i don’t believe a word'],
  ['Nie wierzę Ci. Koniec tematu.|I don’t believe you. End of topic.','To nieprawda i oboje o tym wiemy.|That’s not true and we both know it.','Nie, to się nie trzyma kupy. Nie wracajmy do tego.|No, that doesn’t add up. Let’s not go back to it.','Nie wierzę w ani jedno słowo.|I don’t believe a word.']),
boast:T(['{v}? jakos nie widze cie tam|{v}? i can’t quite picture you there','nie wierze ci. nie widze cie w tym|i don’t believe you. i can’t picture you in that','chwalisz sie, a ja nie mam ochoty tego sluchac|you’re bragging and i don’t feel like hearing it','nie wierze w ani jedno slowo z tego|i don’t believe a word of it'],
  ['{v}? Jakoś nie widzę Cię tam.|{v}? I can’t quite picture you there.','Nie wierzę Ci. Nie widzę Cię w tym.|I don’t believe you. I can’t picture you in that.','Chwalisz się, a ja nie mam ochoty tego słuchać.|You’re bragging and I don’t feel like hearing it.','Nie wierzę w ani jedno słowo z tego.|I don’t believe a word of it.']),
news:T(['nie wierze w plotki. koniec tematu|i don’t believe gossip. end of topic','nie chce tego sluchac, to plotki|i don’t want to hear it, it’s gossip','nie rozpowiadam cudzych spraw. koniec|i don’t spread other people’s business. enough'],
  ['Nie wierzę w plotki. Koniec tematu.|I don’t believe gossip. End of topic.','Nie chcę tego słuchać, to plotki.|I don’t want to hear it, it’s gossip.','Nie rozpowiadam cudzych spraw. Koniec.|I don’t spread other people’s business. Enough.']),
comfort:T(['nie potrzebuje pocieszania. dzieki, koniec|i don’t need comforting. thanks, that’s all','nie chce o tym rozmawiac, naprawde|i don’t want to talk about it, really','daj mi spokoj, prosze|leave me alone, please'],
  ['Nie potrzebuję pocieszania. Dziękuję, to wszystko.|I don’t need comforting. Thank you, that’s all.','Nie chcę o tym rozmawiać, naprawdę.|I don’t want to talk about it, really.','Daj mi spokój, proszę.|Leave me alone, please.']),
greeting:T(['nie mam teraz ochoty na pogaduszki|i don’t feel like chatting now','nie pisz do mnie dzis|don’t write to me today','nie teraz. do widzenia|not now. goodbye'],
  ['Nie mam teraz ochoty na pogawędki.|I don’t feel like chatting now.','Nie pisz do mnie dziś.|Don’t write to me today.','Nie teraz. Do widzenia.|Not now. Goodbye.']),
accusation:T(['dosyc. nie bede tego sluchac|enough. i won’t listen to that','nie mam nic do dodania. koniec rozmowy|i have nothing to add. end of the talk','nie rozmawiam z kims, kto mnie oskarza|i don’t talk to someone who accuses me'],
  ['Dosyć. Nie będę tego słuchać.|Enough. I won’t listen to that.','Nie mam nic do dodania. Koniec rozmowy.|I have nothing to add. End of the talk.','Nie rozmawiam z kimś, kto mnie oskarża.|I don’t talk to someone who accuses me.']),
thanks:T(['mhm. do widzenia|mhm. goodbye','jasne. koniec rozmowy|sure. end of the talk','dobra. pa|ok. bye'],
  ['Mhm. Do widzenia.|Mhm. Goodbye.','Jasne. Koniec rozmowy.|Sure. End of the talk.','Dobrze. Do widzenia.|All right. Goodbye.']),
other:{c:[['nie mam ochoty o tym gadac','i don’t feel like talking about it'],['nie chce tego sluchac','i don’t want to hear it'],['koniec tematu','end of topic'],['daj spokoj.','leave it.']],
   p:[['Nie mam ochoty o tym rozmawiać.','I don’t feel like talking about it.'],['Nie chcę tego słuchać.','I don’t want to hear it.'],['Koniec tematu.','End of topic.'],['Proszę, daj spokój.','Please, leave it.']]}
};

// A person whose model gave nothing: a short neutral line that agrees to nothing, gives nothing and answers nothing.
const NEUTRAL={
 c:[['moment, ktos puka, zaraz wracam','one sec, someone’s knocking, back in a moment'],['chwila, dzwoni telefon, zaraz pisze','hold on, the phone is ringing, i’ll write in a moment'],['sek, mam tu cos na glowie, wroce za momencik','a sec, got something on my mind here, i’ll be back shortly'],['moment, net mi przycina, zaraz bede','one moment, my connection lags, i’ll be right here']],
 p:[['Chwileczkę, ktoś do mnie dzwoni. Zaraz wrócę.','One moment, someone is calling me. I’ll be right back.'],['Przepraszam, na moment muszę odejść od komputera.','Sorry, I have to step away from the computer for a moment.'],['Moment, ktoś stoi pod drzwiami. Zaraz wracam.','One moment, someone is at the door. Back in a moment.'],['Chwila, coś mi się zawiesiło. Zaraz napiszę.','Hold on, something froze. I’ll write in a moment.']]
};

// A person who ends the talk, by the plan's reason; casual and proper.
const BYE={
 c:{busy:['musze leciec, pogadamy innym razem','got to go, talk another time'],bored:['dobra, ja juz koncze. nara','ok, I’m done for now. bye'],offended:['wiesz co, nie chce mi sie tego sluchac. nara','you know what, I don’t want to hear this. bye']},
 p:{busy:['Muszę już kończyć, porozmawiamy innym razem.','I have to go, we will talk another time.'],bored:['Dobrze, na dziś kończę. Do usłyszenia.','All right, I’m done for today. Talk soon.'],offended:['Nie mam ochoty tego dalej słuchać. Do widzenia.','I don’t care to hear more of this. Goodbye.']}
};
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
return {YES,PART,REACT,GROUP,TABLE,DEFLECT,SHUT,BYE,NEUTRAL,WANT,WORK_OWN};
})());
