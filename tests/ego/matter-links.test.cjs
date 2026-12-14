'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { sandbox } = require('../helpers/game.cjs');
const loader = require('../helpers/load-game.cjs').load({ suffix: '({ get state(){return state}, EGO, WORLD, CLOCK, SETTINGS })' });

let n = 0;
function game({ day = 2, minute = 16 * 60 } = {}) {
  const g = loader.run(sandbox()), s = g.state;
  s.started = true; s.region = 'PL'; g.WORLD.ensure(s).seed = 'matter-links'; g.CLOCK.start(s);
  s.day = day; s.minute = minute;
  for (const id of Object.keys(s.chats)) s.chats[id].length = 0;
  s.mail.length = 0;
  return { g, s };
}
function question(s, who = 'marta', o = {}) {
  const m = { who: 'npc', id: 'q' + (++n), day: s.day, min: s.minute, at: '16:00', source: 'reply.model', seenAt: { day: s.day, minute: s.minute }, pl: 'Co zrobisz?', us: 'What will you do?', ...o };
  s.chats[who].push(m); return m;
}
function answer(s, who, m, { source, matterId, includeMatterId = true, day = s.day, min = s.minute + 1 } = {}) {
  const out = { who: 'it', id: 'o' + (++n), day, min, at: '16:01', text: 'Zajmę się tym.', source, seenAt: { day, minute: min } };
  if (includeMatterId) out.matterId = matterId === undefined ? 'm:' + who + ':' + m.id : matterId;
  if (source === undefined) delete out.source;
  s.chats[who].push(out); return out;
}
const matters = (g, s) => g.EGO.matters.list(s);
const find = (g, s, id) => matters(g, s).find(x => x.id === id);

test('Later and manual filing silence the corresponding Read and Answer until resumed', () => {
  const { g, s } = game();
  const q = question(s, 'ania', {source:'week', seenAt:null}), id = 'm:ania:'+q.id;
  const offered = () => g.EGO.rules.reads(s).some(h => h.who==='ania');
  assert.ok(offered());
  assert.ok(g.EGO.matters.defer(s,id));
  assert.ok(!offered());
  assert.ok(g.EGO.matters.resume(s,id));
  assert.ok(offered());
  assert.ok(g.EGO.matters.file(s,id));
  assert.ok(!offered());
  q.seenAt = {day:s.day,minute:s.minute};
  assert.equal(g.EGO.F.asked(s,'ania'),null);
  assert.ok(g.EGO.matters.file(s,id,false));
  assert.equal(g.EGO.F.asked(s,'ania').m,q);
  assert.ok(g.EGO.matters.defer(s,id));
  assert.equal(g.EGO.F.asked(s,'ania'),null);
  const q2 = question(s,'ania',{source:'week'});
  assert.equal(g.EGO.F.asked(s,'ania').m,q2);
});

test('outgoing link and actor settle only the exact question, independent of hint-history eviction', () => {
  const { g, s } = game();
  const a = question(s), b = question(s, 'marta', { min: s.minute + 2, at: '16:02', pl: 'A to?', us: 'And that?' });
  const sent = answer(s, 'marta', a, { source: 'ego', min: s.minute + 3 });
  assert.equal(sent.matterId, 'm:marta:' + a.id);
  assert.equal(sent.source, 'ego');
  assert.equal(find(g, s, 'm:marta:' + a.id)?.state, 'done_for_you');
  assert.equal(find(g, s, 'm:marta:' + b.id)?.state, 'open');
  s.hints = { ...(s.hints || {}), log: Array.from({ length: 200 }, (_, i) => ({ id: 'evicted-' + i })) };
  s.hints.log.shift(); s.hints.log.push({ id: 'newest-history-entry' });
  assert.equal(s.hints.log.length, 200);
  assert.equal(find(g, s, 'm:marta:' + a.id)?.state, 'done_for_you', 'outgoing attribution survives hint-log eviction');
});

