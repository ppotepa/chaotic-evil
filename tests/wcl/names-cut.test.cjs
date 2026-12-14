'use strict';
// The player's name and its forms pass the name check; a long SAY is cut at a sentence end; CLAIM reads a name as the id.
const test = require('node:test');
const assert = require('node:assert/strict');
const WCL = require('../../prototype/js/game/wcl/wcl.js');
const { makeCtx } = require('./ctx.cjs');

const run = (line, over) => WCL.validate(line, makeCtx(over));
const reasons = (r) => r.rejected.map((x) => x.reason);

test('the player\'s name and its Polish forms pass the name check once ctx.names has it', () => {
  const over = { lang: 'en', addressed: 'ewa' };
  const line = 'SAY ewa "Good afternoon, Artur. The booking sheet is open."';
  assert.deepEqual(reasons(run(line, over)), ['unknown_name']);
  assert.equal(run(line, { ...over, names: ['Wierzbin', 'Artur'] }).accepted.length, 1);
  for (const f of ['Artura', 'Arturze', 'Arturowi']) {
    const r = run(`SAY adam "Dzień dobry. Nie wiem, czy mówiłem ${f} o tym wczoraj."`, { names: ['Artur'] });
    assert.equal(r.accepted.length, 1, f + ': ' + reasons(r));
  }
});

test('a SAY over the limit is cut at its last sentence end that fits', () => {
  const s1 = 'Nie wiem, czy to dobry pomysł, ale mogę sprawdzić listę jutro rano.';   // 68
  const s2 = ' Sala jest wolna w piątek, tylko nie wiem, czy klucze są u mnie, czy jeszcze u Marty!';
  const long = s1 + s2 + ' A potem jeszcze trzeba by zapytać, kto przyniesie przedłużacz i czy w ogóle ktoś przyjdzie na to spotkanie';
  assert.ok(Array.from(long).length > WCL.LIMITS.say);
  const r = run(`SAY adam "${long}"`);
  assert.equal(r.accepted.length, 1, String(reasons(r)));
  assert.equal(r.accepted[0].data.text, s1 + s2);
  assert.ok(Array.from(r.accepted[0].data.text).length <= WCL.LIMITS.say);
});

test('a SAY over the limit without a usable sentence end stays too_long', () => {
  const noEnd = 'Nie wiem ' + 'i jeszcze raz nie wiem '.repeat(12);
  assert.deepEqual(reasons(run(`SAY adam "${noEnd}"`)), ['too_long']);
  // the only sentence end leaves fewer than 40 characters
  const short = 'Nie wiem. ' + 'czy to dobry pomysł i czy ktoś przyjdzie '.repeat(6);
  assert.deepEqual(reasons(run(`SAY adam "${short}"`)), ['too_long']);
  // a dot inside a number is no sentence end
  assert.equal(require('../../prototype/js/game/wcl/text.js').cutAtSentence('a'.repeat(50) + ' 3.5 ' + 'b'.repeat(200), 220, 40).length, 255);
});

test('CLAIM reads a name or a case form written for the subject as the id', () => {
  const aliases = { mark: 'adam', marek: 'adam', Marka: 'adam', tom: 'tomek' };
  const r = run('CLAIM it>tomek mark thief', { task: 'classify', aliases });
  assert.equal(r.accepted.length, 1, String(reasons(r)));
  assert.equal(r.accepted[0].data.subject, 'adam');
  assert.equal(run('CLAIM it>tom Marka thief', { task: 'classify', aliases }).accepted[0].data.to, 'tomek');
  assert.deepEqual(reasons(run('CLAIM it>tomek mark thief', { task: 'classify' })), ['unknown_id']);
  assert.deepEqual(reasons(run('CLAIM it>tomek nobody thief', { task: 'classify', aliases })), ['unknown_id']);
});
