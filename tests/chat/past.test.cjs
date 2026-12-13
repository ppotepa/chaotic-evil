'use strict';
// The past in every chat (director-review 6.2): lines from before 1 Sep under "wcześniej".
// They live in state.past, so they never lock the input, never count as unanswered, never reach the model.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');

const box = { value: '', dataset: {}, classList: { toggle() {} } };
const campaign = load({ suffix: `refreshAll=save; renderApp=refreshIcons=()=>{}; ({state, initial, WORLD, CLOCK, PEOPLE, chatLocked, chatHtml, waitLine, seedPast, PAST_LINES})` });
function fresh(region = 'PL') {
  const g = campaign.run({ localStorage: { getItem: () => null, setItem() {} }, tutorialDid() {}, document: { querySelector: s => s === '#chatInput' ? box : null, addEventListener() {} } });
  Object.assign(g.state, g.initial(), { started: true, region });
  g.WORLD.ensure(g.state); g.seedPast(g.state);
  return g;
}

test('every person has two to four past lines with negative days and the flag', () => {
  const g = fresh(), ids = Object.keys(g.PEOPLE);
  for (const id of ids) {
    const lines = g.state.past[id];
    assert.ok(lines.length >= 2 && lines.length <= 4, id + ' has ' + lines.length);
    for (const m of lines) { assert.equal(m.past, true); assert.ok(m.day < 0); assert.ok(m.pl && m.us); }
    assert.ok(lines.some(m => m.who === 'npc'));
    assert.equal((g.state.chats[id] || []).filter(m => m.past).length, 0, id + ' past lines must not sit in state.chats');
  }
});

test('past lines restate how the person knows Artur and use no diacritics for the casual five', () => {
  const g = fresh(), casual = ['adam', 'tomek', 'piotr', 'robert', 'ania', 'jacek'];
  for (const id of casual.filter(i => i !== 'ania')) for (const m of g.state.past[id].filter(x => x.who === 'npc')) assert.doesNotMatch(m.pl, /[ąćęłńóśźż]/i, id);
  for (const id of ['marta', 'kasia', 'ewa']) assert.ok(g.state.past[id].filter(x => x.who === 'npc').every(m => /^[A-ZĄĆĘŁŃÓŚŹŻ]/.test(m.pl)), id + ' writes correct Polish');
  assert.match(g.state.past.robert[0].pl, /forum/); assert.match(g.state.past.kasia.map(m => m.pl).join(' '), /klubu od wiosny/);
  assert.match(g.state.past.ewa.map(m => m.pl).join(' '), /od jesieni/);
});

test('past lines neither lock the input nor count as unanswered', () => {
  const g = fresh(), s = g.state;
  for (const id of Object.keys(g.PEOPLE)) assert.equal(g.chatLocked(id), false, id);
  s.day = 3; s.minute = 16 * 60;
  const img = JSON.stringify(s.world.img);
  g.WORLD.dayTick(s, 3);
  assert.equal(Object.keys(s.world.unanswered || {}).length, 0, 'no unanswered run from the past');
  assert.equal(JSON.stringify(s.world.img), img, 'no snub from the past');
  assert.ok(!(s.world.notes || s.world.log || []).some?.(n => n.type === 'snub'));
});

test('the chat shows the past under a divider, and never "Brak wiadomości"', () => {
  for (const [region, divider] of [['PL', 'wcześniej'], ['US', 'earlier']]) {
    const g = fresh(region);
    for (const id of Object.keys(g.PEOPLE)) {
      g.state.activeNpc = id;
      const html = g.chatHtml();
      assert.ok(html.includes(divider), region + ' ' + id);
      assert.doesNotMatch(html, /Brak wiadomości|No messages yet/);
      assert.doesNotMatch(html, region === 'US' ? /wcześniej/ : /earlier/);
      assert.ok(html.indexOf(divider) < html.indexOf('compose'));
    }
  }
});

test('today\'s lines come after the divider and keep their own date line', () => {
  const g = fresh();
  g.state.chats.adam.push({ who: 'npc', at: '15:01', day: 0, min: 1, pl: 'czesc!', us: 'hi!', week: 'd0_adam_hi' });
  g.state.activeNpc = 'adam';
  const html = g.chatHtml();
  assert.ok(html.indexOf('wcześniej') < html.indexOf('czesc!'));
  assert.ok(html.indexOf('data-msg="0"') > html.indexOf('wcześniej'));
  assert.ok(!/data-msg[^>]*>(?:(?!<\/div>).)*od paru dni/.test(html), 'past lines carry no data-msg (capture indexes stay true)');
});

test('a person who closed the talk today locks the input with a clear line, until tomorrow', () => {
  for (const [region, expected] of [['PL', 'Marek nie chce dziś z tobą rozmawiać.'], ['US', "Marek won't talk to you today."]]) {
    const g = fresh(region), s = g.state;
    assert.equal(g.chatLocked('adam'), false);
    s.world.closed = { adam: s.day };
    assert.equal(g.chatLocked('adam'), true);
    assert.equal(g.waitLine('adam'), expected);
    assert.equal(g.chatLocked('marta'), false);
    s.day += 1;
    assert.equal(g.chatLocked('adam'), false);
  }
});

test('the two old letters sit in the inbox, already read', () => {
  const g = fresh(), mail = g.state.mail.filter(m => m.past);
  assert.equal(mail.map(m => m.fromId).sort().join(), 'club,hall');
  assert.ok(mail.every(m => m.read === true && m.folder === 'inbox' && m.day < 0));
  g.seedPast(g.state);
  assert.equal(g.state.mail.filter(m => m.past).length, 2, 'seeding twice adds nothing');
});
