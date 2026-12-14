'use strict';
// One helper each, and a page that loads what exists (docs/architecture-review.md section 3).
//   - a second definition of a shared helper (escaping, two-language text, names, dates, clock text) fails
//   - a script tag of prototype/index.html whose file is missing fails
//   - a file in prototype/js that no page loads fails (every file is listed in layers.json: layers.test.cjs)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { strip, jsFiles, JS } = require('./layers-lib.cjs');

const PROTOTYPE = path.join(JS, '..');
const HTML = fs.readFileSync(path.join(PROTOTYPE, 'index.html'), 'utf8');

// The shared helpers and the one file that may define each (name -> file).
const HELPERS = {
  esc: 'core.js',              // HTML escaping (escPlain is its option, same file)
  escPlain: 'core.js',
  L: 'state.js',               // two-language text
  name: 'state.js',            // a person's name in the current language
  clock: 'state.js',           // 'HH:MM' of the game clock
  hhmm: 'state.js',            // 'HH:MM' of any minute
  dateAt: 'state.js',          // a game day as a date
  date: 'state.js'
};

const defines = (code, name) => {
  const n = name.replace(/\$/g, '\\$');
  const re = new RegExp(`(?:(?<![\\w$.])(?:const|let|var)\\s+|,\\s*(?=${n}\\s*=)|^\\s*(?=${n}\\s*=))${n}\\s*=\\s*(?:async\\s*)?(?:\\([^)]*\\)|[\\w$]+)\\s*=>|(?<![\\w$.])function\\s+${n}\\s*\\(`, 'gm');
  return (code.match(re) || []).length;
};

test('each shared helper is defined once, in its own file', () => {
  const code = Object.fromEntries(jsFiles().map(f => [f, strip(fs.readFileSync(path.join(JS, f), 'utf8'), true)]));
  const bad = [];
  for (const [name, home] of Object.entries(HELPERS)) {
    for (const [f, c] of Object.entries(code)) {
      const n = defines(c, name);
      if (f === home ? n !== 1 : n > 0) bad.push(`${name}: ${n} definition(s) in ${f} (it lives in ${home} only)`);
    }
  }
  assert.deepEqual(bad, [], 'a second definition of a shared helper; call the one in its home file (pass an option for a different case):\n' + bad.join('\n'));
});

test('every script tag of the page names a file that exists', () => {
  const srcs = [...HTML.matchAll(/<script\b[^>]*\bsrc="([\w\-./]+)"/g)].map(m => m[1]);
  assert.ok(srcs.length > 50, 'the page lists its scripts');
  const missing = srcs.filter(s => !fs.existsSync(path.join(PROTOTYPE, s)));
  assert.deepEqual(missing, [], 'script tags without a file: ' + missing.join(', '));
  const dup = srcs.filter((s, i) => srcs.indexOf(s) !== i);
  assert.deepEqual(dup, [], 'a script loaded twice: ' + dup.join(', '));
  const links = [...HTML.matchAll(/<link\b[^>]*\bhref="([^"]+\.css)"/g)].map(m => m[1]);
  const gone = links.filter(s => !fs.existsSync(path.join(PROTOTYPE, s)));
  assert.deepEqual(gone, [], 'stylesheets without a file: ' + gone.join(', '));
});

// Not on the page: the recording shell stands in for the page shell in a headless game (tests/helpers/load-game.cjs).
const LOADED_BY_TESTS = ['shell/recording.js'];

test('every file in prototype/js is loaded by the page', () => {
  const named = new Set([...HTML.matchAll(/(?:js\/)([\w\-./]+\.js)/g)].map(m => m[1]));
  const loose = jsFiles().filter(f => !named.has(f) && !LOADED_BY_TESTS.includes(f));
  assert.deepEqual(loose, [], 'files that no script tag or loader names (delete them or load them): ' + loose.join(', '));
});
