'use strict';
// Plain text scan of prototype/js for the layer counts (see docs/architecture-review.md section 3).
// Not a test file: layers.test.cjs, pages.test.cjs and layers-table.cjs use it.
const fs = require('node:fs');
const path = require('node:path');

const JS = path.join(__dirname, '../../prototype/js');
const LAYERS = JSON.parse(fs.readFileSync(path.join(__dirname, 'layers.json'), 'utf8'));
const PURE = new Set(['kernel', 'game']);
const SIZE_LIMIT = 25 * 1024;

// Removes comments, and (unless keepStrings) the contents of string, template and regex literals.
function strip(src, keepStrings) {
  let out = '', i = 0, prev = '';
  const n = src.length;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; out += ' '; continue; }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < n && src[j] !== c) { if (src[j] === '\\') j++; j++; }
      out += keepStrings ? src.slice(i, j + 1) : c + c;
      i = j + 1; prev = c; continue;
    }
    if (c === '/' && (prev === '' || '(,=:[!&|?{};+-*%<>~^'.includes(prev))) {
      let j = i + 1, cls = false;
      while (j < n && src[j] !== '\n' && (cls || src[j] !== '/')) { if (src[j] === '\\') j++; else if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; j++; }
      if (src[j] === '/') { out += keepStrings ? src.slice(i, j + 1) : '/r/'; i = j + 1; prev = ')'; continue; }
    }
    out += c; i++;
    if (!/\s/.test(c)) prev = c;
  }
  return out;
}

const PAGE = /\bdocument\b|\bwindow\.|(?<![\w$.])\$\(|\bclassList\b|\binnerHTML\b|\blocalStorage\b/g;
const TIME = /\bsetTimeout\b|\bsetInterval\b|\brequestAnimationFrame\b|\bDate\.now\b|\bnew Date\b|\bMath\.random\b/g;
const GUARD = /typeof\s+[\w$.]+\s*(?:===|!==|==|!=)\s*['"](?:function|undefined)['"]/g;
const count = (re, s) => (s.match(re) || []).length;

function topFunctions(code) {
  const out = []; let depth = 0;
  const re = /[{}]|(?<![\w$.])(?:async\s+)?function\s*\*?\s*([\w$]+)/g;
  for (let m; (m = re.exec(code));) {
    if (m[0] === '{') depth++; else if (m[0] === '}') depth--;
    else if (depth === 0) out.push(m[1]);
  }
  return out;
}

// Namespaces whose hook properties other files overwrite (CLOCK.onHour) are found by the pattern NS.prop= where NS
// is an all-caps global and prop is a function-valued hook name starting with "on" or a known one.
const NS_HOOKS = /(?<![\w$.])([A-Z][A-Z0-9_]{2,})\.(on[A-Z]\w*)\s*=(?![=>])/g;

// Every .js file under prototype/js as a path relative to it ('clock.js', 'kernel/bus.js'); the overmind lab folder is not part of the game.
function jsFiles(dir = JS) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = path.relative(JS, path.join(dir, e.name)).split(path.sep).join('/');
    if (e.isDirectory()) { if (rel !== 'overmind-lab') out.push(...jsFiles(path.join(dir, e.name))); }
    else if (e.name.endsWith('.js')) out.push(rel);
  }
  return out.sort();
}

function scan() {
  const files = jsFiles();
  const code = {}, plain = {}, size = {};
  for (const f of files) {
    const raw = fs.readFileSync(path.join(JS, f), 'utf8');
    size[f] = Buffer.byteLength(raw);
    code[f] = strip(raw, true); plain[f] = strip(raw, false);
  }
  const owner = {};
  for (const f of files) for (const fn of topFunctions(code[f])) owner[fn] = f;
  // top-level `let`/`var`/`const` bindings of functions that other files wrap are found through the known list too
  const KNOWN = ['renderApp', 'refreshIcons', 'presenceToast', 'resizeFrame'];
  for (const k of KNOWN) owner[k] ??= '?';
  const per = {}, reassigns = [];
  for (const f of files) {
    const layer = LAYERS.layers[f];
    const p = per[f] = { layer, bytes: size[f], page: 0, time: 0, guards: 0, reassign: 0, escaper: 0, twoLang: 0 };
    if (PURE.has(layer)) { p.page = count(PAGE, plain[f]); p.time = count(TIME, plain[f]); }
    p.guards = count(GUARD, code[f]);
    for (const [name, home] of Object.entries(owner)) {
      if (home === f) continue;
      const re = new RegExp('(?<![\\w$.])(?:window\\.)?' + name.replace(/\$/g, '\\$$') + '\\s*=\\s*(?:async\\s+)?(?:function\\b|\\(|[\\w$]+\\s*=>)', 'g');
      const n = count(re, plain[f]);
      if (n) { p.reassign += n; reassigns.push(`${f}: ${name} (defined in ${home}) x${n}`); }
    }
    for (const m of plain[f].matchAll(NS_HOOKS)) { p.reassign++; reassigns.push(`${f}: ${m[1]}.${m[2]}`); }
    if (f !== 'core.js') p.escaper = count(/&amp;/g, code[f]);
    if (f !== 'core.js' && f !== 'state.js') {
      for (const m of code[f].matchAll(/(?:const|let|var|function)\s+[\w$]+\s*=?\s*\(?\s*(pl|a)\s*,\s*(en|us|b)\s*\)?\s*(?:=>)?\s*\{?\s*(?:return)?([^;\n]{0,90})/g)) {
        if (/\blang\(\)|\bL\(|\bpl\(\)|region/.test(m[3])) p.twoLang++;
      }
    }
    p.big = size[f] > SIZE_LIMIT && layer !== 'data' ? 1 : 0;
  }
  const totals = {};
  for (const k of ['page', 'time', 'guards', 'reassign', 'escaper', 'twoLang', 'big']) totals[k] = files.reduce((a, f) => a + per[f][k], 0);
  return { files, per, totals, reassigns };
}

module.exports = { scan, strip, jsFiles, LAYERS, JS, SIZE_LIMIT };
