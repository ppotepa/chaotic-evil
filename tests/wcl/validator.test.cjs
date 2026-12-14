'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const WCL = require('../../prototype/js/game/wcl/wcl.js');
const { makeCtx } = require('./ctx.cjs');

function one(line, over) {
  const r = WCL.validate(line, makeCtx(over));
  return r;
}
function reason(line, over) {
  const r = one(line, over);
  assert.equal(r.accepted.length, 0, 'expected rejection of: ' + line);
  return r.rejected[0].reason;
}
function ok(line, over) {
  const r = one(line, over);
  assert.equal(r.rejected.length, 0, JSON.stringify(r.rejected));
  assert.equal(r.accepted.length, 1);
  return r.accepted[0];
}

test('doc example: SAY and MEM accepted, LIFE dropped without the belief', () => {
  const out = [
    'SAY adam "dzwonili z elektrobudu ze jednak nie. ktos tam cos powiedzial" mood:down',
    'LIFE adam work:3 why:fired.for_cause',
    'MEM adam "first refusal from Elektrobud; starts asking who talked; still trusts It"'
  ].join('\n');
  const r = WCL.validate(out, makeCtx({ beliefs: [] }));
  assert.deepEqual(r.accepted.map((a) => a.kind), ['SAY', 'MEM']);
  assert.deepEqual(r.rejected.map((x) => x.reason), ['no_supporting_belief']);
  assert.equal(r.fallback, false);
  // with the belief the LIFE line passes
  const r2 = WCL.validate(out, makeCtx());
  assert.deepEqual(r2.accepted.map((a) => a.kind), ['SAY', 'LIFE', 'MEM']);
});

test('generic: unknown_op, op_not_allowed, too_many_ops, parser reasons surface', () => {
  assert.equal(reason('DROP adam'), 'unknown_op');
  assert.equal(reason('@D 34 2006-10-04 wed 19:40 lang:pl'), 'unknown_op');
  assert.equal(reason('SPREAD adam thief tomek>piotr'), 'op_not_allowed'); // reply task
  const many = Array.from({ length: 5 }, () => 'NONE').join('\n');
  const r = WCL.validate(many, makeCtx({ task: 'classify', maxOps: 3 }));
  assert.equal(r.accepted.length, 3);
  assert.equal(r.rejected[0].reason, 'too_many_ops');
  assert.equal(reason('SAY adam "abc'), 'unterminated_string');
});

test('SAY: accepted shape and data', () => {
  const a = ok('SAY adam "no hej, co tam u ciebie" mood:calm');
  assert.deepEqual(a.data, { npc: 'adam', text: 'no hej, co tam u ciebie', mood: 'calm' });
});

test('SAY rules', () => {
  assert.equal(reason('SAY zed "hej"'), 'unknown_id');
  assert.equal(reason('SAY marta "hej"'), 'wrong_addressee');
  assert.equal(reason('SAY it "hej"'), 'wrong_addressee');
  assert.equal(reason('SAY adam "' + 'a'.repeat(221) + '"'), 'too_long');
  assert.equal(reason('SAY adam "hej" colour:red'), 'bad_attr');
  assert.equal(reason('SAY adam hej'), 'bad_attr');
  // An unknown mood keeps the line: synonyms map onto the list, the rest is dropped (a model saying mood:curious was rejected whole).
  assert.equal(ok('SAY adam "hej" mood:BIG').data.mood, null);
  assert.equal(ok('SAY adam "hej" mood:curious').data.mood, 'puzzled');
  assert.equal(ok('SAY adam "hej" mood:wary').data.mood, 'wary');
  assert.equal(reason('SAY adam "hej\u0007 co"'), 'control_chars');
  assert.equal(reason('SAY adam "zobacz http://example.test/x"'), 'markup_or_url');
  assert.equal(reason('SAY adam "wejdz na www.cos.pl"'), 'markup_or_url');
  assert.equal(reason('SAY adam "pisz na jan@poczta.pl"'), 'markup_or_url');
  assert.equal(reason('SAY adam "to <b>bold</b>"'), 'markup_or_url');
  assert.equal(reason('SAY adam "**ważne** sprawa"'), 'markup_or_url');
  assert.equal(reason('SAY adam "[tu](x) kliknij"'), 'markup_or_url');
  assert.equal(reason('SAY adam "marta jest lesbijką"'), 'excluded_content');
  assert.equal(reason('SAY adam "I do not know what you are talking about, this is the thing"'), 'wrong_lang');
  assert.equal(reason('SAY adam "no wiem, rozmawialem z Zenonem wczoraj"'), 'unknown_name');
});

