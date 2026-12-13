// Log CSV format (spec 5.3). The app log is not hash-chained.
import { serializeLine } from '../csv/csv-writer.js';

/** Log CSV header. */
export const LOG_COLUMNS = Object.freeze(['ts_utc', 'level', 'area', 'event', 'message', 'correlation_id', 'data']);

/** Levels, lowest first. */
export const LOG_LEVELS = Object.freeze(['debug', 'info', 'warn', 'error']);

/**
 * Ranks a level.
 *
 * @param {import('./types.js').LogLevel} level - Level.
 * @returns {number} 0 (debug) to 3 (error); -1 for an unknown level.
 * @example
 * levelRank('warn'); // 2
 */
export function levelRank(level) {
  return LOG_LEVELS.indexOf(level);
}

/**
 * Names the monthly log file of a timestamp.
 *
 * @param {string} tsUtc - UTC ISO time.
 * @returns {string} 'app_YYYY-MM.csv'.
 * @example
 * monthlyLogName('2026-12-10T12:00:00Z'); // 'app_2026-12.csv'
 */
export function monthlyLogName(tsUtc) {
  return `app_${tsUtc.slice(0, 7)}.csv`;
}

/**
 * Serializes entries as log CSV lines.
 *
 * @param {ReadonlyArray<import('./types.js').LogEntry>} entries - Entries.
 * @param {import('./types.js').SerializeLogOptions} [options] - withHeader.
 * @returns {string} Lines, each ending in LF.
 * @example
 * await appendBytes(file, utf8(serializeLogEntries(batch, { withHeader: size === 0 })));
 */
export function serializeLogEntries(entries, options = {}) {
  let text = options.withHeader === true ? `${serializeLine(LOG_COLUMNS)}\n` : '';
  for (const e of entries) {
    text += `${serializeLine([e.tsUtc, e.level, e.area, e.event, e.message, e.correlationId ?? '', JSON.stringify(e.data)])}\n`;
  }
  return text;
}
