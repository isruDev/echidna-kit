import { describe, it, expect } from 'vitest';
import { parseLogCsv, filterLog } from './log-reader.js';
import { serializeLogEntries } from './log-format.js';
import { codeOf } from '../../test-support/codes.js';

/**
 * Builds an entry.
 *
 * @param {string} tsUtc - Timestamp.
 * @param {string} level - Level.
 * @param {string} area - Area.
 * @param {string|null} correlationId - Correlation id.
 * @returns {import('./types.js').LogEntry} Entry.
 */
function entry(tsUtc, level, area, correlationId) {
  return { tsUtc, level, area, event: `${area}.x`, message: 'm\nline 2', correlationId, data: { n: 1 } };
}

/** Four entries over two days. */
const ENTRIES = [
  entry('2026-12-09T08:00:00Z', 'info', 'ingest', 'c-1'),
  entry('2026-12-09T08:00:01Z', 'error', 'ingest', 'c-1'),
  entry('2026-12-10T09:00:00Z', 'warn', 'backup', 'c-2'),
  entry('2026-12-10T10:00:00Z', 'debug', 'records', null),
];

describe('parseLogCsv', () => {
  it('round-trips serialized entries, LF or CRLF', () => {
    const text = serializeLogEntries(ENTRIES, { withHeader: true });
    expect(parseLogCsv(text)).toEqual(ENTRIES);
    expect(parseLogCsv(text.replaceAll('\n', '\r\n')).length).toBe(4);
  });

  it('keeps a row with broken data JSON and marks it', () => {
    const text = 'ts_utc,level,area,event,message,correlation_id,data\n2026-12-10T10:00:00Z,info,a,a.x,m,,{oops\n';
    expect(parseLogCsv(text)[0].data).toEqual({ _invalid_json: true });
  });

  it('rejects a file that is not a log', () => {
    expect(codeOf(parseLogCsv.bind(null, 'a,b\n1,2\n'))).toBe('CONTRACT_ROW_INVALID');
  });
});

describe('filterLog', () => {
  it('filters by level, area, correlation id and inclusive date range', () => {
    expect(filterLog(ENTRIES, { levels: ['error', 'warn'] }).length).toBe(2);
    expect(filterLog(ENTRIES, { minLevel: 'info' }).length).toBe(3);
    expect(filterLog(ENTRIES, { areas: ['ingest'] }).length).toBe(2);
    expect(filterLog(ENTRIES, { correlationId: 'c-1' }).length).toBe(2);
    expect(filterLog(ENTRIES, { fromUtc: '2026-12-10T00:00:00Z' }).length).toBe(2);
    expect(filterLog(ENTRIES, { toUtc: '2026-12-09T08:00:01Z' }).length).toBe(2);
    expect(filterLog(ENTRIES, {})).toEqual(ENTRIES);
  });
});
