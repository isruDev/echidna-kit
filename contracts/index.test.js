import { describe, it, expect } from 'vitest';
import * as contracts from './index.js';

describe('contracts entry', () => {
  it('re-exports every contract module', () => {
    for (const name of ['classifyId', 'toUtcIso', 'pickCurrent', 'KIT_ERROR_CODES', 'KIT_EVENTS', 'FIELD_EXPORT_V2_COLUMNS',
      'deriveActionTime', 'LAB_EVENT_COLUMNS', 'parseProtocolQr', 'detectCsvKind', 'RECORD_SCHEMAS', 'validateRow', 'headerOf']) {
      expect(contracts).toHaveProperty(name);
    }
  });
});