test('explicit null does not use legacy contact fallback; missing link retains neutral legacy resolution', () => {
  const { g, s } = game();
  const q = question(s);
  answer(s, 'marta', q, { source: 'ego', matterId: null });
  assert.equal(find(g, s, 'm:marta:' + q.id)?.state, 'open', 'null means explicitly unlinked');

  const { g: oldG, s: oldS } = game();
  const first = question(oldS), second = question(oldS, 'marta', { min: oldS.minute + 2, at: '16:02' });
  answer(oldS, 'marta', first, { includeMatterId: false, source: undefined });
  assert.equal(find(oldG, oldS, 'm:marta:' + first.id)?.state, 'done');
  assert.equal(find(oldG, oldS, 'm:marta:' + second.id)?.state, 'done', 'legacy same-contact resolution is retained');
  assert.notEqual(find(oldG, oldS, 'm:marta:' + first.id)?.state, 'done_for_you', 'legacy ambiguity stays neutral');
});

test('a late linked answer resolves the question but keeps its deadline fact', () => {
  const { g, s } = game({ day: 3, minute: 20 * 60 });
  const q = question(s, 'piotr', { until: (s.day * 1440) + s.minute + 1 });
  s.minute += 2;
  answer(s, 'piotr', q, { source: 'player', min: s.minute });
  const row = find(g, s, 'm:piotr:' + q.id);
  assert.equal(row?.state, 'done'); assert.equal(row?.late, true); assert.equal(row?.until, q.until);
});

test('mail links settle only their own letter', () => {
  const { g, s } = game();
  const mail = id => ({ id, fromId: 'kasia', folder: 'inbox', day: s.day, min: s.minute, read: true, subjectPL: 'Czy wpłacisz?', subjectUS: 'Will you pay?', pl: 'Daj znać.', us: 'Let me know.' });
  const a = mail('mail-a'), b = mail('mail-b'); s.mail.push(a, b);
  s.mail.push({ id: 'sent-a', folder: 'sent', toId: 'kasia', day: s.day, min: s.minute + 1, matterId: 'm:mail:mail-a', source: 'player' });
  assert.equal(find(g, s, 'm:mail:mail-a')?.state, 'done');
  assert.equal(find(g, s, 'm:mail:mail-b')?.state, 'open');
  assert.equal(find(g, s, 'm:mail:mail-a')?.late, undefined);
});

test('deferral remains visible but is excluded from active count', () => {
  const { g, s } = game({ day: 1, minute: 16 * 60 });
  const q = question(s, 'marta', { until: (s.day + 1) * 1440 + 1500 }); s.hints = { guide: { on: true } }; g.SETTINGS.set('hintsMode', 'on', s);
  const id = 'm:marta:' + q.id;
  assert.equal(g.EGO.matters.urgent(s)?.id, id, 'the selected open matter is urgent');
  assert.equal(g.EGO.matters.defer(s, id), true);
  const later = find(g, s, id);
  assert.equal(later?.deferred, true);
  assert.equal(g.EGO.matters.openCount(s), 0);
  assert.equal(later?.state, 'open');

});

test('42 unread questions group by earliest due before applying the item limit', () => {
  const { g: bulkG, s: bulkS } = game();
  for (let i = 0; i < 42; i++) question(bulkS, 'piotr', { id: 'u' + i, seenAt: null, min: bulkS.minute + i, at: '16:00', until: bulkS.day * 1440 + bulkS.minute + i + 500 });
  question(bulkS, 'robert', { seenAt: null, id: 'other' });
  const rows = matters(bulkG, bulkS);
  const p = rows.find(x => x.who === 'piotr');
  assert.equal(p?.id, 'm:piotr:u0'); assert.equal(p?.more, 41);
  assert.ok(rows.some(x => x.who === 'robert'), 'a group beyond the raw item limit remains visible');
  assert.equal(bulkG.EGO.matters.openCount(bulkS), 2);
});

