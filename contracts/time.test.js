import { describe, it, expect } from 'vitest';
import { toUtcIso, isUtcIso, utcStamp, pickCurrent } from './time.js';

describe('toUtcIso', () => {
  it('writes UTC with Z and whole seconds', () => {
    expect(toUtcIso(new Date('2026-12-09T15:05:12.987Z'))).toBe('2026-12-09T15:05:12Z');
    expect(toUtcIso(new Date('2026-06-12T10:02:00-04:00'))).toBe('2026-06-12T14:02:00Z');
  });
});

describe('isUtcIso', () => {
  it('accepts only the exact action-time format', () => {
    expect(isUtcIso('2026-12-09T15:05:12Z')).toBe(true);
    expect(isUtcIso('2026-12-09T15:05:12.000Z')).toBe(false);
    expect(isUtcIso('2026-12-09T15:05:12+00:00')).toBe(false);
    expect(isUtcIso('2026-02-30T00:00:00Z')).toBe(false);
    expect(isUtcIso('')).toBe(false);
  });
});

describe('utcStamp', () => {
  it('writes a compact sortable stamp for file names', () => {
    expect(utcStamp(new Date('2026-12-10T15:05:12Z'))).toBe('20261210T150512Z');
  });
});

describe('pickCurrent', () => {
  it('picks the newest action time', () => {
    const rows = [
      { row_id: '1', at: '2026-01-01T00:00:00Z' },
      { row_id: '2', at: '2026-03-01T00:00:00Z' },
      { row_id: '3', at: '2026-02-01T00:00:00Z' },
    ];
    expect(pickCurrent(rows, 'at')?.row_id).toBe('2');
  });

  it('breaks a tie with the higher row_id', () => {
    const rows = [
      { row_id: '7', at: '2026-01-01T00:00:00Z' },
      { row_id: '12', at: '2026-01-01T00:00:00Z' },
    ];
    expect(pickCurrent(rows, 'at')?.row_id).toBe('12');
  });

  it('returns null for no rows', () => {
    expect(pickCurrent([], 'at')).toBeNull();
  });
});
