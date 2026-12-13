import { describe, it, expect } from 'vitest';
import { classifyId, isPrefixedId, caseOnlyDuplicates, MAX_ID_LENGTH } from './ids.js';

/**
 * Spec 4.1 example IDs and their entity types.
 *
 * @type {Array<[string, string]>}
 */
const SPEC_EXAMPLES = [
  ['SMP-26-0041', 'raw_sample'],
  ['EXT-26-0041A', 'processed_sample'],
  ['ALQ-26-0041A1', 'processed_sample'],
  ['LOC-F80A-S2-B04', 'location'],
  ['RGT-26-KIT09', 'reagent'],
  ['EQP-CENT02', 'equipment'],
  ['USR-HT01', 'personnel'],
  ['SOP-EXT-DNEASY-V2', 'protocol'],
  ['STOP', 'control_stop'],
];

/** eDNALabel v1 ID check, copied from C:\dev\ednalabel\src\ids\id-pattern.js:5 (pending adoption). */
const EDNALABEL_V1_ID_PATTERN = /^[A-Za-z0-9_-]{1,250}$/;

describe('classifyId', () => {
  it.each(SPEC_EXAMPLES)('classifies %s as %s, explicit and valid', (id, type) => {
    expect(classifyId(id)).toMatchObject({ entityType: type, explicit: true, valid: true });
  });

  it('accepts legacy free-text IDs verbatim as raw_sample', () => {
    expect(classifyId('lo 003_b')).toEqual({ entityType: 'raw_sample', explicit: false, valid: true, prefix: null });
    expect(classifyId('smp-26-1')).toMatchObject({ entityType: 'raw_sample', explicit: false });
    expect(classifyId('LO-001')).toMatchObject({ entityType: 'raw_sample', explicit: false });
  });

  it('flags a known prefix with a bad body as explicit but invalid', () => {
    for (const id of ['SMP-26-0041a', 'SMP-', 'SMP--1', 'SMP-26-', 'SMP-26 1']) {
      expect(classifyId(id)).toMatchObject({ entityType: 'raw_sample', explicit: true, valid: false });
    }
  });

  it('rejects the empty ID', () => {
    expect(classifyId('').valid).toBe(false);
  });
});

describe('isPrefixedId', () => {
  it('caps new IDs at MAX_ID_LENGTH characters', () => {
    const body = 'A'.repeat(MAX_ID_LENGTH - 4);
    expect(isPrefixedId(`SMP-${body}`)).toBe(true);
    expect(isPrefixedId(`SMP-${body}A`)).toBe(false);
  });

  it('accepts only IDs that eDNALabel v1 also accepts', () => {
    for (const [id] of SPEC_EXAMPLES) {
      expect(EDNALABEL_V1_ID_PATTERN.test(id)).toBe(true);
    }
    const longest = `SOP-${'A1-'.repeat(81)}B`;
    expect(longest.length).toBe(248);
    expect(isPrefixedId(longest)).toBe(true);
    expect(EDNALABEL_V1_ID_PATTERN.test(longest)).toBe(true);
    const atLimit = `${longest}AB`;
    expect(atLimit.length).toBe(MAX_ID_LENGTH);
    expect(isPrefixedId(atLimit)).toBe(true);
    expect(isPrefixedId(`${atLimit}C`)).toBe(false);
  });
});

describe('caseOnlyDuplicates', () => {
  it('groups IDs that differ only by case, once each', () => {
    expect(caseOnlyDuplicates(['LO-001', 'lo-001', 'LO-002', 'LO-001'])).toEqual([['LO-001', 'lo-001']]);
    expect(caseOnlyDuplicates(['A', 'B'])).toEqual([]);
  });
});
