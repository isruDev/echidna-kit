import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { LAB_EVENT_COLUMNS, isLabEventsHeader, validateLabEventRow } from './lab-events.js';
import { parseCsvObjects } from '../core/csv/index.js';
import { codeOf } from '../test-support/codes.js';

/** The contract example file. */
const SAMPLE = parseCsvObjects(readFileSync(new URL('./fixtures/lab-events/sample-day.csv', import.meta.url), 'utf8'));

describe('lab-events contract', () => {
  it('has the spec 4.6 columns in order', () => {
    expect(LAB_EVENT_COLUMNS).toEqual(['scan_seq', 'scanned_at_utc', 'device_id', 'app_version', 'session_id', 'pipeline',
      'step', 'scanned_id', 'quantity', 'parent_id', 'remainder_status', 'notes']);
    expect(isLabEventsHeader(SAMPLE.header)).toBe(true);
    expect(isLabEventsHeader(SAMPLE.header.slice(1))).toBe(false);
  });

  it('accepts every row of the example day', () => {
    for (const row of SAMPLE.rows) expect(validateLabEventRow(row)).toBeUndefined();
  });

  it('enforces the per-step columns and the enums', () => {
    const sample = SAMPLE.rows[3];
    expect(codeOf(validateLabEventRow.bind(null, { ...sample, quantity: '2' }))).toBe('CONTRACT_ROW_INVALID');
    expect(codeOf(validateLabEventRow.bind(null, { ...sample, parent_id: 'SMP-1' }))).toBe('CONTRACT_ROW_INVALID');
    expect(codeOf(validateLabEventRow.bind(null, { ...sample, remainder_status: 'Consumed' }))).toBe('CONTRACT_ROW_INVALID');
    expect(codeOf(validateLabEventRow.bind(null, { ...sample, step: 'pipette' }))).toBe('CONTRACT_ROW_INVALID');
    expect(codeOf(validateLabEventRow.bind(null, { ...sample, pipeline: 'field' }))).toBe('CONTRACT_ROW_INVALID');
  });
});
