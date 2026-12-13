// Log reader (spec 5.3): pure parse and filter functions; eDNAHub renders the result.
import { parseCsvObjects } from '../csv/csv-reader.js';
import { ContractError } from '../errors/echidna-error.js';
import { LOG_COLUMNS, levelRank } from './log-format.js';

/**
 * Parses the data cell.
 *
 * @param {string} text - JSON text.
 * @returns {Record<string, import('../../contracts/types.js').SafeValue>} Data, or { _invalid_json: true }.
 */
function parseData(text) {
  try {
    const value = JSON.parse(text);
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? value : { _invalid_json: true };
  } catch {
    return { _invalid_json: true };
  }
}

/**
 * Parses a log CSV.
 *
 * @param {string} text - File text (LF or CRLF).
 * @returns {import('./types.js').LogEntry[]} Entries in file order.
 * @throws {ContractError} CONTRACT_ROW_INVALID when the header is not the log header, or from parseCsvObjects.
 * @example
 * const entries = parseLogCsv(await readText(root, 'logs/app_2026-12.csv'));
 */
export function parseLogCsv(text) {
  const { header, rows } = parseCsvObjects(text);
  if (header.join(',') !== LOG_COLUMNS.join(',')) {
    throw new ContractError('CONTRACT_ROW_INVALID', { context: { contract: 'log', reason: 'not_log_header' } });
  }
  const entries = [];
  for (const row of rows) {
    entries.push({
      tsUtc: row.ts_utc,
      level: row.level,
      area: row.area,
      event: row.event,
      message: row.message,
      correlationId: row.correlation_id === '' ? null : row.correlation_id,
      data: parseData(row.data),
    });
  }
  return entries;
}

/**
 * Tests one entry against a filter.
 *
 * @param {import('./types.js').LogEntry} e - Entry.
 * @param {import('./types.js').LogFilter} f - Filter.
 * @returns {boolean} True when every given field matches.
 */
function matches(e, f) {
  if (f.levels && !f.levels.includes(e.level)) return false;
  if (f.minLevel && levelRank(e.level) < levelRank(f.minLevel)) return false;
  if (f.areas && !f.areas.includes(e.area)) return false;
  if (f.correlationId && e.correlationId !== f.correlationId) return false;
  if (f.fromUtc && e.tsUtc < f.fromUtc) return false;
  if (f.toUtc && e.tsUtc > f.toUtc) return false;
  return true;
}

/**
 * Filters entries.
 *
 * @param {ReadonlyArray<import('./types.js').LogEntry>} entries - Entries.
 * @param {import('./types.js').LogFilter} filter - Filter; {} keeps everything.
 * @returns {import('./types.js').LogEntry[]} Matching entries in order.
 * @example
 * filterLog(entries, { correlationId: run.correlationId });
 */
export function filterLog(entries, filter) {
  const out = [];
  for (const e of entries) if (matches(e, filter)) out.push(e);
  return out;
}
