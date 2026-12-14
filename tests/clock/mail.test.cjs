'use strict';
// Replies to It's mail are scheduled in game time (CLOCK.answerMail), and the day transition uses the model's director only when it is on.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox, storageStub } = require('../helpers/game.cjs');

const expose = `
  ({get state(){return state}, CLOCK, PRESENCE, WORLD, PIPE, LLMHOOK, MAX_DAY, ORGS, OS, save, submitMail})
`;
const loader = load({ suffix: expose });
function play(seed = 'mail-test', storage = null) {
  const g = loader.run(sandbox(storage ? { localStorage: storage } : {}));
  g.state.started = true;
  g.WORLD.ensure(g.state).seed = seed;
  g.CLOCK.start(g.state);
  return g;
}
const abs = e => e.day * 1440 + e.minute;
const mailEvents = g => g.state.queue.filter(e => e.kind === 'mail');
const person = g => Object.keys(g.state.contacts)[0];

test('a mail to a person schedules a reply 30-180 game minutes later, not a real-time timer', async () => {
  const g = play(), id = person(g), t0 = g.state.day * 1440 + g.state.minute;
  const before = g.state.mail.length;
  g.LLMHOOK.reply = null;
  const ev = await g.CLOCK.answerMail(g.state, { to: id, subject: 'Pytanie', body: 'Czy jest Pan w domu?' });
  assert.ok(ev, 'an event was scheduled');
  assert.equal(g.state.mail.length, before, 'nothing is delivered at once');
  assert.equal(ev.kind, 'mail');
  assert.equal(ev.from, id);
  assert.equal(ev.subject_pl, 'Re: Pytanie');
  assert.equal(ev.subject_en, 'Re: Pytanie');
  assert.ok(ev.pl && ev.en, 'both languages');
  const dt = abs(ev) - t0;
  assert.ok(dt >= 30, 'at least 30 game minutes later (got ' + dt + ')');
  g.CLOCK.wait(g.state, 600);
  while (g.state.queue.some(e => e.id === ev.id) && !g.state.over && g.state.day < 3) g.CLOCK.sleep(g.state);
  assert.ok(g.state.mail.some(m => m.fromId === id && m.subjectPL === 'Re: Pytanie'), 'the reply is delivered by the clock');
});

test('the model is asked with channel mail; a failing or empty model falls back to the scripted line', async () => {
  const g = play(), id = person(g), calls = [];
  g.CLOCK.modelOn = () => true;
  g.LLMHOOK.reply = async (st, npc, text, opts) => { calls.push(opts); return { ops: [{ kind: 'SAY', data: { npc, text: 'Zobaczymy się jutro.' } }] }; };
  const a = await g.CLOCK.answerMail(g.state, { to: id, subject: 'A', body: 'b' });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].channel, 'mail');
  assert.equal(a.pl, 'Zobaczymy się jutro.');
  g.LLMHOOK.reply = async () => { throw new Error('down'); };
  const b = await g.CLOCK.answerMail(g.state, { to: id, subject: 'B', body: 'b' });
  assert.ok(b && b.pl && b.en, 'the scripted line is used');
  g.CLOCK.modelOn = () => false;
  g.LLMHOOK.reply = async () => { throw new Error('must not be called'); };
  const c = await g.CLOCK.answerMail(g.state, { to: id, subject: 'C', body: 'b' });
  assert.ok(c && c.pl, 'model off: the scripted line');
});

test('an institution answers on the next working day between 9:00 and 15:00', async () => {
  const g = play(), org = Object.keys(g.ORGS)[0];
  for (let day = 0; day < 7; day++) {
    g.state.day = day; g.state.minute = 1000;
    const t = g.CLOCK.orgReplyAt(g.state, org);
    const d = Math.floor(t / 1440), m = t % 1440, wd = (5 + d) % 7;
    assert.ok(d > day, 'a later day');
    assert.ok(wd >= 1 && wd <= 5, 'Monday to Friday (day ' + d + ')');
    assert.ok(m >= 540 && m <= 900, 'between 9:00 and 15:00 (got ' + m + ')');
  }
  g.state.day = 0; g.state.minute = 1000;
  const ev = await g.CLOCK.answerMail(g.state, { to: org, subject: 'Podanie', body: 'x' });
  assert.equal(ev.from, org);
  assert.equal(ev.subject_en, 'Re: Podanie');
  g.CLOCK.sleep(g.state);
  while (g.state.day < 4 && !g.state.mail.some(m => m.fromId === org)) g.CLOCK.sleep(g.state);
  const m = g.state.mail.find(x => x.fromId === org && x.subjectPL === 'Re: Podanie');
  assert.ok(m, 'delivered at wake');
  assert.match(m.date, /^(09|1[0-4]|15):\d\d$/);
});

test('the same seed gives the same reply times; another seed another', async () => {
  const run = async seed => {
    const g = play(seed), id = person(g), out = [];
    for (let i = 0; i < 4; i++) { g.state.minute = 900 + i * 50; out.push(abs(await g.CLOCK.answerMail(g.state, { to: id, subject: 'S' + i, body: 'b' }))); }
    return out;
  };
  assert.deepEqual(await run('s1'), await run('s1'));
  assert.notDeepEqual(await run('s1'), await run('s2'));
});

