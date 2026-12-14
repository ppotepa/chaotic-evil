/* WCL, validate: judges every line of the model's answer on its own; stats. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./base.js'));
  else factory(root.WCL_KIT);
})(this, function (K) {
  'use strict';
  const { HANDLERS, OPS, TASK_OPS, fail, parse, prepare } = K;

/* validate(textOrRecords, ctx) -> {accepted, rejected, fallback, none, ignored}
   * Never throws. Every op line is judged on its own; ctx is never mutated. */
  function validate(input, ctx) {
    const res = { accepted: [], rejected: [], fallback: true, none: false, ignored: [] };
    try {
      let parsed;
      if (Array.isArray(input)) {
        parsed = input.length && typeof input[0] === 'string' ? parse(input.join('\n')) : { records: input, errors: [], ignored: [] };
      } else parsed = parse(input);
      res.ignored = parsed.ignored || [];
      for (const er of parsed.errors) res.rejected.push({ line: er.line, raw: '', reason: er.reason });
      const st = prepare(ctx);
      const allowed = st.task && TASK_OPS[st.task] ? TASK_OPS[st.task] : OPS;
      let n = 0;
      for (const r of parsed.records) {
        const verdict = (() => {
          if (!r || typeof r.kind !== 'string' || !OPS.includes(r.kind)) return fail('unknown_op');
          if (!allowed.includes(r.kind)) return fail('op_not_allowed');
          if (++n > st.maxOps) return fail('too_many_ops');
          try { return HANDLERS[r.kind](r, st); } catch (e) { return fail('bad_attr', 'internal: ' + e.message); }
        })();
        if (verdict.reason) res.rejected.push({ line: r && r.line, raw: r && r.raw, reason: verdict.reason, detail: verdict.detail });
        else res.accepted.push(Object.assign({}, r, { data: verdict.data }));
      }
      res.rejected.sort((a, b) => a.line - b.line);
      res.fallback = res.accepted.length === 0;
      // classify: anything that is not an accepted CLAIM means "no catalog claim in the text".
      res.none = st.task === 'classify' && !res.accepted.some((o) => o.kind === 'CLAIM');
    } catch (e) {
      res.accepted = []; res.fallback = true;
      res.rejected.push({ line: 0, raw: '', reason: 'bad_attr', detail: 'internal: ' + e.message });
    }
    return res;
  }
function stats(result) {
    const byReason = {};
    for (const r of (result && result.rejected) || []) byReason[r.reason] = (byReason[r.reason] || 0) + 1;
    return {
      accepted: ((result && result.accepted) || []).length,
      rejected: ((result && result.rejected) || []).length,
      ignored: ((result && result.ignored) || []).length,
      fallback: !!(result && result.fallback),
      byReason
    };
  }

  Object.assign(K, { validate, stats });
  return K;
});
