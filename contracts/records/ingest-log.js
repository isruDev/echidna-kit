// ingest_log.csv (spec 4.4, 6.2). rows_read is blank on rows rebuilt after a restore.
import { recordSchema, column, utcColumn } from './columns.js';

/** Schema of ingest_log.csv. */
export const INGEST_LOG = recordSchema('ingest_log.csv', 'ingested_at_utc', [
  utcColumn('ingested_at_utc'),
  column('file_sha256', 'sha256', true, 'SHA-256 of the original file'),
  column('original_name', 'text', true),
  column('archived_name', 'text', true, '<UTC>_<sha8>_<original name>'),
  column('file_kind', 'text', true),
  column('rows_read', 'int', false),
  column('rows_appended', 'int', false),
  column('anomalies', 'text', false),
]);
