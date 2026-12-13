'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fresh, seed, J } = require('./helpers.cjs');

// The example exchange of docs/wcl.md: Adam, day 34, work:2 home:1 friends:1.
function adamWorld(day = 34) {
  const f = fresh(day);
  const { s, W } = f;
  s.minute = 19 * 60 + 40;
  s.world.domains.adam.work = 2; s.world.domains.adam.home = 1; s.world.domains.adam.friends = 1;
  for (const h of ['boss_elektrobud', 'hr_bielak', 'tomek', 'robert']) W.addBelief(s, { holder: h, subject: 'adam', pred: 'fired.for_cause', c: 70, via: ['it'], day });
  s.events.push({ type: 'topic', id: 'topic:files:it:adam', key: 'files', from: 'it', to: 'adam', day: 3 });
  s.world.mem.adam = 'left the firm, still has his own notes, trusts It';
  s.chats.adam.push({ who: 'npc', at: '19:37', day, pl: 'slyszales cos o mnie?', us: 'heard anything about me?' });
  s.chats.adam.push({ who: 'it', at: '19:38', day, pl: 'no, a co?', us: 'no, why?' });
  return f;
}
const RESPONSE = `SAY adam "dzwonili z elektrobudu ze jednak nie. ktos tam cos powiedzial" mood:down
LIFE adam work:3 why:fired.for_cause
MEM adam "first refusal from Elektrobud; starts asking who talked; still trusts It"`;

test('buildView gives the WCL view of the doc example and WCL.encode accepts it', () => {
  const { s, W, g } = adamWorld();
  const view = W.buildView(s, 'adam', 'reply');
  assert.equal(view.day, 34);
  assert.equal(view.date, '2006-10-05', 'day 0 is 1 September 2006');
  assert.equal(view.weekday, 'thu');
  assert.equal(view.time, '19:40');
  assert.equal(view.lang, 'pl');
  assert.deepEqual(J(view.npc), { id: 'adam', params: [76, 66, 79, 63, 67, 65], mood: 'tense', style: 'casual' });
  assert.deepEqual(J(view.life), { work: 2, money: 0, home: 1, friends: 1, club: 0, institutions: 0, digital: 0, street: 0 });
  assert.deepEqual(J(view.knows), [{ topic: 'files', src: 'it', day: 3 }]);
  const text = g.WCL.encode(view, 'reply');
  assert.match(text, /^@WCL 0\n@D 34 2006-10-05 thu 19:40 lang:pl\n@TASK reply npc:adam\n@NPC adam F76 T66 I79 A63 R67 Af65 mood:tense style:casual\n@LIFE adam work:2 money:0 home:1 friends:1 club:0 institutions:0 digital:0 street:0\n@KNOWS adam files\(src:it,d3\)\n/);
  assert.match(text, /@BEL tomek>adam fired.for_cause c:70 via:it\n/);
  assert.match(text, /@IMG adam>it trust:66 clean_hands:90 usefulness:50 closeness:65\n/);
  assert.match(text, /@MEM adam "left the firm, still has his own notes, trusts It"\n/);
  assert.match(text, /@LAST <adam d34 19:37 "slyszales cos o mnie\?"\n@LAST >it d34 19:38 "no, a co\?"\n$/);
});

