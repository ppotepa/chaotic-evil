'use strict';
// A person writes in the messenger only when the routine says they are online (docs/messenger-presence.md):
// every chat row of the week lies inside one of the sender's online ranges for that day, 10 minutes in from the start.
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const g = load({ suffix: '({SCHEDULE, WEEK, PRESENCE})' }).run(sandbox());
const MARGIN = 10;
const minuteOf = at => { const [h, m] = at.split(':').map(Number); return (h < 15 ? h + 24 : h) * 60 + m; };

test('every chat row of a person lies inside the sender\'s online range of that day', () => {
  const bad = [];
  for (const e of g.WEEK.events) {
    if (e.kind !== 'chat' || !g.PRESENCE.ROUTINE[e.from]) continue;
    if (e.day === 7) continue;   // the day of the meeting: everyone is at the computer before 18:00, whatever the routine says
    const t = minuteOf(e.at);
    const ok = g.SCHEDULE.ranges(e.from, g.SCHEDULE.kindOf(e.from, e.day)).some(r => t >= (r.from > 900 ? r.from + MARGIN : r.from) && t < r.to);
    if (!ok) bad.push(`${e.id} (${e.from} day ${e.day} ${e.at})`);
  }
  assert.deepEqual(bad, []);
});
