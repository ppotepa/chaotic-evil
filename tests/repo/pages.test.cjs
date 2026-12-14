'use strict';
// index.html and prototype/js must agree: every script the page loads is in layers.json, every file is loaded.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { LAYERS, JS, jsFiles } = require('./layers-lib.cjs');

const html = fs.readFileSync(path.join(JS, '../index.html'), 'utf8');
// static <script src> tags plus names inside the inline ?dev loader
const loaded = new Set([...html.matchAll(/(?:src="|')js\/([\w./-]+\.js)/g)].map(m => m[1]));
const files = jsFiles();

test('every script prototype/index.html loads from js/ is in layers.json and exists', () => {
  for (const f of loaded) {
    assert.ok(LAYERS.layers[f], `index.html loads js/${f} but layers.json has no layer for it`);
    assert.ok(files.includes(f), `index.html loads js/${f} which does not exist`);
  }
});

test('every file in prototype/js is loaded by index.html (dead files are listed)', () => {
  // the recording shell is the headless twin of the page files: tests/helpers/load-game.cjs loads it, the page never does
  const HEADLESS_ONLY = ['shell/recording.js'];
  const dead = files.filter(f => !loaded.has(f) && !HEADLESS_ONLY.includes(f));
  if (dead.length) console.log('# dead files (in prototype/js, not loaded by index.html): ' + dead.join(', '));
  assert.deepEqual(dead, [], 'not loaded by index.html: ' + dead.join(', '));
});