test('knowledge boundary: an NPC view holds no belief of a non-neighbour', () => {
  const { s, W, g } = adamWorld();
  seed(W, s, 'adam', 'gossip', ['ewa', 'marta', 'father_stefan', 'kasia'], 70);
  seed(W, s, 'marta', 'stingy', ['ewa', 'jacek'], 70);
  W.registerCapture(s, { id: 'far', kind: 'snip', npc: 'marta', day: 30, messages: [{}], omitted: 1, owners: ['marta', 'it'] });
  W.registerCapture(s, { id: 'near', kind: 'snip', npc: 'adam', day: 30, messages: [{}], omitted: 1 });
  for (const id of g.WORLD.NPCS) {
    const view = W.buildView(s, id, 'reply');
    const ok = new Set([id, ...W.neighbours(id)]);
    assert.ok(view.beliefs.every(b => ok.has(b.holder)), id);
    assert.ok(view.beliefs2.every(b => ok.has(b.holder)), id);
    for (const t of view.threads) assert.ok(t.kn.every(h => ok.has(h)), id + ' thread kn');
    const text = g.WCL.encode(view, 'reply');
    for (const other of g.WORLD.NPCS.concat(g.WORLD.SIDE_IDS)) if (!ok.has(other)) assert.equal(new RegExp('@BEL ' + other + '>').test(text), false, id + ' leaks ' + other);
  }
  const adamView = W.buildView(s, 'adam', 'reply');
  assert.ok(adamView.beliefs.some(b => b.holder === 'tomek') && adamView.beliefs.every(b => b.holder !== 'ewa' && b.holder !== 'father_stefan'));
  assert.equal(adamView.caps.some(c => c.id === 'far'), false);
  assert.equal(adamView.caps.some(c => c.id === 'near'), true);
  // the director sees everything
  const dir = W.buildView(s, null, 'director');
  assert.ok(dir.beliefs.some(b => b.holder === 'ewa'));
  assert.equal(dir.npc, undefined);
  assert.match(g.WCL.encode(dir, 'director'), /^@WCL 0\n@D 34 .*\n@TASK director\n/);
});

test('view details: style, mood, memory limit, last six messages', () => {
  const { s, W } = fresh(20);
  for (const id of ['adam', 'robert', 'piotr', 'tomek', 'jacek']) assert.equal(W.buildView(s, id, 'reply').npc.style, 'casual');
  for (const id of ['marta', 'ania', 'kasia', 'ewa']) assert.equal(W.buildView(s, id, 'reply').npc.style, 'proper');
  s.world.mem.ewa = 'x'.repeat(400);
  assert.equal(W.buildView(s, 'ewa', 'memory').mem.length, 240);
  for (let i = 0; i < 9; i++) s.chats.ewa.push({ who: i % 2 ? 'it' : 'npc', at: '10:0' + i, day: 20, pl: 'p' + i, us: 'e' + i });
  const view = W.buildView(s, 'ewa', 'reply');
  assert.equal(view.last.length, 6);
  assert.deepEqual(J(view.last.map(m => m.text)), ['p3', 'p4', 'p5', 'p6', 'p7', 'p8']);
  assert.equal(view.last[0].who, 'it');
  s.region = 'EN';
  assert.equal(W.buildView(s, 'ewa', 'reply').lang, 'en');
  assert.equal(W.buildView(s, 'ewa', 'reply').last[5].text, 'e8');
  assert.equal(W.deriveMood(s, 'ewa'), 'calm');
  s.world.suspect.ewa = 3; assert.equal(W.deriveMood(s, 'ewa'), 'wary');
  s.world.suspect.ewa = 0; s.world.domains.ewa.club = 3; assert.equal(W.deriveMood(s, 'ewa'), 'down');
});

