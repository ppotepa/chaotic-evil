'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const WCL = require('../../prototype/js/game/wcl/wcl.js');

test('parses ops with args, attrs, quoted strings and escapes', () => {
  const r = WCL.parse('SAY adam "say \\"hi\\" back" mood:down\nCLAIM tomek>adam adam thief ev:cap_1 frame:"no, wiesz co"');
  assert.equal(r.errors.length, 0);
  assert.equal(r.records[0].kind, 'SAY');
  assert.deepEqual(r.records[0].args, ['adam', 'say "hi" back']);
  assert.deepEqual(r.records[0].quoted, [false, true]);
  assert.equal(r.records[0].attrs.mood, 'down');
  assert.equal(r.records[1].attrs.frame, 'no, wiesz co');
  assert.equal(r.records[1].line, 2);
  assert.deepEqual(r.records[1].args, ['tomek>adam', 'adam', 'thief']);
});

test('a lone backslash is literal, only \\" is an escape', () => {
  const r = WCL.parse('MEM adam "a\\nb \\\\ c"');
  assert.equal(r.records[0].args[1], 'a\\nb \\\\ c');
});

test('input records parse too (@-kinds, time is not an attribute)', () => {
  const r = WCL.parse('@D 34 2006-10-04 wed 19:40 lang:pl\n@KNOWS adam files(src:it,d3)\n@LAST <adam 19:37 "x"');
  assert.equal(r.errors.length, 0);
  assert.deepEqual(r.records[0].args, ['34', '2006-10-04', 'wed', '19:40']);
  assert.equal(r.records[0].attrs.lang, 'pl');
  assert.deepEqual(r.records[1].args, ['adam', 'files(src:it,d3)']);
  assert.equal(r.records[2].args[1], '19:37');
});

test('comments and blank lines are skipped, CRLF and CR are handled', () => {
  const r = WCL.parse('# note\r\n\r\nNONE\r\n   \r# again\rNONE');
  assert.equal(r.records.length, 2);
  assert.deepEqual(r.records.map((x) => x.line), [3, 6]);
});

test('unterminated string and junk after a quote are per-line errors, parsing continues', () => {
  const r = WCL.parse('SAY adam "oops\nNONE\nSAY adam "a"b\nSAY adam x"y"');
  assert.deepEqual(r.errors.map((e) => [e.line, e.reason]), [[1, 'unterminated_string'], [3, 'bad_token'], [4, 'bad_token']]);
  assert.equal(r.records.length, 1);
  assert.equal(r.records[0].kind, 'NONE');
});

test('duplicate attributes are an error', () => {
  const r = WCL.parse('SAY adam "x" mood:a mood:b');
  assert.equal(r.errors[0].reason, 'duplicate_attr');
  assert.equal(r.records.length, 0);
});

test('unknown kinds parse (the validator rejects them); prose is ignored, not an error', () => {
  const r = WCL.parse('Here is my answer:\nI think so.\nFROBNICATE x y\nSAY: not an op\nNONE');
  assert.deepEqual(r.records.map((x) => x.kind), ['FROBNICATE', 'NONE']);
  assert.deepEqual(r.ignored.map((x) => x.line), [1, 2, 4]);
  assert.equal(r.errors.length, 0);
});

test('a single surrounding fence is stripped; text outside it is ignored even if op-shaped', () => {
  const r = WCL.parse('SAY adam "before"\n```wcl\nSAY adam "inside"\n```\nSAY adam "after"');
  assert.deepEqual(r.records.map((x) => x.args[1]), ['inside']);
  assert.equal(r.ignored.length, 2);
});

test('an unterminated fence (truncated output) reads to the end', () => {
  const r = WCL.parse('```\nSAY adam "a"\nSAY adam "b"');
  assert.equal(r.records.length, 2);
});

test('huge input is truncated with an error, never throws', () => {
  const big = 'NONE\n'.repeat(60000);
  const r = WCL.parse(big);
  assert.ok(r.errors.some((e) => e.reason === 'input_too_large' || e.reason === 'too_many_lines'));
  assert.ok(r.records.length <= 1000);
  const long = WCL.parse('SAY adam "' + 'x'.repeat(5000) + '"');
  assert.equal(long.errors[0].reason, 'line_too_long');
});

test('non-string input gives an empty result', () => {
  for (const v of [null, undefined, 42, {}, []]) {
    const r = WCL.parse(v);
    assert.deepEqual([r.records.length, r.errors.length], [0, 0]);
  }
});
