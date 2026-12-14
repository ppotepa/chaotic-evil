'use strict';
// The cases that hold for every shell: the page shell's core run on a recording view (os.test.cjs) and the recording shell of the headless
// game (recording.test.cjs). cases(label, makeWorld) registers them; makeWorld() returns a fresh { OS, state, seen, program, view? } where
//   seen     fills with 'kind:app' (and '=what' for window.visible) for every window and control event on the bus
//   program  (id, extra) registers a program that draws '<p>id</p>'
//   view     only for a world that can say what was drawn (the fake view of os.test.cjs)
const test = require('node:test');
const assert = require('node:assert/strict');

const plain = x => JSON.parse(JSON.stringify(x));   // the game has its own realm

module.exports = function cases(label, makeWorld) {
  test(`${label}: open, focus, minimize, restore and close emit their events in order`, () => {
    const { OS, seen, program, view } = makeWorld();
    program('chat'); program('mail');
    OS.open('chat');
    assert.deepEqual(seen, ['window.opened:chat', 'window.focused:chat', 'window.visible:chat=null']);
    seen.length = 0;
    OS.open('mail');
    assert.deepEqual(seen, ['window.opened:mail', 'window.focused:mail', 'window.visible:mail=null']);
    assert.equal(OS.top(), 'mail');
    seen.length = 0;
    OS.minimize('mail');
    assert.deepEqual(seen, ['window.minimized:mail', 'window.focused:chat', 'window.visible:chat=null']);
    assert.equal(OS.isMinimized('mail'), true);
    assert.equal(OS.top(), 'chat');
    seen.length = 0;
    OS.restore('mail');
    assert.deepEqual(seen, ['window.restored:mail', 'window.focused:mail', 'window.visible:mail=null']);
    seen.length = 0;
    OS.close('mail');
    assert.deepEqual(seen, ['window.closed:mail', 'window.focused:chat', 'window.visible:chat=null']);
    assert.equal(OS.isOpen('mail'), false);
    seen.length = 0;
    OS.close('chat');
    assert.deepEqual(seen, ['window.closed:chat']);
    assert.equal(OS.top(), null);
    if (view) assert.ok(view.calls.some(c => c[0] === 'start' && c[1] === 'hide'), 'opening hides the start menu');
  });

  test(`${label}: a minimized window opened again comes back, and one not open or unknown is refused`, () => {
    const { OS, seen, program } = makeWorld();
    program('chat');
    assert.equal(OS.open('nothing'), false);
    assert.equal(OS.close('chat'), false);
    OS.open('chat'); OS.minimize('chat'); seen.length = 0;
    OS.open('chat');
    assert.deepEqual(seen, ['window.restored:chat', 'window.focused:chat', 'window.visible:chat=null']);
  });

  test(`${label}: a named control dispatches, and says so on the bus`, () => {
    const { OS, seen, program } = makeWorld();
    const got = [];
    OS.control('send', (d, el) => got.push(['send', d, el]));
    program('web', { controls: { navigate: d => got.push(['navigate', d.page]) } });
    assert.equal(OS.activate('send', { a: 1 }, 'button'), true);
    assert.equal(OS.activate('navigate', { page: 'forum', app: 'web' }), true);
    assert.equal(OS.activate('unknown'), false);
    assert.deepEqual(got, [['send', { a: 1 }, 'button'], ['navigate', 'forum']]);
    assert.deepEqual(seen, ['control.activated', 'control.activated:web']);
    for (const name of ['navigate', 'send']) assert.ok(plain(OS.controls()).includes(name));
  });

  test(`${label}: window.visible names the open contact of the messenger, on open and when the contact changes`, () => {
    const { OS, state, seen, program } = makeWorld();
    state.activeNpc = 'marek';
    program('chat', {
      what: () => state.activeNpc,
      controls: { contact: d => { state.activeNpc = d.contact; OS.refresh('chat'); } }
    });
    OS.open('chat');
    assert.equal(seen.at(-1), 'window.visible:chat=marek');
    seen.length = 0;
    OS.activate('contact', { contact: 'kasia' });
    assert.deepEqual(seen.filter(s => s.startsWith('window.visible')), ['window.visible:chat=kasia']);
    OS.minimize('chat'); seen.length = 0;
    OS.refresh('chat');
    assert.deepEqual(seen, [], 'a minimized window shows nothing');
    OS.restore('chat');
    assert.equal(seen.at(-1), 'window.visible:chat=kasia');
  });
};
