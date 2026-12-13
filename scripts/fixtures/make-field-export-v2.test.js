import { describe, it, expect } from 'vitest';
import { parseArgs, extraSamples } from './make-field-export-v2.mjs';

describe('parseArgs', () => {
  it('reads --ednalite and defaults --ref to v2.0.0', () => {
    expect(parseArgs(['--ednalite', '../eDNABook'])).toEqual({ ednalite: '../eDNABook', ref: 'v2.0.0' });
    expect(parseArgs(['--ednalite', 'x', '--ref', 'v2.0.1'])).toEqual({ ednalite: 'x', ref: 'v2.0.1' });
  });

  it('rejects a missing --ednalite', () => {
    expect(parseArgs.bind(null, ['--ref', 'v2.0.0'])).toThrow(/--ednalite/);
  });
});

describe('extraSamples', () => {
  it('adds the four kit edge cases in eDNALite sample shape', () => {
    const samples = extraSamples('example-aquatic');
    const ids = [];
    for (const sample of samples) ids.push(sample.sampleId);
    expect(ids).toEqual(['lo 003_b', 'lo-001', 'LO-004', 'LO-005']);
    expect(samples[3].editLog).toHaveLength(2);
    expect(samples[2].scannedAt).toBe('spring 2026');
    expect(Object.keys(samples[0]).sort()).toEqual([
      'createdAt', 'editLog', 'gpsAccuracy', 'id', 'latitude', 'longitude', 'metadata', 'photoFilename',
      'projectId', 'sampleId', 'scannedAt', 'updatedAt',
    ]);
  });
});
