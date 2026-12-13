import { describe, it, expect } from 'vitest';
import {
  FIELD_EXPORT_V2_COLUMNS, FIELD_EXPORT_V2_NAMES, FIELD_EXPORT_V2_ALWAYS, isFieldExportV2Header,
  newestEditTime, parseCollectionDate, deriveActionTime, fieldExportContentHash,
} from './field-export-v2.js';
import { contentHash } from '../core/hash/index.js';

/** Header of eDNALite's examples/aquatic.csv (v2.0.0). */
const AQUATIC_HEADER = 'samp_name,project_name,collection_date,lat_lon,geodeticDatum,recordedBy,geo_loc_name,env_broad_scale,env_local_scale,env_medium,preparations,dynamicProperties,samp_collect_device,samp_vol_we_dna_ext,size_frac,samp_store_sol,samp_store_temp,samp_stor_device,temp,ph,conduc,turbidity,depth,misc_param,edit_log'.split(',');

describe('columns', () => {
  it('copies the 33 eDNALite v2 columns in order', () => {
    expect(FIELD_EXPORT_V2_COLUMNS).toHaveLength(33);
    expect(FIELD_EXPORT_V2_NAMES[0]).toBe('samp_name');
    expect(FIELD_EXPORT_V2_NAMES.slice(-2)).toEqual(['misc_param', 'edit_log']);
    expect(FIELD_EXPORT_V2_ALWAYS).toEqual([
      'samp_name', 'project_name', 'collection_date', 'lat_lon', 'geodeticDatum',
      'preparations', 'dynamicProperties', 'misc_param', 'edit_log',
    ]);
  });
});

describe('isFieldExportV2Header', () => {
  it('accepts the always-present columns alone, a real header and the full list', () => {
    expect(isFieldExportV2Header(FIELD_EXPORT_V2_ALWAYS)).toBe(true);
    expect(isFieldExportV2Header(AQUATIC_HEADER)).toBe(true);
    expect(isFieldExportV2Header(FIELD_EXPORT_V2_NAMES)).toBe(true);
  });

  it('rejects a missing always column, an unknown column, wrong order and duplicates', () => {
    expect(isFieldExportV2Header(AQUATIC_HEADER.filter(isNotEditLog))).toBe(false);
    expect(isFieldExportV2Header([...AQUATIC_HEADER, 'extra'])).toBe(false);
    expect(isFieldExportV2Header(['project_name', 'samp_name', ...AQUATIC_HEADER.slice(2)])).toBe(false);
    expect(isFieldExportV2Header([...FIELD_EXPORT_V2_ALWAYS, 'samp_name'])).toBe(false);
  });
});

/**
 * Filter callback: drops the edit_log column.
 *
 * @param {string} name - Column name.
 * @returns {boolean} False for edit_log.
 */
function isNotEditLog(name) {
  return name !== 'edit_log';
}

describe('action time', () => {
  it('reads the newest edit time from edit_log', () => {
    expect(newestEditTime('2026-06-12T15:40:00.000Z pH: 7.6 -> 7.9')).toBe('2026-06-12T15:40:00Z');
    expect(newestEditTime('2026-06-13T08:00:00.000Z pH: 1 -> 2; 2026-06-12T15:40:00.000Z Depth: (empty) -> 3'))
      .toBe('2026-06-13T08:00:00Z');
    expect(newestEditTime('')).toBeNull();
  });

  it('converts an offset collection_date to UTC and refuses anything else', () => {
    expect(parseCollectionDate('2026-06-12T10:02:00-04:00')).toBe('2026-06-12T14:02:00Z');
    expect(parseCollectionDate('not a date')).toBeNull();
    expect(parseCollectionDate('2026-06-12')).toBeNull();
    expect(parseCollectionDate('2026-06-12T10:02')).toBeNull();
  });

  it('applies the three rules in order', () => {
    const at = '2026-12-10T12:00:00Z';
    expect(deriveActionTime({ edit_log: '2026-06-12T15:40:00.000Z pH: 7.6 -> 7.9', collection_date: '2026-06-12T09:14:00-04:00' }, at))
      .toEqual({ actionAtUtc: '2026-06-12T15:40:00Z', source: 'edit_log', anomaly: null });
    expect(deriveActionTime({ edit_log: '', collection_date: '2026-06-12T09:14:00-04:00' }, at))
      .toEqual({ actionAtUtc: '2026-06-12T13:14:00Z', source: 'collection_date', anomaly: null });
    expect(deriveActionTime({ edit_log: '', collection_date: 'spring' }, at))
      .toEqual({ actionAtUtc: at, source: 'ingested_at', anomaly: 'no reliable action time' });
  });
});

describe('fieldExportContentHash', () => {
  it('hashes all 33 columns in order, absent ones as empty', async () => {
    const row = { samp_name: 'LO-001', project_name: 'P', misc_param: 'GPS accuracy;4.8 m | Site photo;x.jpg' };
    expect(await fieldExportContentHash(row)).toBe(await contentHash(FIELD_EXPORT_V2_NAMES, row));
    expect(await fieldExportContentHash({ ...row, temp: '' })).toBe(await fieldExportContentHash(row));
  });
});
