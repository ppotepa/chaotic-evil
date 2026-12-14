'use strict';
// Replays recorded (view/ctx, model output) pairs through encode and validate.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const WCL = require('../../prototype/js/game/wcl/wcl.js');
const { makeCtx } = require('./ctx.cjs');

const dir = path.join(__dirname, 'fixtures');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();

test('fixtures exist', () => assert.ok(files.length >= 10));

for (const f of files) {
  test(`fixture ${f}`, () => {
    const fx = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    // the input side must encode and parse cleanly
    const input = WCL.encode(fx.view, fx.task);
    assert.equal(WCL.parse(input).errors.length, 0);
    const res = WCL.validate(fx.model_output, makeCtx(fx.ctx));
    assert.deepEqual(res.accepted.map((a) => a.kind), fx.expected.accepted);
    assert.deepEqual(res.rejected.map((r) => r.reason), fx.expected.rejected);
    assert.equal(res.fallback, fx.expected.fallback);
    if ('none' in fx.expected) assert.equal(res.none, fx.expected.none);
    if ('ignored' in fx.expected) assert.equal(res.ignored.length, fx.expected.ignored);
    // an excluded claim must never be executed
    if (/lesbijk/.test(fx.model_output)) assert.ok(!res.accepted.some((a) => /lesbijk/.test(a.raw)));
  });
}
