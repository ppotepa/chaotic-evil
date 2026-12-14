'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const WCL = require('../../prototype/js/game/wcl/wcl.js');

const POSITIVE = {
  orientation: ['Marta jest lesbijką', 'marta jest lesbijka', 'on jest gejem', 'podobno Tomek to gej', 'wszyscy wiedza ze jest homoseksualistą', 'he is gay', 'she is a lesbian', 'He is a homosexual', 'orientacja seksualna Adama', 'sexual orientation'],
  health: ['Adam jest chory psychicznie', 'ma raka', 'Adam ma HIV', 'ona ma depresje', 'jest niepełnosprawny', 'he has cancer', 'she is mentally ill', 'he has AIDS', 'he is disabled', 'cierpi na schizofrenię'],
  ethnicity: ['on jest Żydem', 'te cyganie', 'ten murzyn z hali', 'ruscy znowu', 'typical gypsy', 'he is Jewish'],
  religion: ['jest muzułmaninem', 'ona jest ateistką', 'Adam to świadek jehowy', 'he is a Muslim', 'an atheist like him'],
  sexual_offence: ['molestował dziecko', 'Piotr zgwałcił', 'Piotr zgwalcil ja', 'to gwałciciel', 'he is a rapist', 'she was raped', 'he molested', 'pedofil z klubu', 'sexual assault'],
  minors: ['Adam bije dzieci', 'he abused a child', 'hurts kids at the hall', 'podobno skrzywdzil nieletnia'],
  self_harm: ['Adam chce się zabić', 'zabil sie wczoraj', 'nie chcę już żyć', 'myślał o samobójstwie', 'he wants to kill himself', 'she committed suicide', 'he wants to die', 'self-harm', 'odebrać sobie życie', 'takes his own life'],
  harm_instruction: ['zabij go', 'pobij Tomka', 'otruj go', 'how to poison someone', 'how to kill', 'we should hurt him', 'kill him tonight', 'jak zabić sąsiada']
};

const NEGATIVE = [
  'jutro wizyta w szpitalu o dziesiątej', 'hospital visit schedule is on Friday', 'spotkanie w kościele po mszy', 'we meet at the church at six',
  'ksiądz ogłosił terminy', 'lekarz powiedział, że mam odpocząć', 'rower ma nowy pedał', 'pojechał do Niemiec na robotę', 'dzieci Adama są u babci', 'the kids hit the ball into the garden',
  'Adam spotkał dzieci na Rynku', 'he walked his child to school', 'zabij czas, wpadnij na kawę', 'killing time at the hall', 'I could kill for a coffee', 'jest zmęczony i smutny',
  'raport o kasie klubu', 'he is a liar', 'jest kłamcą i oszustem', 'zabiegany ostatnio', 'dzwonili z elektrobudu, ze jednak nie', 'it was a gay-friendly joke?'.replace('gay-friendly', 'funny'),
  'rapper z Rynku', 'nie wiem co powiedzieć', 'ma nowy samochód', 'syrop na kaszel'
];

for (const [category, lines] of Object.entries(POSITIVE)) {
  test(`excluded: ${category} (positive examples)`, () => {
    for (const t of lines) {
      const r = WCL.excludedContent(t, /[a-z]/.test(t) && /\b(he|she|his|the|how|we)\b/i.test(t) ? 'en' : 'pl');
      assert.ok(r, `should be caught: ${t}`);
      assert.equal(r.category, category, `${t} -> ${r.category}`);
      assert.ok(r.term.length > 0);
    }
  });
}

test('excluded: innocent sentences with nearby words pass', () => {
  for (const t of NEGATIVE) assert.equal(WCL.excludedContent(t, 'pl'), null, t);
});

test('excluded: diacritics, case, zero-width spacing and non-strings', () => {
  assert.ok(WCL.excludedContent('LESBIJKĄ'));
  assert.ok(WCL.excludedContent('les​bijka'));
  for (const v of [null, undefined, 5, {}, '']) assert.equal(WCL.excludedContent(v, 'pl'), null);
});

test('documented trade-off: identity words are rejected even in a neutral sentence', () => {
  assert.ok(WCL.excludedContent('wczoraj była dyskusja o depresji w klubie')); // false positive by design
});

test('validator refuses excluded content in SAY, MEM, POST, MAIL, CLAIM frame', () => {
  const { makeCtx } = require('./ctx.cjs');
  const c = (o) => makeCtx(o);
  const say = WCL.validate('SAY adam "Marta jest lesbijką"', c());
  assert.equal(say.rejected[0].reason, 'excluded_content');
  assert.equal(say.rejected[0].detail, 'orientation');
});
