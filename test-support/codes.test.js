import { describe, it, expect } from 'vitest';
import { codeOf, rejectionCode } from './codes.js';

/**
 * Throws an error that carries a code.
 *
 * @returns {never} Never returns.
 * @throws {Error} Always, with code 'X_CODE'.
 */
function throwsCoded() {
  throw Object.assign(new Error('boom'), { code: 'X_CODE' });
}

/**
 * Returns without throwing.
 *
 * @returns {number} Always 1.
 */
function returnsOne() {
  return 1;
}

describe('codeOf', () => {
  it('returns the code of what the function throws', () => {
    expect(codeOf(throwsCoded)).toBe('X_CODE');
  });

  it('returns null when nothing is thrown', () => {
    expect(codeOf(returnsOne)).toBeNull();
  });
});

describe('rejectionCode', () => {
  it('returns the rejection code, NO_CODE without one, null on success', async () => {
    expect(await rejectionCode(Promise.reject(Object.assign(new Error('x'), { code: 'Y' })))).toBe('Y');
    expect(await rejectionCode(Promise.reject(new Error('plain')))).toBe('NO_CODE');
    expect(await rejectionCode(Promise.resolve(1))).toBeNull();
  });
});
