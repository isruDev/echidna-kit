import { describe, it, expect } from 'vitest';
import { RECORD_SCHEMAS, headerOf } from './index.js';
import { FIELD_EXPORT_V2_NAMES } from '../field-export-v2.js';

/**
 * Spec 4.4 columns between row_id and source_file, per file.
 *
 * @type {Record<string, string[]>}
 */
const SPEC = {
  'used_ids.csv': ['id', 'entity_type', 'display_label', 'created_at_utc', 'source_app', 'status'],
  'samples_metadata.csv': ['action_at_utc', 'ingested_at_utc', 'sample_id', 'parent_sample_id', 'sample_class',
    'personnel_id', 'content_hash', ...FIELD_EXPORT_V2_NAMES, 'supersedes_row_id', 'correction_reason'],
  'activity_log.csv': ['event_start_utc', 'event_end_utc', 'event_type', 'sample_id', 'protocol_id', 'personnel_id',
    'reagent_ids', 'reagent_usage', 'equipment_ids', 'offshoot_sample_ids', 'original_remainder_status', 'notes',
    'supersedes_event_id'],
  'storage_log.csv': ['timestamp_utc', 'item_id', 'item_type', 'location_id', 'location_path', 'personnel_id', 'status', 'notes'],
  'reagents_log.csv': ['timestamp_utc', 'reagent_id', 'entry_type', 'reagent_name', 'vendor', 'lot_number', 'expiry_date',
    'total_uses', 'uses_logged', 'remaining_uses', 'location_id', 'personnel_id', 'notes'],
  'equipment_log.csv': ['timestamp_utc', 'equipment_id', 'equipment_name', 'category', 'location_id', 'action_type',
    'linked_sample_ids', 'personnel_id', 'notes'],
  'locations_grid.csv': ['timestamp_utc', 'location_id', 'parent_location_id', 'location_type', 'name', 'temperature_c',
    'grid_row', 'grid_col', 'grid_rows', 'grid_cols', 'notes'],
  'ingest_log.csv': ['ingested_at_utc', 'file_sha256', 'original_name', 'archived_name', 'file_kind', 'rows_read',
    'rows_appended', 'anomalies'],
  'backup_log.csv': ['started_at_utc', 'finished_at_utc', 'policy', 'target', 'archive_name', 'archive_sha256', 'files',
    'verified', 'notes'],
  'audit_log.csv': ['timestamp_utc', 'file', 'kind', 'break_row_from', 'break_row_to', 'anchor_hash', 'acknowledged_by', 'note'],
};

/**
 * Spec 4.4 action-time column per file.
 *
 * @type {Record<string, string>}
 */
const ACTION_TIME = {
  'used_ids.csv': 'created_at_utc',
  'samples_metadata.csv': 'action_at_utc',
  'activity_log.csv': 'event_start_utc',
  'storage_log.csv': 'timestamp_utc',
  'reagents_log.csv': 'timestamp_utc',
  'equipment_log.csv': 'timestamp_utc',
  'locations_grid.csv': 'timestamp_utc',
  'ingest_log.csv': 'ingested_at_utc',
  'backup_log.csv': 'started_at_utc',
  'audit_log.csv': 'timestamp_utc',
};

describe('RECORD_SCHEMAS', () => {
  it('has the ten permanent files', () => {
    expect(Object.keys(RECORD_SCHEMAS).sort()).toEqual(Object.keys(SPEC).sort());
  });

  it.each(Object.keys(SPEC))('%s matches spec 4.4 exactly', (file) => {
    const schema = RECORD_SCHEMAS[file];
    expect(schema.file).toBe(file);
    expect(headerOf(schema)).toEqual(['row_id', ...SPEC[file], 'source_file', 'row_hash']);
    expect(schema.actionTimeColumn).toBe(ACTION_TIME[file]);
    for (const column of schema.columns) {
      expect(Object.keys(column).sort()).toEqual(['format', 'name', 'required', 'type']);
      if (column.name === schema.actionTimeColumn) {
        expect(column).toMatchObject({ type: 'utc', required: true });
      }
    }
  });

  it('carries the spec enums', () => {
    /**
     * Finds a column's format.
     *
     * @param {string} file - Records file.
     * @param {string} name - Column name.
     * @returns {string|undefined} The format.
     */
    function formatOf(file, name) {
      for (const column of RECORD_SCHEMAS[file].columns) if (column.name === name) return column.format;
      return undefined;
    }
    expect(formatOf('used_ids.csv', 'source_app')).toBe('eDNALabel|eDNAHub_Ingest|eDNAHub');
    expect(formatOf('used_ids.csv', 'status')).toBe('Issued|Active|Retired');
    expect(formatOf('samples_metadata.csv', 'sample_class')).toBe('raw_sample|processed_sample');
    expect(formatOf('activity_log.csv', 'event_type'))
      .toBe('Field_Collection|Protocol_Run|Storage_Move|Equipment_Use|Reagent_Update|Correction');
    expect(formatOf('activity_log.csv', 'original_remainder_status')).toBe('Retained_Stored|Consumed|Disposed');
    expect(formatOf('storage_log.csv', 'status')).toBe('Stored|Checked_Out|Consumed|Disposed');
    expect(formatOf('reagents_log.csv', 'entry_type')).toBe('Registered|Usage|Stock_Update');
    expect(formatOf('equipment_log.csv', 'action_type'))
      .toBe('Registered|Used_In_Protocol|Relocated|Maintenance|Calibration_Note');
    expect(formatOf('locations_grid.csv', 'location_type')).toBe('room|bench|fridge|freezer|shelf|rack|box');
    expect(formatOf('backup_log.csv', 'verified')).toBe('yes|no');
    expect(formatOf('audit_log.csv', 'kind')).toBe('chain_break|truncated|header_changed|restored|archive_missing');
  });
});