test('SAY: 220 characters pass; casual short lines are not language-rejected', () => {
  ok('SAY adam "' + 'a'.repeat(220) + '"');
  for (const t of ['ok', 'hmm', 'no', 'xD', 'spoko, pa', 'nie wiem', 'ok, ale ciii', 'kurde']) ok(`SAY adam "${t}"`);
  ok('SAY adam "Marta mówiła o Tomku i o Elektrobudzie w Wierzbinie"');
  ok('SAY adam "hello, how are you?"', { lang: 'en' });
  assert.equal(reason('SAY adam "nie wiem, to jest dziwne, ale mam wrażenie że się mylisz"', { lang: 'en' }), 'wrong_lang');
});

test('SAY in a director task: any allowed writer; not "it"', () => {
  ok('SAY marta "hej"', { task: 'director', addressed: null });
  assert.equal(reason('SAY tomek "hej"', { task: 'director', addressed: null }), 'wrong_addressee');
});

test('CLAIM rules', () => {
  const c = { task: 'classify', addressed: null };
  ok('CLAIM tomek>adam adam thief ev:cap_1', c);
  ok('CLAIM it>adam adam gossip frame:"no, wiesz co"', c);
  assert.equal(reason('CLAIM tomek>adam adam is_gay', c), 'unknown_predicate');
  assert.equal(reason('CLAIM tomek>zed adam thief', c), 'unknown_id');
  assert.equal(reason('CLAIM tomek adam thief', c), 'bad_attr');
  assert.equal(reason('CLAIM ewa>adam adam thief', c), 'holder_lacks_belief');
  assert.equal(reason('CLAIM tomek>adam adam thief ev:cap_99', c), 'no_such_capture');
  assert.equal(reason('CLAIM tomek>adam marta thief ev:cap_1', Object.assign({ beliefs: [{ holder: 'tomek', subject: 'marta', predicate: 'thief', conf: 60 }] }, c)), 'capture_mismatch');
  assert.equal(reason('CLAIM it>adam adam thief frame:"to jest chory psychicznie"', c), 'excluded_content');
  assert.equal(reason('CLAIM tomek>adam adam thief extra:1', c), 'bad_attr');
  const r = WCL.validate('CLAIM tomek>adam adam is_gay', makeCtx(c));
  assert.equal(r.none, true, 'classify with no accepted claim yields NONE');
  assert.equal(r.fallback, true);
});

test('SPREAD rules', () => {
  const d = { task: 'director', addressed: null };
  ok('SPREAD adam thief tomek>piotr', d);
  assert.equal(reason('SPREAD adam thief tomek>zed', d), 'unknown_id');
  assert.equal(reason('SPREAD adam is_gay tomek>piotr', d), 'unknown_predicate');
  assert.equal(reason('SPREAD adam thief ewa>marta', d), 'holder_lacks_belief');
  assert.equal(reason('SPREAD adam gossip tomek>piotr', d), 'low_confidence');
  assert.equal(reason('SPREAD adam thief tomek>jacek', d), 'not_adjacent');
  assert.equal(reason('SPREAD adam thief tomek>tomek', d), 'bad_attr');
  assert.equal(reason('SPREAD adam thief tomek>piotr', Object.assign({ hopped: ['adam|thief'] }, d)), 'hop_limit');
  const r = WCL.validate('SPREAD adam thief tomek>piotr\nSPREAD adam thief tomek>marta', makeCtx(d));
  assert.deepEqual(r.rejected.map((x) => x.reason), ['hop_limit']);
});

