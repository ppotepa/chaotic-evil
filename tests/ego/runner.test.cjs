'use strict';
// The runner (prototype/js/game/ego/runner.js): each act type goes through the recording shell as OS commands, in order, and the act
// is whole only when the event it waits for has come.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const loader = load({ suffix: '({ get state(){return state}, WORLD, CLOCK, BUS, SESSION, OS, HINTS, EGO, storeSnip, makeSnipArchive })' });
const J = x => JSON.parse(JSON.stringify(x));
function game({ minute = 900 } = {}) {
  const g = loader.run(sandbox());
  const s = g.state; s.started = true; s.region = 'PL';
  g.WORLD.ensure(s).seed = 'runner-test'; g.CLOCK.start(s); s.day = 0; s.minute = minute;
  const seen = [];
  g.BUS.on('*', e => seen.push(e.kind));
  g.OS.record.length = 0;
  const cmds = () => J(g.OS.record).map(r => r.cmd);
  return { g, s, seen, cmds };
}
const at = (list, ...kinds) => { let i = -1; for (const k of kinds) { const j = list.indexOf(k, i + 1); assert.ok(j > i, k + ' comes after ' + (kinds[kinds.indexOf(k) - 1] || 'the start') + ' in ' + list.join(' ')); i = j; } };

test('say: opens the messenger, types the line, sends it as EGO; the act ends with the person queueing an answer', async () => {
  const { g, s, seen, cmds } = game();
  const did = await g.EGO.runner.perform(s, { id: 't:say', kind: 'okazja', act: { type: 'say', npc: 'adam', to: 'adam', pl: 'czesc adam', en: 'hi adam' } });
  assert.equal(did, true);
  at(cmds(), 'open', 'highlight', 'input.type', 'input.activate');
  at(seen, 'window.visible', 'input.done', 'control.activated', 'line.added', 'reply.queued', 'hint.taken');
  assert.equal(s.chats.adam.at(-1).who === 'it' || s.chats.adam.some(m => m.who === 'it' && /czesc adam/.test(m.text || '')), true);
});

test('capture: the capture is made through OS.capture, then the archive opens on it', async () => {
  const { g, s, seen, cmds } = game();
  s.chats.adam.push({ who: 'npc', at: '14:50', day: 0, pl: 'hej', us: 'hey', week: 'w0_1450_adam' });
  const did = await g.EGO.runner.perform(s, { id: 't:cap', kind: 'okazja', act: { type: 'capture', npc: 'adam' } });
  assert.equal(did, true);
  at(cmds(), 'open', 'balloon.hide', 'capture', 'open');
  at(seen, 'capture.done', 'window.visible', 'hint.taken');
  assert.ok((s.archives || []).some(a => a.kind === 'snip'), 'a capture is kept');
});

test('send_capture: types the letter field by field, sends it, waits for mail.sent', async () => {
  const { g, s, seen, cmds } = game();
  s.chats.adam.push({ who: 'npc', at: '14:50', day: 0, pl: 'hej', us: 'hey', week: 'w0_1450_adam' });
  assert.equal(await g.EGO.runner.perform(s, { id: 't:cap', act: { type: 'capture', npc: 'adam' } }), true);
  g.OS.record.length = 0; seen.length = 0;
  const did = await g.EGO.runner.perform(s, { id: 't:mail', kind: 'okazja', act: { type: 'send_capture', npc: 'tomek', to: 'tomek', pl: 'zobacz to', en: 'look at this' } });
  assert.equal(did, true);
  at(cmds(), 'open', 'activate', 'input.type', 'input.type', 'input.type', 'input.type', 'input.activate');
  at(seen, 'input.done', 'input.done', 'input.done', 'input.done', 'mail.sent', 'hint.taken');
});

test('wait and sleep: press the clock controls and end on control.activated', async () => {
  const { g, s, seen } = game();
  const m = s.minute;
  assert.equal(await g.EGO.runner.perform(s, { id: 't:wait', act: { type: 'wait' } }), true);
  assert.ok(s.minute > m, 'the clock moved');
  at(seen, 'control.activated', 'hint.taken');
  const d = s.day;
  assert.equal(await g.EGO.runner.perform(s, { id: 't:sleep', act: { type: 'sleep' } }), true);
  assert.ok(s.day > d || s.over, 'the day changed');
});

test('open: opens the window and ends on window.visible', async () => {
  const { g, s, seen, cmds } = game();
  assert.equal(await g.EGO.runner.perform(s, { id: 't:open', act: { type: 'open', app: 'mail', npc: 'adam' } }), true);
  at(cmds(), 'open', 'highlight');
  at(seen, 'window.visible', 'hint.taken');
});

test('a wait ends when its event never comes: after BEATS pulses, or at a session reset', async () => {
  const { g } = game();
  const e = g.EGO.runner.expect('mail.sent');
  let done = false; e.done.then(() => { done = true; });
  await Promise.resolve();
  assert.equal(done, false);
  const s = g.state;
  for (let i = 0; i <= g.EGO.runner.BEATS; i++) g.SESSION.beat(s);
  await e.done;
  assert.equal(done, true, 'given up after the beats');
  const f = g.EGO.runner.expect('mail.sent');
  g.BUS.emit(s, 'session.reset', {}, 'test');
  assert.equal(await f.done, null);
});

test('an act with no person or no text does nothing and takes no hint', async () => {
  const { g, s, seen } = game();
  assert.equal(await g.EGO.runner.perform(s, { id: 't:none', act: { type: 'say', npc: 'nobody', pl: 'x', en: 'x' } }), false);
  assert.equal(seen.includes('hint.taken'), false);
});

test('a step whose event never comes fails on its deadline: ego.step.failed on the bus, the step dropped, the runner free again', async () => {
  const { g, s } = game();
  const fails = [];
  g.BUS.on('ego.step.failed', e => fails.push(e.data));
  s.chats.adam.push({ who: 'npc', at: '15:01', day: 0, pl: 'hej', us: 'hey', week: 'w0_901_adam', seenAt: null });
  const hl = g.OS.highlight; g.OS.highlight = Object.assign((...a) => { g.OS.minimize('chat'); return hl(...a); }, hl);   // the window goes away at once: the dwell never completes, line.seen never comes
  g.EGO.runner.drive(true);           // as on the page: the pulses come from a driver
  try {
    const p = g.EGO.runner.perform(s, { id: 't:read', kind: 'czytanie', act: { type: 'read', npc: 'adam', to: 'adam' } });
    for (let i = 0; i < 4 * (g.EGO.runner.BEATS + 2); i++) { g.SESSION.beat(s); await new Promise(r => setImmediate(r)); }
    assert.equal(await p, false, 'the step is dropped');
  } finally { g.EGO.runner.drive(false); g.OS.highlight = hl; }
  assert.ok(fails.length >= 1, 'ego.step.failed was reported');
  assert.deepEqual(J(fails[0]), { step: 'read', waiting: 'line.seen' });
  assert.equal(g.EGO.runner.failed(), true);
  assert.equal(g.EGO.runner.busy(), false, 'the runner is free: the rules can offer again');
  assert.equal(g.EGO.runner.status(), null);
});

test('open: a letter id is passed on to the window', async () => {
  const { g, s, cmds } = game();
  await g.EGO.runner.perform(s, { id: 't:openid', act: { type: 'open', app: 'mail', id: 'mail-7' } });
  const o = J(g.OS.record).find(r => r.cmd === 'open');
  assert.equal(o.args[1].id, 'mail-7');
});
