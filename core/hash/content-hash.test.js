import { describe, it, expect } from 'vitest';
import { contentHash } from './content-hash.js';
import { sha256Hex } from './sha256.js';

describe('contentHash', () => {
  it('hashes the quoted values in column order joined by commas', async () => {
    expect(await contentHash(['a', 'b', 'c'], { a: 'x,y', b: '', c: ' z' })).toBe(await sha256Hex('"x,y",," z"'));
  });

  it('treats an absent column as an empty string', async () => {
    const withEmpty = await contentHash(['a', 'b'], { a: '1', b: '' });
    const without = await contentHash(['a', 'b'], { a: '1' });
    expect(without).toBe(withEmpty);
  });

  it('ignores keys outside the column list and depends on order', async () => {
    expect(await contentHash(['a'], { a: '1', extra: '9' })).toBe(await sha256Hex('1'));
    expect(await contentHash(['a', 'b'], { a: '1', b: '2' })).not.toBe(await contentHash(['b', 'a'], { a: '1', b: '2' }));
  });
});
