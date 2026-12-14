/* WCL: Wierzbin Context Language. Reference implementation (docs/wcl.md), assembled from its parts in this folder:
 * base (tables), parser, encoder (frame builder), excluded (excluded-content filter), text, checks, handlers, validate.
 * Classic scripts in a browser (load the parts first, then this file: window.WCL); require('.../game/wcl/wcl.js') under Node.
 * No DOM, no dependencies, ES2020. Never throws from parse/validate. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    for (const part of ['parser', 'encoder', 'excluded', 'text', 'checks', 'handlers', 'validate']) require('./' + part + '.js');
    module.exports = factory(require('./base.js'));
  } else root.WCL = factory(root.WCL_KIT);
})(this, function (K) {
  'use strict';
  const { VERSION, NPC_IDS, DOMAINS, DOMAIN_FINAL, DIMENSIONS, TASKS, OPS, TASK_OPS, BOAST_SLOTS, BOAST_SIZES, LEGEND_TAKES, REASONS, LIM, DROP_ORDER,
    STANCES, CONCEDES, EXITS, END_REASONS, GIVE_KINDS, planAllows,
    parse, encode, boundary, validate, excludedContent, stats, languageOf } = K;

  return {
    VERSION, NPC_IDS, DOMAINS, DOMAIN_FINAL, DIMENSIONS, TASKS, OPS, TASK_OPS, BOAST_SLOTS, BOAST_SIZES, LEGEND_TAKES, REASONS, LIMITS: LIM, DROP_ORDER,
    STANCES, CONCEDES, EXITS, END_REASONS, GIVE_KINDS, planAllows,
    parse, encode, boundary, validate, excludedContent, stats, languageOf
  };
});
