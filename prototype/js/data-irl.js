/* Real events of 1-8 September 2006, each checked against the source named in `source`. Headlines are short and neutral. */
const IRL = {
  events: [
    { date: '2006-09-01', scope: 'pl', pl: 'Uczestniczki Miss World 2006 przyjeżdżają do Warszawy', en: 'Miss World 2006 contestants arrive in Warsaw', source: 'https://timesofindia.indiatimes.com/articleshow/1951047.cms' },
    { date: '2006-09-01', scope: 'pl', pl: 'Premier Kaczyński: UE potrzebuje wspólnej polityki zagranicznej i wojska', en: 'Polish PM Kaczyński urges a common EU foreign policy and military force', source: 'https://uk.news.yahoo.com/01092006/323/europe-must-build-credible-strong-military-force-polish-pm.html' },
    { date: '2006-09-02', scope: 'pl', pl: 'Polska przegrywa z Finlandią 1:3 w eliminacjach Euro 2008', en: 'Poland lose 1-3 to Finland in Euro 2008 qualifying', source: 'https://datencenter.dfb.de/en/data-center/uefa-european-championship-qualifying/2006-2007/group-a/poland-finland-100466' },
    { date: '2006-09-03', scope: 'pl', pl: 'Powstaje koalicja Lewica i Demokraci', en: 'The Left and Democrats party is founded', source: 'https://en.wikipedia.org/wiki/2006_in_Poland' },
    { date: '2006-09-03', scope: 'world', pl: 'Sonda SMART-1 rozbija się o Księżyc', en: 'ESA probe SMART-1 crashes onto the Moon', source: 'https://news.bbc.co.uk/1/hi/sci/tech/5309656.stm' },
    { date: '2006-09-04', scope: 'pl', pl: 'Poniedziałek: początek roku szkolnego 2006/2007', en: 'The 2006/2007 school year starts in Poland', source: 'https://archiwum-bip.men.gov.pl/wp-content/uploads/sites/2/2007/01/rozporzadzenie_150706.pdf' },
    { date: '2006-09-04', scope: 'world', pl: 'Nie żyje Steve Irwin, australijski przyrodnik', en: 'Steve Irwin, Australian wildlife expert, dies', source: 'https://www.news.com.au/story/0,23599,20349888-2,00.html' },
    { date: '2006-09-04', scope: 'world', pl: 'Znaleziono 44. znaną liczbę pierwszą Mersenne\'a', en: 'The 44th known Mersenne prime is found', source: 'https://mathworld.wolfram.com/news/2006-09-04/mersenne-44' },
    { date: '2006-09-05', scope: 'world', pl: 'Alan Mulally zastępuje Billa Forda na stanowisku szefa Forda', en: 'Alan Mulally replaces Bill Ford as Ford CEO', source: 'https://www.usatoday.com/money/autos/2006-09-05-ford-ceo_x.htm' },
    { date: '2006-09-06', scope: 'world', pl: 'W Japonii rodzi się syn księżnej Kiko, pierwszy książę od 40 lat', en: 'Japan: Princess Kiko has a son, first imperial male heir in 40 years', source: 'https://search.japantimes.co.jp/cgi-bin/nn20060906a1.html' },
    { date: '2006-09-07', scope: 'world', pl: 'Tony Blair odejdzie ze stanowiska w ciągu roku', en: 'Tony Blair says he will step down within a year', source: 'https://news.bbc.co.uk/1/hi/uk_politics/5322094.stm' },
    { date: '2006-09-08', scope: 'world', pl: 'Shuji Nakamura z nagrodą Millennium za niebieskie diody LED', en: 'Shuji Nakamura wins Millennium Technology Prize for blue LEDs', source: 'https://news.bbc.co.uk/2/hi/technology/5328446.stm' },
    { date: '2006-09-08', scope: 'world', pl: 'Nie żyje Peter Brock, australijski kierowca wyścigowy', en: 'Peter Brock, Australian racing driver, dies in a rally crash', source: 'https://www.news.com.au/story/0,23599,20375524-2,00.html' }
  ],
  // Events of game day n (day 0 = 2006-09-01).
  of(day) {
    const d = new Date(Date.UTC(2006, 8, 1 + (day | 0))).toISOString().slice(0, 10);
    return this.events.filter(e => e.date === d);
  }
};
if (typeof module !== 'undefined') module.exports = { IRL };   // UMD: Node tests require this file