test('defer and resume any active item; targets include deferred grouped chat rows and omit mail', () => {
  const { g, s } = game();
  const a = question(s, 'marta', { seenAt: null, id: 'group-a', until: s.day * 1440 + s.minute + 5 });
  const b = question(s, 'marta', { seenAt: null, id: 'group-b', min: s.minute + 1, until: s.day * 1440 + s.minute + 20 });
  s.mail.push({ id: 'mail-target', fromId: 'marta', folder: 'inbox', subjectPL: 'Czy?', subjectUS: 'Question?', day: s.day, min: s.minute, read: true });
  const id = 'm:marta:' + a.id;
  assert.equal(g.EGO.matters.defer(s, id), true);
  assert.equal(g.EGO.matters.list(s).find(x => x.id === id)?.deferred, true);
  assert.equal(g.EGO.matters.resume(s, id), true);
  assert.equal(g.EGO.matters.resume(s, id), false);
  const targets = g.EGO.matters.targets(s, 'marta');
  assert.ok(targets.some(x => x.id === 'm:marta:' + b.id));
  assert.ok(targets.every(x => x.kind !== 'mail' && !('act' in x)));
  assert.deepEqual(Object.keys(targets[0]).sort(), ['deferred', 'en', 'id', 'kind', 'pl', 'state', 'until', 'who']);
});

test('all and find expose grouped children; filing is reversible for chat and mail only', () => {
  const { g, s } = game();
  const a = question(s, 'marta', { seenAt: null, id: 'file-a' });
  const b = question(s, 'marta', { seenAt: null, id: 'file-b', min: s.minute + 1 });
  const grouped = g.EGO.matters.list(s).find(x => x.who === 'marta');
  assert.equal(grouped.children.length, 2);
  assert.ok(g.EGO.matters.all(s).some(x => x.id === 'm:marta:' + b.id));
  assert.equal(g.EGO.matters.find(s, 'm:marta:' + b.id)?.id, 'm:marta:' + b.id);
  assert.equal(g.EGO.matters.file(s, grouped.id), true);
  assert.equal(g.EGO.matters.find(s, grouped.id)?.state, 'done');
  assert.equal(g.EGO.matters.find(s, grouped.id)?.filed, true);
  assert.equal(g.EGO.matters.file(s, grouped.id, false), true);
  assert.equal(g.EGO.matters.find(s, grouped.id)?.state, 'unread');
  const mailId = 'file-me';
  s.mail.push({ id: mailId, fromId: 'marta', folder: 'inbox', day: s.day, min: s.minute, read: true, subjectPL: 'Czy?', subjectUS: 'Question?' });
  const mailKey = 'm:mail:' + mailId;
  assert.equal(g.EGO.matters.file(s, mailKey), true);
  assert.equal(g.EGO.matters.find(s, mailKey)?.filed, true);
  assert.equal(g.EGO.matters.file(s, mailKey, false), true);
  assert.equal(g.EGO.matters.find(s, mailKey)?.state, 'open');
  assert.equal(g.EGO.matters.file(s, 'm:pledge:not-real'), false);
});

test('ended today suppresses urgency and auto answer, and becomes eligible next day', () => {
  const { g, s } = game();
  const q = question(s, 'marta', { until: (s.day + 1) * 1440 + 1500 });
  s.hints = { guide: { on: true } }; g.SETTINGS.set('hintsMode', 'on', s);
  g.WORLD.ensure(s).ended = { marta: s.day };
  const row = g.EGO.matters.all(s).find(x => x.id === 'm:marta:' + q.id);
  assert.equal(row.ended, true);
  assert.equal(row.act.type, 'open');
  assert.equal(g.EGO.matters.urgent(s), null);
  s.day++;
  const next = g.EGO.matters.all(s).find(x => x.id === 'm:marta:' + q.id);
  assert.equal(next.ended, false);
  assert.equal(g.EGO.matters.urgent(s)?.id, 'm:marta:' + q.id);
});
