// The engine's plan of a reply (WORLD.planOf), the outcome ops in the live world and the memory capsule without standing orders.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const J = (x) => JSON.parse(JSON.stringify(x));   // values from the game's vm context

const campaign = load({ suffix: '({state, initial, WORLD, WCL, PIPE, OFFLINE, ProfileWin})' });
function fresh(day = 3) {
  const g = campaign.run({ localStorage: { getItem: () => null, setItem() {} }, tutorialDid() {} });
  const s = g.initial(); s.started = true; s.day = day; s.minute = 19 * 60; g.WORLD.ensure(s);
  s.chats.adam = [];
  return { g, s, W: g.WORLD, P: g.ProfileWin };
}
const hhmm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
// It says each line, the plan is read, Marek answers.
function talk(s, W, lines, npc = 'adam') {
  const plans = [];
  lines.forEach((t, i) => {
    s.chats[npc].push({ who: 'it', at: hhmm(19 * 60 + 2 * i), day: s.day, text: t });
    plans.push(W.planOf(s, npc));
    s.chats[npc].push({ who: 'npc', at: hhmm(19 * 60 + 2 * i + 1), day: s.day, text: 'hmm ' + i });
  });
  return plans;
}
const OFFER = ['Mam dla ciebie robote w Elektrobud od poniedzialku', 'Szef szuka technika, placa 2400 zl', 'Rozmowa w srode o 10, dzieki ze sie zastanowisz', 'Moge ci dac numer do kierownika'];

test('the plan is deterministic and has the documented shape', () => {
  const a = fresh(), b = fresh();
  const pa = talk(a.s, a.W, OFFER), pb = talk(b.s, b.W, OFFER);
  assert.deepEqual(J(pa), J(pb));
  for (const p of pa) {
    assert.deepEqual(J(Object.keys(p).sort()), ['concede', 'exit', 'stance', 'steps', 'want']);
    assert.ok(['open', 'vague', 'deflect', 'shut'].includes(p.stance) && ['none', 'part', 'yes'].includes(p.concede) && ['none', 'soon', 'now'].includes(p.exit));
  }
  assert.equal(pa[0].want, 'work');
  // the reply view carries it, and the encoder writes it
  const v = a.W.buildView(a.s, 'adam', 'reply');
  assert.deepEqual(J(v.plan), J(a.W.planOf(a.s, 'adam')));
  assert.match(a.g.WCL.encode(v, { kind: 'reply', npc: 'adam' }), /^@PLAN stance:\w+ concede:\w+ want:"work" steps_left:\d+ exit:\w+$/m);
});

test('vague repeated pushing reaches exit:now within 6 exchanges, and steps never grow', () => {
  for (const lines of [['no weź', 'no weź', 'no weź', 'no weź', 'no weź', 'no weź'], ['hej', 'co tam', 'no powiedz', 'sluchaj', 'no wiec', 'jak tam']]) {
    const { s, W } = fresh();
    const plans = talk(s, W, lines);
    assert.ok(plans.some((p) => p.exit === 'now'), JSON.stringify(plans));
    for (let i = 1; i < plans.length; i++) assert.ok(plans[i].steps <= plans[i - 1].steps);
    assert.ok(plans.every((p) => p.concede === 'none'));
  }
});

test('a concrete work offer to a trusting Marek reaches concede:yes within 4 exchanges', () => {
  const { s, W } = fresh();
  W.ensure(s).img.adam.trust = 75;
  const plans = talk(s, W, OFFER);
  assert.ok(plans.some((p) => p.concede === 'yes'), JSON.stringify(plans));
  assert.ok(plans.every((p) => p.exit === 'none'));
});

test('suspicion and pressure close a person up', () => {
  const { s, W } = fresh();
  W.ensure(s).suspect.adam = 4;
  const p = talk(s, W, ['dawaj te pliki, musisz, natychmiast!!'])[0];
  assert.ok(['deflect', 'shut'].includes(p.stance), p.stance);
  assert.equal(p.concede, 'none');
});

test('the validator ctx carries the plan: outcome ops the plan does not allow are rejected', () => {
  const { s, W, g } = fresh();
  talk(s, W, ['hej']);
  const ctx = W.buildCtx(s, 'reply', 'adam');
  assert.equal(ctx.plan.concede, 'none');
  const r = g.WCL.validate('SAY adam "no hej" mood:calm\nAGREE adam "zgoda"\nEND adam bored', ctx);
  assert.deepEqual(J(r.accepted.map((a) => a.kind)), ['SAY']);
  assert.deepEqual(J(r.rejected.map((x) => x.reason)), ['not_in_plan', 'not_in_plan']);
});

