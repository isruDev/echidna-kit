import { describe, it, expect } from 'vitest';
import { quoteField, serializeLine, serializeCsv } from './csv-writer.js';

/**
 * Field -> expected serialization (spec 4.3 rule, case by case).
 *
 * @type {Array<[string, string]>}
 */
const CASES = [
  ['abc', 'abc'],
  ['', ''],
  ['a,b', '"a,b"'],
  ['say "hi"', '"say ""hi"""'],
  ['a\nb', '"a\nb"'],
  ['a\rb', '"a\rb"'],
  [' lead', '" lead"'],
  ['trail ', '"trail "'],
  ['mid space', 'mid space'],
  ['\ttab', '\ttab'],
  ['RGT-26-KIT09|RGT-26-ETOH04', 'RGT-26-KIT09|RGT-26-ETOH04'],
  ['0.22 µm', '0.22 µm'],
  ['{"sample_type": "sample"}', '"{""sample_type"": ""sample""}"'],
];

describe('quoteField', () => {
  it.each(CASES)('writes %j as %j', (input, expected) => {
    expect(quoteField(input)).toBe(expected);
  });
});

describe('serializeLine', () => {
  it('joins quoted fields with commas', () => {
    expect(serializeLine(['1', 'a,b', '', ' x'])).toBe('1,"a,b",," x"');
  });
});

describe('serializeCsv', () => {
  it('writes the header then rows, LF after every line', () => {
    expect(serializeCsv(['a', 'b'], [['1', '2'], ['x y', 'z,']])).toBe('a,b\n1,2\nx y,"z,"\n');
  });
});
