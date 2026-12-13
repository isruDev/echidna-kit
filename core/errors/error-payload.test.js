import { describe, it, expect } from 'vitest';
import { errorPayload } from './error-payload.js';
import { RecordsError } from './echidna-error.js';

describe('errorPayload', () => {
  it('builds the error.raised payload from an error and its origin', () => {
    const err = new RecordsError('RECORDS_FILE_LOCKED', { context: { file: 'used_ids.csv' } });
    expect(errorPayload(err, { source: 'action', actionId: 'ingest.commit', correlationId: 'c-1' })).toEqual({
      code: 'RECORDS_FILE_LOCKED',
      area: 'records',
      message: err.message,
      userMessage: err.userMessage,
      recovery: { label: 'Retry', actionId: 'action.retry' },
      context: { file: 'used_ids.csv' },
      source: 'action',
      actionId: 'ingest.commit',
      event: null,
      correlationId: 'c-1',
    });
  });
});
