// The tray's model icon shows a failed model reply (docs/game-model.md 14b item 15): model.failed marks it, the next model reply clears it.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('the model icon listens for a failed reply and clears on the next model reply', () => {
  const src = fs.readFileSync(path.join(__dirname, '../../prototype/js/llm-settings.js'), 'utf8');
  const classes = new Set();
  const el = { classList: { toggle: (c, on) => { on ? classes.add(c) : classes.delete(c); } }, title: '' };
  const subs = {};
  const BUS = { on: (k, fn) => { subs[k] = fn; } };
  const status = () => ({ enabled: true, loading: null, busy: false, choices: [] });
  // every other member of the client is a call that resolves to the status (the file probes the engine as it loads)
  const LLM = new Proxy({ status, onChange() {} }, { get: (o, k) => (k in o ? o[k] : () => Promise.resolve(status())) });
  const document = { getElementById: id => (id === 'trayModel' ? el : null), documentElement: { lang: 'pl' }, addEventListener() {} };
  const sandbox = new Function('BUS', 'LLM', 'document', 'state', 'SETTINGS', 'L', 'location', 'window', 'OS', src + '\nreturn LLMSettings;');
  const settings = sandbox(BUS, LLM, document, { lang: 'pl' }, { get: () => undefined, set() {}, onChange() {} }, (pl, en) => pl, { search: '', protocol: 'http:', href: 'http://localhost/' }, {}, { refresh() {}, isOpen: () => false });
  assert.equal(typeof subs['model.failed'], 'function');
  settings.tray();
  assert.equal(classes.has('slipped'), false);
  subs['model.failed']({ data: { chat: 'adam' } });
  assert.equal(classes.has('slipped'), true);
  assert.match(el.title, /zastępcze|stand-in/);
  subs['line.added']({ source: 'reply.bank' });
  assert.equal(classes.has('slipped'), true);
  subs['line.added']({ source: 'reply.model' });
  assert.equal(classes.has('slipped'), false);
});
