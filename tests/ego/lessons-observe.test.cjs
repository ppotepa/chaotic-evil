'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const loader = load({ suffix: '({ get state(){return state}, EGO, CLOCK, WORLD })' });
function game(day) {
  const g = loader.run(sandbox());
  const s = g.state;
  s.started = true; s.region = 'PL'; s.day = day; s.minute = 18 * 60;
  s.hints = { lessons: {} };
  g.WORLD.ensure(s).seed = 'lesson-observe'; g.CLOCK.start(s);
  s.day = day; s.minute = 18 * 60;
  return { g, s };
}

test('lesson visits credit only the matching weekly lesson after inspecting its actual content', () => {
  const seen = new Set();
  for (const [day, app, initialWhat, key] of [
    [1, 'profile', null, 'profile'],
    [2, 'mail', 'm2_2_club', 'mail'],
    [2, 'calendar', 7, 'calendar'],
    [2, 'web', 'forum', 'forum'],
    [3, 'briefcase', 'adam', 'briefcase'],
    [4, 'ego', 'history', 'ego'],
    [5, 'profile', null, 'legend'],
    [7, 'web', 'forum', 'meeting']
  ]) {
    const { g, s } = game(day); let what = initialWhat;
    if (key === 'profile' || key === 'legend') {
      const lesson = g.EGO.lessons.LESSONS.find(x => x.key === key);
      what = { who: lesson.make(s).step.who, tab: key === 'profile' ? 'public' : 'archive' };
    }
    if (key === 'mail') s.mail = [{ id: what, week: 'w2_1700_club_club_dues' }];
    if (key === 'meeting') s.minute = 17 * 60 + 30;
    if (app === 'web') s.events = [{ id: 'w2_1730_robert_tw1', type: 'post' }];
    assert.equal(g.EGO.lessons.observe(s, { app, what }), key);
    assert.equal(s.hints.lessons[key], day);
    assert.equal(g.EGO.lessons.observe(s, { app, what }), false, key + ' credits once');
    seen.add(key);
  }
  assert.equal(seen.size, 8);
});

test('lesson observation rejects wrong day, wrong target, and forum without its post', () => {
  const { g, s } = game(2);
  s.mail = [{ id: 'm2_2_club', week: 'other' }];
  assert.equal(g.EGO.lessons.observe(s, { app: 'mail', what: 'm2_2_club' }), false);
  assert.equal(g.EGO.lessons.observe(s, { app: 'calendar', what: 6 }), false);
  assert.equal(g.EGO.lessons.observe(s, { app: 'profile', what: { who: 'adam', tab: 'archive' } }), false);
  assert.equal(g.EGO.lessons.observe(s, { app: 'web', what: 'forum' }), false);
  assert.deepEqual(s.hints.lessons, {});
});

test('a displayed profile lesson keeps its target when the bridge changes',()=>{
  const {g,s}=game(1),lesson=g.EGO.lessons.LESSONS.find(x=>x.key==='profile'),hint=lesson.make(s),who=hint.step.who;
  assert.equal(g.EGO.lessons.offered(s,hint),false,'unmarked hint was not displayed');
  s.hints.shown={[hint.id]:s.day};
  assert.equal(g.EGO.lessons.offered(s,hint),true);
  g.WORLD.ensure(s).departed[who]={day:s.day};
  assert.notEqual(lesson.make(s).step.who,who,'fixture changed the dynamic bridge target');
  assert.equal(g.EGO.lessons.observe(s,{app:'profile',what:{who:lesson.make(s).step.who,tab:'public'}}),false,'a different NPC cannot earn this lesson');
  assert.equal(g.EGO.lessons.observe(s,{app:'profile',what:{who,tab:'public'}}),'profile');
  assert.equal(s.hints.lessonTargets.profile,undefined,'credit clears the offer snapshot');
  assert.equal(g.EGO.lessons.observe(s,{app:'profile',what:{who,tab:'public'}}),false,'credit is idempotent');
});

test('a displayed legend lesson keeps its target when the ledger changes; unoffered manual credit remains target-checked',()=>{
  const {g,s}=game(5),lesson=g.EGO.lessons.LESSONS.find(x=>x.key==='legend');
  g.WORLD.ensure(s).legend=[{from:'it',to:'marta'}];
  const hint=lesson.make(s),who=hint.step.who;
  s.hints.shown={[hint.id]:s.day};
  assert.equal(g.EGO.lessons.offered(s,hint),true);
  g.WORLD.ensure(s).legend.unshift({from:'it',to:'robert'});
  assert.notEqual(lesson.make(s).step.who,who,'fixture changed the current ledger target');
  assert.equal(g.EGO.lessons.observe(s,{app:'profile',what:{who,tab:'archive'}}),'legend');

  const other=game(5),l=other.g.EGO.lessons.LESSONS.find(x=>x.key==='legend');
  other.g.WORLD.ensure(other.s).legend=[{from:'it',to:'marta'}];
  const target=l.make(other.s).step.who;
  assert.equal(other.g.EGO.lessons.observe(other.s,{app:'profile',what:{who:'robert',tab:'archive'}}),false);
  assert.equal(other.g.EGO.lessons.observe(other.s,{app:'profile',what:{who:target,tab:'archive'}}),'legend','a genuine unoffered manual visit still counts');
});

test('offer snapshots cannot be moved across lesson days or credited to a wrong tab',()=>{
  const {g,s}=game(1),lesson=g.EGO.lessons.LESSONS.find(x=>x.key==='profile'),hint=lesson.make(s);
  s.hints.shown={[hint.id]:s.day};
  assert.equal(g.EGO.lessons.offered(s,hint),true);
  assert.equal(g.EGO.lessons.observe(s,{app:'profile',what:{who:hint.step.who,tab:'archive'}}),false);
  s.day++;
  assert.equal(g.EGO.lessons.observe(s,{app:'profile',what:{who:hint.step.who,tab:'public'}}),false);
  assert.equal(s.hints.lessons.profile,undefined);
});
