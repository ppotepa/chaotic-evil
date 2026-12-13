// buildPrompt(task, wclInput, {lang, npc}) -> {system, user}. `user` is the WCL input byte for byte.
// The server holds no game state, so everything the model may know is already inside `wclInput`.
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { systemPrompt, TASKS } from './system.mjs';
import { personaCard, NPC_IDS, SIDE, voiceLines } from './personas.mjs';

const require = createRequire(import.meta.url);
const CATALOG_FILE = fileURLToPath(new URL('../../prototype/js/data-catalog.js', import.meta.url));

// Fallback ids from docs/rumour-catalog.md ("Categories and predicates"), grouped by category.
export const BUILTIN_CATALOG = {
  competence: ['slow_on_the_uptake', 'idiot', 'useless_ruins_things', 'bad_at_his_trade'],
  character: ['evasive', 'liar', 'two_faced', 'flatterer', 'arrogant', 'gossip'],
  money: ['slow_to_repay', 'shady', 'swindler', 'took_club_money', 'stingy'],
  theft: ['borrowed_and_kept', 'keeps_others_things', 'thief', 'fence'],
  work: ['looking_for_work', 'was_let_go', 'fired.for_cause', 'took_files', 'sold_the_firm'],
  substances: ['likes_a_drink', 'drinks', 'drunkard', 'smokes_weed', 'gambles_away_money'],
  relationships: ['flirts', 'cheats', 'breaks_up_couples', 'after_the_money'],
  violence: ['short_tempered', 'aggressive', 'threatened_someone', 'beat_someone_up'],
  loyalty: ['tells_the_boss', 'informer', 'sold_the_club', 'lustration_name']
};

/**
 * Catalog as {id: {category, weight}} (the shape of WCL ctx.catalog) or {category: [ids]}.
 * Loads prototype/js/data-catalog.js when it exists and yields an object; else the built-in list.
 * The data file may export the catalog (module.exports, UMD) or nothing usable: then fall back.
 */
export function loadCatalog(file = CATALOG_FILE) {
  try {
    if (existsSync(file)) {
      const mod = require(file);
      const cat = mod?.CATALOG ?? mod?.catalog ?? mod;
      if (cat && typeof cat === 'object' && Object.keys(cat).length) return cat;
    }
  } catch { /* fall through */ }
  return BUILTIN_CATALOG;
}

/** "category: id, id" lines. Accepts {id:{category}} or {category:[ids]}; ids are sorted per category. */
export function catalogHint(catalog = BUILTIN_CATALOG) {
  const groups = {};
  for (const [key, value] of Object.entries(catalog ?? {})) {
    if (Array.isArray(value)) (groups[key] ??= []).push(...value);
    else if (!value?.aboutIt) (groups[value?.category ?? 'other'] ??= []).push(key);   // beliefs about It are not claims
  }
  const ids = id => /^[a-z][a-z0-9_.]*$/.test(id);
  return Object.entries(groups).map(([cat, list]) => `${cat}: ${[...new Set(list)].filter(ids).join(' ')}`).join('\n');
}

const CIRCLES = `CIRCLES: information moves outward one circle at a time: group (the nine friends) -> home (family) -> places (club, hall, firm, school) -> institutions (HR, hall office, board, constable) -> street (shop, bus stop, parish, market) -> beyond town (a national forum). Do not skip circles. A rumour held only inside the group is gossip; reaching institutions has consequences.`;

const SIDE_HINT = `SIDE (only these may act or be named, if they appear in the input; invent none):\n${SIDE.map(s => `${s.id}: ${s.role}; ${s.voice}`).join('\n')}`;

/** npc id from `@TASK <task> npc:<id>` in the input, else null. */
export function npcOf(wclInput) {
  const m = /^@TASK\s+\w+\s+(?:\S+\s+)*?npc:([a-z][a-z0-9_]*)/m.exec(String(wclInput));
  return m ? m[1] : null;
}
export function styleOf(wclInput) {
  const m = /^@NPC\s.*\bstyle:(casual|proper)\b/m.exec(String(wclInput));
  return m ? m[1] : undefined;
}

export function buildPrompt(task, wclInput, { lang = 'pl', npc, catalog } = {}) {
  if (!TASKS.includes(task)) throw new Error('unknown task ' + JSON.stringify(task));
  const parts = [systemPrompt(task, lang)];
  if (task === 'reply') {
    const id = npc ?? npcOf(wclInput);
    if (id && NPC_IDS.includes(id)) parts.push(personaCard(id, { lang, style: styleOf(wclInput) }));
  }
  if (task === 'classify' || task === 'director') parts.push('CATALOG (predicate ids by category):\n' + catalogHint(catalog ?? loadCatalog()));
  if (task === 'director') parts.push(CIRCLES, SIDE_HINT, 'VOICES (NPC to It):\n' + voiceLines());
  let system = parts.join('\n\n');
  const id = npc ?? npcOf(wclInput);
  if (id) system = system.replaceAll('<npc>', id);
  return { system, user: String(wclInput) };
}
