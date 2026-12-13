// CSV reading through papaparse (parsing only; writing is csv-writer.js).
// Used for records content, field exports and logs. The audit reads bytes with
// record-splitter.js instead and never parses.
import Papa from 'papaparse';
import { ContractError } from '../errors/echidna-error.js';

/** Byte order mark as decoded text. */
const BOM = '\uFEFF';

/**
 * Parses CSV text into rows of fields.
 *
 * @param {string} text - CSV text (LF or CRLF; a leading BOM is ignored).
 * @returns {string[][]} Rows including the header row; blank lines skipped.
 * @throws {ContractError} CONTRACT_ROW_INVALID (reason 'csv_parse') on malformed CSV.
 * @example
 * parseCsv('a,b\n1,2\n'); // [['a','b'],['1','2']]
 */
export function parseCsv(text) {
  const body = text.startsWith(BOM) ? text.slice(1) : text;
  const result = Papa.parse(body, { delimiter: ',', skipEmptyLines: true });
  if (result.errors.length > 0) {
    const first = result.errors[0];
    throw new ContractError('CONTRACT_ROW_INVALID', {
      context: { reason: 'csv_parse', type: String(first.code), row: typeof first.row === 'number' ? first.row : -1 },
    });
  }
  return result.data;
}

/**
 * Parses CSV text with a header row into objects.
 *
 * @param {string} text - CSV text.
 * @returns {import('./types.js').CsvObjects} Header and one object per data row.
 * @throws {ContractError} CONTRACT_ROW_INVALID for malformed CSV, a duplicate column
 *   name (reason 'duplicate_column') or a row with the wrong field count (reason 'column_count').
 * @example
 * parseCsvObjects('id\nA\n').rows[0].id; // 'A'
 */
export function parseCsvObjects(text) {
  const [header = [], ...rows] = parseCsv(text);
  if (new Set(header).size !== header.length) {
    throw new ContractError('CONTRACT_ROW_INVALID', { context: { reason: 'duplicate_column' } });
  }
  const objects = [];
  for (let i = 0; i < rows.length; i += 1) {
    const fields = rows[i];
    if (fields.length !== header.length) {
      throw new ContractError('CONTRACT_ROW_INVALID', {
        context: { reason: 'column_count', row: i + 1, expected: header.length, got: fields.length },
      });
    }
    // No prototype: a header named __proto__ stays an own column.
    const record = Object.create(null);
    for (let c = 0; c < header.length; c += 1) record[header[c]] = fields[c];
    objects.push(record);
  }
  return { header, rows: objects };
}