test('buildCtx lets WCL.validate accept the example exchange, and applyOps executes it', () => {
  const { s, W, g } = adamWorld();
  const ctx = W.buildCtx(s, 'reply', 'adam');
  const res = g.WCL.validate(RESPONSE, ctx);
  assert.deepEqual(J(res.rejected), []);
  assert.deepEqual(J(res.accepted.map(a => a.kind)), ['SAY', 'LIFE', 'MEM']);
  const out = W.applyOps(s, res, { addressed: 'adam' });
  assert.deepEqual(J(out), { applied: [{ op: 'SAY', data: { npc: 'adam', text: 'dzwonili z elektrobudu ze jednak nie. ktos tam cos powiedzial', mood: 'down' } }, { op: 'LIFE', data: { npc: 'adam', domain: 'work', stage: 3, why: 'fired.for_cause' } }, { op: 'MEM', data: { npc: 'adam', text: 'first refusal from Elektrobud; starts asking who talked; still trusts It' } }], dropped: [] });
  assert.equal(s.world.domains.adam.work, 3);
  assert.equal(s.world.mem.adam, 'first refusal from Elektrobud; starts asking who talked; still trusts It');
  const last = s.chats.adam.at(-1);
  assert.equal(last.who, 'npc'); assert.equal(last.text, 'dzwonili z elektrobudu ze jednak nie. ktos tam cos powiedzial');
  assert.equal(s.unread.adam, 1);
  assert.equal(s.world.moods.adam.mood, 'down');
  assert.equal(W.deriveMood(s, 'adam'), 'down');
  assert.equal(W.buildCtx(s, 'reply', 'adam').used['LIFE:adam'], 1);
});

test('without the belief around the former employer the validator drops LIFE; a stale ctx is caught by the engine', () => {
  const { s, W, g } = adamWorld();
  s.world.beliefs = [];
  const res = g.WCL.validate(RESPONSE, W.buildCtx(s, 'reply', 'adam'));
  assert.deepEqual(J(res.accepted.map(a => a.kind)), ['SAY', 'MEM']);
  assert.equal(res.rejected[0].reason, 'no_supporting_belief');

  const t = adamWorld();
  const ok = t.g.WCL.validate(RESPONSE, t.W.buildCtx(t.s, 'reply', 'adam'));
  // the world moves on between validate and apply: the beliefs fade
  t.s.world.beliefs = t.s.world.beliefs.filter(b => b.holder === 'robert');
  const out = t.W.applyOps(t.s, ok, { addressed: 'adam' });
  assert.deepEqual(J(out.applied.map(a => a.op)), ['SAY', 'MEM']);
  assert.deepEqual(J(out.dropped), [{ op: 'LIFE', reason: 'engine_threshold' }], 'one holder left is below the engine threshold');
  assert.equal(t.s.world.domains.adam.work, 2);
});

test('the engine is stricter than the validator on thresholds and circles', () => {
  const { s, W, g } = adamWorld();
  s.world.beliefs = [];
  // one holder at 70: valid for WCL (>= 30), not enough for the engine (stage 3 needs 3 holders at 55)
  W.addBelief(s, { holder: 'hr_bielak', subject: 'adam', pred: 'fired.for_cause', c: 70, via: [], day: 34 });
  const res = g.WCL.validate('LIFE adam work:3 why:fired.for_cause', W.buildCtx(s, 'reply', 'adam'));
  assert.equal(res.accepted.length, 1);
  const out = W.applyOps(s, res);
  assert.deepEqual(J(out.dropped), [{ op: 'LIFE', reason: 'engine_threshold' }]);
});

