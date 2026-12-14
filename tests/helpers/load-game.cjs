// Loads the headless game files exactly as prototype/index.html lists them:
// every <script src="js/..." data-headless> in page order, concatenated.
// Files without the data-headless tag (the page shell, the real-time driver) are skipped.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { Script } = require('node:vm');

const prototypeDir = join(__dirname, '../../prototype');

function headlessFiles() {
  const html = readFileSync(join(prototypeDir, 'index.html'), 'utf8');
  const files = [];
  for (const tag of html.match(/<script\b[^>]*>/g) || []) {
    const src = /\bsrc="([^"]+)"/.exec(tag);
    if (src && /\bdata-headless\b/.test(tag)) files.push(src[1]);
  }
  if (!files.length) throw new Error('no data-headless scripts in prototype/index.html');
  return files;
}

// Concatenated source text of the headless files, then the recording shell (shell/recording.js: the same OS as the page, with no page, so
// that game code calls OS everywhere). `until` cuts the text at the first occurrence of a marker string (for tests that stop early);
// the recording shell is added only when the cut text still holds the shell core.
function source({ until } = {}) {
  let text = headlessFiles().map(f => readFileSync(join(prototypeDir, f), 'utf8')).join('\n');
  if (until !== undefined) {
    const at = text.indexOf(until);
    if (at < 0) throw new Error('marker not found: ' + until);
    text = text.slice(0, at);
  }
  if (text.includes('OS.attach=')) text += '\n' + readFileSync(join(prototypeDir, 'js/shell/recording.js'), 'utf8');
  return text;
}

// The page markup plus every script file it references, in page order.
function pageText() {
  const html = readFileSync(join(prototypeDir, 'index.html'), 'utf8');
  const srcs = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m => m[1]);
  return html + '\n' + srcs.map(f => readFileSync(join(prototypeDir, f), 'utf8')).join('\n');
}

// load({ suffix, until }) compiles the game plus `suffix` code, whose last
// expression is the value returned by run(sandbox).
function load({ suffix = '', until, replace } = {}) {
  let text = source({ until });
  if (replace) for (const [from, to] of replace) text = text.replace(from, to);
  const script = new Script(text + '\n' + suffix);
  return { run: sandbox => script.runInNewContext(sandbox), script };
}

module.exports = { headlessFiles, source, pageText, load };
