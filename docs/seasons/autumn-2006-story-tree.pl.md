# CHAOTIC EVIL — Autumn 2006

> The current plan is [ROADMAP.md](../../ROADMAP.md). This page describes the earlier 91-day season as a plan; where it differs, ROADMAP.md and the [game model](../game-model.md) win.
## Drzewo fabularne makiety

**SPOILERY.** Dokument dla twórców, nie dla gracza. Wszystkie osoby, organizacje fabularne i wydarzenia są fikcyjne.

Zakres: 1 września – 30 listopada 2006 (91 dni kalendarzowych); 14 dat fabularnych, 13 węzłów wyboru z trzema opcjami, 3 zakończenia. Rozgałęzienia są lokalne i zbiegają się do wspólnej osi czasu, ale odpowiedzi oraz stan świata pozostają zapisane.

## Postacie

| ID | PL / US | Rola |
|---|---|---|
| `adam` | Marek / Mark | Były technik w firmie, majsterkowicz. |
| `marta` | Marta / Martha | Organizuje spotkania klubu Piksel. |
| `robert` | Robert / Robert | Naprawia komputery, prowadzi forum. |
| `ania` | Ania / Anna | Studentka, fotografuje spotkania. |
| `piotr` | Piotr / Peter | Pożycza sprzęt, zbiera części. |
| `kasia` | Kasia / Kate | Prowadzi finanse małego klubu. |
| `tomek` | Tomek / Tom | Dawny współpracownik Marka. |
| `ewa` | Ewa / Eve | Koordynatorka sali w domu kultury. |
| `jacek` | Jacek / Jack | Moderator forum, pracuje na zmiany. |

## Sieć fabularna

```mermaid
graph TD
  F["01.09 — pliki Marka"] --> H["29.09 — lista przekazania"]
  H --> O["20.10 — wyjaśnienie firmy"]
  D["08.09 — zaliczka Kasi"] --> R["13.10 — potwierdzenie banku"]
  A["15.09 — dysk Roberta"] --> O
  P["22.09 — zdjęcie Ani"] --> C["10.11 — stare rozmowy"]
  O --> M["27.10 — podzielona grupa"]
  R --> M
  T["06.10 — zamknięty wątek forum"] --> M
  M --> S["03.11 — sala nr 2"]
  S --> C
  C --> L["17.11 — ostatnie spotkanie"]
  L --> N["24.11 — cisza"]
  N --> X["30.11 — finał"]
  X --> E1["Kontynuacja małej grupy"]
  X --> E2["Podział klubu"]
  X --> E3["Zimowa przerwa"]
```

## Pełna lista węzłów i odpowiedzi

### 01.09.2006 — Piątek po pracy
**Kontakt:** Marek. **Węzeł:** `files`.

**Marek**: „wczoraj w koncu odszedlem z tej roboty” / „nie wiem jeszcze, moze cos swojego” / „mam jeszcze troche plikow z tamtej firmy” / „rozne rzeczy nad ktorymi pracowalem. musze zobaczyc co z tym zrobic :P” / „a poza tym jak tam? dawno nie gralismy”

**Marta**: „Hej! Rezerwuję salę na spotkania Piksela. Może w sobotę wpadniesz?”

**Robert**: „wymienilem wentylator w radeonie, wreszcie cisza :D”

**Ania**: „mam nowy aparat!! 4 megapiksele, kosmos :D”

**Piotr**: „masz moze jeszcze kabel vga?”

| Odpowiedź It | Reakcja NPC | Typ gałęzi |
|---|---|---|
| A co to za pliki? | glownie moje notatki. nie mam jeszcze odpowiedzi od firmy | `context` |
| Brzmi dość dziwnie. | no nie wiem, wolalbym najpierw to wyjasnic | `doubt` |
| Dobra, pogadajmy o czymś innym. | spoko. masz jeszcze tego quake’a? | `wait` |

Poczta: **Spotkania Piksela** — Hej, Jesienią będziemy spotykać się w sali numer 2. Zbieramy pomysły na pokaz gier i sprzętu. Marta

### 08.09.2006 — Zaliczka
**Kontakt:** Kasia. **Węzeł:** `deposit`.

**Kasia**: „Mam kwit za rezerwację sali, ale przelew dopiero w poniedziałek.” / „Na razie poszło z mojej kieszeni. Nie zdążyłam tego wpisać do zestawienia.”

**Piotr**: „zostawilem monitor w sali nr 2, oby nie zginął :P”

**Marta**: „Sala jest potwierdzona. Kasia ogarnia rachunki.”

**Marek**: „firma wreszcie odpisala ze potrzebuja listy plikow”

