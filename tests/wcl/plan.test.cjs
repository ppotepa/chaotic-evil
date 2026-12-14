// @PLAN in the encoder and the outcome ops (AGREE, GIVE, PROMISE, END) in the validator: only what the plan allows.
const test = require('node:test');
const assert = require('node:assert/strict');
const WCL = require('../../prototype/js/game/wcl/wcl.js');
const { makeCtx } = require('./ctx.cjs');

const plan = (o) => Object.assign({ stance: 'vague', concede: 'none', want: 'work', steps: 3, exit: 'none' }, o);
const run = (lines, p) => WCL.validate(lines, makeCtx({ plan: p }));

test('outcome ops are reply ops and nothing else', () => {
  for (const op of ['AGREE', 'GIVE', 'PROMISE', 'END']) {
    assert.ok(WCL.TASK_OPS.reply.includes(op));
    for (const t of ['classify', 'director', 'memory']) assert.ok(!WCL.TASK_OPS[t].includes(op), `${t} ${op}`);
  }
  assert.ok(WCL.REASONS.includes('not_in_plan'));
});

test('AGREE, GIVE and PROMISE need concede part or yes', () => {
  const lines = ['AGREE adam "sprawdze te robote"', 'GIVE adam fact "pracowal w serwisie"', 'PROMISE adam "odezwe sie jutro" day:35'];
  const no = run(lines, plan({ concede: 'none' }));
  assert.equal(no.accepted.length, 0);
  assert.deepEqual(no.rejected.map((r) => r.reason), ['not_in_plan', 'not_in_plan', 'not_in_plan']);
  for (const c of ['part', 'yes']) {
    const ok = run(lines, plan({ concede: c }));
    assert.deepEqual(ok.accepted.map((a) => a.kind), ['AGREE', 'GIVE', 'PROMISE'], c);
  }
  const g = run(['GIVE adam fact "pracowal w serwisie"'], plan({ concede: 'part' })).accepted[0].data;
  assert.deepEqual(g, { npc: 'adam', item: 'fact', what: 'pracowal w serwisie' });
});

test('END needs exit soon or now, or a shut stance', () => {
  const line = 'END adam bored';
  assert.equal(run(line, plan()).rejected[0].reason, 'not_in_plan');
  for (const p of [{ exit: 'soon' }, { exit: 'now' }, { stance: 'shut' }]) assert.equal(run(line, plan(p)).accepted.length, 1, JSON.stringify(p));
  assert.equal(run('END adam sleepy', plan({ exit: 'now' })).rejected[0].reason, 'bad_attr');
});

test('no plan in ctx: every outcome op is rejected', () => {
  const r = WCL.validate('AGREE adam "ok"\nEND adam busy', makeCtx());
  assert.deepEqual(r.rejected.map((x) => x.reason), ['not_in_plan', 'not_in_plan']);
});

test('outcome ops: addressee, one of each, PROMISE day range, quoted text', () => {
  const p = plan({ concede: 'yes', exit: 'now' });
  assert.equal(run('AGREE marta "ok, zgoda"', p).rejected[0].reason, 'wrong_addressee');
  assert.equal(run('AGREE adam "zgoda"\nAGREE adam "jeszcze raz"', p).rejected[0].reason, 'daily_limit');
  assert.equal(run('PROMISE adam "kiedys" day:50', p).rejected[0].reason, 'bad_attr');
  assert.equal(run('PROMISE adam "wczoraj" day:33', p).rejected[0].reason, 'bad_attr');
  assert.equal(run('GIVE adam fact zgoda', p).rejected[0].reason, 'bad_attr');
  assert.equal(run('GIVE adam secret "cos"', p).rejected[0].reason, 'bad_attr');
});

test('encode writes @PLAN after @GAP and never drops it', () => {
  const view = { day: 3, date: '2006-10-04', weekday: 'wed', time: '19:00', lang: 'pl', npc: { id: 'adam', params: [1, 2, 3, 4, 5, 6], mood: 'calm', style: 'casual' },
    gap: 5, plan: plan({ stance: 'open', concede: 'part', steps: 4 }), last: [{ who: 'it', day: 3, time: '18:59', text: 'hej' }] };
  const out = WCL.encode(view, { kind: 'reply', npc: 'adam' });
  assert.match(out, /^@PLAN stance:open concede:part want:"work" steps_left:4 exit:none$/m);
  assert.ok(out.indexOf('@GAP') < out.indexOf('@PLAN') && out.indexOf('@PLAN') < out.indexOf('@LAST'));
  assert.match(WCL.encode(view, { kind: 'reply', npc: 'adam' }, { budget: 200 }), /^@PLAN /m);
  const rt = WCL.parse(out).records.find((r) => r.kind === '@PLAN');
  assert.equal(rt.attrs.stance, 'open');
  assert.throws(() => WCL.encode({ ...view, plan: plan({ stance: 'angry' }) }, { kind: 'reply', npc: 'adam' }));
});
