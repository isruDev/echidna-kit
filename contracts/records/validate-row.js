// Row validation against a records contract (spec 4.3): run before any write.
import { ContractError } from '../../core/errors/echidna-error.js';
import { isUtcIso } from '../time.js';
import { LIST_SEPARATOR } from './columns.js';

/** Integer cell. */
const INT = /^-?\d+$/;
/** Decimal cell. */
const DECIMAL = /^-?\d+(?:\.\d+)?$/;
/** Calendar date cell. */
const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** SHA-256 hex cell. */
const HEX64 = /^[0-9a-f]{64}$/;
/** Line break characters. */
const LINE_BREAK = /[\r\n]/;
/** Columns assigned by the chain build, never validated here. */
const ASSIGNED = new Set(['row_id', 'row_hash']);

/**
 * Validates one row before it is written.
 *
 * @param {import('../types.js').RecordSchema} schema - Contract.
 * @param {Record<string, string>} row - Row by column name; row_id and row_hash are ignored.
 * @returns {void}
 * @throws {ContractError} CONTRACT_ROW_INVALID with context {file, column, reason}.
 * @example
 * validateRow(RECORD_SCHEMAS['used_ids.csv'], row);
 */
export function validateRow(schema, row) {
  const known = new Set();
  for (const spec of schema.columns) {
    known.add(spec.name);
    if (ASSIGNED.has(spec.name)) continue;
    const value = row[spec.name];
    if (value === undefined || value === '') {
      if (spec.required) fail(schema, spec.name, 'required');
      continue;
    }
    if (typeof value !== 'string') fail(schema, spec.name, 'not_text');
    const reason = checkValue(spec, value);
    if (reason !== null) fail(schema, spec.name, reason);
  }
  for (const key of Object.keys(row)) {
    if (!known.has(key)) fail(schema, key, 'unknown_column');
  }
  for (const check of schema.checks) {
    const reason = check(row);
    if (reason !== null) fail(schema, '', reason);
  }
}

/**
 * Throws the validation error.
 *
 * @param {import('../types.js').RecordSchema} schema - Contract.
 * @param {string} column - Column name, '' for a cross-column rule.
 * @param {string} reason - Reason code.
 * @returns {never} Never returns.
 * @throws {ContractError} Always.
 */
function fail(schema, column, reason) {
  throw new ContractError('CONTRACT_ROW_INVALID', { context: { file: schema.file, column, reason } });
}

/**
 * Checks one non-blank value against its column type.
 *
 * @param {import('../types.js').ColumnSpec} spec - Column.
 * @param {string} value - Non-blank cell text.
 * @returns {string|null} Reason, or null when valid.
 */
function checkValue(spec, value) {
  switch (spec.type) {
    case 'text': return null;
    case 'int': return INT.test(value) ? null : 'not_int';
    case 'decimal': return DECIMAL.test(value) ? null : 'not_decimal';
    case 'utc': return isUtcIso(value) ? null : 'not_utc';
    case 'date': return DATE.test(value) ? null : 'not_date';
    case 'enum': return spec.format.split(LIST_SEPARATOR).includes(value) ? null : 'not_in_enum';
    case 'id': return value.includes(LIST_SEPARATOR) || LINE_BREAK.test(value) ? 'bad_id' : null;
    case 'id_list': return everyItem(value, isListId) ? null : 'bad_id_list';
    case 'num_list': return everyItem(value, isListNumber) ? null : 'bad_num_list';
    case 'sha256': return HEX64.test(value) ? null : 'not_sha256';
    default: return 'unknown_type';
  }
}

/**
 * Tests every item of a pipe list.
 *
 * @param {string} value - Cell text.
 * @param {(item: string) => boolean} test - Item test.
 * @returns {boolean} True when every item passes.
 */
function everyItem(value, test) {
  for (const item of value.split(LIST_SEPARATOR)) {
    if (!test(item)) return false;
  }
  return true;
}

/**
 * Tests one ID inside an ID list.
 *
 * @param {string} item - Item.
 * @returns {boolean} True when not empty and without line breaks.
 */
function isListId(item) {
  return item !== '' && !LINE_BREAK.test(item);
}

/**
 * Tests one number inside a number list (blank allowed: spec 4.4 reagent_usage).
 *
 * @param {string} item - Item.
 * @returns {boolean} True when blank or decimal.
 */
function isListNumber(item) {
  return item === '' || DECIMAL.test(item);
}
