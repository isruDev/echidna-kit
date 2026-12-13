// audit_log.csv (spec 4.4, 6.2): breaks, acknowledgements (anchor_hash) and restores.
import { recordSchema, column, enumColumn, utcColumn } from './columns.js';

/** Schema of audit_log.csv. */
export const AUDIT_LOG = recordSchema('audit_log.csv', 'timestamp_utc', [
  utcColumn('timestamp_utc'),
  column('file', 'text', true),
  enumColumn('kind', ['chain_break', 'truncated', 'header_changed', 'restored'], true),
  column('break_row_from', 'int', false),
  column('break_row_to', 'int', false),
  column('anchor_hash', 'sha256', false, 'stored row_hash of break_row_to'),
  column('acknowledged_by', 'text', false),
  column('note', 'text', false),
]);
