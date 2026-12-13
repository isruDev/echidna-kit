import { describe, it, expect } from 'vitest';
import { validateRow } from './validate-row.js';
import { RECORD_SCHEMAS } from './index.js';

/**
 * Runs a function and returns what it throws.
 *
 * @param {() => void} fn - Function expected to throw.
 * @returns {{ code?: string, context?: Record<string, unknown> }|null} The thrown error, or null.
 */
function errorOf(fn) {
  try {
    fn();
  } catch (err) {
    return err;
  }
  return null;
}

/** A valid used_ids row (row_id and row_hash are assigned later). */
const USED = {
  id: 'lo 003_b', entity_type: 'raw_sample', display_label: '', created_at_utc: '2026-12-10T12:00:00Z',
  source_app: 'eDNAHub_Ingest', status: 'Active', source_file: '20261210T120000Z_ab12cd34_aquatic.csv',
};

/** A valid activity_log row. */
const ACTIVITY = {
  event_start_utc: '2026-12-10T12:00:00Z', event_type: 'Protocol_Run', sample_id: 'SMP-26-0041',
  reagent_ids: 'RGT-26-KIT09|RGT-26-ETOH04', reagent_usage: '1|', source_file: 'eDNAHub',
};

describe('validateRow', () => {
  it('accepts valid rows, blanks in optional columns included', () => {
    expect(validateRow(RECORD_SCHEMAS['used_ids.csv'], USED)).toBeUndefined();
    expect(validateRow(RECORD_SCHEMAS['activity_log.csv'], ACTIVITY)).toBeUndefined();
  });

  it('accepts an audit_log archive_missing row with blank range and anchor', () => {
    const row = {
      timestamp_utc: '2026-12-10T12:00:00Z', file: 'samples_metadata.csv', kind: 'archive_missing',
      break_row_from: '', break_row_to: '', anchor_hash: '', acknowledged_by: '', note: 'export and archive gone',
      source_file: 'eDNAHub',
    };
    expect(validateRow(RECORD_SCHEMAS['audit_log.csv'], row)).toBeUndefined();
  });

  it('names file, column and reason, never the value', () => {
    const err = errorOf(validateRow.bind(null, RECORD_SCHEMAS['used_ids.csv'], { ...USED, status: 'Lost' }));
    expect(err?.code).toBe('CONTRACT_ROW_INVALID');
    expect(err?.context).toEqual({ file: 'used_ids.csv', column: 'status', reason: 'not_in_enum' });
  });

  it.each([
    ['used_ids.csv', { ...USED, id: '' }, 'id', 'required'],
    ['used_ids.csv', { ...USED, created_at_utc: '2026-12-10 12:00' }, 'created_at_utc', 'not_utc'],
    ['used_ids.csv', { ...USED, id: 'a|b' }, 'id', 'bad_id'],
    ['used_ids.csv', { ...USED, color: 'red' }, 'color', 'unknown_column'],
    ['backup_log.csv', { started_at_utc: '2026-12-10T12:00:00Z', policy: 'monthly', target: 'usb', archive_name: 'a.zip', verified: 'yes', archive_sha256: 'XYZ', source_file: 'eDNAHub' }, 'archive_sha256', 'not_sha256'],
    ['reagents_log.csv', { timestamp_utc: '2026-12-10T12:00:00Z', reagent_id: 'RGT-1', entry_type: 'Usage', uses_logged: '1.5', source_file: 'eDNAHub' }, 'uses_logged', 'not_int'],
    ['reagents_log.csv', { timestamp_utc: '2026-12-10T12:00:00Z', reagent_id: 'RGT-1', entry_type: 'Registered', expiry_date: '12/2027', source_file: 'eDNAHub' }, 'expiry_date', 'not_date'],
    ['locations_grid.csv', { timestamp_utc: '2026-12-10T12:00:00Z', location_id: 'LOC-F80A', location_type: 'freezer', temperature_c: 'cold', source_file: 'eDNAHub' }, 'temperature_c', 'not_decimal'],
    ['activity_log.csv', { ...ACTIVITY, reagent_ids: 'RGT-1||RGT-2' }, 'reagent_ids', 'bad_id_list'],
    ['activity_log.csv', { ...ACTIVITY, reagent_usage: '1|x' }, 'reagent_usage', 'bad_num_list'],
    ['activity_log.csv', { ...ACTIVITY, reagent_usage: '1|2|3' }, '', 'reagent_usage_not_aligned_with_reagent_ids'],
  ])('rejects %s with column %j reason %s', (file, row, column, reason) => {
    const err = errorOf(validateRow.bind(null, RECORD_SCHEMAS[file], row));
    expect(err?.context).toMatchObject({ column, reason });
  });
});
