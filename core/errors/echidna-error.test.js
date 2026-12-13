import { describe, it, expect } from 'vitest';
import {
  EchidnaError, WorkspaceError, RecordsError, IngestError, BackupError, ContractError, toEchidnaError,
} from './echidna-error.js';
import { codeOf } from '../../test-support/codes.js';

/**
 * Constructs an EchidnaError, for codeOf().
 *
 * @param {string} code - Code to try.
 * @returns {EchidnaError} The error.
 */
function make(code) {
  return new EchidnaError(code);
}

describe('EchidnaError', () => {
  it('takes area, user text and recovery from the catalog', () => {
    const err = new RecordsError('RECORDS_FILE_LOCKED', { context: { file: 'used_ids.csv' } });
    expect(err).toBeInstanceOf(EchidnaError);
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe('RecordsError');
    expect(err.code).toBe('RECORDS_FILE_LOCKED');
    expect(err.area).toBe('records');
    expect(err.userMessage).toMatch(/Close the file/);
    expect(err.recovery).toEqual({ label: 'Retry', actionId: 'action.retry' });
    expect(err.context).toEqual({ file: 'used_ids.csv' });
    expect(err.message).toMatch(/^RECORDS_FILE_LOCKED: /);
  });

  it('keeps the cause and drops unsafe context values', () => {
    const cause = new DOMException('held', 'NoModificationAllowedError');
    const err = new BackupError('BACKUP_VERIFY_FAILED', { cause, context: { archive: 'a.zip', row: { sample: 'x' } } });
    expect(err.cause).toBe(cause);
    expect(err.context).toEqual({ archive: 'a.zip', _dropped: 'row' });
  });

  it('throws ContractError CONTRACT_UNKNOWN_NAME for an unregistered code', () => {
    expect(codeOf(make.bind(null, 'NOT_A_CODE'))).toBe('CONTRACT_UNKNOWN_NAME');
  });

  it('has one subclass per area', () => {
    for (const Cls of [WorkspaceError, RecordsError, IngestError, BackupError, ContractError]) {
      expect(new Cls('UNEXPECTED')).toBeInstanceOf(EchidnaError);
    }
  });
});

describe('toEchidnaError', () => {
  it('returns an EchidnaError unchanged', () => {
    const err = new ContractError('CONTRACT_ROW_INVALID');
    expect(toEchidnaError(err)).toBe(err);
  });

  it('wraps anything else as UNEXPECTED without copying its message', () => {
    const cause = new TypeError('row SMP-1 has a secret value');
    const err = toEchidnaError(cause);
    expect(err.code).toBe('UNEXPECTED');
    expect(err.cause).toBe(cause);
    expect(err.message).toBe('Unexpected TypeError');
    expect(toEchidnaError('text').message).toBe('Unexpected string');
  });
});
