import { describe, it, expect } from 'vitest';
import { resolveBuildConfig, majorFromBase, staleCacheNames } from './vite-pwa.js';

describe('majorFromBase', () => {
  it('reads the major from a versioned base of the same app', () => {
    expect(majorFromBase('ednahub', '/ednahub/v3/')).toBe(3);
    expect(majorFromBase('ednahub', '/ednahub/')).toBeNull();
    expect(majorFromBase('ednahub', '/ednalabel/v3/')).toBeNull();
  });

  it('rejects a malformed slug instead of building a pattern from it', () => {
    expect(majorFromBase.bind(null, 'a.*', '/ab/v1/')).toThrow(/slug/);
    expect(majorFromBase.bind(null, '', '/v1/')).toThrow(/slug/);
  });
});

describe('resolveBuildConfig', () => {
  it('defaults to the unversioned dev build', () => {
    expect(resolveBuildConfig('ednahub', {})).toEqual({
      major: null,
      base: '/ednahub/',
      scope: '/ednahub/',
      dbName: 'ednahub-dev',
      cachePrefix: 'ednahub-dev',
      outDir: 'dist/ednahub',
    });
  });

  it('derives every per-major name from <SLUG>_MAJOR', () => {
    expect(resolveBuildConfig('ednahub', { EDNAHUB_MAJOR: '1' })).toEqual({
      major: 1,
      base: '/ednahub/v1/',
      scope: '/ednahub/v1/',
      dbName: 'ednahub-m1',
      cachePrefix: 'ednahub-m1',
      outDir: 'dist/ednahub/v1',
    });
  });

  it('matches eDNALabel v1 output for the ednalabel slug', () => {
    const cfg = resolveBuildConfig('ednalabel', { EDNALABEL_BASE: '/ednalabel/v2/' });
    expect(cfg.dbName).toBe('ednalabel-m2');
    expect(cfg.outDir).toBe('dist/ednalabel/v2');
  });

  it('rejects a bad major, a bad base, disagreeing variables and a bad slug', () => {
    expect(resolveBuildConfig.bind(null, 'ednahub', { EDNAHUB_MAJOR: '0' })).toThrow(/positive integer/);
    expect(resolveBuildConfig.bind(null, 'ednahub', { EDNAHUB_BASE: 'ednahub/' })).toThrow(/must start with/);
    expect(resolveBuildConfig.bind(null, 'ednahub', { EDNAHUB_BASE: '/ednahub/v2/', EDNAHUB_MAJOR: '1' })).toThrow(/disagree/);
    expect(resolveBuildConfig.bind(null, 'eDNAHub', {})).toThrow(/slug/);
  });
});

describe('staleCacheNames', () => {
  it('keeps only this prefix and never the current cache', () => {
    expect(staleCacheNames(['ednahub-m1-a', 'ednahub-m1-b', 'ednahub-m10-x', 'ednalabel-m1-a'], 'ednahub-m1', 'ednahub-m1-b'))
      .toEqual(['ednahub-m1-a']);
  });
});
