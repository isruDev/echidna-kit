// storage_log.csv (spec 4.4).
import { ENTITY_TYPES } from '../ids.js';
import { recordSchema, column, enumColumn, utcColumn, idColumn } from './columns.js';

/** Schema of storage_log.csv. */
export const STORAGE_LOG = recordSchema('storage_log.csv', 'timestamp_utc', [
  utcColumn('timestamp_utc'),
  idColumn('item_id', true),
  enumColumn('item_type', ENTITY_TYPES, true),
  idColumn('location_id'),
  column('location_path', 'text', false),
  idColumn('personnel_id'),
  enumColumn('status', ['Stored', 'Checked_Out', 'Consumed', 'Disposed'], true),
  column('notes', 'text', false),
]);
