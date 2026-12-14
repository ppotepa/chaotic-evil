'use strict';
// The recording shell (prototype/js/shell/recording.js): the same OS as the page, with no page. It passes the cases every shell passes
// (os-cases.cjs), keeps its record, dialogs, notices, power and fields, and plays the game through OS commands alone.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { newGame, sandbox } = require('../helpers/game.cjs');
const cases = require('./os-cases.cjs');

const plain = x => JSON.parse(JSON.stringify(x));
const loader = load({ suffix: '({ OS, BUS, SESSION, TALK, get state() { return state; } })' });

// a bare headless game: programs of the game are registered, the shell is the recording one
function world() {
  const g = loader.run(sandbox());
  const seen = [];
  g.BUS.on('*', e => { if (/^(window|control)\./.test(e.kind)) seen.push(e.kind + (e.data.app ? ':' + e.data.app : '') + (e.data.what !== undefined ? '=' + e.data.what : '')); });
  const program = (id, extra = {}) => g.OS.program({ id, title: () => id.toUpperCase(), label: () => id, icon: '*', pos: [0, 0, 100, 100], draw: () => '<p>' + id + '</p>', ...extra });
  return { OS: g.OS, state: g.state, seen, program, g };
}

cases('recording', world);

test('every command is recorded once as {cmd,args}; what a command does inside OS is not listed again', () => {
  const { OS } = world();
  OS.record.length = 0;
  OS.open('chat');
  OS.minimize('chat');
  OS.refresh('all');
  assert.deepEqual(plain(OS.record), [{ cmd: 'open', args: ['chat'] }, { cmd: 'minimize', args: ['chat'] }, { cmd: 'refresh', args: ['all'] }]);
  OS.input.activate('contact', 'adam');   // opens nothing: the messenger is minimized, so there is no field to press
  assert.equal(plain(OS.record).at(-1).cmd, 'input.activate');
});

test('windows are kept in memory: open, focused, minimized, closed, and the fields of a window go with it', () => {
  const { OS } = world();
  assert.equal(OS.input.field('chat.box'), null, 'no messenger, no box');
  OS.open('chat');
  const box = OS.input.field('chat.box');
  assert.ok(box);
  box.value = 'draft';
  assert.equal(OS.input.field('chat.box').value, 'draft', 'the same box until the window goes');
  OS.close('chat');
  assert.equal(OS.input.field('chat.box'), null);
  OS.open('chat');
  assert.equal(OS.input.value('chat.box'), '', 'a new window, an empty box');
});

test('dialogs: opening holds the clock under the dialog id, closing releases it, both are events', () => {
  const { OS, g, state } = world();
  const seen = [];
  g.BUS.on('dialog.opened', e => seen.push('opened:' + e.data.id));
  g.BUS.on('dialog.closed', e => seen.push('closed:' + e.data.id));
  state.started = true;
  OS.dialog.open('card', { id: 'goalCard' });
  assert.ok(g.SESSION.held(state).includes('goalCard'));
  assert.equal(OS.dialog.isOpen('goalCard'), true);
  assert.equal(OS.dialog.idle('goalCard'), false, 'a card is a lock, not an idle screen');
  assert.equal(OS.dialog.idle('reckoning'), true);
  OS.dialog.open('screen', { id: 'menu' });
  assert.equal(OS.dialog.idle('menu'), true);
  OS.dialog.open('screen', { id: 'settings' });   // one screen at a time on the overlay
  assert.deepEqual(seen, ['opened:goalCard', 'opened:menu', 'closed:menu', 'opened:settings']);
  assert.equal(OS.dialog.close('goalCard'), true);
  assert.equal(OS.dialog.close('goalCard'), false);
  OS.dialog.closeOverlay();
  assert.equal(OS.dialog.isOpen(), false);
  assert.equal(g.SESSION.held(state).includes('settings'), false);
  assert.throws(() => OS.dialog.open('nonsense', { id: 'x' }), /unknown kind/);
});

test('notices: raised and shown at once, held back while a dialog is open, silent for the open talk', () => {
  const { OS, g, state, program } = world();
  state.started = true;
  const seen = [];
  g.BUS.on('*', e => { if (/^notice\./.test(e.kind)) seen.push(e.kind + ':' + e.data.text); });
  OS.notify({ text: 'one', rank: 4 });
  assert.deepEqual(seen, ['notice.raised:one', 'notice.shown:one']);
  seen.length = 0;
  OS.dialog.open('card', { id: 'goalCard' });
  OS.notify({ text: 'two', rank: 4 });
  assert.deepEqual(seen, ['notice.raised:two']);
  assert.equal(OS.notify.pending().length, 1);
  OS.dialog.close('goalCard');
  assert.deepEqual(seen, ['notice.raised:two', 'notice.shown:two']);
  seen.length = 0;
  program('chat');
  state.activeNpc = 'adam';
  OS.open('chat');
  assert.equal(OS.notify({ text: 'Marek: hej', rank: 1, who: 'adam' }), false, 'the open talk needs no notice');
  assert.deepEqual(seen, []);
  OS.minimize('chat');
  assert.equal(OS.notify({ text: 'Marek: hej', rank: 1, who: 'adam' }), true);
  OS.notify.clear();
  assert.ok(seen.includes('notice.dismissed:one'));
});

