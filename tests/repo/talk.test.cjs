'use strict';
// A line is added to a chat only through TALK.add (docs/architecture-review.md section 3): nothing outside game/talk.js pushes onto a chat array.
// Baseline: zero. The scan reads prototype/js without comments and string contents (layers-lib.cjs).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { strip, jsFiles, JS } = require('./layers-lib.cjs');

const BASELINE = 0;
const HOME = 'game/talk.js';
// chats[x].push(...), state.chats?.[x].splice(...), past[x].unshift(...), and the same through a named list of a chat
const PATTERNS = [
  /\b(?:chats|past)\s*(?:\?\.)?\s*\[[^\]]+\]\s*\.\s*(?:push|splice|unshift)\s*\(/g,
  /\b(?:chats|past)\s*\.\s*[\w$]+\s*\.\s*(?:push|splice|unshift)\s*\(/g,
  /\b(?:const|let|var)\s+(\w+)\s*=\s*[\w$.?]*\bchats\s*(?:\?\.)?\s*\[[^\]]+\]\s*;[^]{0,200}?\b\1\s*\.\s*(?:push|splice|unshift)\s*\(/g
];

function offenders(files = jsFiles(), read = f => fs.readFileSync(path.join(JS, f), 'utf8')) {
  const out = [];
  for (const f of files) {
    if (f === HOME) continue;
    const code = strip(read(f), false);
    for (const re of PATTERNS) for (const m of code.matchAll(re)) out.push(`${f}: ${m[0].slice(0, 70)}`);
  }
  return out;
}

test('the scan finds the patterns it is written for', () => {
  const sample = {
    a: 'state.chats[id].push({who:1});', b: 's.chats[npc].push(x)', c: 'state.chats?.[id].splice(i,0,m)',
    d: 'state.past[id].unshift(m)', e: 'const list=state.chats[id];list.splice(i,0,m)', f: 'const n=state.chats[id].length;'
  };
  assert.deepEqual(offenders(['a', 'b', 'c', 'd', 'e', 'f'], k => sample[k]).map(x => x.split(':')[0]), ['a', 'b', 'c', 'd', 'e']);
});

test('no code outside game/talk.js pushes onto a chat array', () => {
  const found = offenders();
  assert.ok(found.length <= BASELINE, 'a line is added only through TALK.add:\n' + found.join('\n'));
});
