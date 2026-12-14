'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fresh, game, J } = require('./helpers.cjs');

// One scripted day of play: claims, spreading, defences, ops, then the day tick. Nothing here depends on anything but (state, day).
function play(W, s, d) {
  s.day = d;
  if (d === 2) W.registerCapture(s, { id: 'c1', kind: 'snip', npc: 'adam', day: 1, messages: [{}, {}], omitted: 3, partial: 0 });
  const k = d >> 2;
  if (d % 4 === 3) {
    const pred = ['liar', 'swindler', 'thief', 'drinks', 'took_files', 'sold_the_firm'][k % 6];
    W.claim(s, 'it', ['marta', 'kasia', 'ania', 'piotr', 'hr_bielak', 'mother_teresa'][k % 6], 'adam', pred, d > 2 && k % 2 ? { ev: 'c1' } : {});
  }
  W.autoSpread(s);
  if (d % 10 === 0) W.showCapture(s, 'c1', ['adam', 'tomek', 'ewa'][(d / 10) % 3]);
  if (d % 9 === 0) W.defend(s, 'adam', ['conversation', 'document', 'public', 'trace'][(d / 9) % 4]);
  if (d % 7 === 0) W.applyOps(s, [{ kind: 'IMG', data: { npc: 'marta', dim: 'trust', delta: 3 } }, { kind: 'SUSPECT', data: { npc: 'ewa', delta: 1 } }]);
  W.dayTick(s, d);
}
function run(seedName, from, to, s0) {
  const f = s0 ? null : fresh(0);
  const s = s0 || f.s, W = s0 ? s0.W : f.W;
  if (!s0) s.world.seed = seedName;
  for (let d = from; d <= to; d++) play(W, s, d);
  return { s, W };
}

test('same choices and seed give identical state', () => {
  const a = run('x', 0, 80), b = run('x', 0, 80);
  assert.equal(JSON.stringify(a.s), JSON.stringify(b.s));
  assert.ok(a.s.world.log.length > 50, 'the scenario does something: ' + a.s.world.log.length);
  assert.ok(a.s.world.beliefs.length > 3);
  const kinds = new Set(a.s.world.log.map(e => e.type));
  for (const t of ['claim', 'spread', 'life', 'defend', 'exposed']) assert.ok(kinds.has(t), t);
});

test('a different seed changes the rolls', () => {
  const a = run('x', 0, 80), b = run('y', 0, 80);
  assert.notEqual(JSON.stringify(a.s.world.log), JSON.stringify(b.s.world.log));
});

test('resuming from a saved mid-season state equals the straight run', () => {
  const straight = run('x', 0, 80);
  const half = run('x', 0, 39);
  half.s.events.push({ type: 'episode', key: 'files', day: 0 });   // a started game, so loading does not inject the first episode
  const saved = JSON.stringify(half.s);
  const g = game(saved);
  const resumed = g.state;
  assert.equal(JSON.stringify(resumed), saved, 'loading changes nothing');
  resumed.W = g.WORLD;
  for (let d = 40; d <= 80; d++) play(g.WORLD, resumed, d);
  delete resumed.W;
  assert.equal(JSON.stringify(resumed.world), JSON.stringify(straight.s.world));
});

test('a time skip equals daily stepping', () => {
  const stepped = fresh(0), skipped = fresh(0);
  for (const f of [stepped, skipped]) { f.s.day = 4; f.W.catchUp(f.s); f.W.claim(f.s, 'it', 'marta', 'adam', 'liar'); f.W.claim(f.s, 'it', 'ania', 'adam', 'liar'); f.W.claim(f.s, 'it', 'piotr', 'adam', 'liar'); }
  for (let d = 5; d <= 70; d++) { stepped.s.day = d; stepped.W.catchUp(stepped.s); }
  skipped.s.day = 70; skipped.W.catchUp(skipped.s);
  assert.equal(JSON.stringify(skipped.s), JSON.stringify(stepped.s));
  assert.equal(stepped.s.world.tick, 70);
  assert.equal(stepped.s.world.beliefs.length, 0, 'unrefreshed beliefs have faded');
  // catching up again is a no-op
  const before = JSON.stringify(skipped.s);
  skipped.W.catchUp(skipped.s);
  assert.equal(JSON.stringify(skipped.s), before);
});

test('the real week plus the world: the same play gives the same save', () => {
  const week = () => {
    const g = game();
    g.state.started = true;
    g.WORLD.ensure(g.state).seed = 'determinism';
    g.CLOCK.start(g.state);
    for (let day = 1; day <= g.MAX_DAY; day++) {
      g.WORLD.claim(g.state, 'it', day % 2 ? 'tomek' : 'marta', 'adam', 'evasive');
      g.WORLD.autoSpread(g.state);
      g.advanceTo(day);
    }
    g.advanceTo(g.MAX_DAY + 1);
    assert.equal(g.state.over, true);
    g.WORLD.catchUp(g.state);
    return JSON.stringify(g.state);
  };
  const a = week();
  assert.equal(a, week());
  assert.ok(JSON.parse(a).world.log.length > 5);
});

test('no global randomness or clock in the engine sources', () => {
  const { readFileSync } = require('node:fs');
  const { join } = require('node:path');
  const worldParts = require('node:fs').readdirSync(join(__dirname, '../../prototype/js/game/world')).map(n => 'game/world/' + n);
  for (const f of [...worldParts, 'data-catalog.js']) {
    const src = readFileSync(join(__dirname, '../../prototype/js', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.equal(/Math\.random|Date\.now|new Date\(\)|performance\.now/.test(src), false, f);
  }
});
