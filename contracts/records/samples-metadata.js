// samples_metadata.csv (spec 4.4): one row per new or changed sample state.
import { FIELD_EXPORT_V2_NAMES } from '../field-export-v2.js';
import { recordSchema, column, enumColumn, utcColumn, idColumn } from './columns.js';

/**
 * The v2 columns as optional text columns, in export order.
 *
 * @returns {import('../types.js').ColumnSpec[]} Columns.
 */
function v2Columns() {
  const columns = [];
  for (const name of FIELD_EXPORT_V2_NAMES) columns.push(column(name, 'text', false, 'eDNALite v2 cell, as exported'));
  return columns;
}

/** Schema of samples_metadata.csv. */
export const SAMPLES_METADATA = recordSchema('samples_metadata.csv', 'action_at_utc', [
  utcColumn('action_at_utc'),
  utcColumn('ingested_at_utc', false),
  idColumn('sample_id', true),
  idColumn('parent_sample_id'),
  enumColumn('sample_class', ['raw_sample', 'processed_sample'], true),
  idColumn('personnel_id'),
  column('content_hash', 'sha256', true, 'SHA-256 of the v2 columns (spec 4.4)'),
  ...v2Columns(),
  column('supersedes_row_id', 'int', false, 'row_id of the corrected row (audit trail only)'),
  column('correction_reason', 'text', false),
]);
