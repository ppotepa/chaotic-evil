const test = require('node:test');
const assert = require('node:assert/strict');
const CAST = require('../../prototype/overmind-lab/cast.js');
const MAP = require('../../prototype/overmind-lab/map.js');

const town = MAP.makeTown('t1', CAST.testCast());
const ANCHORS = ['rynek', 'lipowa', 'dom_kultury', 'net_serwis', 'elektrobud', 'piksel', 'shop', 'church', 'school', 'plant', 'courier', 'police'];
const SIDE = ['neighbour_halina', 'mother_teresa', 'shop_irena', 'boss_elektrobud', 'priest_henryk', 'constable_nowak', 'editor_wojcik', 'hr_bielak', 'father_stefan'];

test('deterministic from the seed', () => {
  const again = MAP.makeTown('t1', CAST.testCast());
  assert.deepEqual(again, town);
  assert.deepEqual(MAP.dayPlan(again, 'adam', 3), MAP.dayPlan(town, 'adam', 3));
  assert.notDeepEqual(MAP.makeTown('t2', CAST.testCast()).places, town.places);
});

test('about a hundred places, all fixed anchors, twelve streets', () => {
  const n = Object.keys(town.places).length;
  assert.ok(n >= 90 && n <= 120, 'places ' + n);
  for (const id of ANCHORS) assert.ok(town.places[id], id);
  assert.equal(Object.keys(town.streets).length, 12);
  assert.equal(town.districts.length, 4);
  assert.ok(town.buildings.b_lipowa_12.staircases >= 2);
});

test('every resident has a home unit; cast, side pool and ~300 background', () => {
  for (const r of town.residents) assert.ok(town.units[r.home], r.id);
  for (const id of [...Object.keys(CAST.testCast().people), ...SIDE]) assert.ok(town.byPerson[id], id);
  assert.equal(town.residents.filter((r) => r.kind === 'bg').length, 300);
});

test('the nine anchors of the spec hold', () => {
  const B = town.byPerson, u = (id) => town.units[B[id].home];
  assert.equal(B.adam.home, B.mother_teresa.home);
  assert.equal(town.buildings[u('adam').building].street, 'lipowa');
  assert.equal(MAP.address(town, B.adam.home, 'pl'), 'ul. Lipowa 12/4');
  assert.equal(MAP.address(town, B.adam.home, 'en'), '12/4 Lipowa St');
  assert.equal(u('neighbour_halina').building, u('adam').building);
  assert.equal(u('neighbour_halina').staircase, u('adam').staircase);
  assert.equal(B.neighbour_halina.job, null);
  assert.equal(town.buildings[u('ania').building].street, 'lipowa');
  assert.deepEqual([B.jacek.job.place, B.jacek.job.shift], ['plant', 'night']);
  assert.equal(B.tomek.job.place, 'plant');
  assert.equal(town.places[B.kasia.job.place].kind, 'bank');
  assert.equal(B.marta.job.place, 'school');
  assert.equal(B.robert.job.place, 'net_serwis');
  assert.equal(town.places[B.piotr.job.place].kind, 'garage');
  assert.equal(B.ewa.job.place, 'dom_kultury');
  assert.equal(B.shop_irena.job.place, 'shop');
  assert.equal(B.hr_bielak.job.place, 'net_serwis');
  assert.equal(B.father_stefan.job, null);
});

test('neighbours are symmetric and include the same staircase', () => {
  for (const id of ['adam', 'neighbour_halina', 'ania', 'bg_001', 'bg_100', 'shop_irena']) {
    for (const o of MAP.neighbours(town, id)) assert.ok(MAP.neighbours(town, o).includes(id), id + ' ' + o);
  }
  assert.ok(MAP.neighbours(town, 'adam').includes('neighbour_halina'));
  assert.ok(!MAP.neighbours(town, 'adam').includes('mother_teresa'));
  assert.ok(MAP.coworkers(town, 'jacek').includes('tomek'));
  assert.ok(MAP.coworkers(town, 'robert').includes('hr_bielak'));
});

test('dayPlan covers 0..1440 without gaps or overlaps', () => {
  for (const id of ['adam', 'jacek', 'tomek', 'ania', 'marta', 'shop_irena', 'bg_007']) {
    for (let day = 0; day < 10; day++) {
      const plan = MAP.dayPlan(town, id, day);
      assert.equal(plan[0].from, 0); assert.equal(plan[plan.length - 1].to, 1440);
      for (let i = 0; i < plan.length; i++) {
        assert.ok(plan[i].to > plan[i].from);
        if (i) assert.equal(plan[i].from, plan[i - 1].to);
        assert.ok(['sleep', 'home', 'work', 'commute', 'haunt'].includes(plan[i].activity));
      }
    }
  }
});

test('presence: night shift offline at 02:00, unemployed mostly home', () => {
  assert.equal(MAP.weekday(0), 5);
  assert.equal(MAP.presenceAt(town, 'jacek', 4, 120).status, 'offline'); // Tuesday 02:00, worked Monday night
  assert.equal(MAP.presenceAt(town, 'jacek', 4, 120).place, 'plant');
  let home = 0, total = 0, online = 0;
  for (let day = 0; day < 14; day++) for (let m = 0; m < 1440; m += 10) {
    const pr = MAP.presenceAt(town, 'adam', day, m); total++;
    if (pr.place === town.byPerson.adam.home) home++;
    if (pr.status === 'online') online++;
  }
  assert.ok(home / total > 0.8, 'home share ' + home / total);
  assert.ok(online > 0);
  assert.equal(MAP.presenceAt(town, 'robert', 1, 600).status, 'away'); // Monday at the office computer
});

test('sharedSlots: cohabitants share home hours, coworkers share the plant', () => {
  const s = MAP.sharedSlots(town, 'adam', 'mother_teresa', 2);
  assert.ok(s.length && s.every((x) => x.place === town.byPerson.adam.home && x.to > x.from));
  let any = false;
  const mate = MAP.coworkers(town, 'tomek').find((id) => town.byPerson[id].job.shift === 'evening');
  assert.ok(mate);
  for (let d = 0; d < 7; d++) if (MAP.sharedSlots(town, mate, 'tomek', d).some((x) => x.place === 'plant')) any = true;
  assert.ok(any);
});

test('a generated cast also gets a full town', () => {
  const cast = CAST.makeCast(5), t = MAP.makeTown('g5', cast);
  for (const id of Object.keys(cast.people)) {
    const r = t.byPerson[id];
    assert.ok(r && t.units[r.home] && r.haunts.length >= 2, id);
    if (r.job) assert.ok(t.places[r.job.place], id);
    assert.equal(MAP.dayPlan(t, id, 3)[0].from, 0);
  }
  for (const id of SIDE) assert.ok(t.byPerson[id]);
  for (const id of ANCHORS) assert.ok(t.places[id]);
  assert.ok(Object.keys(t.places).length >= 90);
});
