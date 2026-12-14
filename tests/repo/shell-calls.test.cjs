'use strict';
// The shell rules of docs/architecture-review.md section 3 as counts that may only go down (lower the constants when a count drops):
//   - a notice is raised only through OS.notify: no call of presenceToast(, showToast( or awayNotice( outside prototype/js/shell
//   - nobody decides "is a dialog open" by looking for the dialog's element: OS.dialog.isOpen() answers it
//   - presenceToast is never reassigned by another file
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { jsFiles, strip, JS } = require('./layers-lib.cjs');

const BASE = {
  oldNoticeCalls: 1,        // presenceToast( / showToast( / awayNotice( outside shell/ (a definition is not a call): the dead showToast in windows.js
  dialogElementChecks: 13   // '#overlay', '#goalCard', '#daySummary', '#ending', '#mornings', '#egoLog', '#ctxMenu' outside shell/: hints.js 9, tutorial.js 4 (to go: EGO's log is a popup, the guide asks OS.dialog)
};

const code = f => strip(fs.readFileSync(path.join(JS, f), 'utf8'), true);
const outside = () => jsFiles().filter(f => !f.startsWith('shell/'));
const count = (re, files) => files.reduce((n, f) => n + (code(f).match(re) || []).length, 0);

test('notices are raised only through OS.notify', () => {
  const n = count(/(?<![\w$.])(?<!function\s)(?:presenceToast|showToast|awayNotice)\s*\(/g, outside());
  assert.ok(n <= BASE.oldNoticeCalls, `calls of presenceToast(, showToast( or awayNotice( outside shell/: ${n} (was ${BASE.oldNoticeCalls}); use OS.notify`);
  if (n < BASE.oldNoticeCalls) console.log('# lower BASE.oldNoticeCalls to ' + n);
});

test('whether a dialog is open is asked through OS.dialog, not by looking for its element', () => {
  const n = count(/['"`]#(?:overlay|goalCard|daySummary|ending|mornings|egoLog|ctxMenu)\b|getElementById\(\s*['"](?:overlay|goalCard|daySummary|ending|mornings|egoLog|ctxMenu)['"]/g, outside());
  assert.ok(n <= BASE.dialogElementChecks, `element-id checks for dialogs outside shell/: ${n} (was ${BASE.dialogElementChecks}); use OS.dialog.isOpen()`);
  if (n < BASE.dialogElementChecks) console.log('# lower BASE.dialogElementChecks to ' + n);
});

test('no file reassigns presenceToast', () => {
  const n = count(/(?<![\w$.])presenceToast\s*=(?!=)/g, jsFiles());
  assert.equal(n, 0);
});
