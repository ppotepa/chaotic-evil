'use strict';
// index.html and prototype/js must agree: every script the page loads is in layers.json, every file is loaded.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { LAYERS, JS } = require('./layers-lib.cjs');

const html = fs.readFileSync(path.join(JS, '../index.html'), 'utf8');
// static <script src> tags plus names inside the inline ?dev loader
const loaded = new Set([...html.matchAll(/(?:src="|')js\/([\w.-]+\.js)/g)].map(m => m[1]));
const files = fs.readdirSync(JS).filter(f => f.endsWith('.js'));

test('every script prototype/index.html loads from js/ is in layers.json and exists', () => {
  for (const f of loaded) {
    assert.ok(LAYERS.layers[f], `index.html loads js/${f} but layers.json has no layer for it`);
    assert.ok(files.includes(f), `index.html loads js/${f} which does not exist`);
  }
});

test('every file in prototype/js is loaded by index.html (dead files are listed)', () => {
  const dead = files.filter(f => !loaded.has(f));
  if (dead.length) console.log('# dead files (in prototype/js, not loaded by index.html): ' + dead.join(', '));
  assert.deepEqual(dead, [], 'not loaded by index.html: ' + dead.join(', '));
});