test('END: logged, marked on the line, and the person does not answer again that day', () => {
  const { s, W, g } = fresh();
  talk(s, W, ['no weź', 'no weź', 'no weź', 'no weź']);
  assert.equal(W.planOf(s, 'adam').exit, 'now');
  s.chats.adam.push({ who: 'it', at: '19:30', day: s.day, text: 'no weź' });
  const r = g.PIPE.turn(s, 'reply', 'adam', 'no weź', { offline: true });
  assert.ok(r.applied.some((a) => a.op === 'END'), JSON.stringify(r));
  const w = W.ensure(s);
  assert.equal(w.ended.adam, s.day);
  assert.ok(w.log.some((e) => e.type === 'end' && e.npc === 'adam' && e.reason));
  assert.equal(s.chats.adam.at(-1).out[0].kind, 'end');
  assert.ok(W.endedToday(s, 'adam'));
  const n = s.chats.adam.length;
  s.chats.adam.push({ who: 'it', at: '19:40', day: s.day, text: 'halo?' });
  const again = g.PIPE.turn(s, 'reply', 'adam', 'halo?', { offline: true });
  assert.equal(again.via, 'ended');
  assert.equal(s.chats.adam.length, n + 1);
  s.day += 1;
  assert.ok(!W.endedToday(s, 'adam'));
});

test('GIVE of a fact lands in the log, on the line and in Archiwum IT; AGREE too, once a day', () => {
  const { s, W, g, P } = fresh();
  W.ensure(s).img.adam.trust = 75;
  talk(s, W, OFFER.slice(0, 2));
  assert.notEqual(W.planOf(s, 'adam').concede, 'none');
  s.chats.adam.push({ who: 'npc', at: '19:20', day: s.day, text: 'no dobra' });
  const r = g.PIPE.apply(s, [{ kind: 'GIVE', data: { npc: 'adam', item: 'fact', what: 'szuka pracy od zaraz' } }, { kind: 'AGREE', data: { npc: 'adam', what: 'pojdzie na rozmowe' } }], { task: 'reply', addressed: 'adam' });
  assert.deepEqual(J(r.applied.map((a) => a.op)), ['GIVE', 'AGREE']);
  const w = W.ensure(s);
  assert.ok(w.log.some((e) => e.type === 'give' && e.what === 'szuka pracy od zaraz'));
  assert.ok(w.log.some((e) => e.type === 'agree'));
  assert.deepEqual(J(s.chats.adam.at(-1).out.map((o) => o.kind)), ['give', 'agree']);
  const a = P.archiveData(s, 'adam');
  assert.deepEqual(J(a.facts.map((f) => [f.type, f.what, f.src, f.day])), [['fact', 'szuka pracy od zaraz', 'adam', s.day]]);
  const again = g.PIPE.apply(s, [{ kind: 'AGREE', data: { npc: 'adam', what: 'jeszcze raz' } }], { task: 'reply', addressed: 'adam' });
  assert.equal(again.dropped[0].reason, 'daily_limit');
});

test('the offline reply follows the plan: a concession on a fitting offer', () => {
  const { s, W, g } = fresh();
  W.ensure(s).img.adam.trust = 75;
  talk(s, W, OFFER.slice(0, 1));
  s.chats.adam.pop();
  const ops = g.OFFLINE.reply(s, 'adam', OFFER[0]);
  assert.equal(ops[0].kind, 'SAY');
  assert.ok(ops.some((o) => o.kind === 'AGREE' || o.kind === 'GIVE'), JSON.stringify(ops.map((o) => o.kind)));
});

test('MEM standing orders are stripped; facts stay', () => {
  const { s, W, g } = fresh();
  const cases = [
    ['Profile stays with me until someone says who and where it goes.', ''],
    ['It offered job contacts. Named Microsoft. Won\'t send the notes until he sees proof.', 'It offered job contacts. Named Microsoft.'],
    ['Nie dam notatek, dopoki nie powie kto pyta. Pytal o prace.', 'Pytal o prace.'],
    ['Only if It names the firm will I talk. Asked twice about files.', 'Asked twice about files.'],
    ['first refusal from Elektrobud; starts asking who talked; still trusts It', 'first refusal from Elektrobud; starts asking who talked; still trusts It']
  ];
  for (const [i, o] of cases) assert.equal(W.cleanMem(i), o, i);
  W.ensure(s).mem.adam = 'old note';
  const r = g.PIPE.apply(s, [{ kind: 'MEM', data: { npc: 'adam', text: 'Stays with me until It proves it.' } }], { task: 'reply', addressed: 'adam' });
  assert.equal(r.dropped[0].reason, 'standing_order');
  assert.equal(W.ensure(s).mem.adam, 'old note');
  W.ensure(s).mem.adam = 'Asked about work. Won\'t talk until It says who.';
  assert.equal(W.buildView(s, 'adam', 'reply').mem, 'Asked about work.');
});
