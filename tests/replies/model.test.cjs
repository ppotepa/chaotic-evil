'use strict';
// With a model on (docs/game-model.md 14b item 15): a repeated line still goes to the model, a failed model gives the neutral line (reply.fallback),
// never a canned agreement, and the failure is counted and announced (model.failed). Only the stub provider; no real call.
const test = require('node:test');
const assert = require('node:assert/strict');
const { game } = require('./helpers.cjs');
const { createLlmClient } = require('../../prototype/js/llm-client.js');

const SAY = (npc, text) => ({ kind: 'SAY', data: { npc, text } });
const npcLines = (s, id) => s.chats[id].filter(m => m.who === 'npc');
const neutralSet = (g, s, id) => new Set(g.REPLY_BANK.NEUTRAL[g.REPLY_BANK.reg(id)].map(p => p[s.region === 'PL' ? 0 : 1]));
const fold = (g, t) => g.WORLD && String(t).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l');

async function turn(t, id, text) {
  const { g, s } = t;
  g.TALK.add(s, { chat: id, who: 'it', at: '20:00', day: s.day, text, id: 'q' + s.chats[id].length, source: 'player' });
  return g.PIPE.turn(s, 'reply', id, text, { channel: 'chat', source: s.chats[id].at(-1).id });
}

test('a repeated line still goes to the model; a model line is the only line (no canned one after it)', async () => {
  const t = game(), { g, s } = t;
  const calls = [];
  g.LLMHOOK.reply = async (st, npc, text) => { calls.push(text); return { ops: [SAY(npc, 'no hej, co tam u ciebie ' + calls.length)] }; };
  await turn(t, 'adam', 'chodź na piwo');
  await turn(t, 'adam', 'chodź na piwo');
  assert.equal(calls.length, 2);
  const lines = npcLines(s, 'adam');
  assert.equal(lines.length, 2, 'one line per answer');
  assert.deepEqual([...lines.map(m => m.source)], ['reply.model', 'reply.model']);
});

test('a model with no line of its own is a failed model: the neutral line stands in, nothing is agreed', async () => {
  const t = game(), { g, s } = t, seen = [];
  g.BUS.on('model.failed', e => seen.push(e));
  g.LLMHOOK.reply = async (st, npc) => ({ ops: [{ kind: 'MEM', data: { npc, text: 'It asked something' } }] });
  const r = await turn(t, 'adam', 'chodź na piwo, umowa?');
  const m = npcLines(s, 'adam').at(-1);
  assert.equal(m.source, 'reply.fallback');
  assert.ok(neutralSet(g, s, 'adam').has(m.pl), m.pl);
  assert.ok(!r.applied.some(a => ['AGREE', 'GIVE', 'PROMISE', 'END'].includes(a.op)));
  assert.equal(seen.length, 1);
});

for (const [name, hook] of [
  ['an error', async () => { throw new Error('down'); }],
  ['the client says it failed', async () => ({ ops: null, failed: 'timeout' })],
  ['cooling', async () => ({ ops: null, failed: 'cooldown' })],
  ['a malformed answer', async () => ({ nonsense: true })]
]) {
  test(`when the model fails (${name}) the person sends a neutral line, counted, logged, announced`, async () => {
    for (const id of ['adam', 'marta']) {
      const t = game({ day: 5 }), { g, s } = t, seen = [];
      g.BUS.on('model.failed', e => seen.push(e));
      g.LLMHOOK.reply = hook;
      const r = await turn(t, id, 'chodź na piwo w piątek');
      const m = npcLines(s, id).at(-1);
      assert.equal(m.source, 'reply.fallback');
      assert.ok(neutralSet(g, s, id).has(m.pl), `${id}: ${m.pl}`);
      assert.equal(r.via, 'fallback');
      assert.ok(!r.applied.some(a => ['AGREE', 'GIVE', 'PROMISE', 'END'].includes(a.op)), 'agrees to nothing');
      assert.equal(s.modelFails, 1);
      assert.equal(seen.length, 1);
      assert.equal(seen[0].data.chat, id);
      assert.ok(seen[0].data.code);
      assert.ok(g.BUS.log(s, { kind: 'model.failed' }).length === 1, 'the event is in the log');
      // the neutral line is never one of the old bank lines that agree or give
      assert.ok(!/wchodze|zgoda|cos ci powiem|mow dalej/.test(fold(g, m.pl)));
    }
  });
}

test('a model that was not asked (null) leaves the offline bank in charge, source reply.bank', async () => {
  const t = game(), { g, s } = t;
  g.LLMHOOK.reply = async () => null;
  await turn(t, 'adam', 'hej');
  assert.equal(npcLines(s, 'adam').at(-1).source, 'reply.bank');
  assert.equal(s.modelFails || 0, 0);
});

test('end to end with the stub provider: a repeated line reaches the provider; a failing provider gives the neutral line and the event', async () => {
  const t = game(), { g, s } = t;
  let mode = 'ok';
  const calls = [];
  const fetch = (path, init = {}) => {
    calls.push(path);
    if (path === '/api/health') return Promise.resolve(Response.json({ ok: true, provider: 'stub', configured: 'yes' }));
    if (mode === 'fail') return Promise.resolve(Response.json({ error: 'provider_off' }, { status: 503 }));
    return Promise.resolve(Response.json({ ok: true, raw: `SAY adam "no jasne, mów ${calls.length}" mood:calm` }));
  };
  const client = createLlmClient({ fetch, WCL: g.WCL, WORLD: g.WORLD, hook: g.LLMHOOK, location: { protocol: 'http:', host: 'localhost:8787' }, now: () => 1e6, setTimeout: () => 0, clearTimeout() {} });
  await client.enable(true);
  const seen = [];
  g.BUS.on('model.failed', e => seen.push(e));
  await turn(t, 'adam', 'hej, co słychać?');
  await turn(t, 'adam', 'hej, co słychać?');
  assert.equal(calls.filter(p => p === '/api/npc/reply').length, 2, 'the same line twice is two calls');
  assert.deepEqual([...npcLines(s, 'adam').map(m => m.source)], ['reply.model', 'reply.model']);
  mode = 'fail';
  await turn(t, 'adam', 'hej, co słychać?');
  const m = npcLines(s, 'adam').at(-1);
  assert.equal(m.source, 'reply.fallback');
  assert.ok(neutralSet(g, s, 'adam').has(m.pl));
  assert.equal(seen.length, 1);
  assert.equal(client.status().fallbacks, 1, 'the client counted it too');
  assert.ok(client.traces().length >= 3, 'the dev panel has the calls');
});

test('every line a person sends in reply has one of the three reply sources', async () => {
  const ok = new Set(['reply.model', 'reply.bank', 'reply.fallback']);
  const t = game({ day: 6 }), { g, s } = t;
  const modes = [null, async (st, npc) => ({ ops: [SAY(npc, 'dobra, mów')] }), async () => ({ failed: 'network' })];
  let i = 0;
  for (const id of ['adam', 'marta', 'ania', 'piotr']) for (const text of ['hej', 'chodź na piwo', 'wygrałem turniej', 'dzięki']) {
    g.LLMHOOK.reply = modes[i++ % 3];
    await turn(t, id, text);
  }
  for (const id of Object.keys(s.chats)) for (const m of s.chats[id]) {
    if (m.who !== 'npc' || m.day !== s.day) continue;
    assert.ok(ok.has(m.source) || m.ladder, `${id}: ${m.source} ${m.pl || m.text}`);
  }
  assert.ok(Object.values(s.chats).flat().filter(m => m.source === 'reply.fallback').length >= 3);
});
