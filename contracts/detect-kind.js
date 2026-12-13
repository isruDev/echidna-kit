// File kind detection for ingest (spec 4.5, 6.3 step 3). eDNAHub maps null to
// INGEST_UNKNOWN_FORMAT and labEventsCsv to INGEST_UNSUPPORTED_YET.
import { isFieldExportV2Header, SQLITE_TABLE } from './field-export-v2.js';
import { isLabEventsHeader } from './lab-events.js';

/** File kinds; also the ingest_log.file_kind values. */
export const FILE_KINDS = Object.freeze({
  fieldExportV2Csv: 'field-export-v2-csv',
  fieldExportV2Sqlite: 'field-export-v2-sqlite',
  labEventsCsv: 'lab-events-csv',
});

/**
 * Detects the kind of a CSV file from its header.
 *
 * @param {ReadonlyArray<string>} header - Header fields.
 * @returns {string|null} A FILE_KINDS value, or null when unknown.
 * @example
 * detectCsvKind(parseCsv(text)[0]); // 'field-export-v2-csv'
 */
export function detectCsvKind(header) {
  if (isFieldExportV2Header(header)) return FILE_KINDS.fieldExportV2Csv;
  if (isLabEventsHeader(header)) return FILE_KINDS.labEventsCsv;
  return null;
}

/**
 * Detects the kind of a SQLite file from its tables.
 *
 * @param {Record<string, ReadonlyArray<string>>} tables - Column names per table.
 * @returns {string|null} FILE_KINDS.fieldExportV2Sqlite when a `samples` table has a v2 header, else null.
 * @example
 * detectSqliteKind({ samples: columns });
 */
export function detectSqliteKind(tables) {
  const columns = tables[SQLITE_TABLE];
  return columns && isFieldExportV2Header(columns) ? FILE_KINDS.fieldExportV2Sqlite : null;
}
