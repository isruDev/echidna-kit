import { describe, it, expect } from 'vitest';

describe('test-support export', () => {
  it('lets apps import the kit test helpers by package name', async () => {
    const codes = await import('echidna-kit/test-support/codes.js');
    expect(typeof codes.codeOf).toBe('function');
    expect(typeof codes.rejectionCode).toBe('function');
    expect(typeof codes.rejectionName).toBe('function');
    expect(typeof (await import('echidna-kit/test-support/timing.js')).settle).toBe('function');
  });
});
