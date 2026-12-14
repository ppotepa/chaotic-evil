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
      won:[[`Zadziałało: ${wh}. ${n} ${g(id,'uwierzył','uwierzyła')}. Pilnuj, żeby tak zostało.`,`${ne} believes ${whe}. Good.`],
        [`${n} ${g(id,'kupił','kupiła')} to: ${wh}. Dobrze.`,`${ne} bought it: ${whe}. Good.`],
        [`Tak: ${wh}. ${n} ${g(id,'połknął','połknęła')} to bez mrugnięcia. Idzie.`,`Yes: ${whe}. ${ne} swallowed it without blinking. It is working.`],
        [`${n} nie ${g(id,'zawahał','zawahała')} się. Temat: ${wh}. Tak ma być.`,`${ne} accepted ${whe} at once.`]],
      cool:[[`${n} cię odpycha. Powód: ${wh}. Mniej i wolniej.`,`${ne} pulled away after ${whe}. Slow down.`],
        [`${n} ${g(id,'ochłodził','ochłodziła')} się. Nie poszło: ${wh}. Dziś już nic.`,`${ne} went cold after ${whe}. Stop here.`],
        [`${n} się cofa po: ${wh}. Daj spokój do jutra.`,`${ne} pulls back after: ${whe}. Leave it until tomorrow.`],
        [`Chłód od ${gen}. Przesadziłeś z: ${wh}.`,`A chill from ${ne}. You overdid: ${whe}.`]],
      doubt:[[`${n} nie ${g(id,'uwierzył','uwierzyła')}: ${wh}. Nie naciskaj.`,`${ne} did not believe it: ${whe}. Do not push.`],
        [`${n} ${g(id,'został','została')} sceptyczn${g(id,'y','a')}: ${wh}. Nie naciskaj.`,`${ne} stayed sceptical: ${whe}. Do not push.`],
        [`${n} ${g(id,'zbył','zbyła')} to jednym zdaniem: ${wh}. Zostaw na razie.`,`${ne} brushed off ${whe}. Let it go.`],
        [`Chłodna odpowiedź na: ${wh}. ${n} ${g(id,'zachował','zachowała')} dystans. Nie naciskaj.`,`${ne} doubts ${whe}. Ease off.`]],
      hold:[[`${n} nie ${g(id,'rzucił','rzuciła')} się do tego: ${wh}. Nie naciskaj.`,`${ne} did not jump at it: ${whe}. Do not push.`],
        [`${n} ${g(id,'wolał','wolała')} się nie wtrącać: ${wh}. Zostaw na razie.`,`${ne} wants no part of ${whe}. Drop it.`],
        [`Prośba wisi w powietrzu: ${wh}. ${n} chce wiedzieć po co. Nie naciskaj.`,`${ne} questions ${whe}. Give it time.`],
        [`${n} ${g(id,'odpowiedział','odpowiedziała')} wymijająco: ${wh}. Nie ma co naciskać.`,`${ne} answered evasively: ${whe}. No point in pushing.`]],
      note:[[`Bez efektu: ${wh}. ${n} tylko ${g(id,'przyjął','przyjęła')} to do wiadomości.`,`No effect: ${whe}. ${ne} just took note.`],
        [`${n} ${g(id,'odpisał','odpisała')} na: ${wh}, ale nic z tego. Nie naciskaj.`,`${ne} barely acknowledged ${whe}. Ease off.`],
        [`${n} ${g(id,'zbył','zbyła')} to jednym zdaniem: ${wh}. Zobaczymy, co z tego wyrośnie.`,`${ne} shrugged off ${whe}. We’ll see.`]]
    };
    // a plain answer: what it gained
    const GAIN={
      smalltalk:[[`${n} opowiada o sobie. Słuchaj: kto mówi, ten się odkrywa.`,`${ne} is opening up. Listen.`],
        [`${n} ${g(id,'został','została')} w rozmowie i mówi dalej. My słuchamy.`,`${ne} keeps talking. We listen.`],
        [`Rozmowa z ${ins} toczy się sama. Nie przerywaj.`,`${ne} is talking freely. Let it flow.`]],
      invite:[[`${n} liczy cię już do swoich. Ludzie pamiętają tych, którzy przyszli.`,`${ne} is counting on you. Show up.`],
        [`${n} ${g(id,'wpisał','wpisała')} cię na listę. Obecność kosztuje mniej niż nieobecność.`,`You’re on the list. ${ne} expects you.`],
        [`Zaproszenie przyjęte i ${n} jest ${g(id,'zadowolony','zadowolona')}. Piątek będzie nasz.`,`${ne} looks pleased. Friday is ours.`]],
      opinion:[[`${n} ${g(id,'wziął','wzięła')} twoją radę. Jedno zdanie, a już słucha.`,`${ne} took your advice. One sentence, and already listening.`],
        [`${n} zrobi, jak doradziłeś. Dobra waluta.`,`${ne} will do as you advised. Good currency.`],
        [`Rada przyjęta. ${n} zaczyna ci ufać.`,`Advice taken. ${ne} starts to trust you.`]],
      marek:[[`${n} ${g(id,'przyjął','przyjęła')} mgłę i nie drąży. Dobrze.`,`${ne} stopped digging. Good.`],
        [`Mgła zadziałała: ${n} ${g(id,'odpuścił','odpuściła')} pytania o Marka.`,`${ne} stopped asking about Marek.`],
        [`${n} ${g(id,'dał','dała')} sobie spokój z Markiem. Nic z ciebie nie wyszło.`,`${ne} dropped it. You gave nothing away.`]],
      talk:[[`${n} się ${g(id,'odkrył','odkryła')}: mówi, co ${g(id,'go','ją')} gryzie. Zapamiętaj, nic nie obiecuj.`,`${ne} opened up. Remember it. Promise nothing.`],
        [`Znak życia wystarczył. ${n} mówi, a my słuchamy.`,`${ne} is talking again. Listen.`],
        [`${n} ${g(id,'opowiedział','opowiedziała')} swoje. Teraz wiesz więcej, niż ${g(id,'on','ona')} o tobie.`,`${ne} shared more than you did. Good.`]],
      check:[[`${n} nie ma się czego chwycić. Mgła się trzyma.`,`${ne} has nothing to hold on to. The fog holds.`],
        [`Wersja z miasta przeszła. ${n} ${g(id,'zostawił','zostawiła')} temat bez źródła.`,`The version from town passed. ${ne} left the subject without a source.`],
        [`${n} ${g(id,'sprawdził','sprawdziła')} i nic nie ${g(id,'znalazł','znalazła')}. Dobrze, że nie podałeś daty.`,`${ne} checked and found nothing. Good that you gave no date.`]],
      news:[[`${n} widzi, że słuchasz. Tyle wystarczy, żeby ${g(id,'mówił','mówiła')} dalej.`,`${ne} feels heard. Expect more.`],
        [`Jedno ciepłe słowo i ${n} siedzi po naszej stronie stołu.`,`One warm word and ${ne} sits on our side of the table.`],
        [`${n} ${g(id,'zapamiętał','zapamiętała')}, że odpisałeś. Tanio kupione.`,`${ne} will remember that you wrote back. Cheaply bought.`]],
      other:[[`${n} ${g(id,'przyjął','przyjęła')} odpowiedź i ${g(id,'zostawił','zostawiła')} temat. Cicho jest dobrze.`,`${ne} took the answer and left the subject. Quiet is good.`],
        [`Odpowiedź przeszła bez echa. Cisza po niej to dobry znak.`,`The answer passed without an echo. Silence after it is a good sign.`],
        [`Pytanie zamknięte. ${n} nie wraca do niego.`,`The question is closed. ${ne} does not return to it.`]]};
  return {BANKS,GAIN};
}
return {ANSWER_KIND,banks};
})();
