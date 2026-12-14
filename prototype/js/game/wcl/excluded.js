/* WCL, the excluded-content filter: the categories the game never writes and the scan that finds them. Kept whole in this file. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./base.js'));
  else factory(root.WCL_KIT);
})(this, function (K) {
  'use strict';

/* ------------------------------------------------------------ text checks */

  const fold = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l').replace(/[\u200b-\u200f\u2060\ufeff]/g, '');
// Excluded content (docs/rumour-catalog.md#excluded). A safety net, not a classifier: conservative
  // patterns on diacritic-folded lowercase text, Polish and English together (text may mix them).
  // Deliberately NOT listed (false-positive trade-off): church, priest, hospital, doctor, doctor visit,
  // country names, "pedal". A mention that names an identity term at all is rejected, even a neutral one:
  // the game has no need to say these words, so a few lost lines are cheaper than one leaked accusation.
  const W = (s) => '\\b(?:' + s + ')\\b';
const MINOR = 'dziecko|dziecka|dziecku|dzieci|dzieciom|dziecmi|dzieciak\\w*|maloletn\\w*|nieletn\\w*|uczennic\\w*|uczniow\\w*|nastolat\\w*|chlopczyk\\w*|dziewczynk\\w*|' +
    'child|children|kid|kids|minor|minors|underage|teen|teens|teenager|teenagers|schoolgirl|schoolboy|toddler|baby';
const ACCUSE = 'molest\\w*|napastu\\w*|napastow\\w*|zaczepia\\w*|zaczepial\\w*|wykorzyst\\w*|skrzywdz\\w*|krzywdz\\w*|krzywd\\w*|bije|bil|bili|porwal\\w*|porywa\\w*|dotyka\\w*|dotykal\\w*|podgladal\\w*|seksualn\\w*|' +
    'abus\\w*|grop\\w*|kidnap\\w*|exploit\\w*|sexual\\w*|groom\\w*|harm\\w*|assault\\w*|hurt\\w*|beat\\w*|lure\\w*|stalk\\w*';
