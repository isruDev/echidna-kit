// Column builders shared by every records schema (spec 4.3 shared columns).

/** Separator of list values inside one cell (not for eDNALite v2 columns). */
export const LIST_SEPARATOR = '|';

/**
 * Builds a frozen column spec.
 *
 * @param {string} name - Column name.
 * @param {import('../types.js').ColumnType} type - Value type.
 * @param {boolean} required - True: never blank.
 * @param {string} [format] - Format note, or enum values joined by '|'.
 * @returns {import('../types.js').ColumnSpec} The column.
 * @example
 * column('notes', 'text', false);
 */
export function column(name, type, required, format = '') {
  return Object.freeze({ name, type, required, format });
}

/**
 * Builds an enum column.
 *
 * @param {string} name - Column name.
 * @param {ReadonlyArray<string>} values - Allowed values.
 * @param {boolean} required - True: never blank.
 * @returns {import('../types.js').ColumnSpec} The column.
 * @example
 * enumColumn('status', ['Issued', 'Active', 'Retired'], true);
 */
export function enumColumn(name, values, required) {
  return column(name, 'enum', required, values.join(LIST_SEPARATOR));
}

/**
 * Builds a UTC action-time column.
 *
 * @param {string} name - Column name.
 * @param {boolean} [required] - Default true.
 * @returns {import('../types.js').ColumnSpec} The column.
 * @example
 * utcColumn('timestamp_utc');
 */
export function utcColumn(name, required = true) {
  return column(name, 'utc', required, 'YYYY-MM-DDTHH:MM:SSZ');
}

/**
 * Builds an ID column.
 *
 * @param {string} name - Column name.
 * @param {boolean} [required] - Default false.
 * @returns {import('../types.js').ColumnSpec} The column.
 * @example
 * idColumn('sample_id', true);
 */
export function idColumn(name, required = false) {
  return column(name, 'id', required, 'ID; no | or line break');
}

/** First column of every records file. */
export const ROW_ID = column('row_id', 'int', true, 'monotonic integer from 1');
/** Second-to-last column: archived file name, or eDNAHub. */
export const SOURCE_FILE = column('source_file', 'text', true, 'archived name in ingestion/processed, or eDNAHub');
/** Last column: the chain hash. */
export const ROW_HASH = column('row_hash', 'sha256', true, 'lowercase hex SHA-256 chain hash');

/**
 * Builds a records schema with the shared first and last columns.
 *
 * @param {string} file - File name.
 * @param {string} actionTimeColumn - Action-time column name.
 * @param {ReadonlyArray<import('../types.js').ColumnSpec>} middle - Columns between row_id and source_file.
 * @param {ReadonlyArray<import('../types.js').RowCheck>} [checks] - Cross-column rules.
 * @returns {import('../types.js').RecordSchema} Frozen schema.
 * @example
 * recordSchema('audit_log.csv', 'timestamp_utc', [utcColumn('timestamp_utc')]);
 */
export function recordSchema(file, actionTimeColumn, middle, checks = []) {
  return Object.freeze({
    file,
    actionTimeColumn,
    columns: Object.freeze([ROW_ID, ...middle, SOURCE_FILE, ROW_HASH]),
    checks: Object.freeze([...checks]),
  });
}

/**
 * Lists a schema's header.
 *
 * @param {import('../types.js').RecordSchema} schema - Schema.
 * @returns {string[]} Column names in file order.
 * @example
 * serializeLine(headerOf(USED_IDS));
 */
export function headerOf(schema) {
  const names = [];
  for (const spec of schema.columns) names.push(spec.name);
  return names;
}

/**
 * Builds a rule: a pipe list must have as many items as another pipe list.
 *
 * @param {string} listColumn - The reference list (e.g. reagent_ids).
 * @param {string} alignedColumn - The list aligned with it (e.g. reagent_usage); blank passes.
 * @returns {import('../types.js').RowCheck} The rule.
 * @example
 * pipeAligned('reagent_ids', 'reagent_usage');
 */
export function pipeAligned(listColumn, alignedColumn) {
  /**
   * Checks the alignment.
   *
   * @param {Record<string, string>} row - Row.
   * @returns {string|null} Reason, or null.
   */
  function check(row) {
    const aligned = row[alignedColumn] ?? '';
    if (aligned === '') return null;
    const count = (row[listColumn] ?? '').split(LIST_SEPARATOR).length;
    return aligned.split(LIST_SEPARATOR).length === count ? null : `${alignedColumn}_not_aligned_with_${listColumn}`;
  }
  return check;
}
