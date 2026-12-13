// Time rules (spec 4.2). Every records file has one action-time column in UTC ISO
// 8601 with Z and whole seconds. Current state of an item = its row with the newest
// action time; on a tie, the row appended later (higher row_id) wins. Pointer
// columns (supersedes_*) never override time.

/** Action-time format: UTC, Z, whole seconds. Fixed width, so text order is time order. */
export const UTC_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

/**
 * Writes a date as an action time.
 *
 * @param {Date} date - A valid date.
 * @returns {string} UTC ISO 8601 with Z, milliseconds dropped.
 * @throws {RangeError} From Date#toISOString when the date is invalid.
 * @example
 * toUtcIso(new Date('2026-12-09T15:05:12.500Z')); // '2026-12-09T15:05:12Z'
 */
export function toUtcIso(date) {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/**
 * Tells whether text is a real action time in the exact format.
 *
 * @param {string} text - Cell text.
 * @returns {boolean} True for e.g. '2026-12-09T15:05:12Z'; false for other formats and impossible dates.
 * @example
 * isUtcIso('2026-02-30T00:00:00Z'); // false
 */
export function isUtcIso(text) {
  if (!UTC_ISO.test(text)) return false;
  const ms = Date.parse(text);
  return !Number.isNaN(ms) && toUtcIso(new Date(ms)) === text;
}

/**
 * Writes a compact UTC stamp for file names (archives, processed files).
 *
 * @param {Date} date - A valid date.
 * @returns {string} e.g. '20261210T150512Z'.
 * @example
 * utcStamp(new Date('2026-12-10T15:05:12Z')); // '20261210T150512Z'
 */
export function utcStamp(date) {
  return toUtcIso(date).replace(/[-:]/g, '');
}

/**
 * Picks the current row of one item.
 *
 * @template {Record<string, string>} R
 * @param {R[]} rows - Rows of one item; each has `row_id` and the action-time column.
 * @param {string} timeColumn - Name of the action-time column (UTC_ISO format).
 * @returns {R|null} Newest action time; a tie goes to the higher row_id; null for no rows.
 * @example
 * pickCurrent(rowsOfSample, 'action_at_utc');
 */
export function pickCurrent(rows, timeColumn) {
  let best = null;
  for (const row of rows) {
    if (best === null || isNewer(row, best, timeColumn)) best = row;
  }
  return best;
}

/**
 * Compares two rows by action time, then by row_id.
 *
 * @param {Record<string, string>} a - Candidate row.
 * @param {Record<string, string>} b - Current best row.
 * @param {string} timeColumn - Action-time column name.
 * @returns {boolean} True when `a` should replace `b`.
 */
function isNewer(a, b, timeColumn) {
  if (a[timeColumn] !== b[timeColumn]) return a[timeColumn] > b[timeColumn];
  return Number(a.row_id) > Number(b.row_id);
}
