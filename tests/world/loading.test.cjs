'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { headlessFiles } = require('../helpers/load-game.cjs');
const { game } = require('./helpers.cjs');

test('index.html loads wcl, the catalog and the world as headless scripts in a sensible order', () => {
  const files = headlessFiles(), at = f => files.indexOf('js/' + f);
  for (const f of ['game/wcl/wcl.js', 'data-catalog.js', 'game/world/base.js']) assert.ok(at(f) >= 0, f);
  assert.ok(at('game/wcl/wcl.js') < at('game/world/base.js'));
  assert.ok(at('data-catalog.js') < at('game/world/base.js'));
  assert.ok(at('data-ladder-content.js') < at('game/world/base.js'));
  assert.ok(at('state.js') < at('game/world/base.js'));
  assert.ok(at('game/world/api.js') < at('capture.js'));
  assert.ok(at('game/world/api.js') < at('story-flow.js'));
});

test('the headless game exposes WORLD, WCL and the catalog data, and the week runs to its last day', () => {
  const g = game();
  assert.equal(typeof g.WORLD.applyOps, 'function');
  assert.equal(typeof g.WCL.validate, 'function');
  assert.ok(Object.keys(g.CATALOG_DATA.CATALOG).length >= 40);
  g.state.started = true;
  g.advanceTo(40);
  assert.equal(g.state.day, g.MAX_DAY);
  assert.equal(g.state.over, true, 'a target past the last day sleeps through the finale');
});
