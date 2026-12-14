'use strict';
// An opener voiced by the model (PLAY_KIT.voice) carries the bank line it replaces: @OPEN ... say:"<line in the game language>".
const test = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('../helpers/load-game.cjs');
const { sandbox } = require('../helpers/game.cjs');

const game = load({ suffix: `({get state(){return state}, CLOCK, WORLD, WCL, LLMHOOK, PLAY_KIT, SETTINGS})` });

for (const [region, want] of [['PL', 'maluja korytarz, sala 2 zostaje'], ['US', 'they are painting the hall corridor, room 2 stays']]) {
  test(`voice passes the bank line of the game language as @OPEN say: (${region})`, async () => {
    const g = game.run(sandbox()), st = g.state;
    st.started = true; g.WORLD.ensure(st).seed = 'opener-say'; g.CLOCK.start(st);
    g.SETTINGS.set('region', region, st);
    g.CLOCK.modelOn = () => true;
    let frame = null;
    g.LLMHOOK.reply = async (s, npc) => { frame = g.WCL.encode(g.WORLD.buildView(s, npc, 'reply'), 'reply'); return { ops: [{ kind: 'SAY', data: { text: 'hej' } }], callId: 'o1' }; };
    const done = []; g.LLMHOOK.done = (id, res) => done.push([id, res.applied.length]);
    const e = { id: 'op1', from: 'ewa', motive: 'ewa trusts It and shares their own news', pl: 'maluja korytarz, sala 2 zostaje', en: 'they are painting the hall corridor, room 2 stays' };
    st.queue.push(e);
    const speaking=g.PLAY_KIT.voice(st,e);
    await Promise.resolve();
    st.queue.splice(st.queue.indexOf(e),1); // delivered while the wording was in flight
    await speaking;
    const open = frame.split('\n').find(l => l.startsWith('@OPEN '));
    assert.ok(open.includes(`why:"${e.motive}" say:"${want}" day:`), open);
    assert.equal(JSON.stringify(done), '[["o1",0]]', 'the opener is reported; not queued, so nothing applied');
    assert.equal(st.opening, undefined, 'the real state never carries the opening');
    frame=null;
    await g.PLAY_KIT.voice(st,e);
    assert.equal(frame,null,'no wasted voice call if the skip already delivered the opening');
  });
}
