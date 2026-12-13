// Typedefs for core/csv.

/**
 * One record (line) located in a byte buffer, without its line end.
 *
 * @typedef {object} RecordSpan
 * @property {number} start - Byte offset of the first byte of the record.
 * @property {number} end - Byte offset just past the record, before CR LF or LF.
 * @property {'lf'|'crlf'|'none'} lineEnd - The line end that followed; 'none' for an unterminated last record.
 */

/**
 * A parsed CSV with a header row.
 *
 * @typedef {object} CsvObjects
 * @property {string[]} header - Column names in file order.
 * @property {Array<Record<string, string>>} rows - One object per data row, keyed by column name.
 */

export {};
