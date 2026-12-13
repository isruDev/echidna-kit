// The kit's own CSV serializer (spec 4.3). papaparse is never used for writing:
// the exact bytes are part of the row_hash, so the rule is fixed here.

/** Characters that force quoting anywhere in a field. */
const SPECIAL = /[",\r\n]/;

/**
 * Serializes one field.
 *
 * @param {string|number} value - Field value; numbers are written with String().
 * @returns {string} The field bare, or quoted with inner quotes doubled when it contains
 *   `,` `"` CR or LF, or starts or ends with a space (U+0020).
 * @example
 * quoteField('a,b'); // '"a,b"'
 * quoteField(' x');  // '" x"'
 */
export function quoteField(value) {
  const text = String(value);
  const needsQuotes = SPECIAL.test(text) || text.startsWith(' ') || text.endsWith(' ');
  return needsQuotes ? `"${text.replaceAll('"', '""')}"` : text;
}

/**
 * Serializes one line without its line end.
 *
 * @param {ReadonlyArray<string|number>} values - Field values in column order.
 * @returns {string} Fields joined by ','.
 * @example
 * serializeLine(['1', 'a,b']); // '1,"a,b"'
 */
export function serializeLine(values) {
  const fields = [];
  for (const value of values) fields.push(quoteField(value));
  return fields.join(',');
}

/**
 * Serializes a whole CSV.
 *
 * @param {ReadonlyArray<string>} header - Column names.
 * @param {ReadonlyArray<ReadonlyArray<string|number>>} rows - Rows in column order.
 * @returns {string} Header line then one line per row, each followed by LF.
 * @example
 * serializeCsv(['a'], [['1']]); // 'a\n1\n'
 */
export function serializeCsv(header, rows) {
  let text = `${serializeLine(header)}\n`;
  for (const row of rows) text += `${serializeLine(row)}\n`;
  return text;
}
