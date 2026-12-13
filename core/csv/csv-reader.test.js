import { describe, it, expect } from 'vitest';
import { parseCsv, parseCsvObjects } from './csv-reader.js';
import { serializeCsv } from './csv-writer.js';
import { codeOf } from '../../test-support/codes.js';

describe('parseCsv', () => {
  it('reads LF and CRLF files, quoted newlines and doubled quotes', () => {
    expect(parseCsv('a,b\r\n1,"x\r\ny"\r\n')).toEqual([['a', 'b'], ['1', 'x\r\ny']]);
    expect(parseCsv('a,b\n"say ""hi""",2\n')).toEqual([['a', 'b'], ['say "hi"', '2']]);
  });

  it('strips a BOM, skips blank lines, reads one-column files', () => {
    expect(parseCsv('\uFEFFid\nA\n\nB\n')).toEqual([['id'], ['A'], ['B']]);
  });

  it('round-trips the kit writer on hard values', () => {
    const rows = [[' lead', 'a,b', 'q"q', 'x\ny', '', 'µ']];
    const header = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'];
    expect(parseCsv(serializeCsv(header, rows))).toEqual([header, ...rows]);
  });

  it('rejects an unterminated quote with CONTRACT_ROW_INVALID', () => {
    expect(codeOf(parseCsv.bind(null, 'a,b\n"open,2\n'))).toBe('CONTRACT_ROW_INVALID');
  });
});

describe('parseCsvObjects', () => {
  it('keys rows by header', () => {
    expect(parseCsvObjects('id,n\nA,1\n')).toEqual({ header: ['id', 'n'], rows: [{ id: 'A', n: '1' }] });
  });

  it('keeps a column named __proto__ as an own property', () => {
    const { rows } = parseCsvObjects('__proto__,a\nx,y\n');
    expect(Object.keys(rows[0])).toEqual(['__proto__', 'a']);
    expect(Object.getOwnPropertyDescriptor(rows[0], '__proto__')?.value).toBe('x');
  });

  it('rejects a row with the wrong field count and a duplicate column', () => {
    expect(codeOf(parseCsvObjects.bind(null, 'id,n\nA\n'))).toBe('CONTRACT_ROW_INVALID');
    expect(codeOf(parseCsvObjects.bind(null, 'id,id\nA,B\n'))).toBe('CONTRACT_ROW_INVALID');
  });
});
