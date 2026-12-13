// reagents_log.csv (spec 4.4; handoff reagent model: total_uses optional, newer Stock_Update wins).
import { recordSchema, column, enumColumn, utcColumn, idColumn } from './columns.js';

/** Schema of reagents_log.csv. */
export const REAGENTS_LOG = recordSchema('reagents_log.csv', 'timestamp_utc', [
  utcColumn('timestamp_utc'),
  idColumn('reagent_id', true),
  enumColumn('entry_type', ['Registered', 'Usage', 'Stock_Update'], true),
  column('reagent_name', 'text', false),
  column('vendor', 'text', false),
  column('lot_number', 'text', false),
  column('expiry_date', 'date', false, 'YYYY-MM-DD'),
  column('total_uses', 'int', false),
  column('uses_logged', 'int', false),
  column('remaining_uses', 'int', false, 'blank when total_uses was never given'),
  idColumn('location_id'),
  idColumn('personnel_id'),
  column('notes', 'text', false),
]);