test('LIFE rules', () => {
  const a = ok('LIFE adam work:3 why:fired.for_cause');
  assert.deepEqual(a.data, { npc: 'adam', domain: 'work', stage: 3, why: 'fired.for_cause' });
  assert.equal(reason('LIFE zed work:1 why:thief'), 'unknown_id');
  assert.equal(reason('LIFE adam work:3 why:made_up'), 'unknown_predicate');
  assert.equal(reason('LIFE adam sleep:1 why:thief'), 'bad_attr');
  assert.equal(reason('LIFE adam work:x why:thief'), 'bad_attr');
  assert.equal(reason('LIFE adam work:3'), 'bad_attr');
  assert.equal(reason('LIFE marta work:2 why:thief'), 'stage_skip');
  assert.equal(reason('LIFE adam work:2 why:thief'), 'stage_not_increase');
  assert.equal(reason('LIFE adam work:1 why:thief'), 'stage_not_increase');
  assert.equal(reason('LIFE adam club:4 why:thief'), 'stage_beyond_final'); // club ends at 3
  assert.equal(reason('LIFE adam work:5 why:thief'), 'stage_beyond_final');
  assert.equal(reason('LIFE adam street:1 why:thief'), 'domain_mismatch');
  assert.equal(reason('LIFE adam home:2 why:gossip'), 'weight_too_low');
  assert.equal(reason('LIFE adam work:3 why:thief', { beliefs: [{ holder: 'tomek', subject: 'adam', predicate: 'thief', conf: 20 }] }), 'no_supporting_belief');
  assert.equal(reason('LIFE adam work:3 why:fired.for_cause', { used: { 'LIFE:adam': 2 } }), 'daily_limit');
  assert.equal(reason('LIFE adam work:3 why:fired.for_cause', { reversed: { adam: ['work'] } }), 'reversed_domain');
  assert.equal(reason('LIFE adam work:3 why:fired.for_cause', { reversed: { adam: { work: true } } }), 'reversed_domain');
});

test('LIFE: two steps in one call must be consecutive, third is over the daily limit', () => {
  const ctx = makeCtx({ stages: { adam: { work: 0 } }, catalog: { thief: { weight: 4, domains: ['work'] } } });
  const r = WCL.validate('LIFE adam work:1 why:thief\nLIFE adam work:2 why:thief\nLIFE adam work:3 why:thief\nLIFE adam work:1 why:thief', ctx);
  assert.deepEqual(r.accepted.map((a) => a.data.stage), [1, 2]);
  assert.deepEqual(r.rejected.map((x) => x.reason), ['daily_limit', 'stage_not_increase']);
  assert.equal(ctx.stages.adam.work, 0, 'ctx is not mutated');
});

test('SUSPECT rules', () => {
  ok('SUSPECT adam it 1');
  ok('SUSPECT marta it 2', { detected: ['marta'] });
  ok('SUSPECT adam it -1');
  assert.equal(reason('SUSPECT adam it 3'), 'delta_range');
  assert.equal(reason('SUSPECT adam it -2'), 'delta_range');
  assert.equal(reason('SUSPECT marta it 1'), 'awareness_too_low');
  assert.equal(reason('SUSPECT adam it 1', { used: { 'SUSPECT:adam': 1 } }), 'daily_limit');
  assert.equal(reason('SUSPECT zed it 1'), 'unknown_id');
  assert.equal(reason('SUSPECT adam marta 1'), 'bad_attr');
  assert.equal(reason('SUSPECT adam it x'), 'bad_attr');
  const r = WCL.validate('SUSPECT adam it 1\nSUSPECT adam it 1', makeCtx());
  assert.deepEqual(r.rejected.map((x) => x.reason), ['daily_limit']);
});

