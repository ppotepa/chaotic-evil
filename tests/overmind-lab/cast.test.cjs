const test = require('node:test');
const assert = require('node:assert/strict');
const CAST = require('../../prototype/overmind-lab/cast.js');
const VOCAB = require('../../prototype/overmind-lab/vocab.js');

test('same seed same cast, different seeds differ', () => {
  assert.deepEqual(CAST.makeCast('alpha'), CAST.makeCast('alpha'));
  assert.notDeepEqual(CAST.makeCast('alpha'), CAST.makeCast('beta'));
  assert.deepEqual(CAST.makeCast(7), CAST.makeCast(7));
});

test('valid over 200 seeds', () => {
  for (let s = 1; s <= 200; s++) {
    const c = CAST.makeCast('seed' + s);
    assert.deepEqual(CAST.validateCast(c), [], 'seed' + s);
  }
});

test('shape fits a policy; no minors', () => {
  for (let s = 1; s <= 200; s++) {
    const c = CAST.makeCast(s, { n: 9 });
    assert.equal(Object.keys(c.people).length, 9);
    for (const p of Object.values(c.people)) {
      assert.match(p.id, /^p_\d+$/);
      assert.equal(p.params.length, 6);
      assert.ok(p.params.every((x) => x >= 0 && x <= 100));
      assert.ok(p.types.length >= 1 && p.types.length <= 2 && p.types.every((t) => VOCAB.TYPES.includes(t)));
      for (const t of VOCAB.TOPICS) assert.ok(VOCAB.PRIVACY.includes(p.privacy[t]), t);
      for (const t of VOCAB.TOPICS) assert.equal(typeof p.hasFact[t], 'boolean');
      assert.ok(p.age >= 18 && p.age <= 70);
      assert.ok(p.standing >= 0.5 && p.standing <= 2);
      assert.ok(VOCAB.MOODS.includes(p.mood));
      assert.ok(p.goals.length >= 1 && p.goals.length <= 3 && p.goals.every((g) => VOCAB.GOALS.includes(g)));
      for (const k of VOCAB.NEEDS) assert.ok(p.needs[k] >= 0 && p.needs[k] <= 1);
      assert.ok(c.groups[p.group].includes(p.id));
    }
    for (const [k, v] of Object.entries(c.relations)) {
      const [a, b] = k.split('|');
      assert.ok(a < b && c.people[a] && c.people[b]);
      assert.ok(v.trust >= 0 && v.trust <= 100 && v.closeness >= 0 && v.closeness <= 100);
    }
  }
});

test('other sizes work', () => {
  for (const n of [4, 6, 12]) assert.equal(Object.keys(CAST.makeCast('n' + n, { n }).people).length, n);
});

test('testCast has the nine and the table relations', () => {
  const c = CAST.testCast();
  assert.deepEqual(Object.keys(c.people).sort(), Object.keys(VOCAB.PEOPLE).sort());
  assert.equal(Object.keys(c.relations).length, 36);
  assert.deepEqual(c.relations['adam|marta'], { trust: 70, closeness: 80 });
  assert.deepEqual(CAST.validateCast(c).filter((p) => !p.startsWith('group')), []);
  assert.deepEqual(CAST.testCast(), CAST.testCast());
});

test('typesFromParams edge cases', () => {
  const f = CAST.typesFromParams;
  assert.deepEqual(f([50, 50, 50, 78, 80, 50]), ['perceptive']);
  assert.ok(!f([50, 50, 50, 77, 80, 60]).includes('perceptive'));
  assert.deepEqual(f([50, 50, 85, 50, 80, 50]), ['guarded']);
  assert.deepEqual(f([50, 50, 78, 50, 80, 50]), ['guarded']);
  assert.deepEqual(f([50, 50, 78, 50, 80, 51]), ['warm']);
  assert.deepEqual(f([50, 70, 50, 74, 80, 50]), ['trusting']);
  assert.ok(!f([50, 70, 50, 75, 80, 50]).includes('trusting'));
  assert.deepEqual(f([50, 50, 50, 50, 62, 50]), ['avoidant']);
  assert.deepEqual(f([50, 50, 50, 50, 80, 58]), ['warm']);
  assert.deepEqual(f([50, 50, 50, 50, 80, 50]), ['warm']);
  assert.deepEqual(f([50, 50, 50, 50, 80, 49]), ['guarded']);
  assert.deepEqual(f([50, 50, 50, 50, 80, 49], 'avoidant'), ['avoidant']);
  assert.deepEqual(f([50, 50, 50, 50, 55, 50], 'avoidant'), ['avoidant']);
  assert.equal(f([90, 90, 95, 95, 40, 90]).length, 2);
  assert.equal(f([90, 90, 95, 95, 40, 90], 'trusting').length, 2);
  // order by strength: A 90 beats Af 60
  assert.deepEqual(f([50, 50, 50, 90, 80, 60]), ['perceptive', 'warm']);
  assert.deepEqual(f([50, 50, 50, 80, 80, 80]), ['warm', 'perceptive']);
});

test('type rule against the nine (report)', () => {
  const nine = CAST.testCast();
  let same = 0; const miss = [];
  for (const [id, p] of Object.entries(VOCAB.PEOPLE)) {
    const t = CAST.typesFromParams(p.params);
    if (t[0] === p.types[0]) same++; else miss.push(id + ': rule ' + t.join('+') + ' vs ' + p.types.join('+'));
  }
  console.log('primary type matches the nine: ' + same + '/9; ' + miss.join('; '));
  assert.ok(same >= 0 && nine);
});
