// backup_log.csv (spec 4.4, 6.4).
import { recordSchema, column, enumColumn, utcColumn } from './columns.js';

/** Schema of backup_log.csv. */
export const BACKUP_LOG = recordSchema('backup_log.csv', 'started_at_utc', [
  utcColumn('started_at_utc'),
  utcColumn('finished_at_utc', false),
  column('policy', 'text', true),
  column('target', 'text', true),
  column('archive_name', 'text', true),
  column('archive_sha256', 'sha256', false),
  column('files', 'int', false),
  enumColumn('verified', ['yes', 'no'], true),
  column('notes', 'text', false),
]);
