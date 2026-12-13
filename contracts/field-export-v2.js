// eDNALite v2 field export, the input of eDNAHub ingest (spec 4.5).
// TEMPORARY COPY (SYSTEM_MAP "Pending adoption"): FIELD_EXPORT_V2_COLUMNS copies
// EXPORT_COLUMNS from eDNALite v2.0.0 js/export-terms.js:54-88. It is removed when
// eDNALite v3 imports this contract. fixtures/field-export-v2/export-columns.json is
// dumped from v2.0.0 itself and a test compares it with this copy.
import { contentHash } from '../core/hash/content-hash.js';
import { toUtcIso } from './time.js';

/**
 * Every column a v2 export can have, in export order.
 *
 * @type {ReadonlyArray<import('./types.js').FieldExportColumn>}
 */
export const FIELD_EXPORT_V2_COLUMNS = Object.freeze([
  { name: 'samp_name', always: true },
  { name: 'project_name', always: true },
  { name: 'collection_date', always: true },
  { name: 'lat_lon', always: true },
  { name: 'geodeticDatum', always: true },
  { name: 'recordedBy', always: false },
  { name: 'geo_loc_name', always: false },
  { name: 'env_broad_scale', always: false },
  { name: 'env_local_scale', always: false },
  { name: 'env_medium', always: false },
  { name: 'preparations', always: true },
  { name: 'dynamicProperties', always: true },
  { name: 'samp_collect_device', always: false },
  { name: 'samp_vol_we_dna_ext', always: false },
  { name: 'size_frac', always: false },
  { name: 'samp_store_sol', always: false },
  { name: 'samp_store_temp', always: false },
  { name: 'samp_stor_device', always: false },
  { name: 'temp', always: false },
  { name: 'ph', always: false },
  { name: 'conduc', always: false },
  { name: 'turbidity', always: false },
  { name: 'depth', always: false },
  { name: 'specific_host', always: false },
  { name: 'host_subject_id', always: false },
  { name: 'samp_size', always: false },
  { name: 'host_life_stage', always: false },
  { name: 'host_sex', always: false },
  { name: 'plant_sex', always: false },
  { name: 'host_disease_stat', always: false },
  { name: 'source_mat_id', always: false },
  { name: 'misc_param', always: true },
  { name: 'edit_log', always: true },
]);

/**
 * Lists column names.
 *
 * @param {boolean} alwaysOnly - True: only always-present columns.
 * @returns {string[]} Names in export order.
 */
function columnNames(alwaysOnly) {
  const names = [];
  for (const column of FIELD_EXPORT_V2_COLUMNS) {
    if (!alwaysOnly || column.always) names.push(column.name);
  }
  return names;
}

/** Every column name in export order (content_hash order). */
export const FIELD_EXPORT_V2_NAMES = Object.freeze(columnNames(false));

/** Columns every v2 export has (CSV and SQLite detection). */
export const FIELD_EXPORT_V2_ALWAYS = Object.freeze(columnNames(true));

/** Column that maps to sample_id. */
export const SAMPLE_ID_COLUMN = 'samp_name';

/** The one table of a v2 SQLite export (eDNALite js/export.js:168). */
export const SQLITE_TABLE = 'samples';

/** Separator between misc_param entries; the 4.3 pipe-list rule does not apply to v2 columns. */
export const MISC_PARAM_ENTRY_SEPARATOR = ' | ';

/** Start of each edit_log entry: an ISO UTC time (toISOString) then a space. */
const EDIT_ENTRY_TIME = /(?:^|; )(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z) /g;

/** A full ISO 8601 time with Z or offset (eDNALite js/export-terms.js:359). */
const ZONED_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;

/**
 * Tells whether a header is a v2 export header (CSV header or SQLite `samples` columns).
 *
 * @param {ReadonlyArray<string>} header - Column names in file order.
 * @returns {boolean} True when every name is a v2 column, in v2 order, without
 *   duplicates, and every always-present column is there.
 * @example
 * isFieldExportV2Header(parseCsv(text)[0]);
 */
export function isFieldExportV2Header(header) {
  if (new Set(header).size !== header.length) return false;
  let next = 0;
  for (const name of header) {
    const index = FIELD_EXPORT_V2_NAMES.indexOf(name, next);
    if (index === -1) return false;
    next = index + 1;
  }
  for (const name of FIELD_EXPORT_V2_ALWAYS) {
    if (!header.includes(name)) return false;
  }
  return true;
}

/**
 * Reads the newest edit time from an edit_log cell.
 *
 * @param {string} editLog - edit_log cell text.
 * @returns {string|null} Newest entry time as UTC ISO (seconds), or null when there is none.
 * @example
 * newestEditTime('2026-06-12T15:40:00.000Z pH: 7.6 -> 7.9'); // '2026-06-12T15:40:00Z'
 */
export function newestEditTime(editLog) {
  let newest = null;
  for (const match of editLog.matchAll(EDIT_ENTRY_TIME)) {
    const ms = Date.parse(match[1]);
    if (!Number.isNaN(ms) && (newest === null || ms > newest)) newest = ms;
  }
  return newest === null ? null : toUtcIso(new Date(newest));
}

/**
 * Converts a collection_date to UTC when it is a full ISO date-time with Z or offset.
 *
 * @param {string} text - collection_date cell text.
 * @returns {string|null} UTC ISO action time, or null (date only, no offset, free text).
 * @example
 * parseCollectionDate('2026-06-12T10:02:00-04:00'); // '2026-06-12T14:02:00Z'
 */
export function parseCollectionDate(text) {
  if (!ZONED_TIME.test(text)) return null;
  const ms = Date.parse(text);
  return Number.isNaN(ms) ? null : toUtcIso(new Date(ms));
}

/**
 * Derives samples_metadata.action_at_utc for an ingested v2 row (spec 4.4).
 *
 * @param {Record<string, string>} row - v2 row by column name.
 * @param {string} ingestedAtUtc - This ingest's ingested_at_utc.
 * @returns {import('./types.js').ActionTime} (1) newest edit_log time, (2) collection_date
 *   in UTC, (3) ingestedAtUtc plus the anomaly 'no reliable action time'.
 * @example
 * deriveActionTime(row, '2026-12-10T12:00:00Z').actionAtUtc;
 */
export function deriveActionTime(row, ingestedAtUtc) {
  const edited = newestEditTime(row.edit_log ?? '');
  if (edited !== null) return { actionAtUtc: edited, source: 'edit_log', anomaly: null };
  const collected = parseCollectionDate(row.collection_date ?? '');
  if (collected !== null) return { actionAtUtc: collected, source: 'collection_date', anomaly: null };
  return { actionAtUtc: ingestedAtUtc, source: 'ingested_at', anomaly: 'no reliable action time' };
}

/**
 * Computes samples_metadata.content_hash of a v2 row (spec 4.4).
 *
 * @param {Record<string, string>} row - v2 row by column name; absent columns count as ''.
 * @returns {Promise<string>} contentHash over FIELD_EXPORT_V2_NAMES.
 * @example
 * await fieldExportContentHash(row);
 */
export async function fieldExportContentHash(row) {
  return contentHash(FIELD_EXPORT_V2_NAMES, row);
}