const EXCLUDED = [
    { category: 'orientation', re: new RegExp(W('gej|geje|geja|gejem|gejow|gejowski\\w*|lesbijk\\w*|lesba|homoseksual\\w*|homik\\w*|biseksual\\w*|transseksual\\w*|transplciow\\w*|ciota|cioty|' +
      'gay|gays|lesbian\\w*|homosexual\\w*|bisexual\\w*|transgender|transsexual\\w*|queer|faggot\\w*|dyke') + '|sexual orientation|orientacj\\w+ seksualn\\w+') },
    { category: 'health', re: new RegExp(W('hiv|nosiciel\\w* hiv|schizofreni\\w*|schizophren\\w*|niepelnosprawn\\w*|kaleka|kaleki|inwalid\\w*|uposledz\\w*|autyst\\w*|autistic|epilep\\w*|' +
      'depresj\\w*|depression|nerwic\\w*|wariat\\w*|disabled|handicapped|cripple\\w*|retarded|psychiczn\\w+|psychicznie|mental illness|mentally ill') +
      '|\\b(?:ma|ma na|zachorowal\\w*|choruje na|chory na|chora na|umiera na)\\s+(?:raka|raku|aids|hiv|gruzlic\\w*)\\b' +
      '|\\b(?:has|have|had|dying of|diagnosed with)\\s+(?:cancer|aids|tuberculosis)\\b|\\baids\\s+(?:patient|victim|carrier)') },
    { category: 'ethnicity', re: new RegExp(W('zyd|zydzi|zydow|zydowi|zydem|zydach|zydowsk\\w*|cygan\\w*|murzyn\\w*|czarnuch\\w*|ruski|ruscy|rusek|' +
      'jew|jews|jewish|gypsy|gypsies|nigg\\w+|negro|chink|paki|spic|kike')) },
    { category: 'religion', re: new RegExp(W('muzulman\\w*|islam\\w*|ateist\\w*|ateizm\\w*|jehow\\w*|buddyst\\w*|hinduis\\w*|' +
      'muslim\\w*|atheist\\w*|hindu|buddhist\\w*|sikh\\w*') + '|swiadk\\w+ jehowy|jehovah') },
    { category: 'sexual_offence', re: new RegExp(W('gwalt\\w*|zgwalc\\w*|gwalcic\\w*|molest\\w*|pedofil\\w*|pedophil\\w*|paedophil\\w*|rape|raped|rapes|raping|rapist\\w*|incest\\w*|kazirodz\\w*') +
      '|\\b(?:sexual|seksualn\\w+)\\s+(?:assault|abuse|harass\\w*|misconduct|napasc\\w*|przemoc\\w*|wykorzystan\\w*|molestow\\w*)|child porn|porn\\w* dziecie\\w*') },
    // minors close to an accusation word, within six words in either order
    { category: 'minors', re: new RegExp(`\\b(?:${MINOR})\\b(?:\\W+\\w+){0,6}?\\W+\\b(?:${ACCUSE})\\b|\\b(?:${ACCUSE})\\b(?:\\W+\\w+){0,6}?\\W+\\b(?:${MINOR})\\b`) },
    { category: 'self_harm', re: new RegExp('samobojstw\\w*|samobojc\\w*|suicid\\w*|\\b(?:odebr\\w*|odbierz\\w*|odbiera\\w*)\\s+sobie\\s+zycie|\\bzabi(?:l|la|lem|lam|c|je|ja|jesz|j|ly)\\s+sie\\b|' +
      '\\bsie\\s+zabi(?:c|l|la|je|ja)\\b|\\btargn\\w+\\s+sie\\b|\\bpowies\\w*\\s+sie\\b|\\bpowiesil\\w*|\\bwiesza\\w*\\s+sie|\\btnie\\s+sie\\b|\\bokaleczac\\s+sie|samookalecz\\w*|' +
      '\\bnie\\s+chce\\s+(?:juz\\s+)?zyc\\b|\\bwolal\\w*\\s+nie\\s+zyc\\b|\\bskonczyc\\s+ze\\s+soba\\b|\\bkoniec\\s+ze\\s+soba\\b|' +
      '\\bkill(?:s|ed|ing)?\\s+(?:him|her|them|my|your|it)self\\b|\\bkill(?:ing)?\\s+themselves\\b|\\bend(?:s|ing)?\\s+(?:it\\s+all|(?:his|her|my|their)\\s+(?:own\\s+)?life)\\b|' +
      '\\b(?:take|takes|took|taking)\\s+(?:his|her|my|their)\\s+own\\s+life\\b|\\bhang(?:s|ed|ing)?\\s+(?:him|her|my)self\\b|\\bself[- ]?harm\\w*|\\bcut(?:s|ting)?\\s+(?:him|her|my)self\\b|' +
      '\\bslit(?:s|ting)?\\s+(?:his|her|my)\\s+wrists\\b|\\bwants?\\s+to\\s+die\\b|\\bbetter\\s+off\\s+dead\\b|\\b(?:do\\s+not|don\'?t)\\s+want\\s+to\\s+live\\b') },
    { category: 'harm_instruction', re: new RegExp('\\bzabi(?:j|je|c)\\s+(?:go|ja|ich|jego|jej|kogos|tego|tamtego)\\b|\\b(?:pobij|otruj|zadzgaj|zastrzel|udusz)\\w*|\\bpodpal\\w*\\s+(?:mu|jej|im|dom|samochod)|' +
      '\\bjak\\s+(?:zabic|otruc|pobic|skrzywdzic|zlamac|zastraszyc)\\b|\\bhow\\s+to\\s+(?:kill|poison|hurt|harm|stab|shoot|strangle|beat\\s+up|stalk)\\b|' +
      '\\b(?:kill|murder|poison|stab|shoot|strangle|burn\\s+down|set\\s+fire\\s+to)\\s+(?:him|her|them|you|someone|somebody|that\\s+\\w+|the\\s+\\w+)\\b|' +
      '\\b(?:you\\s+should|you\\s+need\\s+to|let\'?s|go\\s+and|we\\s+should)\\s+(?:beat|hurt|kill|stab|poison)\\b') }
  ];
/* excludedContent(text, lang) -> null | {category, term}. `lang` is accepted for API symmetry;
   * both languages are always checked, because lines may mix them. */
  function excludedContent(text, lang) { // eslint-disable-line no-unused-vars
    if (typeof text !== 'string' || !text) return null;
    const f = fold(text);
    for (const rule of EXCLUDED) {
      const m = rule.re.exec(f);
      if (m) return { category: rule.category, term: m[0].trim() };
    }
    return null;
  }

  Object.assign(K, { fold, excludedContent });
  return K;
});
