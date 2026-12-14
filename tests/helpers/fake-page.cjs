'use strict';
// A minimal fake page for the shell tests (tests/shell): elements with classes, an id, children, a few selectors, and a manual clock.
// It draws nothing. Selectors understood: '#id', '.class', 'tag', and one descendant step ('#a .b'), joined by commas.
// shellGame() loads the headless game and the shell files (dialogs, notices, power) into one context with this page.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { load } = require('./load-game.cjs');

class El {
  constructor(tag = 'div', page) {
    this.tagName = tag.toUpperCase(); this.page = page; this.children = []; this.parent = null; this.id = ''; this.attrs = {};
    this.cls = new Set(); this.style = { setProperty() {} }; this.dataset = {}; this.inert = false; this.offsetHeight = 0; this.onclick = null;
    const self = this;
    this.classList = {
      add: (...c) => c.forEach(x => self.cls.add(x)), remove: (...c) => c.forEach(x => self.cls.delete(x)),
      contains: c => self.cls.has(c), toggle: (c, on) => { if (on === undefined ? !self.cls.has(c) : on) self.cls.add(c); else self.cls.delete(c); }
    };
    this._html = '';
  }
  set className(v) { this.cls = new Set(String(v).split(/\s+/).filter(Boolean)); }
  get className() { return [...this.cls].join(' '); }
  // the markup is kept as text; its flat opening tags become children so that a test can reach them ('<i class="dot"></i><span></span>')
  set innerHTML(v) {
    this._html = String(v); for (const c of this.children) c.parent = null; this.children = [];
    for (const m of this._html.matchAll(/<(\w+)([^>]*)>/g)) { const e = new El(m[1], this.page), c = /class="([^"]*)"/.exec(m[2]); if (c) e.className = c[1]; this.appendChild(e); }
  }
  get innerHTML() { return this._html; }
  setAttribute(k, v) { this.attrs[k] = v; }
  append(...n) { for (const x of n) this.appendChild(x); }
  appendChild(n) { if (n.parent) n.remove(); n.parent = this; this.children.push(n); return n; }
  remove() { if (this.parent) { this.parent.children = this.parent.children.filter(c => c !== this); this.parent = null; } }
  get firstChild() { return this.children[0] || null; }
  get isConnected() { let e = this; while (e.parent) e = e.parent; return e === this.page.root; }
  replaceChildren() { for (const c of this.children) c.parent = null; this.children = []; }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  querySelectorAll(sel) {
    const out = [];
    for (const part of sel.split(',')) {
      const steps = part.trim().split(/\s+/);
      const walk = (el, i) => {
        for (const c of el.children) {
          const hit = c.matches(steps[i]);
          if (hit && i === steps.length - 1) out.push(c);
          walk(c, hit && i < steps.length - 1 ? i + 1 : i);
        }
      };
      walk(this, 0);
    }
    return [...new Set(out)];
  }
  matches(s) {
    if (s[0] === '#') return this.id === s.slice(1);
    if (s[0] === '.') return this.cls.has(s.slice(1));
    return this.tagName === s.toUpperCase();
  }
  closest() { return null; }
  addEventListener() {} removeEventListener() {}
}

function fakePage() {
  const page = { hidden: false, root: null, timers: [], now: 0, seq: 0 };
  const make = (tag, id, cls = '') => { const e = new El(tag, page); e.id = id || ''; e.className = cls; return e; };
  const root = page.root = make('html');
  const body = make('body'), frame = make('div', '', 'frame'), overlay = make('div', 'overlay', 'overlay hidden'), windows = make('div', 'windows');
  root.append(body); body.append(frame); frame.append(windows, overlay, make('div', 'ego', 'ego'));
  frame.children[2].append(make('b'));
  Object.assign(page, {
    body, frame, overlay, windows,
    document: {
      hidden: false, body,
      querySelector: s => root.querySelector(s), querySelectorAll: s => root.querySelectorAll(s),
      getElementById: id => root.querySelector('#' + id), createElement: t => make(t),
      addEventListener() {}, removeEventListener() {}
    },
    // the manual clock: tick(ms) runs what is due, in order
    setTimeout: (fn, ms = 0) => { const id = ++page.seq; page.timers.push({ id, at: page.now + ms, fn }); return id; },
    clearTimeout: id => { page.timers = page.timers.filter(t => t.id !== id); },
    tick(ms) {
      const end = page.now + ms;
      for (;;) {
        const due = page.timers.filter(t => t.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0];
        if (!due) break;
        page.timers = page.timers.filter(t => t !== due); page.now = due.at; due.fn();
      }
      page.now = end;
    }
  });
  return page;
}

const SHELL = ['dialogs', 'notices', 'power'].map(f => readFileSync(join(__dirname, '../../prototype/js/shell', f + '.js'), 'utf8')).join('\n');

// shellGame({ lang, day, minute }) -> { g, s, page, OS }: a started game on the fake page with the three shell files loaded.
const loader = load({ suffix: `${SHELL}
  ({get state(){return state}, set state(v){state=v}, OS, BUS, SESSION, noticePlan, soundscape, save, setActive(v){activeWin=v}})` });
function shellGame({ lang = 'PL' } = {}) {
  const page = fakePage();
  const g = loader.run({
    localStorage: { getItem: () => null, setItem() {} }, tutorialDid() {}, document: page.document,
    setTimeout: page.setTimeout, clearTimeout: page.clearTimeout, window: {}, refreshAll() {}, renderApp() {}, refreshIcons() {}
  });
  const s = g.state;
  s.started = true; s.region = lang === 'EN' ? 'US' : 'PL';
  return { g, s, page, OS: g.OS };
}

module.exports = { fakePage, shellGame, El };
