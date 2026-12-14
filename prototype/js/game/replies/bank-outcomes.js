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
S:{
 c:[['a ja ostatnio mysle glownie o {wloc}','as for me, lately i mostly think about {want}'],['u mnie teraz liczy sie {want_nom}','for me what counts now is {want}'],['mnie teraz zajmuje glownie {want_nom}','what occupies me most now is {want}'],['pogadalbym raczej o {wloc}','i’d rather talk about {want}']],
 p:[['A ja ostatnio myślę głównie o {wloc}.','As for me, lately I mostly think about {want}.'],['U mnie teraz liczy się {want_nom}.','For me what counts now is {want}.'],['Mnie teraz zajmuje głównie {want_nom}.','What occupies me most now is {want}.'],['Chętniej porozmawiam o {wloc}.','I’d rather talk about {want}.']]}
};
// The first words of a part given to a line that is not a question or a proposal: a reaction to what the line did, then the tail of PART.S.
const REACT={
 boast:{c:[['no no, niezle.','well well, not bad.'],['ciekawe.','interesting.'],['hehe, no prosze.','heh, well well.']],p:[['No proszę, nieźle.','Well, not bad.'],['Ciekawe.','Interesting.'],['Miło słyszeć.','Nice to hear.']]},
 news:{c:[['hm, nie wiem, czy w to wierzyc.','hm, i don’t know if i believe that.'],['to dziwne.','that’s odd.'],['serio?','really?']],p:[['Hm, nie wiem, czy w to wierzyć.','Hm, I don’t know if I believe that.'],['To dziwne.','That’s odd.'],['Naprawdę?','Really?']]},
 comfort:{c:[['dzieki, to mile.','thanks, that’s kind.'],['dzieki za dobre slowo.','thanks for the kind word.'],['doceniam.','i appreciate it.']],p:[['Dziękuję, to miłe.','Thank you, that is kind.'],['Dziękuję za dobre słowo.','Thank you for the kind word.'],['Doceniam to.','I appreciate it.']]},
 other:{c:[['aha.','aha.'],['rozumiem.','i see.'],['no tak.','well, yes.']],p:[['Rozumiem.','I see.'],['Tak.','Yes.'],['Hm.','Hm.']]}
};
const GROUP={greeting:'S',ask_self:'Q',ask_other:'Q',proposal:'P',favour:'P',boast:'S',comfort:'S',news:'S',accusation:'S',thanks:'S',other:'S'};

// A deflection or a refusal, by the same three groups.
const DEFLECT={
Q:{c:[['hmm, nie wiem, czemu pytasz. moze o czyms innym?','hmm, i don’t know why you ask. maybe something else?'],['nie mam teraz glowy do takich pytan','i’m not in the mood for such questions now'],['zmienmy temat, dobra?','let’s change the subject, ok?'],['to dluga historia, nie teraz','that’s a long story, not now']],
   p:[['Hm, nie wiem, dlaczego pytasz. Może porozmawiajmy o czymś innym?','Hm, I don’t know why you ask. Maybe let’s talk about something else?'],['Nie mam teraz głowy do takich pytań.','I’m not in the mood for such questions now.'],['Zmieńmy temat, dobrze?','Let’s change the subject, shall we?'],['To długa historia, nie teraz.','That’s a long story, not now.']]},
P:{c:[['nie wiem, czy to dobry moment na takie rzeczy','i don’t know if it’s a good time for such things'],['hmm, nie teraz. moze kiedy indziej','hmm, not now. maybe another time'],['daj mi spokoj z tym na dzis','leave me alone with it for today'],['to nie dla mnie, ale dzieki, ze pytasz','it’s not for me, but thanks for asking']],
   p:[['Nie wiem, czy to dobry moment na takie sprawy.','I don’t know if it’s a good time for such matters.'],['Hm, nie teraz. Może kiedy indziej.','Hm, not now. Maybe another time.'],['Daj mi dziś spokój z tym tematem.','Leave me alone with this topic for today.'],['To nie dla mnie, ale dziękuję, że pytasz.','It’s not for me, but thank you for asking.']]},
S:{c:[['no tak. ale pogadajmy o czyms innym','well, yes. but let’s talk about something else'],['nie wiem, do czego zmierzasz','i don’t know what you’re getting at'],['hmm. nie teraz','hmm. not now'],['mhm. nie mam sily na to dzis','mhm. i don’t have the energy for it today']],
   p:[['Tak. Ale porozmawiajmy o czymś innym.','Yes. But let’s talk about something else.'],['Nie wiem, do czego zmierzasz.','I don’t know what you’re getting at.'],['Hm. Nie teraz.','Hm. Not now.'],['Mhm. Nie mam dziś siły na ten temat.','Mhm. I don’t have the energy for this today.']]}
};
const SHUT={
Q:{c:[['nie mam ochoty o tym gadac','i don’t feel like talking about it'],['nie odpowiem na to','i won’t answer that'],['daj spokoj z takimi pytaniami','leave it with such questions'],['nie.','no.']],
   p:[['Nie mam ochoty o tym rozmawiać.','I don’t feel like talking about it.'],['Nie odpowiem na to pytanie.','I won’t answer that question.'],['Proszę, daruj sobie takie pytania.','Please spare me such questions.'],['Nie.','No.']]},
P:{c:[['nie. nie bedzie z tego nic','no. nothing will come of it'],['nie interesuje mnie to. koniec tematu','not interested. end of topic'],['nie, i nie wracaj do tego','no, and don’t come back to it'],['daj spokoj','leave it']],
   p:[['Nie. Nic z tego nie będzie.','No. Nothing will come of it.'],['To mnie nie interesuje. Koniec tematu.','It doesn’t interest me. End of topic.'],['Nie, i proszę, nie wracaj do tego.','No, and please don’t come back to it.'],['Proszę, daruj sobie.','Please, spare me.']]},
S:{c:[['nie mam ochoty o tym gadac','i don’t feel like talking about it'],['nie chce tego sluchac','i don’t want to hear it'],['koniec tematu','end of topic'],['daj spokoj.','leave it.']],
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
return {YES,PART,REACT,GROUP,DEFLECT,SHUT,BYE,NEUTRAL,WANT,WORK_OWN};
})());
