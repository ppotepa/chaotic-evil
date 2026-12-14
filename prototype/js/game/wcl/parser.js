/* WCL, the parser: text to records. Never throws. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./base.js'));
  else factory(root.WCL_KIT);
})(this, function (K) {
  'use strict';
  const { KIND_RE, LIM, isWs } = K;

/* ------------------------------------------------------------------ parser */

  // Splits one line into tokens. Returns {tokens, error}. A token is
  // {key|null, value, quoted}. Quotes only open at token start or right after "key:".
  function tokenize(s) {
    const tokens = [];
    const n = s.length;
    let i = 0;
    while (i < n) {
      while (i < n && isWs(s[i])) i++;
      if (i >= n) break;
      let head = '';
      let tok = null;
      while (i < n && !isWs(s[i])) {
        if (s[i] === '"') {
          if (head !== '' && !/^[a-z_][a-z0-9_]*:$/.test(head)) return { tokens, error: 'bad_token' };
          let j = i + 1;
          let val = '';
          let closed = false;
          while (j < n) {
            if (s[j] === '\\' && s[j + 1] === '"') { val += '"'; j += 2; continue; }
            if (s[j] === '"') { closed = true; j++; break; }
            val += s[j++]; // a lone backslash is literal: no other escapes
          }
          if (!closed) return { tokens, error: 'unterminated_string' };
          if (j < n && !isWs(s[j])) return { tokens, error: 'bad_token' };
          tok = { key: head ? head.slice(0, -1) : null, value: val, quoted: true };
          i = j;
          break;
        }
        head += s[i++];
      }
      if (!tok) {
        const m = /^([a-z_][a-z0-9_]*):([\s\S]+)$/.exec(head);
        tok = m ? { key: m[1], value: m[2], quoted: false } : { key: null, value: head, quoted: false };
      }
      tokens.push(tok);
    }
    return { tokens, error: null };
  }
/* parse(text) -> {records, errors, ignored}
   * records: {kind, args[], quoted[], attrs{}, line, raw}. Lines that do not start with an
   * op-shaped word are prose: reported in `ignored`, never an error. If a ``` fence is present
   * only its first block is read. */
  function parse(text) {
    const out = { records: [], errors: [], ignored: [] };
    let src = typeof text === 'string' ? text : '';
    if (src.length > LIM.maxInput) {
      src = src.slice(0, LIM.maxInput);
      out.errors.push({ line: 0, reason: 'input_too_large' });
    }
    let lines = src.split(/\r\n|\r|\n/);
    if (lines.length > LIM.maxLines) {
      lines = lines.slice(0, LIM.maxLines);
      out.errors.push({ line: 0, reason: 'too_many_lines' });
    }
    const fenced = (l) => /^\s*```/.test(l);
    const first = lines.findIndex(fenced);
    let from = 0;
    let to = lines.length;
    if (first >= 0) {
      from = first + 1;
      const close = lines.findIndex((l, k) => k > first && fenced(l));
      if (close >= 0) to = close;
    }
    lines.forEach((raw, idx) => {
      const line = idx + 1;
      const t = raw.trim();
      if (t === '' || t.startsWith('#') || fenced(raw)) return;
      const kindWord = t.split(/\s/, 1)[0];
      if (idx < from || idx >= to || fenced(raw) || !KIND_RE.test(kindWord)) {
        out.ignored.push({ line, raw });
        return;
      }
      if (raw.length > LIM.maxLine) { out.errors.push({ line, reason: 'line_too_long' }); return; }
      const { tokens, error } = tokenize(t);
      if (error) { out.errors.push({ line, reason: error }); return; }
      const rec = { kind: tokens[0].value, args: [], quoted: [], attrs: {}, line, raw: t };
      for (const tk of tokens.slice(1)) {
        if (tk.key !== null) {
          if (Object.prototype.hasOwnProperty.call(rec.attrs, tk.key)) { rec.dup = true; }
          else rec.attrs[tk.key] = tk.value;
        } else { rec.args.push(tk.value); rec.quoted.push(tk.quoted); }
      }
      if (rec.dup) { out.errors.push({ line, reason: 'duplicate_attr' }); return; }
      out.records.push(rec);
    });
    return out;
  }

  Object.assign(K, { parse });
  return K;
});
