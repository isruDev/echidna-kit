import { describe, it, expect } from 'vitest';
import { createMemoryFolder } from './memory-folder.js';
import { appendBytes, replaceFileBytes, LOCK_ERROR_NAMES } from './swap-append.js';
import { getFile } from './folder-paths.js';
import { utf8 } from '../csv/index.js';
import { rejectionCode, rejectionName } from '../../test-support/codes.js';

/**
 * Catches what a promise rejects with.
 *
 * @param {Promise<unknown>} promise - Promise expected to reject.
 * @returns {Promise<unknown>} The rejection value, or null when it resolved.
 */
async function rejectionOf(promise) {
  try {
    await promise;
  } catch (err) {
    return err;
  }
  return null;
}

describe('appendBytes', () => {
  it('appends to an empty file, then to its end, and returns the new size', async () => {
    const { root, control } = createMemoryFolder();
    const file = await getFile(root, 'records/used_ids.csv', { create: true });
    expect(await appendBytes(file, utf8('h\n'))).toBe(2);
    expect(await appendBytes(file, utf8('1,µ\n'))).toBe(7);
    expect(control.readText('records/used_ids.csv')).toBe('h\n1,µ\n');
    expect(control.exists('records/used_ids.csv.crswap')).toBe(false);
  });

  it.each(LOCK_ERROR_NAMES)('maps a locked file (%s) to RECORDS_FILE_LOCKED and changes nothing', async (name) => {
    const { root, control } = createMemoryFolder();
    control.writeText('records/used_ids.csv', 'h\n');
    control.lock('records/used_ids.csv', name);
    const file = await getFile(root, 'records/used_ids.csv');
    const err = await rejectionOf(appendBytes(file, utf8('1\n'), { path: 'records/used_ids.csv' }));
    expect(err).toMatchObject({ code: 'RECORDS_FILE_LOCKED', context: { file: 'records/used_ids.csv' } });
    expect(err.cause).toBeInstanceOf(DOMException);
    expect(control.snapshot()).toEqual({ 'records/used_ids.csv': 'h\n' });
  });

  it('passes other errors through and leaves the original unchanged', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('a.csv', 'h\n');
    control.failNext('a.csv', 'write', 'QuotaExceededError');
    const file = await getFile(root, 'a.csv');
    expect(await rejectionName(appendBytes(file, utf8('1\n')))).toBe('QuotaExceededError');
    expect(control.snapshot()).toEqual({ 'a.csv': 'h\n' });
  });

  it('a crash before close leaves the original and an orphan swap file', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('a.csv', 'h\n');
    const file = await getFile(root, 'a.csv');
    const writable = await file.createWritable({ keepExistingData: true });
    await writable.write({ type: 'write', position: 2, data: '1\n' });
    expect(control.snapshot()).toEqual({ 'a.csv': 'h\n', 'a.csv.crswap': 'h\n1\n' });
  });
});

describe('replaceFileBytes', () => {
  it('replaces the whole file and maps a lock', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('config/app_state.json', '{"a":1}');
    const file = await getFile(root, 'config/app_state.json');
    await replaceFileBytes(file, utf8('{}'));
    expect(control.readText('config/app_state.json')).toBe('{}');
    control.lock('config/app_state.json');
    expect(await rejectionCode(replaceFileBytes(file, utf8('x')))).toBe('RECORDS_FILE_LOCKED');
    expect(control.readText('config/app_state.json')).toBe('{}');
  });
});