test('IMG rules', () => {
  ok('IMG adam>it trust -10');
  assert.equal(reason('IMG adam>it trust 11'), 'delta_range');
  assert.equal(reason('IMG adam>it charm 3'), 'bad_attr');
  assert.equal(reason('IMG adam>marta trust 3'), 'bad_attr');
  assert.equal(reason('IMG zed>it trust 3'), 'unknown_id');
  assert.equal(reason('IMG adam>it trust 5', { used: { 'IMG:adam:trust': 6 } }), 'daily_limit');
  const r = WCL.validate('IMG adam>it trust 6\nIMG adam>it trust -5\nIMG adam>it closeness 10', makeCtx());
  assert.deepEqual(r.accepted.length, 2);
  assert.deepEqual(r.rejected.map((x) => x.reason), ['daily_limit']);
});

test('EXPOSE rules', () => {
  ok('EXPOSE adam cap_1 original:robert');
  assert.equal(reason('EXPOSE adam cap_99 original:robert'), 'no_such_capture');
  assert.equal(reason('EXPOSE adam cap_1 original:zed'), 'unknown_id');
  assert.equal(reason('EXPOSE adam cap_1'), 'bad_attr');
  assert.equal(reason('EXPOSE adam cap_2 original:robert'), 'cannot_reach_original'); // not the owner
  assert.equal(reason('EXPOSE adam cap_1 original:robert', { caps: { cap_1: { subject: 'adam', owners: ['adam'], omitted: 0, partial: 0, day: 1 } } }), 'capture_not_manipulated');
  ok('EXPOSE adam cap_2 original:robert', { reach: { adam: ['robert'] }, caps: { cap_2: { subject: 'adam', owners: ['tomek'], omitted: 2, partial: 0, day: 21 } } });
  ok('EXPOSE adam cap_2 original:robert', { compared: { adam: ['cap_2', 'cap_3'] } }); // mismatched dates
});

test('MEM rules', () => {
  ok('MEM adam "blames the firm, does not suspect It"');
  ok('MEM marta "x"', { task: 'memory', addressed: null });
  assert.equal(reason('MEM marta "x"'), 'wrong_addressee');
  assert.equal(reason('MEM zed "x"'), 'unknown_id');
  assert.equal(reason('MEM adam "' + 'm'.repeat(241) + '"'), 'too_long');
  ok('MEM adam "' + 'm'.repeat(240) + '"');
  assert.equal(reason('MEM adam "see https://x.test"'), 'markup_or_url');
  assert.equal(reason('MEM adam "wants to kill himself"'), 'excluded_content');
  assert.equal(reason('MEM adam notquoted'), 'bad_attr');
});

test('POST rules', () => {
  const d = { task: 'director', addressed: null };
  const line = (t, b) => `POST forum "${t}" "${b}" re:adam:thief`;
  ok(line('Co z klubem', 'Ludzie mowia, ze cos z kasa. Nikt nic nie wie.'), d);
  assert.equal(reason('POST blog "a" "b" re:adam:thief', d), 'bad_attr');
  assert.equal(reason('POST forum "a" "b"', d), 'bad_attr');
  assert.equal(reason('POST forum "a" "b" re:adam:gossip', d), 'no_open_thread');
  assert.equal(reason(line('t'.repeat(81), 'b'), d), 'too_long');
  assert.equal(reason(line('t', 'b'.repeat(281)), d), 'too_long');
  assert.equal(reason(line('t', 'zobacz http://x.test'), d), 'markup_or_url');
  assert.equal(reason(line('To udowodnione', 'Udowodniono, ze Adam kradl'), d), 'claims_proof');
  assert.equal(reason(line('t', 'lesbijka w klubie'), d), 'excluded_content');
  assert.equal(reason(line('t', 'Wiem, ze Zenon wie wszystko'), d), 'unknown_name');
  const r = WCL.validate([line('a', 'b'), line('c', 'd'), line('e', 'f')].join('\n'), makeCtx(d));
  assert.equal(r.accepted.length, 2);
  assert.equal(r.rejected[0].reason, 'daily_limit');
  assert.equal(reason(line('a', 'b'), Object.assign({ used: { POST: 2 } }, d)), 'daily_limit');
});

