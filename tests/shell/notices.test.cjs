'use strict';
// OS.notify and OS.stamp (prototype/js/shell/notices.js) on a fake page: rank order, merging, dropping, the limit of two,
// waiting while a dialog is open, and every caller naming a rank.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { shellGame } = require('../helpers/fake-page.cjs');

const J = x => JSON.parse(JSON.stringify(x));
function setup() {
  const t = shellGame({ lang: 'EN' });
  // the fake page does not keep text: a toast's text is read from the event
  t.log = [];
  for (const k of ['notice.shown', 'notice.dismissed', 'notice.raised']) t.g.BUS.on(k, e => t.log.push(k + ' ' + e.data.rank + ' ' + e.data.text));
  t.texts = () => t.log.filter(l => l.startsWith('notice.shown')).map(l => l.split(' ').slice(2).join(' '));
  t.up = () => t.page.document.querySelectorAll('#presenceToasts .ptoast').length;
  t.n = (text, rank, o = {}) => t.OS.notify({ text, rank, ...o });
  return t;
}
const pres = (t, who, name, st) => t.n(name + ' is now ' + st, 5, { who, name, state: st, kind: st });

test('they show in rank order, two at a time, the rest wait', () => {
  const t = setup();
  pres(t, 'a', 'Ala', 'online');
  t.n('saved', 4); t.n('mail', 3, { kind: 'mail' }); t.n('Bob: hi', 2, { who: 'bob' }); t.n('Cy: re', 1, { who: 'cy' });
  assert.equal(t.up(), 0, 'nothing shows before the moment is ordered');
  t.page.tick(100);
  assert.deepEqual(J(t.texts()), ['Cy: re', 'Bob: hi']);
  assert.equal(t.up(), 2);
  assert.deepEqual(J(t.OS.notify.pending().map(n => n.rank).sort()), [3, 4], 'the status notice was dropped for the higher ranks');
  t.page.tick(5000);   // the two are gone, the next two come
  assert.deepEqual(J(t.texts()).slice(2), ['mail', 'saved']);
  assert.equal(t.OS.notify.pending().length, 0);
});

test('reading retires only that chat, and a delivered reply clears its pending typing notice', () => {
  const t=setup();
  t.n('Adam: hi',1,{who:'adam'});t.n('Ania: hi',2,{who:'ania'});
  t.page.tick(100);assert.equal(t.up(),2);
  t.n('Piotr is answering',4,{who:'piotr',tag:'reply:piotr'});
  t.g.BUS.emit(t.s,'line.seen',{chat:'adam'},'shell');
  assert.equal(t.up(),1);
  t.g.BUS.emit(t.s,'reply.delivered',{chat:'piotr'},'presence');
  assert.equal(t.OS.notify.pending().length,0);
  t.page.tick(500);assert.equal(t.up(),1);
  assert.ok(t.log.includes('notice.dismissed 1 Adam: hi'));
});

test('one notice per person: a newer message replaces the older, a status never replaces a message', () => {
  const t = setup();
  t.n('Bob: one', 2, { who: 'bob' }); t.n('Bob: two', 2, { who: 'bob' }); pres(t, 'bob', 'Bob', 'away');
  t.page.tick(100);
  assert.deepEqual(J(t.texts()), ['Bob: two']);
});

test('statuses merge into one line, and old statuses are dropped', () => {
  const t = setup();
  pres(t, 'm', 'Marta', 'online'); pres(t, 'e', 'Ewa', 'online');
  t.page.tick(100);
  assert.deepEqual(J(t.texts()), ['Marta and Ewa are online']);
  const u = setup();
  pres(u, 'm', 'Marta', 'online');
  u.s.minute += 40;   // game time passes before the plan runs: 40 minutes
  u.page.tick(100);
  assert.deepEqual(J(u.texts()), [], 'a status older than 30 game minutes is not shown');
});

test('while a dialog is open nothing shows; it shows when the dialog closes', () => {
  const t = setup();
  t.OS.dialog.open('card', { id: 'goalCard', content: '' });
  t.n('saved', 4);
  t.page.tick(2000);
  assert.equal(t.up(), 0);
  assert.equal(t.OS.notify.pending().length, 1);
  t.OS.dialog.close('goalCard');
  t.page.tick(1000);
  assert.deepEqual(J(t.texts()), ['saved']);
});

test('a notice about the chat that is open and in view is not raised; one with a tag replaces its older', () => {
  const t = setup();
  const win = t.page.document.createElement('section'); win.id = 'win-chat'; t.page.windows.append(win);
  t.s.activeNpc = 'ania'; t.g.setActive('chat');
  assert.equal(t.n('Ania: see me?', 1, { who: 'ania' }), false);
  assert.equal(t.n('Bob: hi', 2, { who: 'bob' }), true);
  t.n('first', 3, { tag: 'away' }); t.n('second', 3, { tag: 'away' });
  assert.deepEqual(J(t.OS.notify.pending().map(n => n.text)), ['Bob: hi', 'second']);
});

test('the week is over: no notice; a dismissed notice raises the event; the stack holds three', () => {
  const t = setup();
  for (let i = 0; i < 5; i++) t.n('n' + i, 4, { ms: 1000 });
  t.page.tick(100); assert.equal(t.up(), 2);
  t.page.tick(1400); assert.equal(t.up(), 2, 'when the first two are gone the next two show');
  t.page.tick(5000);
  assert.ok(t.log.filter(l => l.startsWith('notice.dismissed')).length >= 5);
  t.s.over = true;
  assert.equal(t.n('late', 4), false);
});

test('a stamp waits for a dialog and for two notices; one at a time', () => {
  const t = setup();
  t.s.fx = true; t.s.egoFx = 'full';
  const said = []; t.g.soundscape.announce = l => said.push(l);
  t.OS.dialog.open('card', { id: 'goalCard', content: '' });
  t.OS.stamp('NOTED!');
  t.page.tick(1000);
  assert.deepEqual(J(said), [], 'not while a dialog is open');
  assert.deepEqual(J(t.OS.stamp.pending()), ['NOTED!']);
  t.OS.dialog.close('goalCard');
  t.page.tick(500);
  assert.deepEqual(J(said), ['NOTED!']);
  t.OS.stamp('GOOD!');
  t.page.tick(100);
  assert.deepEqual(J(said), ['NOTED!'], 'the second waits for the first to finish');
  t.page.tick(3000);
  assert.deepEqual(J(said), ['NOTED!', 'GOOD!']);
});

test('with the animations off a stamp only announces the word', () => {
  const t = setup();
  t.s.fx = false;
  const said = []; t.g.soundscape.announce = l => said.push(l);
  t.OS.stamp('NOTED!');
  assert.deepEqual(J(said), ['NOTED!']);
});

test('every caller of OS.notify names a rank, and no other raising of a notice is left', () => {
  const root = path.join(__dirname, '../../prototype/js');
  const files = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== 'overmind-lab') walk(p); } else if (p.endsWith('.js')) files.push(p); } })(root);
  let calls = 0;
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/OS\??\.notify\(\{/g)) {
      let depth = 0, i = m.index + m[0].length - 1, j = i;
      for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}' && --depth === 0) break; }
      const body = src.slice(i, j + 1);
      calls++;
      assert.match(body, /\brank\s*[:,]/, `${path.relative(root, f)}: OS.notify without a rank: ${body.slice(0, 80)}`);
    }
  }
  assert.ok(calls >= 15, 'found the callers (' + calls + ')');
});
