/* First names for the player's character (game-model 14a). Plain common male first names, no surnames, nobody famous as a set.
 * UMD-less classic script: global NAMES and pickName(lang, rnd); module.exports under Node (tests). */
const NAMES = {
  pl: ('Adam Adrian Aleksander Alan Albert Andrzej Antoni Arkadiusz Artur Bartek Bartłomiej Bartosz Benedykt Błażej Bogdan Bogumił Bolesław Borys Bronisław Cezary Czesław Damian Daniel Dariusz Dawid Dominik Edward Emil Eryk Eugeniusz Fabian Feliks Filip Franciszek Gabriel Gerard Grzegorz Gustaw Henryk Hubert Ignacy Igor Ireneusz Jacek Jakub Jan Janusz Jarosław Jerzy Joachim Józef Julian Juliusz Kacper Kamil Karol Kazimierz Klaudiusz Konrad Kornel Krystian Krzysztof Kuba Leon Leszek Lech Lucjan Ludwik Łukasz Maciej Maksymilian Marcel Marcin Marek Marian Mariusz Mateusz Michał Mieczysław Mikołaj Milan Mirosław Miłosz Natan Nikodem Norbert Olaf Oliwier Olgierd Oskar Patryk Paweł Piotr Przemysław Radosław Rafał Remigiusz Robert Roman Ryszard Sebastian Sergiusz Sławomir Stanisław Stefan Sylwester Szczepan Szymon Tadeusz Teodor Tobiasz Tomasz Tymon Tymoteusz Wacław Waldemar Wiesław Witold Władysław Włodzimierz Wojciech Zbigniew Zdzisław Zenon Zygmunt Aureliusz Bernard Cyprian Dobromir Dionizy Emanuel Fryderyk Gracjan Hieronim Ireneusz Jeremi Kajetan Kryspin Ksawery Longin Lubomir Maurycy Narcyz Paulin Rajmund Rościsław Seweryn Sobiesław Sylwiusz Telesfor Walenty Wawrzyniec Wincenty Wit Zachariasz Zbyszek Zenobiusz Alfred Apoloniusz Arnold Bazyli Bonifacy Brunon Cyryl Dorian Ernest Eustachy Florian Gaweł Hilary Idzi Izydor Jaromir Kalikst Kleofas Lesław Anatol Antek Bruno Ariel Dominik Erwin Fabrycy Gerwazy Hektor Julek Kordian Leopold Marceli Nestor Oktawian Pankracy Rudolf Sambor Tytus Ulryk Wojtek Wilhelm Zbyszko Alojzy Cyprian Dobrosław Eligiusz').split(/\s+/),
  en: ('Aaron Adam Adrian Alan Albert Alex Alfred Andrew Anthony Archie Arthur Austin Barry Ben Benjamin Bernard Bill Billy Bob Brandon Brian Bruce Caleb Callum Carl Charles Charlie Chris Christian Christopher Clive Colin Connor Craig Dale Damian Dan Daniel Darren Dave David Dean Dennis Derek Dominic Douglas Duncan Dylan Edgar Edmund Edward Eli Elliot Eric Ethan Evan Felix Finn Francis Frank Fred Gabriel Gareth Gary Gavin Geoff George Gerald Gilbert Glen Gordon Graham Greg Guy Harold Harry Harvey Henry Howard Hugh Ian Isaac Jack Jacob Jake James Jamie Jason Jasper Jeff Jeremy Jerry Jesse Jim Joe Joel John Jonathan Joseph Josh Joshua Julian Justin Keith Ken Kenneth Kevin Kyle Lawrence Lee Leo Leon Leonard Lewis Liam Logan Louis Luke Malcolm Marcus Mark Martin Matt Matthew Max Michael Mike Miles Nathan Neil Nicholas Nick Noah Norman Oliver Oscar Owen Patrick Paul Peter Phil Philip Ralph Randall Ray Raymond Richard Rick Robert Rob Roger Ron Ross Roy Russell Ryan Sam Samuel Scott Sean Sebastian Simon Stanley Stephen Steve Stuart Ted Terry Theo Thomas Tim Timothy Toby Tom Tony Trevor Tyler Victor Vincent Walter Warren Wayne Wesley Will William Zach Abel Ashley Bradley Cameron Cecil Clifford Cody Declan Dexter Elijah Ellis Floyd Grant Hector Ivan Jonah Kieran Lloyd Mason Nigel Orson Preston Quentin Reuben Spencer Tristan Vernon Wade Xavier').split(/\s+/)
};
for (const k of Object.keys(NAMES)) NAMES[k] = [...new Set(NAMES[k])].slice(0, 200);
/** pickName(lang, rnd): a name from the list of the language ('pl' | 'en'); rnd() returns [0,1) (Math.random by default). */
function pickName(lang, rnd = Math.random) {
  const list = NAMES[lang === 'en' || lang === 'US' ? 'en' : 'pl'];
  return list[Math.min(list.length - 1, Math.floor(rnd() * list.length))];
}
/* Other first names a player may type for one of the nine (Polish forms and English equivalents), lower case: name -> id.
 * The ids and the case forms of NAME_FORMS are not repeated here. */
const NAME_ALIASES = {
  marek: 'adam', mark: 'adam', marc: 'adam', marcus: 'adam',
  martha: 'marta',
  rob: 'robert', robbie: 'robert', bob: 'robert', bobby: 'robert',
  ann: 'ania', anna: 'ania', annie: 'ania', anne: 'ania',
  peter: 'piotr', pete: 'piotr', piotrek: 'piotr',
  kate: 'kasia', kathy: 'kasia', katie: 'kasia', katarzyna: 'kasia', kasha: 'kasia',
  tom: 'tomek', tomasz: 'tomek', tommy: 'tomek', thomas: 'tomek',
  eve: 'ewa', eva: 'ewa',
  jack: 'jacek', jacky: 'jacek'
};
if (typeof module === 'object' && module.exports) module.exports = { NAMES, pickName, NAME_ALIASES };