test('power: shutdown and boot take no time and say so on the bus', () => {
  const { OS, g, state } = world();
  const seen = [];
  g.BUS.on('power.down', () => seen.push('down'));
  g.BUS.on('power.up', () => seen.push('up'));
  OS.power.hold();
  assert.ok(g.SESSION.held(state).includes('boot'));
  OS.power.shutdown(() => seen.push('night'));
  OS.power.boot(() => seen.push('morning'));
  OS.power.release();
  assert.deepEqual(seen, ['down', 'night', 'up', 'morning']);
  assert.equal(g.SESSION.held(state).includes('boot'), false);
});

test('the time buttons are off with a reason while the clock is held', () => {
  const { OS, state } = world();
  state.started = true;
  OS.taskbar.sync();
  assert.equal(OS.taskbar.get('wait').enabled, true);
  OS.dialog.open('card', { id: 'goalCard' });
  OS.taskbar.sync();
  assert.equal(OS.taskbar.get('wait').enabled, false);
  assert.ok(OS.taskbar.get('wait').reason.length > 8);
});

test('a script plays through OS commands alone: the messenger, Marek, a line, send, the reply; the chat is the one TALK shows', async () => {
  const { g, s } = newGame({ seed: 'demo-3', lang: 'PL', day: 0, minute: 900 });
  const OS = g.OS, events = [];
  g.BUS.on('*', e => { if (/^(reply\.delivered|input\.done|line\.added|player\.sent|window\.visible)$/.test(e.kind)) events.push(e.kind + (e.data.chat ? ':' + e.data.chat : '') + (e.data.control ? ':' + e.data.control : '')); });
  OS.record.length = 0;
  OS.open('chat');
  assert.equal(OS.input.activate('contact', 'adam'), true);
  assert.equal(s.activeNpc, 'adam');
  assert.equal(await OS.input.type('chat.box', 'hej, co słychać?'), true);
  assert.equal(OS.input.value('chat.box'), 'hej, co słychać?');
  OS.input.activate('send');
  assert.equal(OS.input.value('chat.box'), '', 'sending empties the box');
  await new Promise(r => setImmediate(r));   // the line is classified (offline) and queued for the answer
  assert.ok(events.includes('player.sent:adam'));

  // game time: beats until the answer is delivered; the answer is a line in the chat when its promise is done
  let delivered = false;
  for (let i = 0; i < 400 && !delivered; i++) {
    const r = g.SESSION.advance(s, { beats: 1 });
    await Promise.all(r.answered.map(a => a.done));
    delivered = events.includes('reply.delivered:adam');
  }
  assert.ok(delivered, 'reply.delivered came');

  const lines = g.TALK.lines(s, 'adam');
  const mine = lines.filter(m => m.who === 'it'), theirs = lines.filter(m => m.who === 'npc');
  assert.equal(mine.length, 1);
  assert.equal(mine[0].text, 'hej, co słychać?');
  assert.equal(mine[0].source, 'player');
  assert.ok(theirs.length >= 1 && g.TALK.passed(g.TALK.last(s, 'adam', 'npc')), 'an answer is in the chat');
  assert.ok(lines.every(m => g.TALK.passed(m)), 'every line came through TALK');
  assert.deepEqual(plain(g.TALK.lines(s, 'adam').map(m => m.id)), plain(s.chats.adam.map(m => m.id)));
  const cmds = plain(OS.record).map(c => c.cmd + (c.args[0] !== undefined ? ':' + (typeof c.args[0] === 'string' ? c.args[0] : '') : ''));
  assert.deepEqual(cmds.slice(0, 4), ['open:chat', 'input.activate:contact', 'input.type:chat.box', 'input.activate:send']);
});

test('the mail form is typed and sent by name: the letter is filed', async () => {
  const { g, s } = newGame({ seed: 'demo-3', lang: 'PL', day: 0, minute: 900 });
  const OS = g.OS, before = s.mail.length;
  OS.open('mail');
  const ids = Object.keys(s.contacts);
  await OS.input.type('mail.to', ids[0], { pace: 0 });
  await OS.input.type('mail.subject', 'Temat');
  await OS.input.type('mail.body', 'Treść listu');
  OS.input.activate('mail.send');
  assert.equal(s.mail.length, before + 1);
  assert.equal(s.mail[0].folder, 'sent');
  assert.equal(s.mail[0].subjectPL, 'Temat');
  assert.equal(s.mail[0].text, 'Treść listu');
  assert.equal(s.mail[0].toId, ids[0]);
});

test('a capture of a window is filed through the same record as on the page, and says so on the bus', () => {
  const { g, s } = newGame({ seed: 'demo-3', lang: 'PL', day: 0, minute: 900 });
  const OS = g.OS, done = [];
  g.BUS.on('capture.done', e => done.push(plain(e.data)));
  g.BUS.on('capture.taken', e => done.push({ taken: e.data.id }));
  assert.equal(OS.capture({ window: 'chat' }), false, 'no messenger, nothing to capture');
  s.chats.adam.push({ who: 'npc', at: '15:01', day: 0, text: 'hej' });
  OS.open('chat'); s.activeNpc = 'adam';
  assert.equal(OS.capture({ window: 'chat' }), true);
  assert.equal(s.archives.length, 1);
  assert.equal(s.archives[0].npc, 'adam');
  assert.equal(done.at(-1).mode, 'window');
  assert.equal(done.at(-1).ok, true);
  assert.ok(done.some(d => d.taken));
});
