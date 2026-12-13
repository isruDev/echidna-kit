import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseProtocolQr, encodeProtocolQr, PROTOCOL_QR_MAX_CHARS } from './protocol-qr.js';
import { codeOf } from '../test-support/codes.js';

/** The contract example payload text. */
const TEXT = readFileSync(new URL('./fixtures/protocol-qr/sop-ext-dneasy.json', import.meta.url), 'utf8').trim();

describe('Protocol QR', () => {
  it('parses the example and re-encodes it minified', () => {
    const payload = parseProtocolQr(TEXT);
    expect(payload.id).toBe('SOP-EXT-DNEASY-V2');
    expect(encodeProtocolQr(payload)).toBe(TEXT);
    expect(TEXT.length).toBeLessThanOrEqual(PROTOCOL_QR_MAX_CHARS);
  });

  it('accepts a payload without off', () => {
    const payload = parseProtocolQr(TEXT);
    delete payload.off;
    expect(parseProtocolQr(JSON.stringify(payload)).off).toBeUndefined();
  });

  it.each([
    ['not JSON', '{oops'],
    ['over the 350-char budget', JSON.stringify({ ...JSON.parse(TEXT), n: 'x'.repeat(340) })],
    ['wrong t', JSON.stringify({ ...JSON.parse(TEXT), t: 'RGT' })],
    ['non-SOP id', JSON.stringify({ ...JSON.parse(TEXT), id: 'RGT-26-KIT09' })],
    ['rem not 0 or 1', JSON.stringify({ ...JSON.parse(TEXT), rem: 2 })],
    ['unknown key', JSON.stringify({ ...JSON.parse(TEXT), x: 1 })],
    ['missing key', JSON.stringify({ ...JSON.parse(TEXT), rgt: undefined })],
    ['off.n below 1', JSON.stringify({ ...JSON.parse(TEXT), off: { n: 0, p: 'EXT-', l: 'Extract' } })],
    ['unknown off prefix', JSON.stringify({ ...JSON.parse(TEXT), off: { n: 1, p: 'ZZZ-', l: 'x' } })],
    ['inherited off prefix', JSON.stringify({ ...JSON.parse(TEXT), off: { n: 1, p: 'constructor', l: 'x' } })],
    ['extra key inside off', JSON.stringify({ ...JSON.parse(TEXT), off: { n: 1, p: 'EXT-', l: 'x', z: 1 } })],
    ['empty off label', JSON.stringify({ ...JSON.parse(TEXT), off: { n: 1, p: 'EXT-', l: '' } })],
    ['missing off label', JSON.stringify({ ...JSON.parse(TEXT), off: { n: 1, p: 'EXT-' } })],
    ['v not a positive integer', JSON.stringify({ ...JSON.parse(TEXT), v: 1.5 })],
  ])('rejects %s', (_label, text) => {
    expect(codeOf(parseProtocolQr.bind(null, text))).toBe('CONTRACT_ROW_INVALID');
  });
});
