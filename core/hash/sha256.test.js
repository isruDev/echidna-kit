import { describe, it, expect } from 'vitest';
import { sha256Hex } from './sha256.js';
import { utf8 } from '../csv/index.js';

describe('sha256Hex', () => {
  it('matches the FIPS 180-2 test vectors, text and bytes alike', async () => {
    expect(await sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(await sha256Hex(utf8('abc'))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});
