// registerCatalog (spec 5.1): an app adds its own catalogs (src/contracts) at startup.
// All-or-nothing: any collision or malformed name throws and registers nothing.
import { hasEvent, codeEntry, addCatalog } from './registry.js';
import { ContractError } from '../errors/echidna-error.js';
import { EVENT_NAME_RE } from '../../contracts/events.js';
import { ERROR_CODE_RE } from '../../contracts/error-codes.js';

/**
 * Registers an app catalog of events and error codes.
 *
 * @param {import('../../contracts/types.js').Catalog} catalog - The app's events and codes.
 * @returns {void}
 * @throws {ContractError} CONTRACT_NAME_COLLISION when a name is malformed or already
 *   registered (kit or earlier app registration); nothing is registered then.
 * @example
 * registerCatalog({ events: APP_EVENTS, codes: APP_ERROR_CODES });
 */
export function registerCatalog(catalog) {
  const problems = [];
  for (const name of Object.keys(catalog.events ?? {})) {
    if (!EVENT_NAME_RE.test(name) || hasEvent(name)) problems.push(name);
  }
  for (const code of Object.keys(catalog.codes ?? {})) {
    if (!ERROR_CODE_RE.test(code) || codeEntry(code) !== null) problems.push(code);
  }
  if (problems.length > 0) {
    throw new ContractError('CONTRACT_NAME_COLLISION', { context: { names: problems } });
  }
  addCatalog(catalog);
}
