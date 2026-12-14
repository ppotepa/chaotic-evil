globalThis.EGO=globalThis.EGO||{};
/* EGO's verdict sentences (offers.js judge): what a line gained or lost, in EGO's cold voice. The topic of the line stands after a colon or as a name, so that no
 * noun can break the grammar. banks(c) -> {BANKS: end | alarm | won | cool | doubt | hold | note, GAIN: by the kind of a plain answer}, each a list of [pl, en]; at least three each.
 * A plain answer (smalltalk, invite, opinion, Marek, a sign of life, a check) never "moves nothing": it says what it gained. Pure. */
EGO.V=(()=>{
const ANSWER_KIND={'odpowiedź na pytanie o ciebie':'smalltalk','przyjęte zaproszenie':'invite','twoja opinia':'opinion','odpowiedź o Marku':'marek','znak życia':'talk','odpowiedź':'other','wersja z miasta':'check','ciepłe słowo o nowinie':'news'};
function banks(c){
  const {n,ne,id,wh,whe,ins,gen,g}=c;
    const BANKS={
      end:[[`${n} ${g(id,'zamknął','zamknęła')} rozmowę po tym: ${wh}. Nie ta droga.`,`${ne} ended the talk after this: ${whe}. Not that way.`],
        [`Dość na dziś: ${wh}. ${n} ${g(id,'skończył','skończyła')}. Cofnij się, nie dokładaj.`,`Enough for today: ${whe}. ${ne} stopped. Back off, add nothing.`],
        [`${n} ma dość. Za dużo: ${wh}.`,`${ne} has had enough. Too much: ${whe}.`],
        [`Rozmowa z ${ins} skończona po: ${wh}. Dziś już nic.`,`The talk with ${ne} is over after: ${whe}. Nothing more today.`]],
      alarm:[[`${n} coś ${g(id,'zwęszył','zwęszyła')}. Powód: ${wh}. Na dziś dość.`,`${ne} smelled something. The reason: ${whe}. Enough for today.`],
        [`${n} ${g(id,'przyjął','przyjęła')} to podejrzliwie: ${wh}. Nie ruszaj tego tematu.`,`${ne} took it with suspicion: ${whe}. Leave that subject.`],
        [`${n} patrzy na ciebie inaczej. Winne: ${wh}. Zostaw to.`,`${ne} looks at you differently. The cause: ${whe}. Leave it.`],
        [`${n} zaczyna liczyć. Zbyt gładko zabrzmiało: ${wh}.`,`${ne} starts counting. It sounded too smooth: ${whe}.`]],
      won:[[`Zadziałało: ${wh}. ${n} ${g(id,'uwierzył','uwierzyła')}. Pilnuj, żeby tak zostało.`,`It worked: ${whe}. ${ne} believes it. See that it stays so.`],
        [`${n} ${g(id,'kupił','kupiła')} to: ${wh}. Dobrze.`,`${ne} bought it: ${whe}. Good.`],
        [`Tak: ${wh}. ${n} ${g(id,'połknął','połknęła')} to bez mrugnięcia. Idzie.`,`Yes: ${whe}. ${ne} swallowed it without blinking. It is working.`],
        [`${n} nie ${g(id,'zawahał','zawahała')} się. Temat: ${wh}. Tak ma być.`,`${ne} did not hesitate. The subject: ${whe}. As it should be.`]],
      cool:[[`${n} cię odpycha. Powód: ${wh}. Mniej i wolniej.`,`${ne} is pushing you away. The reason: ${whe}. Less, and slower.`],
        [`${n} ${g(id,'ochłodził','ochłodziła')} się. Nie poszło: ${wh}. Dziś już nic.`,`${ne} cooled off. It did not go well: ${whe}. Nothing more today.`],
        [`${n} się cofa po: ${wh}. Daj spokój do jutra.`,`${ne} pulls back after: ${whe}. Leave it until tomorrow.`],
        [`Chłód od ${gen}. Przesadziłeś z: ${wh}.`,`A chill from ${ne}. You overdid: ${whe}.`]],
      doubt:[[`${n} nie ${g(id,'uwierzył','uwierzyła')}: ${wh}. Nie naciskaj.`,`${ne} did not believe it: ${whe}. Do not push.`],
        [`${n} ${g(id,'został','została')} sceptyczn${g(id,'y','a')}: ${wh}. Nie naciskaj.`,`${ne} stayed sceptical: ${whe}. Do not push.`],
        [`${n} ${g(id,'zbył','zbyła')} to jednym zdaniem: ${wh}. Zostaw na razie.`,`${ne} brushed it off in one sentence: ${whe}. Leave it for now.`],
        [`Chłodna odpowiedź na: ${wh}. ${n} ${g(id,'zachował','zachowała')} dystans. Nie naciskaj.`,`A cool reply to: ${whe}. ${ne} kept a distance. Do not push.`]],
      hold:[[`${n} nie ${g(id,'rzucił','rzuciła')} się do tego: ${wh}. Nie naciskaj.`,`${ne} did not jump at it: ${whe}. Do not push.`],
        [`${n} ${g(id,'wolał','wolała')} się nie wtrącać: ${wh}. Zostaw na razie.`,`${ne} would rather not get involved: ${whe}. Leave it for now.`],
        [`Prośba wisi w powietrzu: ${wh}. ${n} chce wiedzieć po co. Nie naciskaj.`,`The request hangs in the air: ${whe}. ${ne} wants to know why. Do not push.`],
        [`${n} ${g(id,'odpowiedział','odpowiedziała')} wymijająco: ${wh}. Nie ma co naciskać.`,`${ne} answered evasively: ${whe}. No point in pushing.`]],
      note:[[`Bez efektu: ${wh}. ${n} tylko ${g(id,'przyjął','przyjęła')} to do wiadomości.`,`No effect: ${whe}. ${ne} just took note.`],
        [`${n} ${g(id,'odpisał','odpisała')} na: ${wh}, ale nic z tego. Nie naciskaj.`,`${ne} answered: ${whe}, but nothing came of it. Do not push.`],
        [`${n} ${g(id,'zbył','zbyła')} to jednym zdaniem: ${wh}. Zobaczymy, co z tego wyrośnie.`,`${ne} brushed it off in one sentence: ${whe}. We will see what grows from it.`]]
    };
    // a plain answer: what it gained
    const GAIN={
      smalltalk:[[`${n} opowiada o sobie. Słuchaj: kto mówi, ten się odkrywa.`,`${ne} is talking about ${g(id,'himself','herself')}. Listen: whoever talks gives themselves away.`],
        [`${n} ${g(id,'został','została')} w rozmowie i mówi dalej. My słuchamy.`,`${ne} stayed in the talk and keeps going. We listen.`],
        [`Rozmowa z ${ins} toczy się sama. Nie przerywaj.`,`The talk with ${ne} runs by itself. Do not interrupt.`]],
      invite:[[`${n} liczy cię już do swoich. Ludzie pamiętają tych, którzy przyszli.`,`${ne} counts you in already. People remember those who came.`],
        [`${n} ${g(id,'wpisał','wpisała')} cię na listę. Obecność kosztuje mniej niż nieobecność.`,`${ne} put you on the list. Showing up costs less than staying away.`],
        [`Zaproszenie przyjęte i ${n} jest ${g(id,'zadowolony','zadowolona')}. Piątek będzie nasz.`,`The invitation is accepted and ${ne} is pleased. Friday will be ours.`]],
      opinion:[[`${n} ${g(id,'wziął','wzięła')} twoją radę. Jedno zdanie, a już słucha.`,`${ne} took your advice. One sentence, and already listening.`],
        [`${n} zrobi, jak doradziłeś. Dobra waluta.`,`${ne} will do as you advised. Good currency.`],
        [`Rada przyjęta. ${n} zaczyna ci ufać.`,`Advice taken. ${ne} starts to trust you.`]],
      marek:[[`${n} ${g(id,'przyjął','przyjęła')} mgłę i nie drąży. Dobrze.`,`${ne} took the fog and does not dig. Good.`],
        [`Mgła zadziałała: ${n} ${g(id,'odpuścił','odpuściła')} pytania o Marka.`,`The fog worked: ${ne} dropped the questions about Marek.`],
        [`${n} ${g(id,'dał','dała')} sobie spokój z Markiem. Nic z ciebie nie wyszło.`,`${ne} let Marek be. Nothing came out of you.`]],
      talk:[[`${n} się ${g(id,'odkrył','odkryła')}: mówi, co ${g(id,'go','ją')} gryzie. Zapamiętaj, nic nie obiecuj.`,`${ne} opened up: says what is bothering ${g(id,'him','her')}. Remember it, promise nothing.`],
        [`Znak życia wystarczył. ${n} mówi, a my słuchamy.`,`A sign of life was enough. ${ne} talks and we listen.`],
        [`${n} ${g(id,'opowiedział','opowiedziała')} swoje. Teraz wiesz więcej, niż ${g(id,'on','ona')} o tobie.`,`${ne} told ${g(id,'his','her')} part. Now you know more than ${g(id,'he','she')} knows about you.`]],
      check:[[`${n} nie ma się czego chwycić. Mgła się trzyma.`,`${ne} has nothing to hold on to. The fog holds.`],
        [`Wersja z miasta przeszła. ${n} ${g(id,'zostawił','zostawiła')} temat bez źródła.`,`The version from town passed. ${ne} left the subject without a source.`],
        [`${n} ${g(id,'sprawdził','sprawdziła')} i nic nie ${g(id,'znalazł','znalazła')}. Dobrze, że nie podałeś daty.`,`${ne} checked and found nothing. Good that you gave no date.`]],
      news:[[`${n} widzi, że słuchasz. Tyle wystarczy, żeby ${g(id,'mówił','mówiła')} dalej.`,`${ne} sees that you listen. That is enough to keep ${g(id,'him','her')} talking.`],
        [`Jedno ciepłe słowo i ${n} siedzi po naszej stronie stołu.`,`One warm word and ${ne} sits on our side of the table.`],
        [`${n} ${g(id,'zapamiętał','zapamiętała')}, że odpisałeś. Tanio kupione.`,`${ne} will remember that you wrote back. Cheaply bought.`]],
      other:[[`${n} ${g(id,'przyjął','przyjęła')} odpowiedź i ${g(id,'zostawił','zostawiła')} temat. Cicho jest dobrze.`,`${ne} took the answer and left the subject. Quiet is good.`],
        [`Odpowiedź przeszła bez echa. Cisza po niej to dobry znak.`,`The answer passed without an echo. Silence after it is a good sign.`],
        [`Pytanie zamknięte. ${n} nie wraca do niego.`,`The question is closed. ${ne} does not return to it.`]]};
  return {BANKS,GAIN};
}
return {ANSWER_KIND,banks};
})();
