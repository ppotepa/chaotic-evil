/* WCL, text checks: control characters, links, markup, language guess, names the input did not give. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./base.js'));
  else factory(root.WCL_KIT);
})(this, function (K) {
  'use strict';
  const { fold } = K;

const CONTROL_RE = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/;
const URL_RE = /(?:[a-z][a-z0-9+.-]*:\/\/|\bwww\.|\b(?:javascript|data|file|mailto|ftp):|[\w.+-]+@[\w-]+\.[a-z]{2,}|\b[a-z0-9-]+\.(?:com|pl|net|org|eu|io|ru|de|info|gov|edu|co|me|tv|xyz|ly)\b)/i;
const MARKUP_RE = /[<>]|`|\*\*|__|\[[^\]]*\]\([^)]*\)|&#?\w+;|^\s*#|^\s*[-*+]\s|\{\{|\}\}/;
const PROOF_RE = /\b(?:proven|proved|proof that|it is a fact|udowodnion\w*|dowiedzion\w*|faktem jest|jest faktem)\b/i;
// Language heuristic: counts function words of each language (words that are not shared by both,
  // so "no", "to", "a", "on", "do", "me" are excluded) plus Polish diacritics. Rejects only when the
  // other language has at least two hits and the expected one has none. Short casual lines ("ok",
  // "hmm") pass. Limits: it cannot tell Polish written without diacritics and without function words
  // from nonsense, and it does not detect third languages.
  const PL_WORDS = new Set(('nie jest sie czy ze ale tak jak mnie ciebie tobie ci cos ktos nikt kto gdzie juz jeszcze bardzo dzieki czesc tylko tez mam masz ma mamy byl byla bylo ' +
    'bylem bylam slyszales slyszalas wiem wiesz wie ktory ktora ktore tego tym tej moze chyba przeciez wlasnie zeby bo bez dla przez ich jego jej mi sobie ' +
    'jednak dzwonili powiedzial powiedziala powiedz rozmawiac pogadac wiesz co nic cos wszystko dobra dobrze nara pa halo kurde dzien wieczor jutro dzisiaj wczoraj').split(' '));
const EN_WORDS = new Set(('the and you your is are was were have has had that what with not this they about from just don\'t dont i\'m im it\'s its isn\'t didn\'t can\'t cant ' +
    'who where why how would could should there their then than been being because anything something nothing everyone know think said heard told hello thanks please').split(' '));
function languageOf(text) {
    const f = fold(text);
    const raw = String(text);
    const words = f.match(/[a-z']+/g) || [];
    let pl = (raw.match(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g) || []).length * 2;
    let en = 0;
    for (const w of words) { if (PL_WORDS.has(w)) pl++; if (EN_WORDS.has(w)) en++; }
    return { pl, en };
  }
function wrongLanguage(text, lang) {
    const { pl, en } = languageOf(text);
    if (lang === 'pl') return en >= 2 && pl === 0;
    if (lang === 'en') return pl >= 2 && en === 0;
    return false;
  }
const NAME_STOP = new Set(('pan pani panie panu pana pania ty wy ja boze bog mr mrs ms sir god ok tv pc ' +
    'monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december christmas easter').split(' '));
function nameMatches(w, n) { // w, n folded
    if (w === n) return true;
    if (w.length > n.length + 4) return false;
    let k = 0;
    while (k < w.length && k < n.length && w[k] === n[k]) k++;
    return k >= Math.max(3, n.length - 2);
  }
// Capitalised words in mid-sentence must be a known name (or an inflection of one). Sentence-initial
  // words are not checked (every word is capitalised there), and lowercase names are not detected.
  function unknownName(text, known) {
    const re = /\p{L}[\p{L}'’-]*/gu;
    let m;
    while ((m = re.exec(text))) {
      const w = m[0];
      if (w.length < 3 || !/^\p{Lu}/u.test(w) || w === w.toUpperCase()) continue;
      let k = m.index - 1;
      while (k >= 0 && /[\s"'„”“«(\[]/.test(text[k])) k--;
      if (k < 0 || /[.!?…:;\n]/.test(text[k])) continue; // sentence start
      const fw = fold(w);
      if (NAME_STOP.has(fw)) continue;
      if (!known.some((n) => nameMatches(fw, n))) return w;
    }
    return null;
  }

// cutAtSentence(text, max, min): text within max characters as it is; a longer text cut after its last sentence end
  // (. ! ? … and any closing quotes or brackets right after it) that leaves at least min characters and fits max;
  // with no such end the text is returned unchanged (and fails the length check).
  function cutAtSentence(text, max, min) {
    if (typeof text !== 'string') return text;
    const ch = Array.from(text);
    if (ch.length <= max) return text;
    for (let i = Math.min(ch.length, max) - 1; i >= 0; i--) {
      if (!/[.!?…]/.test(ch[i])) continue;
      let j = i + 1;
      while (j < ch.length && /["'”’»)\]]/.test(ch[j])) j++;
      if (j < ch.length && !/\s/.test(ch[j])) continue;   // inside a word or a number (3.5, e.g.)
      if (j > max) continue;
      const cut = ch.slice(0, j).join('').trim();
      if (Array.from(cut).length >= min) return cut;
      return text;
    }
    return text;
  }

  Object.assign(K, { CONTROL_RE, URL_RE, MARKUP_RE, PROOF_RE, languageOf, wrongLanguage, unknownName, cutAtSentence });
  return K;
});
