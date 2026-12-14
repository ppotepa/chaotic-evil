'use strict';
// A window is opened, closed, minimized, maximized and redrawn only through OS (prototype/js/shell/os.js, docs/architecture-review.md section 3).
// Counts that may only go down; lower a baseline whenever a count drops. The scan reads prototype/js without comments (layers-lib.cjs).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { strip, jsFiles, JS } = require('./layers-lib.cjs');

const BASELINE = { windowRemove: 0, windowClass: 0, openApp: 0, renderApp: 0, reassign: 0, oldNames: 0 };

const RULES = {
  // a window element taken out of the page by hand
  windowRemove: { skipShell: true, res: [/\.win['"]\)\.forEach\(\s*\w+\s*=>\s*\w+\.remove\(\)/g, /['"]#win-[\w-]*['"]\)\s*\??\.remove\(\)/g, /getElementById\(\s*['"]win-[\w-]*['"]\)\s*\??\.remove\(\)/g] },
  // minimized or maximized set by a class edit
  windowClass: { skipShell: true, res: [/classList\s*\.\s*(?:add|remove|toggle)\s*\(\s*['"](?:minimized|maximized|max)['"]/g] },
  // calls of the old names (definitions are not calls)
  openApp: { skipShell: true, res: [/(?<![\w$.])openApp\s*\((?!\s*key\s*\)\s*\{)/g] },
  renderApp: { skipShell: true, res: [/(?<![\w$.])renderApp\s*\((?!\s*key\s*\)\s*\{)/g] },
  // the names of the functions that were forwarders into OS, and of the two typing routines: gone, everywhere (OS.open, OS.refresh, OS.focus,
  // OS.taskbar.sync, OS.tray.set, OS.input.type, OS.capture)
  oldNames: { skipShell: false, res: [/(?<![\w$.])(?:openApp|renderApp|focusWin|refreshAll|refreshIcons|refreshTop|refreshTimeControls|updateSpeaker|refreshTray|showToast|virtualType|typeInto|captureWindow|decorateControls)\b/g] },
  // one file replacing a function of another
  reassign: { skipShell: false, res: [/(?<![\w$.])(?:renderApp|refreshIcons)\s*=(?![=>])/g] }
};

function found(files = jsFiles(), read = f => fs.readFileSync(path.join(JS, f), 'utf8')) {
  const out = {};
  for (const [k, rule] of Object.entries(RULES)) {
    out[k] = [];
    for (const f of files) {
      if (rule.skipShell && f.startsWith('shell/')) continue;
      if ((rule.skip || []).includes(f)) continue;
      const code = strip(read(f), true);
      for (const re of rule.res) for (const m of code.matchAll(re)) out[k].push(`${f}: ${m[0].slice(0, 60)}`);
    }
  }
  return out;
}

test('the scan finds the patterns it is written for', () => {
  const sample = {
    a: "document.querySelectorAll('.win').forEach(w=>w.remove());document.querySelector('#win-chat').remove();",
    b: "w.classList.add('minimized');w.classList.toggle('max');x.classList.add('hidden')",
    c: "openApp('chat');renderApp('mail');function openApp(key){}",
    d: "renderApp=function(k){};refreshIcons = () => 1;const a = renderApp;if(x===renderApp){}",
    e: "focusWin('x');OS.refreshAll=1;myrefreshAll();typeInto(a);x.captureWindow(1);OS.open('x')"
  };
  const r = found(['a', 'b', 'c', 'd', 'e'], k => sample[k]);
  assert.equal(r.windowRemove.length, 2);
  assert.equal(r.windowClass.length, 2);
  assert.equal(r.openApp.length, 1);
  assert.equal(r.renderApp.length, 1);
  assert.equal(r.reassign.length, 2);
  assert.equal(r.oldNames.filter(x => x.startsWith('e:')).length, 2, 'focusWin( and typeInto( are old names; a method, a longer word or OS.open are not');
});

for (const k of Object.keys(BASELINE)) {
  test(`${k}: no more than ${BASELINE[k]} outside the shell`, () => {
    const list = found()[k];
    if (list.length < BASELINE[k]) console.log(`# ${k} went down to ${list.length}; lower the baseline in tests/repo/shell.test.cjs`);
    assert.ok(list.length <= BASELINE[k], `${k}: ${list.length} (baseline ${BASELINE[k]})\n` + list.join('\n'));
  });
}
