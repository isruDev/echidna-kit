import { describe, it, expect } from 'vitest';
import { createMemoryFolder } from './memory-folder.js';
import {
  splitPath, getDirectory, getFile, fileExists, readBytes, readText, listFiles, isFolderEmpty,
  moveFile, writeNewFile, ensureDirectories,
} from './folder-paths.js';
import { utf8 } from '../csv/index.js';
import { LOCK_ERROR_NAMES } from './swap-append.js';
import { rejectionName, rejectionCode } from '../../test-support/codes.js';

describe('moveFile and locks', () => {
  it.each(LOCK_ERROR_NAMES)('a locked source (%s) rejects RECORDS_FILE_LOCKED and never duplicates', async (name) => {
    const { root, control } = createMemoryFolder();
    control.writeText('ingestion/a.csv', 'A');
    control.lock('ingestion/a.csv', name);
    expect(await rejectionCode(moveFile(root, 'ingestion/a.csv', 'ingestion/processed/a.csv'))).toBe('RECORDS_FILE_LOCKED');
    expect(control.snapshot()).toEqual({ 'ingestion/a.csv': 'A' });
  });

  it('removes the copy when the fallback cannot remove the source', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('a.csv', 'A');
    control.failNext('a.csv', 'move', 'NotSupportedError');
    control.failNext('a.csv', 'removeEntry', 'NoModificationAllowedError');
    expect(await rejectionCode(moveFile(root, 'a.csv', 'done/a.csv'))).toBe('RECORDS_FILE_LOCKED');
    expect(control.snapshot()).toEqual({ 'a.csv': 'A' });
  });
});

describe('splitPath', () => {
  it('splits and refuses unsafe paths', () => {
    expect(splitPath('records/used_ids.csv')).toEqual(['records', 'used_ids.csv']);
    for (const bad of ['', '/a', 'a//b', 'a/../b', './a', 'a\\b', 'a/']) {
      expect(splitPath.bind(null, bad)).toThrow(TypeError);
    }
  });
});

describe('folder paths', () => {
  it('creates parents, reads and lists', async () => {
    const { root } = createMemoryFolder();
    await ensureDirectories(root, ['ingestion/processed', 'records', 'logs']);
    expect(await isFolderEmpty(await getDirectory(root, 'records'))).toBe(true);
    await writeNewFile(root, 'records/used_ids.csv', utf8('µ,1\n'));
    await writeNewFile(root, 'ingestion/processed/a.csv', utf8('x'));
    expect(await readText(root, 'records/used_ids.csv')).toBe('µ,1\n');
    expect(await readBytes(root, 'ingestion/processed/a.csv')).toEqual(utf8('x'));
    expect(await fileExists(root, 'records/used_ids.csv')).toBe(true);
    expect(await fileExists(root, 'records/nope.csv')).toBe(false);
    expect(await fileExists(root, 'nope/x.csv')).toBe(false);
    expect(await listFiles(root, { recursive: true })).toEqual(['ingestion/processed/a.csv', 'records/used_ids.csv']);
    expect(await listFiles(await getDirectory(root, 'ingestion'))).toEqual([]);
    expect(await isFolderEmpty(root)).toBe(false);
  });

  it('getFile creates parents only with create', async () => {
    const { root, control } = createMemoryFolder();
    expect(await rejectionName(getFile(root, 'a/b.txt'))).toBe('NotFoundError');
    await getFile(root, 'a/b.txt', { create: true });
    expect(control.exists('a/b.txt')).toBe(true);
  });

  it('writeNewFile refuses an existing file and leaves no partial file on failure', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('a.txt', 'old');
    expect(await rejectionName(writeNewFile(root, 'a.txt', utf8('new')))).toBe('InvalidModificationError');
    expect(control.readText('a.txt')).toBe('old');
    control.failNext('b.txt', 'write', 'QuotaExceededError');
    expect(await rejectionName(writeNewFile(root, 'b.txt', utf8('x')))).toBe('QuotaExceededError');
    expect(control.exists('b.txt')).toBe(false);
  });

  it('moves a file into a new folder and refuses to overwrite', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('ingestion/a.csv', 'A');
    control.writeText('ingestion/b.csv', 'B');
    await moveFile(root, 'ingestion/a.csv', 'ingestion/processed/20261210T120000Z_ab12cd34_a.csv');
    expect(control.snapshot()).toEqual({ 'ingestion/b.csv': 'B', 'ingestion/processed/20261210T120000Z_ab12cd34_a.csv': 'A' });
    expect(await rejectionName(moveFile(root, 'ingestion/b.csv', 'ingestion/processed/20261210T120000Z_ab12cd34_a.csv')))
      .toBe('InvalidModificationError');
  });

  it('falls back to copy and remove when move is unavailable', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('a.csv', 'A');
    control.failNext('a.csv', 'move', 'NotSupportedError');
    await moveFile(root, 'a.csv', 'done/a.csv');
    expect(control.snapshot()).toEqual({ 'done/a.csv': 'A' });
  });
});
