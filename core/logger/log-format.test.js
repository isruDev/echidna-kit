import { describe, it, expect } from 'vitest';
import { LOG_COLUMNS, LOG_LEVELS, levelRank, monthlyLogName, serializeLogEntries } from './log-format.js';

/** A full entry. */
const ENTRY = {
  tsUtc: '2026-12-10T12:00:00Z', level: 'warn', area: 'ingest', event: 'ingest.anomaly',
  message: 'no reliable action time', correlationId: 'c-1', data: { file: 'a,b.csv', rows: 2 },
};

describe('log format', () => {
  it('has the spec 5.3 columns and levels', () => {
    expect(LOG_COLUMNS).toEqual(['ts_utc', 'level', 'area', 'event', 'message', 'correlation_id', 'data']);
    expect(LOG_LEVELS).toEqual(['debug', 'info', 'warn', 'error']);
    expect(levelRank('debug')).toBeLessThan(levelRank('error'));
  });

  it('names the monthly file from the UTC timestamp', () => {
    expect(monthlyLogName('2026-12-31T23:59:59Z')).toBe('app_2026-12.csv');
  });

  it('serializes entries with the 4.3 quoting rule, header optional', () => {
    expect(serializeLogEntries([ENTRY], { withHeader: true })).toBe(
      'ts_utc,level,area,event,message,correlation_id,data\n'
      + '2026-12-10T12:00:00Z,warn,ingest,ingest.anomaly,no reliable action time,c-1,"{""file"":""a,b.csv"",""rows"":2}"\n',
    );
    expect(serializeLogEntries([{ ...ENTRY, correlationId: null, data: {} }])).toBe(
      '2026-12-10T12:00:00Z,warn,ingest,ingest.anomaly,no reliable action time,,{}\n',
    );
  });
});
