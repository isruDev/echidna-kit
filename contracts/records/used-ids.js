// used_ids.csv (spec 4.4): every ID ever issued or seen.
import { ENTITY_TYPES } from '../ids.js';
import { recordSchema, column, enumColumn, utcColumn, idColumn } from './columns.js';

/** Schema of used_ids.csv. */
export const USED_IDS = recordSchema('used_ids.csv', 'created_at_utc', [
  idColumn('id', true),
  enumColumn('entity_type', ENTITY_TYPES, true),
  column('display_label', 'text', false),
  utcColumn('created_at_utc'),
  enumColumn('source_app', ['eDNALabel', 'eDNAHub_Ingest', 'eDNAHub'], true),
  enumColumn('status', ['Issued', 'Active', 'Retired'], true),
]);
