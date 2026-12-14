'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { ready, GOOD } = require('./harness.cjs');
const { seed } = require('../world/helpers.cjs');
const { storageStub } = require('../helpers/game.cjs');

const SENTINELS = ['SENTINEL_UA_9f3', 'SENTINEL_USER_Kowalski_4c1', 'SENTINEL_KEY_77b', 'SENTINEL_MAIL_a@b.example', 'SENTINEL_FILE_C:/Users/x', 'SENTINEL_NAME_Zofia'];

test('request bodies over a simulated season carry only WCL, day and task, and no non-neighbour belief', async () => {
  // Plant sentinels where a careless client could read them.
  const saved = {};
  const plant = (key, value) => { saved[key] = Object.getOwnPropertyDescriptor(globalThis, key); Object.defineProperty(globalThis, key, { value, configurable: true, writable: true }); };
  plant('navigator', { userAgent: SENTINELS[0], language: 'xx', platform: SENTINELS[0] });
  plant('document', { title: SENTINELS[1] + ' - game', cookie: SENTINELS[2], referrer: SENTINELS[4] });
  plant('localStorage', storageStub(SENTINELS[5], { length: 1, key: () => SENTINELS[2] }));
  try {
    const e = await ready({ handler: (path, body) => Response.json({ ok: true, raw: body.task === 'classify' ? 'CLAIM it>adam tomek liar' : GOOD.replace('adam', (/npc:(\w+)/.exec(body.wcl) || [0, 'adam'])[1]) }) });
    const { s, W, client, apiCalls } = e;
    s.playerName = SENTINELS[5]; s.profile = { email: SENTINELS[3], file: SENTINELS[4] };
    s.settings = { ua: SENTINELS[0] };
    // Beliefs held by people who are NOT neighbours of adam, about a subject that only they know.
    const near = new Set([...W.neighbours('adam'), 'adam']);
    const far = W.NPCS.filter(id => !near.has(id));
    assert.ok(far.length, 'the town graph has non-neighbours of adam');
    seed(W, s, 'piotr', 'gossip', far, 80);
    seed(W, s, 'adam', 'liar', ['adam', ...W.neighbours('adam')], 60);

    for (let day = 10; day <= 20; day++) {
      s.day = day;
      await client.director(s);
      for (const id of W.NPCS.slice(0, 4)) {
        await client.classify(s, id, 'Tomek ukradł pliki, dzień ' + day);
        await client.reply(s, id, 'cześć, dzień ' + day);
      }
    }
    assert.ok(apiCalls().length >= 30, 'the season produced many calls');

    for (const c of apiCalls()) {
      assert.deepEqual(Object.keys(c.body).sort(), ['day', 'task', 'wcl']);
      assert.equal(typeof c.body.day, 'number');
      // 14a: the player's chosen name is sent on purpose, only as @WHO it:"…"; everywhere else it must not appear.
      // (the name appears once per @WHO line that carries it)
      assert.equal(c.rawBody.split(SENTINELS[5]).length - 1, (c.body.wcl.split('\n').filter(l => /^@WHO /.test(l) && / it:"SENTINEL_NAME_Zofia"/.test(l)).length), 'name outside @WHO it:');
      for (const sentinel of SENTINELS.slice(0, 5)) assert.ok(!c.rawBody.includes(sentinel), 'leaked ' + sentinel);
      assert.ok(!/localhost|userAgent|navigator/i.test(c.rawBody));
      assert.match(c.body.wcl, /^@WCL 0\n/);
      assert.ok(!/^[a-z]+:\/\//m.test(c.body.wcl));
    }
    // Per-NPC calls: every belief and second-order belief holder is that NPC or a direct neighbour.
    for (const c of apiCalls().filter(x => x.body.task !== 'director')) {
      const npc = /^@TASK \w+ npc:(\w+)/m.exec(c.body.wcl)[1];
      const allowed = new Set([npc, ...W.neighbours(npc)]);
      for (const m of c.body.wcl.matchAll(/^@BEL2? (\w+)>/gm)) assert.ok(allowed.has(m[1]), `${npc} call carried a belief of ${m[1]}`);
    }
    const adamCalls = apiCalls().filter(x => /npc:adam\b/.test(x.body.wcl));
    assert.ok(adamCalls.length > 0);
    for (const c of adamCalls) for (const id of far) assert.ok(!new RegExp('^@BEL2? ' + id + '>', 'm').test(c.body.wcl));
  } finally {
    for (const [key, d] of Object.entries(saved)) { if (d) Object.defineProperty(globalThis, key, d); else delete globalThis[key]; }
  }
});