| Odpowiedź It | Reakcja NPC | Typ gałęzi |
|---|---|---|
| Daj znać, kiedy rozliczenie będzie gotowe. | Jasne, wyślę wszystkim po weekendzie. | `context` |
| Czemu nie jest jeszcze wpisane? | Bo bank jeszcze nie zaksięgował wpłaty. Nie chcę podawać złej daty. | `doubt` |
| Nie mam teraz głowy do rachunków. | Okej, napiszę do Marty. | `wait` |

Poczta: **Potwierdzenie rezerwacji** — Sala 2, piątki we wrześniu. Potwierdzenie przyjęte. Rozliczenie według załączonego regulaminu.

### 15.09.2006 — Dysk 80 GB
**Kontakt:** Robert. **Węzeł:** `drive`.

**Robert**: „znalazlem dysk w pudle po starym kompie” / „nie wiem do kogo nalezal, jest na nim masa katalogow” / „nie otwieram cudzych rzeczy. najpierw spytam piotrka”

**Piotr**: „ten stary maxtor? chyba moj, ale nie jestem pewien”

**Ania**: „Na forum wrzuciłam zdjęcie ze spotkania. Tylko jedno wyszło ostre ;)”

| Odpowiedź It | Reakcja NPC | Typ gałęzi |
|---|---|---|
| Najpierw ustal, czyj jest. | dokladnie. odloze go do szuflady | `context` |
| Dziwne, że nikt nie wie. | na spotkaniu bylo kilkanascie osob. mogl go ktos zapomniec | `doubt` |
| A jak tam nowy wentylator? | duzo ciszej, mozna grac po nocach :D | `wait` |

Poczta: **Sprzęt ze spotkania** — Mam dysk i dwa kable. W niedzielę sporządzę listę rzeczy znalezionych.

### 22.09.2006 — Zdjęcie z piątku
**Kontakt:** Ania. **Węzeł:** `photo`.

**Ania**: „Hej, ktoś mnie prosił o usunięcie zdjęcia ze spotkania.” / „Nie pamiętam, czy to zdjęcie było już publiczne. Wolałabym nikogo nie urazić.”

**Jacek**: „zdjecie zdjalem na prosbe autorki. nic wiecej nie wiem”

**Marta**: „Dziś klub zamknięty. Pani Ewa remontuje oświetlenie.”

| Odpowiedź It | Reakcja NPC | Typ gałęzi |
|---|---|---|
| To twoje zdjęcie, rozumiem. | Dzięki. Wolałam najpierw zapytać wszystkich. | `context` |
| Coś się stało na spotkaniu? | Nie wiem, chyba chodziło tylko o publikację zdjęć. | `doubt` |
| Daj znać, jak będziesz wiedziała. | Dobrze, idę teraz na zajęcia. | `wait` |

Poczta: **Aktualizacja forum** — Wątek zdjęć jest tymczasowo zamknięty. Prosimy szanować decyzje autorów zdjęć.

### 29.09.2006 — Lista plików
**Kontakt:** Tomek. **Węzeł:** `handover`.

**Tomek**: „Marek zostawił po sobie kilka projektów. Nie wszystko jest w naszym systemie.” / „Dział kadr ma potwierdzić, co było przekazane. Nie chcę zgadywać.”

**Marek**: „odeslalem liste do firmy. odpisza za tydzien, podobno urlopy”

**Robert**: „na forum dyskusja, ale nikt nie widzial dokumentow”

| Odpowiedź It | Reakcja NPC | Typ gałęzi |
|---|---|---|
| Poczekajmy na odpowiedź kadr. | Tak będzie najlepiej. Nie znam całej sprawy. | `context` |
| Mam wrażenie, że każdy mówi coś innego. | Możliwe. Ja też nie byłem przy zdawaniu sprzętu. | `doubt` |
| Daj znać w przyszłym tygodniu. | Okej. Wracam do pracy. | `wait` |

Poczta: **Potwierdzenie odbioru listy** — Otrzymaliśmy spis. Weryfikacja pozostaje w toku. Sam spis nie jest ustaleniem naruszenia.

### 06.10.2006 — Wątek 218
**Kontakt:** Jacek. **Węzeł:** `rumour`.

**Jacek**: „zamknalem temat o klubie. od rana ludzie sie kloca” / „kilka wersji tej samej historii. nie wiem ktora prawdziwa”

**Marta**: „Dwie osoby zrezygnowały ze spotkania. Nie podały powodu.”

**Kasia**: „Zestawienie rachunków jest już gotowe, wyślę je wieczorem.”

**Ania**: „Wolę pogadać w mniejszej grupie. Ostatnio za dużo zamieszania.”

| Odpowiedź It | Reakcja NPC | Typ gałęzi |
|---|---|---|
| Możesz zapisać pierwotny wątek? | jest w archiwum forum. zostawiam caly zapis | `context` |
| Nikt już nie wie, co myśleć. | dlatego zamknalem temat, nie bede rozstrzygal plotek | `doubt` |
| Odpuśćmy dziś forum. | dobry pomysl. ide spac | `wait` |

