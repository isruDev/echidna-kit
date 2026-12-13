// Daily lab-event CSV (spec 4.6): eDNALite v3 output, one row per scan or prompt
// answer in scan order. Contract only in milestone 1 (eDNAHub raises
// INGEST_UNSUPPORTED_YET); the parser comes in a later milestone.
import { column, enumColumn, utcColumn, idColumn, headerOf } from './records/columns.js';
import { validateRow } from './records/validate-row.js';

/** pipeline values. */
export const LAB_EVENT_PIPELINES = Object.freeze(['protocol', 'storage']);
/** step values. */
export const LAB_EVENT_STEPS = Object.freeze(['protocol', 'operator', 'apparatus', 'reagent', 'sample', 'location', 'offshoot', 'remainder', 'stop']);
/** remainder_status values. */
export const REMAINDER_STATUSES = Object.freeze(['Retained_Stored', 'Consumed', 'Disposed']);

/**
 * Column that only one step may fill.
 *
 * @type {ReadonlyArray<[string, string]>}
 */
const STEP_ONLY = Object.freeze([['quantity', 'reagent'], ['parent_id', 'offshoot'], ['remainder_status', 'remainder']]);

/**
 * Per-step rule: quantity on reagent rows, parent_id on offshoot rows, remainder_status on remainder rows only.
 *
 * @param {Record<string, string>} row - Row.
 * @returns {string|null} Reason, or null.
 */
function stepColumns(row) {
  for (const [name, step] of STEP_ONLY) {
    if ((row[name] ?? '') !== '' && row.step !== step) return `${name}_only_on_${step}_rows`;
  }
  return null;
}

/** Lab-event contract in RecordSchema shape (no row_id, source_file or row_hash). */
export const LAB_EVENTS = Object.freeze({
  file: 'lab-events.csv',
  actionTimeColumn: 'scanned_at_utc',
  columns: Object.freeze([
    column('scan_seq', 'int', true, 'order within the file'),
    utcColumn('scanned_at_utc'),
    column('device_id', 'text', true, 'random ID of the eDNALite install'),
    column('app_version', 'text', true),
    column('session_id', 'text', true, 'UUID, one per batch session'),
    enumColumn('pipeline', LAB_EVENT_PIPELINES, true),
    enumColumn('step', LAB_EVENT_STEPS, true),
    idColumn('scanned_id'),
    column('quantity', 'decimal', false, 'reagent uses consumed (reagent rows only)'),
    idColumn('parent_id'),
    enumColumn('remainder_status', REMAINDER_STATUSES, false),
    column('notes', 'text', false),
  ]),
  checks: Object.freeze([stepColumns]),
});

/** Header of a lab-event file, in order. */
export const LAB_EVENT_COLUMNS = Object.freeze(headerOf(LAB_EVENTS));

/**
 * Tells whether a CSV header is a lab-event header.
 *
 * @param {ReadonlyArray<string>} header - Column names in file order.
 * @returns {boolean} True when it equals LAB_EVENT_COLUMNS exactly.
 * @example
 * isLabEventsHeader(parseCsv(text)[0]);
 */
export function isLabEventsHeader(header) {
  if (header.length !== LAB_EVENT_COLUMNS.length) return false;
  for (let i = 0; i < header.length; i += 1) {
    if (header[i] !== LAB_EVENT_COLUMNS[i]) return false;
  }
  return true;
}

/**
 * Validates one lab-event row.
 *
 * @param {Record<string, string>} row - Row by column name.
 * @returns {void}
 * @throws {import('../core/errors/echidna-error.js').ContractError} CONTRACT_ROW_INVALID from validateRow.
 * @example
 * validateLabEventRow(row);
 */
export function validateLabEventRow(row) {
  validateRow(LAB_EVENTS, row);
}
