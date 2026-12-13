// content_hash (spec 4.4): detects unchanged rows across whole-project re-exports,
// independent of file format (CSV and SQLite exports of the same data hash the same).
import { serializeLine } from '../csv/csv-writer.js';
import { sha256Hex } from './sha256.js';

/**
 * Hashes a row's values for the given columns.
 *
 * @param {ReadonlyArray<string>} columns - Column names in contract order.
 * @param {Record<string, string>} row - Values by column name; absent columns count as ''.
 * @returns {Promise<string>} lowercase_hex(SHA-256(UTF-8(serializeLine(values)))).
 * @example
 * await contentHash(FIELD_EXPORT_V2_NAMES, rowFromCsv);
 */
export async function contentHash(columns, row) {
  const values = [];
  for (const name of columns) values.push(Object.hasOwn(row, name) ? (row[name] ?? '') : '');
  return sha256Hex(serializeLine(values));
}