Poczta: **Zmiana terminu** — Spotkanie przeniesione na następny piątek. Prosimy o potwierdzenie obecności.

### 13.10.2006 — Kwit z września
**Kontakt:** Kasia. **Węzeł:** `receipt`.

**Kasia**: „Dostałam kopię potwierdzenia z banku. Data księgowania faktycznie była późniejsza.” / „Rachunek i przelew zgadzają się co do grosza.”

**Ewa**: „Kaucja za salę jest opłacona. Nie ma zaległości.”

**Piotr**: „w sobote znosze komputer do klubu, kto ma przedluzacz?”

| Odpowiedź It | Reakcja NPC | Typ gałęzi |
|---|---|---|
| Dzięki za wyjaśnienie. | Nie ma sprawy. Dobrze, że mamy dokument. | `context` |
| Czy wszyscy już o tym wiedzą? | Marta i Ewa tak. Na forum damy oficjalną informację. | `doubt` |
| Okej, muszę już iść. | Dobranoc. | `wait` |

Poczta: **Rozliczenie wrześniowe** — Zaliczka: uregulowana. Rezerwacja: aktywna. Rozbieżność dat wynikała z księgowania.

### 20.10.2006 — Właściciel dysku
**Kontakt:** Piotr. **Węzeł:** `ownership`.

**Piotr**: „znalazlem stary paragon, numer seryjny pasuje do dysku” / „Robert mi go oddal, okazalo sie ze lezal w moim pudelku od lipca”

**Robert**: „sprawa dysku zamknieta. piotrek odebral osobiscie”

**Marek**: „dostalismy potwierdzenie z firmy. moje notatki moge zachowac, reszte oddalem”

| Odpowiedź It | Reakcja NPC | Typ gałęzi |
|---|---|---|
| Czyli wszystko się wyjaśniło. | tak, wreszcie :D | `context` |
| Długo to trwało. | no, stare dokumenty ciezko znalezc | `doubt` |
| Kiedy następne spotkanie? | w piatek, robert da znac | `wait` |

Poczta: **Zakończenie weryfikacji** — Przekazanie materiałów zakończone. Notatki osobiste wyłączone z zakresu zwrotu. Nie stwierdzono braków.

### 27.10.2006 — Dwa stoły
**Kontakt:** Marta. **Węzeł:** `meeting`.

**Marta**: „Na spotkaniu ludzie usiedli w dwóch grupach. Nie było jak dawniej.” / „Chciałabym wiedzieć, czy możemy jeszcze organizować coś razem.”

**Ania**: „Chyba zrobię sobie przerwę od klubu. Mam też dużo nauki.”

**Tomek**: „Nie będę komentował cudzych rozmów. Znam tylko swoją część.”

**Jacek**: „dzis zadnych nowych watkow o sprawach osobistych”

| Odpowiedź It | Reakcja NPC | Typ gałęzi |
|---|---|---|
| Możemy zacząć od tego, co wiemy na pewno. | Dobrze. Potrzebuję rozmowy bez domysłów. | `context` |
| Chyba wszystko się zmieniło. | Tak czuję, ale nie chcę za innych decydować. | `doubt` |
| Nie wiem, czy przyjdę. | Rozumiem. Napiszę jeszcze po weekendzie. | `wait` |

Poczta: **Spotkanie organizacyjne** — Chciałabym porozmawiać z każdym o tym, czego oczekuje od klubu. Bez oceniania nieobecnych.

### 03.11.2006 — Sala numer 2
**Kontakt:** Ewa. **Węzeł:** `hall`.

**Ewa**: „Dom kultury dostał kilka różnych wiadomości o klubie.” / „Potrzebuję rozróżnić to, co dotyczy rezerwacji, od prywatnych sporów.”

**Kasia**: „Dokumenty są już w sekretariacie. Nie mam więcej do dodania.”

**Robert**: „jak zamkna sale, mozemy sie spotkac w kafejce”

| Odpowiedź It | Reakcja NPC | Typ gałęzi |
|---|---|---|
| Czy rezerwacja nadal obowiązuje? | Tak. Jeśli coś się zmieni, poinformuję wszystkich. | `context` |
| Czy wiadomo, skąd zamieszanie? | Nie. Mam jedynie różne wiadomości, nie wszystkie fakty. | `doubt` |
| Rozumiem, dziękuję za informację. | Proszę bardzo. | `wait` |

Poczta: **Informacja organizacyjna** — Rezerwacja obowiązuje do końca miesiąca. Sprawy dotyczące bezpieczeństwa należy rozpatrywać zgodnie z procedurami; spory prywatne nie rozstrzygają o winie.

