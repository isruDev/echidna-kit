import { describe, it, expect } from 'vitest';
import { utf8, decodeUtf8, concatBytes } from './bytes.js';

describe('bytes', () => {
  it('round-trips UTF-8 and keeps a BOM visible', () => {
    expect(decodeUtf8(utf8('µm é'))).toBe('µm é');
    expect(decodeUtf8(new Uint8Array([0xef, 0xbb, 0xbf, 0x61]))).toBe('﻿a');
  });

  it('concatenates byte arrays in order', () => {
    expect([...concatBytes([new Uint8Array([1]), new Uint8Array([]), new Uint8Array([2, 3])])]).toEqual([1, 2, 3]);
  });
});
