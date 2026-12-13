const test = require('node:test');
const assert = require('node:assert/strict');
const CAST = require('../../prototype/overmind-lab/cast.js');
const MAP = require('../../prototype/overmind-lab/map.js');
const VOCAB = require('../../prototype/overmind-lab/vocab.js');
const PROFILES = require('../../prototype/overmind-lab/profiles.js');

const town = MAP.makeTown('t1', CAST.testCast());
const DIA = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;

test('profile has the spec fields, deterministic', () => {
  for (const id of ['adam', 'marta', 'jacek', 'shop_irena', 'bg_010']) {
    const p = PROFILES.profileOf(town, id, 5);
    assert.deepEqual(p, PROFILES.profileOf(town, id, 5));
    assert.ok(p.nick && p.avatarSeed && p.city === 'Wierzbin');
    assert.ok(Math.abs(p.ageShown - town.byPerson[id].age) <= 5);
    assert.ok(p.interests.length >= 2 && p.interests.length <= 4);
    assert.ok(['online', 'away', 'offline'].includes(p.status));
    assert.ok(p.about.pl && p.about.en);
    assert.equal(typeof p.lastSeen.day, 'number'); assert.ok(p.lastSeen.minute >= 0 && p.lastSeen.minute < 1440);
  }
});

test('every status text has pl, en and reveals (known topics); history is 14 days', () => {
  for (const r of town.residents.slice(0, 60)) {
    const p = PROFILES.profileOf(town, r.id, 20);
    assert.equal(p.statusHistory.length, 14);
    assert.equal(p.statusHistory[13].day, 20);
    for (const t of [p.statusText, ...p.statusHistory]) {
      assert.ok(t.pl && t.en, r.id);
      assert.ok(Array.isArray(t.reveals) && t.reveals.length && t.reveals.every((x) => VOCAB.TOPICS.includes(x)), r.id);
    }
  }
});

test('casual speakers write Polish without diacritics', () => {
  let casual = 0;
  for (const r of town.residents) {
    if (r.style !== 'casual') continue; casual++;
    const p = PROFILES.profileOf(town, r.id, 12);
    for (const t of [p.statusText, ...p.statusHistory]) assert.ok(!DIA.test(t.pl), r.id + ': ' + t.pl);
    assert.ok(!DIA.test(p.about.pl) && !DIA.test(p.nick), r.id);
  }
  assert.ok(casual > 100);
});

test('triggers: night shift, job hunt, event show up in the texts', () => {
  const trig = (id) => new Set(Array.from({ length: 30 }, (_, d) => PROFILES.statusTextFor(town, id, d).trigger));
  assert.ok(trig('jacek').has('night'));
  assert.ok(trig('adam').has('jobhunt'));
  assert.ok(trig('marta').has('event_club') || trig('marta').has('event_hall'));
  assert.ok(PROFILES.statusTextFor(town, 'jacek', 4).pl.length > 0);
});

test('lastSeen matches presence; a generated cast works too', () => {
  const p = PROFILES.profileOf(town, 'jacek', 4, 120); // asleep/at work at 02:00
  assert.equal(p.status, 'offline');
  const seen = MAP.presenceAt(town, 'jacek', p.lastSeen.day, p.lastSeen.minute);
  assert.notEqual(seen.status, 'offline');
  const cast = CAST.makeCast(5), t = MAP.makeTown('g5', cast);
  for (const id of Object.keys(cast.people)) {
    const q = PROFILES.profileOf(t, id, 8);
    assert.equal(q.statusHistory.length, 14);
  }
});
