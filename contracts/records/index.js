// Every permanent records schema, by file name.
import { USED_IDS } from './used-ids.js';
import { SAMPLES_METADATA } from './samples-metadata.js';
import { ACTIVITY_LOG } from './activity-log.js';
import { STORAGE_LOG } from './storage-log.js';
import { REAGENTS_LOG } from './reagents-log.js';
import { EQUIPMENT_LOG } from './equipment-log.js';
import { LOCATIONS_GRID } from './locations-grid.js';
import { INGEST_LOG } from './ingest-log.js';
import { BACKUP_LOG } from './backup-log.js';
import { AUDIT_LOG } from './audit-log.js';

export { USED_IDS, SAMPLES_METADATA, ACTIVITY_LOG, STORAGE_LOG, REAGENTS_LOG, EQUIPMENT_LOG, LOCATIONS_GRID, INGEST_LOG, BACKUP_LOG, AUDIT_LOG };
export { headerOf, recordSchema, column, enumColumn, utcColumn, idColumn, pipeAligned, LIST_SEPARATOR, ROW_ID, SOURCE_FILE, ROW_HASH } from './columns.js';
export { validateRow } from './validate-row.js';

/**
 * Every records schema by file name.
 *
 * @type {Readonly<Record<string, import('../types.js').RecordSchema>>}
 */
export const RECORD_SCHEMAS = Object.freeze({
  [USED_IDS.file]: USED_IDS,
  [SAMPLES_METADATA.file]: SAMPLES_METADATA,
  [ACTIVITY_LOG.file]: ACTIVITY_LOG,
  [STORAGE_LOG.file]: STORAGE_LOG,
  [REAGENTS_LOG.file]: REAGENTS_LOG,
  [EQUIPMENT_LOG.file]: EQUIPMENT_LOG,
  [LOCATIONS_GRID.file]: LOCATIONS_GRID,
  [INGEST_LOG.file]: INGEST_LOG,
  [BACKUP_LOG.file]: BACKUP_LOG,
  [AUDIT_LOG.file]: AUDIT_LOG,
});
