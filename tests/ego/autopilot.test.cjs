'use strict';
// The autopilot path, headless (stage 5 part Y, finding 6): HINTS.start on the beats of SESSION with settings.autopilot, no hand on the game. The week ends in a
// win in both languages on three seeds: the tour's own seeds (seed-1, demo-3) and the one of the Wierzbin transcript.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const loader = load({ suffix: `({get state(){return state}, BUS, WORLD, ENDING, HINTS, CLOCK, SESSION, PRESENCE, EGO})` });
const WINS = ['prorok', 'dobry_kolega', 'dziel_i_rzadz'];
const tick = () => new Promise(r => setImmediate(r));

async function autopilotWeek(seed, lang) {
  const g = loader.run(sandbox()), s = g.state;
  s.started = true; s.region = lang === 'EN' ? 'US' : 'PL'; g.WORLD.ensure(s).seed = seed; g.CLOCK.start(s);
  s.day = 0; s.minute = 900; (s.settings = s.settings || {}).autopilot = true;
  g.HINTS.start(() => s);
  let acts = 0; g.BUS.on('hint.taken', () => { acts++; });
  let beats = 0;
  for (; beats < 20000 && !s.over; beats++) { g.SESSION.beat(s); await tick(); await tick(); await tick(); }   // the steps are async: a few turns of the loop per beat
  return { s, g, beats, acts, outcome: (s.ending && s.ending.id) || g.ENDING.outcome(s).id };
}

test('a queued answer beyond 01:00 cannot keep autopilot on a closed day',async()=>{
  const g=loader.run(sandbox()),s=g.state;
  s.started=true;s.region='US';g.WORLD.ensure(s).seed='seed-1';g.CLOCK.start(s);
  s.day=2;s.minute=g.CLOCK.END;s.queue=[];s.weekLoaded=[0,1,2,3,4,5,6,7];
  (s.settings??={}).autopilot=true;
  const id='ania',at=s.day*1440+s.minute;
  g.PRESENCE.hold(s,id,'online',20);
  (s.presence.queue??={})[id]={id,at,due:at+6,unread:true};
  g.EGO.rules.awaitReply(s,id,s.chats[id].length,null);
  assert.ok(g.EGO.rules.pendingReply(s));
  s.hints.last=at;
  g.HINTS.start(()=>s);
  for(let i=0;i<32&&s.day===2;i++){g.SESSION.beat(s);await tick();await tick()}
  assert.equal(s.day,3,'the night processes replies that cannot arrive during ordinary beats');
});

for (const lang of ['PL', 'EN']) {
  test(`the autopilot finishes the week with a win on three seeds (${lang})`, async () => {
    for (const seed of ['seed-1', 'demo-3', 'wierzbin']) {
      const r = await autopilotWeek(seed, lang);
      assert.equal(r.s.over, true, `${seed} ${lang}: the week ended (${r.beats} beats)`);
      assert.ok(WINS.includes(r.outcome), `${seed} ${lang}: ${r.outcome}`);
      assert.ok(r.acts >= 100, `${seed} ${lang}: the autopilot acted ${r.acts} times`);
      const answered = Object.values(r.s.chats).flat().filter(m => m.who === 'it' && m.source === 'ego').length;
      assert.ok(answered >= 40, `${seed} ${lang}: ${answered} lines of EGO`);
    }
  });
}