test('MAIL rules', () => {
  const d = { task: 'director', addressed: null };
  ok('MAIL org "Wezwanie" "Prosimy o kontakt w sprawie klubu."', d);
  ok('MAIL street "Kartka" "Wiemy, co robisz."', d);
  ok('MAIL wojtek "Hej" "Zadzwon do mnie."', d);
  assert.equal(reason('MAIL ewa "Hej" "x"', d), 'wrong_addressee'); // not in writers
  assert.equal(reason('MAIL zed "Hej" "x"', d), 'unknown_id');
  assert.equal(reason('MAIL org "s" "' + 'b'.repeat(401) + '"', d), 'too_long');
  assert.equal(reason('MAIL org "s" "write to a@b.com"', d), 'markup_or_url');
  assert.equal(reason('MAIL org "s" "he is gay"', Object.assign({ lang: 'en' }, d)), 'excluded_content');
  assert.equal(reason('MAIL org "s"', d), 'bad_attr');
  assert.equal(reason('MAIL org "a" "b"', Object.assign({ used: { MAIL: 2 } }, d)), 'daily_limit');
});

test('NONE rules', () => {
  const c = { task: 'classify', addressed: null };
  const r = WCL.validate('NONE', makeCtx(c));
  assert.equal(r.accepted.length, 1);
  assert.equal(r.none, true);
  assert.equal(r.fallback, false);
  assert.equal(reason('NONE now', c), 'bad_attr');
  assert.equal(reason('NONE'), 'op_not_allowed'); // reply task
});

test('fallback is true exactly when nothing is accepted; stats counts reasons', () => {
  const r = WCL.validate('foo\nSAY nobody "x"\nDROP it', makeCtx());
  assert.equal(r.fallback, true);
  assert.deepEqual(WCL.stats(r), { accepted: 0, rejected: 2, ignored: 1, fallback: true, byReason: { unknown_id: 1, unknown_op: 1 } });
  assert.equal(WCL.validate('', makeCtx()).fallback, true);
  assert.equal(WCL.validate(null).fallback, true);
});

test('validate accepts parsed records and arrays of lines', () => {
  const recs = WCL.parse('SAY adam "hej"').records;
  assert.equal(WCL.validate(recs, makeCtx()).accepted.length, 1);
  assert.equal(WCL.validate(['SAY adam "hej"', 'MEM adam "x"'], makeCtx()).accepted.length, 2);
});

test('beliefs may be a lookup function', () => {
  const fn = (q) => (q.predicate === 'thief' && q.holder === 'tomek' ? { conf: 80 } : null);
  ok('CLAIM tomek>adam adam thief', { task: 'classify', addressed: null, beliefs: fn });
  assert.equal(reason('CLAIM ewa>adam adam thief', { task: 'classify', addressed: null, beliefs: fn }), 'holder_lacks_belief');
});

test('every documented reason code is exported', () => {
  for (const code of ['unknown_op', 'unknown_id', 'bad_attr', 'too_long', 'wrong_lang', 'unknown_name', 'excluded_content', 'unknown_predicate',
    'holder_lacks_belief', 'not_adjacent', 'hop_limit', 'stage_skip', 'stage_beyond_final', 'daily_limit', 'delta_range', 'awareness_too_low',
    'no_such_capture', 'wrong_addressee', 'markup_or_url']) assert.ok(WCL.REASONS.includes(code), code);
});