test('applyOps drops stale or invalid ops one by one and never throws', () => {
  const { s, W, g } = adamWorld();
  W.registerCapture(s, { id: 'c1', kind: 'snip', npc: 'adam', day: 30, messages: [{}], omitted: 0 });
  seed(W, s, 'adam', 'gossip', ['piotr'], 80);
  const ops = [
    { kind: 'SAY', data: { npc: 'marta', text: 'hej', mood: null } },                         // wrong addressee
    { kind: 'SAY', data: { npc: 'adam', text: 'jestem gejem', mood: null } },                  // excluded content
    { kind: 'SAY', data: { npc: 'adam', text: 'x'.repeat(221), mood: null } },                 // too long
    { kind: 'SAY', data: { npc: 'adam', text: 'ok', mood: 'ecstatic' } },                      // unknown mood
    { kind: 'SPREAD', data: { subject: 'adam', predicate: 'gossip', from: 'piotr', to: 'ewa' } },   // not adjacent
    { kind: 'SPREAD', data: { subject: 'adam', predicate: 'gossip', from: 'tomek', to: 'robert' } }, // tomek lacks it
    { kind: 'LIFE', data: { npc: 'adam', domain: 'work', stage: 4, why: 'fired.for_cause' } },    // skip
    { kind: 'SUSPECT', data: { npc: 'ania', delta: 2 } },                                      // Awareness 66: ok
    { kind: 'SUSPECT', data: { npc: 'ania', delta: 1 } },                                      // second one today
    { kind: 'SUSPECT', data: { npc: 'piotr', delta: 1 } },                                     // Awareness 61: ok
    { kind: 'SUSPECT', data: { npc: 'kasia', delta: 5 } },                                     // range
    { kind: 'IMG', data: { npc: 'adam', dim: 'trust', delta: 9 } },
    { kind: 'IMG', data: { npc: 'adam', dim: 'trust', delta: 9 } },                            // only 1 of the day's 10 is left: clamped
    { kind: 'IMG', data: { npc: 'adam', dim: 'trust', delta: 3 } },                            // budget spent
    { kind: 'IMG', data: { npc: 'adam', dim: 'charm', delta: 1 } },
    { kind: 'EXPOSE', data: { npc: 'adam', cap: 'c1', original: 'adam' } },                    // not manipulated
    { kind: 'EXPOSE', data: { npc: 'adam', cap: 'nope', original: 'adam' } },
    { kind: 'CLAIM', data: { from: 'it', to: 'tomek', subject: 'adam', predicate: 'thief', ev: 'zzz', frame: null } },
    { kind: 'POST', data: { channel: 'forum', title: 'Watek', body: 'Ludzie pytaja', subject: 'adam', predicate: 'thief' } },   // no open thread
    { kind: 'WHATEVER', data: {} },
    null,
    { kind: 'NONE', data: {} }
  ];
  const out = W.applyOps(s, { accepted: ops }, { addressed: 'adam' });
  assert.deepEqual(J(out.dropped.map(d => d.op + ':' + d.reason)), [
    'SAY:wrong_addressee', 'SAY:excluded_content', 'SAY:too_long', 'SAY:bad_attr', 'SPREAD:not_adjacent', 'SPREAD:holder_lacks_belief',
    'LIFE:stage_skip', 'SUSPECT:daily_limit', 'SUSPECT:delta_range', 'IMG:daily_limit', 'IMG:bad_attr',
    'EXPOSE:capture_not_manipulated', 'EXPOSE:no_such_capture', 'CLAIM:no_such_capture', 'POST:no_open_thread', 'WHATEVER:unknown_op', 'null:unknown_op']);
  assert.deepEqual(J(out.applied.map(a => a.op)), ['SUSPECT', 'SUSPECT', 'IMG', 'IMG', 'NONE']);
  assert.equal(s.world.suspect.ania, 2);
  assert.equal(s.world.suspect.piotr, 1);
  assert.equal(s.world.img.adam.trust, 76);
});

