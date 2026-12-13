import { describe, it, expect } from 'vitest';
import { splitRecords, recordBytes } from './record-splitter.js';
import { utf8, decodeUtf8 } from './bytes.js';

/**
 * Splits text and returns each record's text and line end.
 *
 * @param {string} text - CSV text.
 * @returns {Array<[string, string]>} [record text, lineEnd] pairs.
 */
function split(text) {
  const bytes = utf8(text);
  const out = [];
  for (const span of splitRecords(bytes)) out.push([decodeUtf8(recordBytes(bytes, span)), span.lineEnd]);
  return out;
}

describe('splitRecords', () => {
  it('splits LF lines', () => {
    expect(split('a,b\n1,2\n')).toEqual([['a,b', 'lf'], ['1,2', 'lf']]);
  });

  it('splits CRLF lines and leaves the CR out of the record', () => {
    expect(split('a,b\r\n1,2\r\n')).toEqual([['a,b', 'crlf'], ['1,2', 'crlf']]);
  });

  it('accepts mixed line ends', () => {
    expect(split('a\r\nb\nc\r\n')).toEqual([['a', 'crlf'], ['b', 'lf'], ['c', 'crlf']]);
  });

  it('keeps LF and CRLF inside quotes as data', () => {
    expect(split('1,"x\ny",2\n3,"p\r\nq",4\n')).toEqual([['1,"x\ny",2', 'lf'], ['3,"p\r\nq",4', 'lf']]);
  });

  it('handles doubled quotes inside a quoted field', () => {
    expect(split('1,"say ""a,\nb""",2\n')).toEqual([['1,"say ""a,\nb""",2', 'lf']]);
  });

  it('returns an unterminated last record with lineEnd none', () => {
    expect(split('a\nb')).toEqual([['a', 'lf'], ['b', 'none']]);
  });

  it('returns nothing for empty input and an empty span for a blank line', () => {
    expect(split('')).toEqual([]);
    expect(split('a\n\nb\n')).toEqual([['a', 'lf'], ['', 'lf'], ['b', 'lf']]);
  });

  it('keeps multi-byte UTF-8 intact', () => {
    expect(split('µ,é\n"0.22 µm",x\n')).toEqual([['µ,é', 'lf'], ['"0.22 µm",x', 'lf']]);
  });
});