### 10.11.2006 — Stare rozmowy
**Kontakt:** Marek. **Węzeł:** `copies`.

**Marek**: „znalazlem nasza rozmowe z wrzesnia w historii gg” / „troche dziwnie sie czyta po dwoch miesiacach. wtedy sam nie wiedzialem co bedzie”

**Ania**: „Mam jeszcze zdjęcia i wiadomości z tamtego tygodnia.”

**Jacek**: „archiwum forum jest dostepne tylko do odczytu”

| Odpowiedź It | Reakcja NPC | Typ gałęzi |
|---|---|---|
| Wtedy nikt nie znał zakończenia sprawy. | no wlasnie. dobrze miec caly zapis | `context` |
| Dziwnie jest do tego wracać. | tez tak mam. pamiec czasem plata figle | `doubt` |
| Nie chcę teraz do tego wracać. | ok. napisze innym razem | `wait` |

Poczta: **Wrześniowe ustalenia** — Znalazłam pierwsze maile o rezerwacji. Warto do nich wrócić przed ostatnim spotkaniem.

### 17.11.2006 — Ostatni piątek
**Kontakt:** Marta. **Węzeł:** `last`.

**Marta**: „Ostatnie spotkanie w sali nr 2. Potem zdecydujemy, czy kontynuujemy.”

**Piotr**: „zabralem monitor. moze nastepnym razem zrobimy lan u mnie”

**Ewa**: „Wszystkie klucze i sprzęt są rozliczone. Dziękuję.”

**Kasia**: „Ostatni rachunek wysłany. Szkoda, że tyle energii poszło w dyskusje.”

| Odpowiedź It | Reakcja NPC | Typ gałęzi |
|---|---|---|
| Dziękuję za organizację. | Dziękuję. Mimo wszystko było kilka dobrych chwil. | `context` |
| To chyba już nie będzie ten sam klub. | Może nie. Ludzie sami zdecydują, czego chcą. | `doubt` |
| Jeszcze nie wiem, co dalej. | Ja też. Zostawmy to na grudzień. | `wait` |

Poczta: **Zamknięcie sezonu** — Listopadowe rozliczenie zakończone. Decyzja o dalszych spotkaniach zależy od uczestników.

### 24.11.2006 — Cisza na liście kontaktów
**Kontakt:** Ania. **Węzeł:** `after`.

**Ania**: „Ostatnio rzadko włączam GG. Zaczęłam chodzić na inne zajęcia.”

**Robert**: „forum dziala, tylko mniej osob pisze. naprawiam stary komputer”

**Tomek**: „W nowej pracy jest dużo spokoju. Mam nadzieję, że u was też.”

**Piotr**: „kupilem uzywanego pada za grosze, jeszcze dziala :D”

| Odpowiedź It | Reakcja NPC | Typ gałęzi |
|---|---|---|
| Powodzenia na nowych zajęciach. | Dzięki! Odezwę się kiedyś. | `context` |
| Tęsknisz za starymi spotkaniami? | Za niektórymi chwilami tak. Ale chcę też iść dalej. | `doubt` |
| Do zobaczenia kiedyś. | Pa. Trzymaj się. | `wait` |

Poczta: **Archiwum listopadowe** — Forum pozostaje otwarte. Stare wątki zostają zachowane; nikt nie musi do nich wracać.

### 30.11.2006 — 30 listopada
**Kontakt:** Marta. **Węzeł:** `finale`.

## Zależności i zakończenia

- Odpowiedź w sprawie zaliczki wraca 13.10 w rozmowie z Kasią.
- Rozmowy o plikach i przekazaniu materiałów wracają 20.10 oraz 10.11.
- Wybór dotyczący forum zmienia późniejszy komentarz moderatora 27.10.
- Wątki zdjęć i plików powracają 10.11.
- Reakcje na podział grupy i ostatnie spotkanie wpływają na korespondencję 24.11.
- Finał 30.11 wybiera jedną z trzech wersji stanu klubu na podstawie zapisanych wyborów. Brak odpowiedzi to również stan fabularny.

## Ograniczenia prototypu

- NPC używają lokalnych reguł i zaprojektowanych dialogów, nie LLM.
- Swobodny tekst daje odpowiedzi kontekstowe; wybór gałęzi następuje przez szybką odpowiedź lub wpisanie jej dokładnej treści.
- EGO pokazuje subiektywne, krótkotrwałe reakcje na wydarzenia; nie jest to finalny ilościowy system reputacji.
- Profil PL/US zmienia interfejs, nazwy i przygotowane teksty; własne wiadomości gracza i zapisane obrazy zachowują język źródłowy.
- Nie istnieją prawdziwe połączenia z internetem, policją czy pocztą.