test('claims, posts, mail and exposure through applyOps', () => {
  const { s, W, g } = adamWorld();
  s.world.strike = { day: 0, minute: 0, why: 'earlier' };   // the first exposure is only a strike; this test is about the one that counts
  W.registerCapture(s, { id: 'c1', kind: 'snip', npc: 'adam', day: 30, messages: [{}], omitted: 3 });
  const ops = [
    { kind: 'CLAIM', data: { from: 'it', to: 'tomek', subject: 'adam', predicate: 'thief', ev: 'c1', frame: null } },
    { kind: 'POST', data: { channel: 'forum', title: 'Pytanie', body: 'Ludzie pytaja o sprawe', subject: 'adam', predicate: 'fired.for_cause' } },
    { kind: 'POST', data: { channel: 'paper', title: 'Notatka', body: 'Podobno cos sie wydarzylo', subject: 'adam', predicate: 'fired.for_cause' } },
    { kind: 'POST', data: { channel: 'forum', title: 'Trzeci', body: 'Za duzo', subject: 'adam', predicate: 'fired.for_cause' } },
    { kind: 'MAIL', data: { sender: 'street', subject: 'Uwaga', body: 'Ludzie gadaja' } },
    { kind: 'MAIL', data: { sender: 'org', subject: 'Pismo', body: 'W sprawie referencji' } },
    { kind: 'MAIL', data: { sender: 'hr_bielak', subject: 'Trzecie', body: 'Za duzo' } },
    { kind: 'EXPOSE', data: { npc: 'adam', cap: 'c1', original: 'adam' } },
    { kind: 'MEM', data: { npc: 'adam', text: 'y'.repeat(241) } }
  ];
  const out = W.applyOps(s, ops, { org: 'firm' });
  assert.deepEqual(J(out.applied.map(a => a.op)), ['CLAIM', 'POST', 'POST', 'MAIL', 'MAIL', 'EXPOSE']);
  assert.deepEqual(J(out.dropped.map(d => d.op + ':' + d.reason)), ['POST:daily_limit', 'MAIL:daily_limit', 'MEM:too_long']);
  assert.equal(W.holds(s, 'tomek', 'adam', 'thief').ev, 'c1');
  assert.deepEqual(J(s.street.map(p => [p.kind, p.t[0], p.re])), [['forum', 'Pytanie', 'adam:fired.for_cause'], ['paper', 'Notatka', 'adam:fired.for_cause']]);
  assert.equal(s.mail[0].fromId, 'firm');
  assert.equal(s.mail[1].fromId, null);
  assert.deepEqual(J(s.mail[1].fromB), ['Anonim', 'Anonymous']);
  assert.equal(s.mail[0].folder, 'inbox');
  assert.equal(s.world.suspect.adam, 2);
  assert.equal(s.world.log.filter(e => e.type === 'exposed').length, 1);
});

test('names: declined Polish forms and places are allowed, strangers are not', () => {
  const { s, W, g } = adamWorld();
  const ctx = W.buildCtx(s, 'reply', 'adam');
  for (const name of ['Marka', 'Markowi', 'Tomkiem', 'Wierzbin', 'Elektrobud', 'Henryk']) assert.ok(ctx.names.includes(name), name);
  assert.equal(g.WCL.validate('SAY adam "pytali o Marka i Tomka w Wierzbinie"', ctx).accepted.length, 1);
  assert.equal(g.WCL.validate('SAY adam "pytal Zenon o ciebie"', ctx).rejected[0].reason, 'unknown_name');
  assert.deepEqual(J(ctx.side), ['neighbour_halina', 'boss_elektrobud', 'priest_henryk', 'shop_irena', 'constable_nowak', 'editor_wojcik', 'mother_teresa', 'father_stefan', 'hr_bielak', 'nick_bartek_w']);
  assert.ok(ctx.ids.includes('it'));
  assert.deepEqual(J(ctx.domains), g.WCL.DOMAIN_FINAL ? J(g.WCL.DOMAIN_FINAL) : {});
});

test('the ctx carries the limits already used today', () => {
  const { s, W, g } = adamWorld();
  W.applyOps(s, [{ kind: 'SUSPECT', data: { npc: 'ania', delta: 1 } }, { kind: 'IMG', data: { npc: 'ania', dim: 'trust', delta: 4 } }, { kind: 'MAIL', data: { sender: 'street', subject: 'a', body: 'b' } }]);
  const ctx = W.buildCtx(s, 'director', null);
  assert.deepEqual(J(ctx.used), { 'SUSPECT:ania': 1, 'IMG:ania:trust': 4, MAIL: 1 });
  const res = g.WCL.validate('SUSPECT ania it 1\nIMG ania>it trust 7', ctx);
  assert.deepEqual(J(res.rejected.map(r => r.reason)), ['daily_limit', 'daily_limit']);
  s.day = 35;
  assert.deepEqual(J(W.buildCtx(s, 'director', null).used), {});
});
