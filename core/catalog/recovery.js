// Recovery action check: every error code's recovery actionId must have a handler in
// the app's action table (spec 5.2: one big recovery button per error).
import { codeNames, codeEntry } from './registry.js';

/**
 * Lists the recovery actionIds of every registered error code (kit plus app catalogs).
 *
 * @returns {string[]} Unique actionIds, sorted.
 * @example
 * recoveryActionIds(); // ['app.reload', 'backup.run', ...]
 */
export function recoveryActionIds() {
  const ids = new Set();
  for (const code of codeNames()) ids.add(codeEntry(code).recovery.actionId);
  return [...ids].sort();
}

/**
 * Names the recovery actionIds that have no handler.
 *
 * @param {Record<string, unknown>|Map<string, unknown>} table - actionId -> handler (object or Map).
 * @returns {string[]} Missing actionIds, sorted; [] when every action is handled.
 * @example
 * expect(missingRecoveryHandlers(createActionTable())).toEqual([]);
 */
export function missingRecoveryHandlers(table) {
  const missing = [];
  for (const id of recoveryActionIds()) {
    const handler = table instanceof Map ? table.get(id) : table[id];
    if (typeof handler !== 'function') missing.push(id);
  }
  return missing;
}
