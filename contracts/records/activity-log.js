// activity_log.csv (spec 4.4).
import { recordSchema, column, enumColumn, utcColumn, idColumn, pipeAligned } from './columns.js';

/** Schema of activity_log.csv; reagent_usage is pipe-aligned with reagent_ids. */
export const ACTIVITY_LOG = recordSchema('activity_log.csv', 'event_start_utc', [
  utcColumn('event_start_utc'),
  utcColumn('event_end_utc', false),
  enumColumn('event_type', ['Field_Collection', 'Protocol_Run', 'Storage_Move', 'Equipment_Use', 'Reagent_Update', 'Correction'], true),
  idColumn('sample_id'),
  idColumn('protocol_id'),
  idColumn('personnel_id'),
  column('reagent_ids', 'id_list', false, 'IDs joined by |'),
  column('reagent_usage', 'num_list', false, 'numbers joined by |, aligned with reagent_ids; blank items allowed'),
  column('equipment_ids', 'id_list', false, 'IDs joined by |'),
  column('offshoot_sample_ids', 'id_list', false, 'IDs joined by |'),
  enumColumn('original_remainder_status', ['Retained_Stored', 'Consumed', 'Disposed'], false),
  column('notes', 'text', false),
  column('supersedes_event_id', 'int', false, 'row_id of the corrected activity_log row'),
], [pipeAligned('reagent_ids', 'reagent_usage')]);
