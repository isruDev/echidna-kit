// equipment_log.csv (spec 4.4).
import { recordSchema, column, enumColumn, utcColumn, idColumn } from './columns.js';

/** Schema of equipment_log.csv. */
export const EQUIPMENT_LOG = recordSchema('equipment_log.csv', 'timestamp_utc', [
  utcColumn('timestamp_utc'),
  idColumn('equipment_id', true),
  column('equipment_name', 'text', false),
  column('category', 'text', false),
  idColumn('location_id'),
  enumColumn('action_type', ['Registered', 'Used_In_Protocol', 'Relocated', 'Maintenance', 'Calibration_Note'], true),
  column('linked_sample_ids', 'id_list', false, 'IDs joined by |'),
  idColumn('personnel_id'),
  column('notes', 'text', false),
]);
