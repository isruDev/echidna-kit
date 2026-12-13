// The merged catalog registry: kit events and codes, plus each app catalog added at
// startup. The bus and EchidnaError validate every name against it. This file has
// no checks; register-catalog.js validates before calling addCatalog().
import { KIT_EVENTS } from '../../contracts/events.js';
import { KIT_ERROR_CODES } from '../../contracts/error-codes.js';

/**
 * Registered events by name.
 *
 * @type {Map<string, import('../../contracts/types.js').EventEntry>}
 */
let events = new Map();

/**
 * Registered error codes by code.
 *
 * @type {Map<string, import('../../contracts/types.js').ErrorCodeEntry>}
 */
let codes = new Map();

/**
 * Drops every app registration and keeps the kit catalogs (startup state; tests use it in afterEach).
 *
 * @returns {void}
 * @example
 * afterEach(resetCatalog);
 */
export function resetCatalog() {
  events = new Map(Object.entries(KIT_EVENTS));
  codes = new Map(Object.entries(KIT_ERROR_CODES));
}

resetCatalog();

/**
 * Tells whether an event name is registered.
 *
 * @param {string} name - Event name.
 * @returns {boolean} True when registered.
 * @example
 * hasEvent('error.raised'); // true
 */
export function hasEvent(name) {
  return events.has(name);
}

/**
 * Looks up an event entry.
 *
 * @param {string} name - Event name.
 * @returns {import('../../contracts/types.js').EventEntry|null} The entry, or null.
 * @example
 * eventEntry('backup.completed')?.payload; // 'BackupCompletedPayload'
 */
export function eventEntry(name) {
  return events.get(name) ?? null;
}

/**
 * Looks up an error code entry.
 *
 * @param {string} code - Error code.
 * @returns {import('../../contracts/types.js').ErrorCodeEntry|null} The entry, or null.
 * @example
 * codeEntry('RECORDS_FILE_LOCKED')?.recovery.label; // 'Retry'
 */
export function codeEntry(code) {
  return codes.get(code) ?? null;
}

/**
 * Lists registered event names.
 *
 * @returns {string[]} Sorted names.
 * @example
 * eventNames().includes('backup.due'); // true
 */
export function eventNames() {
  return [...events.keys()].sort();
}

/**
 * Lists registered error codes.
 *
 * @returns {string[]} Sorted codes.
 * @example
 * codeNames().includes('UNEXPECTED'); // true
 */
export function codeNames() {
  return [...codes.keys()].sort();
}

/**
 * Adds a catalog without checks. Use registerCatalog() (core/catalog) instead.
 *
 * @param {import('../../contracts/types.js').Catalog} catalog - Events and codes to add.
 * @returns {void}
 * @example
 * addCatalog({ events: {}, codes: {} });
 */
export function addCatalog(catalog) {
  for (const [name, entry] of Object.entries(catalog.events ?? {})) events.set(name, entry);
  for (const [code, entry] of Object.entries(catalog.codes ?? {})) codes.set(code, entry);
}
