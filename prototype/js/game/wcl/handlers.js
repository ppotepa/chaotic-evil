/* WCL, the validator's handler of every op kind. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./base.js'));
  else factory(root.WCL_KIT);
})(this, function (K) {
  'use strict';
  const { BOAST_BANNED, BOAST_SIZES, BOAST_SLOTS, DIMENSIONS, LIM, beliefConfs, bump, checkText, cutAtSentence, fail, fold, isInt, knownId, resolveId, knownPredicate, moodOf, outcome, pair, sameLine, shape, useCount } = K;

const HANDLERS = {
    SAY(r, st) {
      const e = shape(r, 2, ['mood']) || (!r.quoted[1] && fail('bad_attr', 'text must be quoted'));
      if (e) return e;
      const npc = r.args[0];
      if (!knownId(st, npc)) return fail('unknown_id', npc);
      if (npc === 'it') return fail('wrong_addressee');
      // A line over the limit keeps its sentences that fit (cutAtSentence); with no such sentence end it stays too long.
      const text = cutAtSentence(r.args[1], LIM.say, LIM.sayCutMin);
      if (st.task === 'director') { if (st.writers && !st.writers.has(npc)) return fail('wrong_addressee'); }
      else if (st.task && npc !== st.addressed) return fail('wrong_addressee');
      const t = checkText(text, st, { max: LIM.say, lang: true, names: true });
      if (t) return t;
      // ctx.said: the person's own earlier lines (from @LAST); saying one again word for word is a stuck loop.
      if (st.said.size && st.said.has(sameLine(text))) return fail('repeated_line');
      return { data: { npc, text, mood: moodOf(st, r.attrs.mood) } };
    },

    // BOAST <slot> "<value>" <size> [claim:"<It's words>"]: It bragged about its own past to the addressed person (classify only).
    BOAST(r, st) {
      const e = shape(r, 3, ['claim']) || (!r.quoted[1] && fail('bad_attr', 'value must be quoted'));
      if (e) return e;
      const [slot, value, size] = r.args;
      if (!BOAST_SLOTS.includes(slot)) return fail('bad_attr', 'slot');
      if (!BOAST_SIZES.includes(size)) return fail('bad_attr', 'size');
      const to = st.addressed;
      if (!to || to === 'it' || !knownId(st, to)) return fail('wrong_addressee');
      const t = checkText(value, st, { max: LIM.boast }) || ('claim' in r.attrs && checkText(r.attrs.claim, st, { max: LIM.boastClaim }));
      if (t) return t;
      if (BOAST_BANNED.test(fold(value + ' ' + (r.attrs.claim || '')))) return fail('excluded_content', 'boast');
      if (useCount(st, 'BOAST:line') >= LIM.boastsPerLine) return fail('daily_limit', 'two per message');
      bump(st, 'BOAST:line');
      return { data: { to, slot, value, size, claim: r.attrs.claim || null } };
    },

    CLAIM(r, st) {
      const e = shape(r, 3, ['ev', 'frame']);
      if (e) return e;
      const p = pair(r.args[0]);
      if (!p) return fail('bad_attr', 'from>to');
      // A person written by name instead of id ("mark", "Marka") is read as the id (ctx.aliases).
      const [from, to] = p.map((x) => resolveId(st, x));
      const subject = resolveId(st, r.args[1]), predicate = r.args[2];
      for (const id of [from, to, subject]) if (!knownId(st, id)) return fail('unknown_id', id);
      if (!knownPredicate(st, predicate)) return fail('unknown_predicate', predicate);
      if ('frame' in r.attrs) {
        const t = checkText(r.attrs.frame, st, { max: LIM.frame, lang: true, names: true });
        if (t) return t;
      }
      if (from !== 'it' && !beliefConfs(st, { holder: from, subject, predicate }).length) return fail('holder_lacks_belief');
      if ('ev' in r.attrs) {
        const cap = st.caps[r.attrs.ev];
        if (!cap) return fail('no_such_capture', r.attrs.ev);
        if (cap.subject !== subject) return fail('capture_mismatch');
      }
      return { data: { from, to, subject, predicate, ev: r.attrs.ev || null, frame: r.attrs.frame || null } };
    },

    SPREAD(r, st) {
      const e = shape(r, 3, []);
      if (e) return e;
      const [subject, predicate] = r.args;
      const p = pair(r.args[2]);
      if (!p || p[0] === p[1]) return fail('bad_attr', 'a>b');
      for (const id of [subject, p[0], p[1]]) if (!knownId(st, id)) return fail('unknown_id', id);
      if (!knownPredicate(st, predicate)) return fail('unknown_predicate', predicate);
      const confs = beliefConfs(st, { holder: p[0], subject, predicate });
      if (!confs.length) return fail('holder_lacks_belief');
      if (Math.max(...confs) < LIM.minSpreadConf) return fail('low_confidence');
      const adj = (a, b) => (st.graph[a] || []).includes(b) || (st.graph[b] || []).includes(a);
      if (!adj(p[0], p[1])) return fail('not_adjacent');
      const key = `${subject}|${predicate}`;
      if (st.hopped.has(key)) return fail('hop_limit');
      st.hopped.add(key);
      return { data: { subject, predicate, from: p[0], to: p[1] } };
    },

    LIFE(r, st) {
      const e = shape(r, 1, ['why', ...Object.keys(st.domains)], ['why']);
      if (e) return e;
      const dk = Object.keys(r.attrs).filter((k) => k !== 'why');
      if (dk.length !== 1 || !(dk[0] in st.domains)) return fail('bad_attr', 'exactly one known domain');
      const npc = r.args[0], domain = dk[0], why = r.attrs.why;
      if (!isInt(r.attrs[domain]) || /^[+-]/.test(r.attrs[domain])) return fail('bad_attr', 'stage');
      const stage = parseInt(r.attrs[domain], 10);
      if (!knownId(st, npc) || npc === 'it') return fail('unknown_id', npc);
      if (!knownPredicate(st, why)) return fail('unknown_predicate', why);
      const rev = st.reversed[npc];
      if (rev && (Array.isArray(rev) ? rev.includes(domain) : rev[domain])) return fail('reversed_domain');
      const lk = npc + '|' + domain;
      const cur = st.local.has(lk) ? st.local.get(lk) : ((st.stages[npc] || {})[domain] || 0);
      if (stage > st.domains[domain]) return fail('stage_beyond_final');
      if (stage <= cur) return fail('stage_not_increase');
      if (stage !== cur + 1) return fail('stage_skip');
      const pred = st.catalog[why];
      if (Array.isArray(pred.domains) && !pred.domains.includes(domain)) return fail('domain_mismatch');
      if (stage > (pred.weight || 0)) return fail('weight_too_low');
      if (!beliefConfs(st, { subject: npc, predicate: why }).some((c) => c >= LIM.minSpreadConf)) return fail('no_supporting_belief');
      if (useCount(st, 'LIFE:' + npc) >= LIM.perDay.LIFE) return fail('daily_limit');
      bump(st, 'LIFE:' + npc);
      st.local.set(lk, stage);
      return { data: { npc, domain, stage, why } };
    },

    SUSPECT(r, st) {
      const e = shape(r, 3, []);
      if (e) return e;
      const [npc, target, d] = r.args;
      if (!knownId(st, npc) || npc === 'it') return fail('unknown_id', npc);
      if (target !== 'it' || !isInt(d)) return fail('bad_attr');
      const delta = parseInt(d, 10);
      if (delta < -1 || delta > 2) return fail('delta_range');
      if (!(st.awareness[npc] >= LIM.minAwareness) && !st.detected.has(npc)) return fail('awareness_too_low');
      if (useCount(st, 'SUSPECT:' + npc) >= LIM.perDay.SUSPECT) return fail('daily_limit');
      bump(st, 'SUSPECT:' + npc);
      return { data: { npc, delta } };
    },

    IMG(r, st) {
      const e = shape(r, 3, []);
      if (e) return e;
      const p = pair(r.args[0]);
      if (!p || p[1] !== 'it') return fail('bad_attr', 'npc>it');
      if (!knownId(st, p[0]) || p[0] === 'it') return fail('unknown_id', p[0]);
      const dim = r.args[1];
      if (!DIMENSIONS.includes(dim) || !isInt(r.args[2])) return fail('bad_attr');
      const delta = parseInt(r.args[2], 10);
      if (Math.abs(delta) > LIM.perDay.IMG) return fail('delta_range');
      const key = `IMG:${p[0]}:${dim}`;
      if (useCount(st, key) + Math.abs(delta) > LIM.perDay.IMG) return fail('daily_limit');
      bump(st, key, Math.abs(delta));
      return { data: { npc: p[0], dim, delta } };
    },

    EXPOSE(r, st) {
      const e = shape(r, 2, ['original'], ['original']);
      if (e) return e;
      const [npc, capId] = r.args;
      const owner = r.attrs.original;
      if (!knownId(st, npc) || npc === 'it') return fail('unknown_id', npc);
      if (!knownId(st, owner)) return fail('unknown_id', owner);
      const cap = st.caps[capId];
      if (!cap) return fail('no_such_capture', capId);
      const owns = (cap.owners || []).includes(npc);
      const reaches = (st.reach[npc] || []).includes(owner);
      const cmp = (st.compared[npc] || []).filter((id) => st.caps[id] && st.caps[id].subject === cap.subject);
      const mismatched = cmp.includes(capId) && cmp.some((id) => st.caps[id].day !== cap.day);
      if (!owns && !reaches && !mismatched) return fail('cannot_reach_original');
      if (!mismatched && !(cap.omitted > 0 || cap.partial)) return fail('capture_not_manipulated');
      return { data: { npc, cap: capId, original: owner } };
    },

    MEM(r, st) {
      const e = shape(r, 2, []) || (!r.quoted[1] && fail('bad_attr', 'capsule must be quoted'));
      if (e) return e;
      const [npc, text] = r.args;
      if (!knownId(st, npc) || npc === 'it') return fail('unknown_id', npc);
      if (st.task !== 'memory' && npc !== st.addressed) return fail('wrong_addressee');
      // Capsules are engine-internal notes: no language or name check (the doc's own example is English in a pl game).
      const t = checkText(text, st, { max: LIM.mem });
      return t || { data: { npc, text } };
    },

    POST(r, st) {
      const e = shape(r, 3, ['re'], ['re']) || (!(r.quoted[1] && r.quoted[2]) && fail('bad_attr', 'title and body must be quoted'));
      if (e) return e;
      const [channel, title, body] = r.args;
      if (channel !== 'forum' && channel !== 'paper') return fail('bad_attr', 'channel');
      const m = /^([a-z][a-z0-9_.]*):([a-z][a-z0-9_.]*)$/.exec(r.attrs.re);
      if (!m) return fail('bad_attr', 're:<subject>:<predicate>');
      for (const [s, max] of [[title, LIM.postTitle], [body, LIM.postBody]]) {
        const t = checkText(s, st, { max, lang: true, names: true, proof: true });
        if (t) return t;
      }
      if (!st.threads.some((th) => th.subject === m[1] && th.predicate === m[2])) return fail('no_open_thread');
      if (useCount(st, 'POST') >= LIM.perDay.POST) return fail('daily_limit');
      bump(st, 'POST');
      return { data: { channel, title, body, subject: m[1], predicate: m[2] } };
    },

    MAIL(r, st) {
      const e = shape(r, 3, []) || (!(r.quoted[1] && r.quoted[2]) && fail('bad_attr', 'subject and body must be quoted'));
      if (e) return e;
      const [sender, subject, body] = r.args;
      if (sender !== 'org' && sender !== 'street') {
        if (!knownId(st, sender) || sender === 'it') return fail('unknown_id', sender);
        if (st.writers && !st.writers.has(sender)) return fail('wrong_addressee');
      }
      for (const [s, max] of [[subject, LIM.mailSubject], [body, LIM.mailBody]]) {
        const t = checkText(s, st, { max, lang: true, names: true, proof: true });
        if (t) return t;
      }
      if (useCount(st, 'MAIL') >= LIM.perDay.MAIL) return fail('daily_limit');
      bump(st, 'MAIL');
      return { data: { sender, subject, body } };
    },

    // Outcome ops (docs/game-model.md 7.4): only the addressed person, only what ctx.plan allows.
    AGREE(r, st) { return outcome(r, st, 'AGREE', 2, []); },
    GIVE(r, st) { return outcome(r, st, 'GIVE', 3, []); },
    PROMISE(r, st) { return outcome(r, st, 'PROMISE', 2, ['day'], ['day']); },
    END(r, st) { return outcome(r, st, 'END', 2, []); },

    NONE(r) {
      return r.args.length || Object.keys(r.attrs).length ? fail('bad_attr', 'NONE takes no arguments') : { data: {} };
    }
  };

  Object.assign(K, { HANDLERS });
  return K;
});
