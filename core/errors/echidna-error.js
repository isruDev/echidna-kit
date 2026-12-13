// EchidnaError and its subclasses (spec 5.2). Code, area, user text and recovery come
// from the merged catalog registry, so each code's text exists in exactly one place.
// Modules only throw; errors become error.raised in three kit-owned places only:
// runAction, the global handlers, and the bus's per-handler isolation.
import { codeEntry } from '../catalog/registry.js';
import { safeData } from './safe-data.js';

/**
 * An error with a catalog code, plain-words user text and one recovery action.
 *
 * @example
 * throw new RecordsError('RECORDS_FILE_LOCKED', { context: { file: 'used_ids.csv' } });
 */
export class EchidnaError extends Error {
  /**
   * Creates an error for a registered code.
   *
   * @param {string} code - Registered error code, e.g. 'RECORDS_FILE_LOCKED'.
   * @param {import('./types.js').EchidnaErrorOptions} [options] - Message, cause and safe context.
   * @throws {ContractError} CONTRACT_UNKNOWN_NAME when the code is not registered.
   */
  constructor(code, options = {}) {
    const entry = codeEntry(code);
    if (entry === null) {
      throw new ContractError('CONTRACT_UNKNOWN_NAME', { context: { kind: 'error_code', name: code } });
    }
    super(options.message ?? `${code}: ${entry.userMessage}`, 'cause' in options ? { cause: options.cause } : undefined);
    this.name = new.target.name;
    this.code = code;
    this.area = entry.area;
    this.userMessage = entry.userMessage;
    this.recovery = { label: entry.recovery.label, actionId: entry.recovery.actionId };
    this.context = safeData(options.context ?? {});
  }
}

/** Workspace folder problems: picking, permission, locks. */
export class WorkspaceError extends EchidnaError {}

/** Records file problems: chain, truncation, schema, locked file. */
export class RecordsError extends EchidnaError {}

/** Ingest problems: duplicate or unknown files. */
export class IngestError extends EchidnaError {}

/** Backup and restore problems. */
export class BackupError extends EchidnaError {}

/** Contract problems: unknown names, collisions, invalid rows. */
export class ContractError extends EchidnaError {}

/**
 * Turns any thrown value into an EchidnaError.
 *
 * @param {unknown} err - Thrown value.
 * @returns {EchidnaError} The same error when it already is one; otherwise UNEXPECTED
 *   with the value as cause. The message names only the type, never the original text.
 * @example
 * toEchidnaError(new TypeError('x')).code; // 'UNEXPECTED'
 */
export function toEchidnaError(err) {
  if (err instanceof EchidnaError) return err;
  const kind = err instanceof Error ? err.name : typeof err;
  return new EchidnaError('UNEXPECTED', { message: `Unexpected ${kind}`, cause: err });
}
