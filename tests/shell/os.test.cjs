'use strict';
// OS (prototype/js/shell/os.js) against a recording view: no page. Windows, programs, named controls, the visible event.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const JS = path.join(__dirname, '../../prototype/js');
const plain = x => JSON.parse(JSON.stringify(x));   // the vm context has its own Array and Object
const read = f => fs.readFileSync(path.join(JS, f), 'utf8');

// A view that keeps windows in a Map and records every call it gets.
function fakeView() {
  const wins = new Map(), calls = [];
  let z = 10;
  const rec = name => (...a) => { calls.push([name, ...a]); };
  const v = {
    calls, wins,
    list: () => [...wins.keys()],
    has: app => wins.has(app),
    create: (app, p) => { wins.set(app, { minimized: false, max: false, active: false, z: 0 }); calls.push(['create', app]); },
    remove: app => { wins.delete(app); calls.push(['remove', app]); },
    flag: (app, f) => wins.get(app)[f],
    setFlag: (app, f, on) => { wins.get(app)[f] = on; },
    raise: app => { wins.get(app).z = ++z; },
    z: app => wins.get(app).z,
    setTop: rec('setTop'),
    paint: (app, o) => { calls.push(['paint', app, o]); },
    title: (app, text) => { calls.push(['title', app, text]); },
    tasks: items => { calls.push(['tasks', items.map(i => i.app + (i.active ? '*' : '') + (i.flash ? '!' : ''))]); },
    icons: rec('icons'), paintTop: rec('paintTop'), paintStart: rec('paintStart'),
    start: how => { calls.push(['start', how]); return false; },
    taskbar: (item, o) => { calls.push(['taskbar', item, o]); },
    tray: (item, o) => { calls.push(['tray', item, o]); },
    menu: (items, at) => { calls.push(['menu', items, at]); }, menuClose: rec('menuClose')
  };
  return v;
}

function world() {
  const ctx = vm.createContext({ console });
  vm.runInContext(read('kernel/bus.js') + '\n' + read('shell/os.js') + '\nthis.BUS=BUS;this.OS=OS;', ctx);
  const { BUS, OS } = ctx;
  const state = { activeNpc: 'marek', mailOpen: null };
  const view = fakeView();
  OS.attach({ view, state: () => state });
  const seen = [];
  BUS.on('*', e => seen.push(e.kind + (e.data.app ? ':' + e.data.app : '') + (e.data.what !== undefined ? '=' + e.data.what : '')));
  const program = (id, extra = {}) => OS.program({ id, title: () => id.toUpperCase(), label: () => id, icon: '*', pos: [0, 0, 100, 100], draw: () => '<p>' + id + '</p>', ...extra });
  return { OS, BUS, state, view, seen, program };
}

test('open, focus, minimize, restore and close emit their events in order', () => {
  const { OS, seen, program, view } = world();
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
  assert.ok(view.calls.some(c => c[0] === 'start' && c[1] === 'hide'), 'opening hides the start menu');
});

test('a minimized window opened again comes back, and one not open or unknown is refused', () => {
  const { OS, seen, program } = world();
  program('chat');
  assert.equal(OS.open('nothing'), false);
  assert.equal(OS.close('chat'), false);
  OS.open('chat'); OS.minimize('chat'); seen.length = 0;
  OS.open('chat');
  assert.deepEqual(seen, ['window.restored:chat', 'window.focused:chat', 'window.visible:chat=null']);
});

test('a program registers, is listed and draws into its window', () => {
  const { OS, program, view } = world();
  program('web', { status: () => 'Done' });
  assert.deepEqual(plain(OS.programs().map(p => p.id)), ['web']);
  assert.throws(() => OS.program({ id: 'x' }), /draw/);
  OS.open('web');
  const paint = view.calls.find(c => c[0] === 'paint');
  assert.equal(paint[2].html, '<p>web</p>');
  assert.equal(paint[2].title, 'WEB');
  assert.equal(paint[2].status, 'Done');
});

test('a badge puts the unread count in the title of a window that is not in front, and makes its button flash', () => {
  const { OS, program, view } = world();
  program('chat'); program('mail');
  OS.open('chat'); OS.open('mail');
  OS.setBadge('chat', { unread: 2 });
  assert.deepEqual(view.calls.filter(c => c[0] === 'title').at(-1).slice(1), ['chat', '(2) CHAT']);
  assert.deepEqual(view.calls.filter(c => c[0] === 'tasks').at(-1)[1], ['chat!', 'mail*']);
  OS.focus('chat');
  assert.equal(view.calls.filter(c => c[0] === 'title').at(-1)[2], 'CHAT', 'the window in front shows no count');
  OS.setBadge('chat', { unread: 1, typing: 'Marek is typing' });
  assert.equal(view.calls.filter(c => c[0] === 'title').at(-1)[2], 'Marek is typing');
});

test('a named control dispatches, and says so on the bus', () => {
  const { OS, seen, program } = world();
  const got = [];
  OS.control('send', (d, el) => got.push(['send', d, el]));
  program('web', { controls: { navigate: d => got.push(['navigate', d.page]) } });
  assert.equal(OS.activate('send', { a: 1 }, 'button'), true);
  assert.equal(OS.activate('navigate', { page: 'forum', app: 'web' }), true);
  assert.equal(OS.activate('unknown'), false);
  assert.deepEqual(got, [['send', { a: 1 }, 'button'], ['navigate', 'forum']]);
  assert.deepEqual(seen, ['control.activated', 'control.activated:web']);
  assert.deepEqual(plain(OS.controls()).sort(), ['navigate', 'send']);
});

test('window.visible names the open contact of the messenger, on open and when the contact changes', () => {
  const { OS, state, seen, program } = world();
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

test('the taskbar, the tray, the start menu and the context menu go through the view', () => {
  const { OS, view, program } = world();
  OS.taskbar.set('wait', { enabled: false, reason: 'held' });
  OS.taskbar.set('wait', { label: 'WAIT' });
  assert.deepEqual(plain(OS.taskbar.get('wait')), { enabled: false, reason: 'held', label: 'WAIT' });
  OS.tray.set('sound', { state: true });
  OS.start.toggle(); OS.start.hide();
  OS.menu.context([{ key: 'a', label: 'A' }], { x: 3, y: 4 });
  const names = view.calls.map(c => c[0]);
  assert.deepEqual(names, ['taskbar', 'taskbar', 'tray', 'start', 'start', 'menu']);
  assert.deepEqual(view.calls.at(-1)[2], { x: 3, y: 4 });
  program('chat'); OS.open('chat'); OS.closeAll();
  assert.equal(OS.isOpen('chat'), false);
});