test('sleepDay uses the async director when the model is on and the sync rules path otherwise', async () => {
  const g = play();
  let asyncCalls = 0, syncCalls = 0;
  const realAsync = g.PIPE.dayAsync, realSync = g.PIPE.applyDay;
  g.PIPE.dayAsync = async st => { asyncCalls++; return realAsync(st); };
  g.PIPE.applyDay = st => { syncCalls++; return realSync(st); };
  g.CLOCK.modelOn = () => false;
  const r = g.CLOCK.sleepDay(g.state);
  assert.ok(Array.isArray(r), 'sync path returns at once');
  assert.deepEqual([asyncCalls, syncCalls, g.state.day], [0, 1, 1]);
  g.CLOCK.modelOn = () => true;
  const p = g.CLOCK.sleepDay(g.state);
  assert.ok(p && typeof p.then === 'function');
  await p;
  assert.deepEqual([asyncCalls, g.state.day], [1, 2]);
  g.PIPE.dayAsync = async () => { throw new Error('model down'); };
  await g.CLOCK.sleepDay(g.state);
  assert.equal(g.state.day, 3, 'a failing director never blocks the day');
});

test('a model letter reports its verdict through the hook: the SAY used, or nothing said', async () => {
  const g = play(), id = person(g), got = [];
  g.CLOCK.modelOn = () => true;
  g.LLMHOOK.done = (callId, res) => got.push([callId, res]);
  g.LLMHOOK.reply = async () => ({ callId: 'm1', ops: [{ kind: 'SAY', data: { npc: id, text: 'Tak.' } }] });
  await g.CLOCK.answerMail(g.state, { to: id, subject: 'A', body: 'b' });
  g.LLMHOOK.reply = async () => ({ callId: 'm2', ops: [] });
  await g.CLOCK.answerMail(g.state, { to: id, subject: 'B', body: 'b' });
  assert.deepEqual(got.map(x => [x[0], x[1].via, x[1].applied.length, x[1].dropped.length]), [['m1', 'mail', 1, 0], ['m2', 'mail', 0, 1]]);
});

test('a reserved model letter is saved with its due date and late wording cannot rewrite it after sleep', async () => {
  const gate = (() => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; })();
  let raw = null;
  const g = play('mail-reserve', storageStub(null, { setItem: (_key, value) => { raw = value; } }));
  const id = person(g);
  g.CLOCK.modelOn = () => true;
  g.LLMHOOK.reply = async () => gate.promise;
  const pending = g.CLOCK.answerMail(g.state, { to: id, subject: 'Czekam', body: 'Napisz, proszę.' });
  const event = g.state.queue.find(e => e.kind === 'mail' && e.subject_pl === 'Re: Czekam');
  assert.ok(event, 'the event is reserved before the model hook resolves');
  const due = abs(event);
  const fallback = event.pl;
  g.save();
  const persisted = JSON.parse(raw);
  assert.ok(persisted.queue.some(e => e.id === event.id), 'the reservation is included in the save');
  assert.equal(abs(persisted.queue.find(e => e.id === event.id)), due);

  g.CLOCK.sleep(g.state);
  const delivered = g.state.mail.find(m => m.fromId === id && m.subjectPL === 'Re: Czekam');
  assert.ok(delivered, 'sleep settles and delivers the reserved letter');
  gate.resolve({ ops: [{ kind: 'SAY', data: { npc: id, text: 'Widziałem.' } }] });
  await pending;
  assert.equal(event.pl, fallback);
  assert.equal(delivered.pl, fallback);
  assert.equal(g.state.queue.some(e => e.id === event.id), false);
});

test('the mail composer reserves the reply before delayed classification and persists that due time', async () => {
  let classifyResolve, replyResolve, raw = null;
  const classify = new Promise(r => { classifyResolve = r; });
  const reply = new Promise(r => { replyResolve = r; });
  const g = play('mail-compose-reserve', storageStub(null, { setItem: (_key, value) => { raw = value; } }));
  const id = person(g);
  g.OS.open('mail');
  g.CLOCK.modelOn = () => true;
  g.LLMHOOK.classify = async () => classify;
  g.LLMHOOK.reply = async () => reply;
  const sent = g.submitMail({ to: id, subject: 'Termin', body: 'Czy zdążysz?', attachment: '' });
  const event = g.state.queue.find(e => e.kind === 'mail' && e.subject_pl === 'Re: Termin');
  assert.ok(event, 'submitMail reserves the reply synchronously before classify resolves');
  const due = abs(event);
  g.save();
  assert.equal(abs(JSON.parse(raw).queue.find(e => e.id === event.id)), due);
  classifyResolve({ ops: [] });
  await sent;
  replyResolve({ ops: [{ kind: 'SAY', data: { npc: id, text: 'Zdążę.' } }] });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(abs(event), due);
  assert.equal(event.pl, 'Zdążę.');
});
