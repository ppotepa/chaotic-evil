'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { game, J } = require('./helpers.cjs');

const v4 = readFileSync(join(__dirname, 'fixtures/save-v4.json'), 'utf8');

test('the fixture really is a v4 save from the pre-world code', () => {
  const raw = JSON.parse(v4);
  assert.equal(raw.version, 4);
  assert.equal(raw.world, undefined);
  assert.ok(Object.keys(raw.ladder.threads).length > 0);
});

test('a v4 save loads into v5 with a default world and an image seeded from the NPC parameters', () => {
  const raw = JSON.parse(v4);
  const g = game(v4);
  const st = g.state;
  assert.equal(st.version, 5);
  assert.equal(st.day, raw.day);
  assert.equal(st.world.v, 1);
  assert.deepEqual(J(st.world.beliefs), []);
  assert.deepEqual(J(st.world.departed), {});
  for (const id of g.WORLD.NPCS) {
    const p = raw.contacts[id].params;
    assert.deepEqual(J(st.world.img[id]), { trust: p[1], clean_hands: 90, usefulness: 50, closeness: p[5] }, id);
    assert.deepEqual(J(Object.values(st.world.domains[id])), [0, 0, 0, 0, 0, 0, 0, 0]);
    assert.equal(st.world.suspect[id], 0);
  }
  // everything of the old save is untouched
  const keep = J(st); delete keep.world; keep.version = 4;
  assert.deepEqual(keep, raw);
  // the capture already in My Documents is registered with its provenance
  assert.deepEqual(J(st.world.caps.a1), { id: 'a1', day: 20, app: 'desktop', npc: 'adam', shown: 1, omitted: 2, partial: 1, owners: ['adam', 'it'], minute: 1095, lines: [0], why: 'player', whyText: '', means: 'handover' });
});

test('a migrated save past the week reaches the finale on its first minute, and the world keeps working', () => {
  const g = game(v4);
  const day = g.state.day;
  assert.ok(day > g.MAX_DAY);
  g.CLOCK.tick(g.state);
  assert.equal(g.state.over, true);
  assert.equal(g.state.day, day);
  g.WORLD.catchUp(g.state);
  assert.equal(g.state.world.tick, day);
  assert.equal(g.state.version, 5);
  assert.equal(g.WORLD.claim(g.state, 'it', 'marta', 'adam', 'gossip').ok, true);
});

test('v5 round trip: save, load, equal; migrating twice changes nothing', () => {
  const g = game(v4);
  g.WORLD.claim(g.state, 'it', 'marta', 'adam', 'thief');
  g.WORLD.dayTick(g.state, g.state.day);
  const saved = JSON.stringify(g.state);
  const back = game(saved);
  assert.equal(JSON.stringify(back.state), saved);
  back.WORLD.migrate(back.state);
  assert.equal(JSON.stringify(back.state), saved);
});

test('a fresh game starts at v5 with a world, and unknown versions still start a new game', () => {
  const g = game();
  assert.equal(g.state.version, 5);
  assert.ok(g.state.world && g.state.world.beliefs.length === 0);
  assert.equal(game(JSON.stringify({ version: 3 })).state.version, 5);
  assert.equal(game(JSON.stringify({ version: 99 })).state.started, false);
});

test('the save key is unchanged', () => {
  const src = readFileSync(join(__dirname, '../../prototype/js/state.js'), 'utf8');
  assert.match(src, /STORE='ce-desktop-v04-campaign'/);
});
