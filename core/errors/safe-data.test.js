import { describe, it, expect } from 'vitest';
import { safeData, MAX_TEXT } from './safe-data.js';

describe('safeData', () => {
  it('keeps short primitives and arrays of strings or numbers', () => {
    expect(safeData({ file: 'a.csv', rows: 3, ok: true, none: null, ids: ['SMP-1', 2] }))
      .toEqual({ file: 'a.csv', rows: 3, ok: true, none: null, ids: ['SMP-1', 2] });
  });

  it('clips long text', () => {
    const out = safeData({ note: 'x'.repeat(MAX_TEXT + 50) });
    expect(String(out.note).length).toBe(MAX_TEXT);
    expect(String(out.note).endsWith('...')).toBe(true);
  });

  it('drops objects, functions, NaN and mixed arrays and lists the dropped keys', () => {
    expect(safeData({ a: 1, row: { x: 1 }, n: Number.NaN, mixed: ['a', { b: 1 }], f: safeData }))
      .toEqual({ a: 1, _dropped: 'row,n,mixed,f' });
  });
});
