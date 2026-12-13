// Shared behavior suite for core/fs: run by fs.test.js (memory fake, node) and
// fs.browser.test.js (OPFS, Chromium). Not a test file itself (no .test.js suffix).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { appendBytes, replaceFileBytes } from './swap-append.js';
import { removeOrphanSwapFiles } from './crswap-cleanup.js';
import {
  getFile, fileExists, readBytes, readText, listFiles, isFolderEmpty, moveFile, writeNewFile, ensureDirectories,
} from './folder-paths.js';
import { utf8 } from '../csv/bytes.js';
import { rejectionName } from '../../test-support/codes.js';

/**
 * Root factory of one backend.
 *
 * @typedef {object} FolderBackend
 * @property {() => Promise<FileSystemDirectoryHandle>} makeRoot - Fresh empty root per test.
 * @property {() => Promise<void>} [dispose] - Cleanup after each test.
 */

/**
 * Registers the core/fs behavior suite for one backend.
 *
 * @param {string} label - Backend label in test names.
 * @param {FolderBackend} backend - Root factory and cleanup.
 * @returns {void}
 * @example
 * describeFolderContract('memory folder', { makeRoot: makeMemoryRoot });
 */
export function describeFolderContract(label, backend) {
  describe(`core/fs contract: ${label}`, () => {
    let root;

    beforeEach(async () => {
      root = await backend.makeRoot();
    });

    afterEach(async () => {
      if (backend.dispose) await backend.dispose();
    });

    it('starts empty and creates the workspace layout', async () => {
      expect(await isFolderEmpty(root)).toBe(true);
      await ensureDirectories(root, ['ingestion/processed', 'records', 'exports', 'backups', 'logs', 'config']);
      expect(await isFolderEmpty(root)).toBe(false);
      expect(await listFiles(root, { recursive: true })).toEqual([]);
    });

    it('appends in order and reads back exact bytes', async () => {
      const file = await getFile(root, 'records/used_ids.csv', { create: true });
      await appendBytes(file, utf8('row_id,id\n'));
      await appendBytes(file, utf8('1,"a,\r\nb"\n'));
      await appendBytes(file, utf8('2,µ\n'));
      expect(await readText(root, 'records/used_ids.csv')).toBe('row_id,id\n1,"a,\r\nb"\n2,µ\n');
    });

    it('replaces whole files', async () => {
      const file = await getFile(root, 'config/app_state.json', { create: true });
      await replaceFileBytes(file, utf8('{"long":"value"}'));
      await replaceFileBytes(file, utf8('{}'));
      expect(await readBytes(root, 'config/app_state.json')).toEqual(utf8('{}'));
    });

    it('writes new files once and moves them without overwriting', async () => {
      await writeNewFile(root, 'ingestion/a.csv', utf8('A'));
      expect(await rejectionName(writeNewFile(root, 'ingestion/a.csv', utf8('B')))).toBe('InvalidModificationError');
      await moveFile(root, 'ingestion/a.csv', 'ingestion/processed/x_a.csv');
      expect(await fileExists(root, 'ingestion/a.csv')).toBe(false);
      expect(await readText(root, 'ingestion/processed/x_a.csv')).toBe('A');
      await writeNewFile(root, 'ingestion/b.csv', utf8('B'));
      expect(await rejectionName(moveFile(root, 'ingestion/b.csv', 'ingestion/processed/x_a.csv'))).toBe('InvalidModificationError');
      expect(await listFiles(root, { recursive: true })).toEqual(['ingestion/b.csv', 'ingestion/processed/x_a.csv']);
    });

    it('removes planted .crswap files only', async () => {
      await writeNewFile(root, 'records/a.csv', utf8('h\n'));
      await writeNewFile(root, 'records/a.csv.crswap', utf8('h\n1\n'));
      expect(await removeOrphanSwapFiles(root)).toEqual(['records/a.csv.crswap']);
      expect(await listFiles(root, { recursive: true })).toEqual(['records/a.csv']);
    });

    it('reports a missing file as NotFoundError', async () => {
      expect(await rejectionName(readBytes(root, 'records/nope.csv'))).toBe('NotFoundError');
    });

    it('swap write: keepExistingData, seek, positioned write, truncate, abort', async () => {
      const file = await getFile(root, 'a.csv', { create: true });
      await replaceFileBytes(file, utf8('abc'));
      const keep = await file.createWritable({ keepExistingData: true });
      await keep.seek(3);
      await keep.write(utf8('def'));
      await keep.write({ type: 'write', position: 0, data: 'X' });
      await keep.close();
      expect(await readText(root, 'a.csv')).toBe('Xbcdef');
      const cut = await file.createWritable({ keepExistingData: true });
      await cut.truncate(2);
      await cut.close();
      expect(await readText(root, 'a.csv')).toBe('Xb');
      const dropped = await file.createWritable();
      await dropped.write('zzz');
      await dropped.abort();
      expect(await readText(root, 'a.csv')).toBe('Xb');
      expect(await listFiles(root)).toEqual(['a.csv']);
      const gap = await file.createWritable({ keepExistingData: true });
      await gap.write({ type: 'write', position: 4, data: 'Z' });
      await gap.close();
      expect(await readBytes(root, 'a.csv')).toEqual(new Uint8Array([88, 98, 0, 0, 90]));
    });

    it('keeps the original unchanged and shows an empty-sized swap file until close', async () => {
      const file = await getFile(root, 'a.csv', { create: true });
      const writable = await file.createWritable();
      await writable.write('abc');
      expect(await listFiles(root)).toEqual(['a.csv', 'a.csv.crswap']);
      expect((await file.getFile()).size).toBe(0);
      await writable.close();
      expect(await listFiles(root)).toEqual(['a.csv']);
      expect(await readText(root, 'a.csv')).toBe('abc');
    });

    it('accepts piped streams (backup writes)', async () => {
      const file = await getFile(root, 'b.zip', { create: true });
      await new Blob(['one', 'two']).stream().pipeTo(await file.createWritable());
      expect(await readText(root, 'b.zip')).toBe('onetwo');
    });

    it('reports wrong kinds and non-empty directories like the platform', async () => {
      await writeNewFile(root, 'records/a.csv', utf8('h'));
      expect(await rejectionName(root.getFileHandle('records'))).toBe('TypeMismatchError');
      const records = await root.getDirectoryHandle('records');
      expect(await rejectionName(records.getDirectoryHandle('a.csv'))).toBe('TypeMismatchError');
      expect(await rejectionName(root.getDirectoryHandle('nope'))).toBe('NotFoundError');
      expect(await rejectionName(root.removeEntry('records'))).toBe('InvalidModificationError');
    });

    it('move replaces an existing file (why moveFile checks first) and renames in place', async () => {
      await writeNewFile(root, 'a.csv', utf8('A'));
      await writeNewFile(root, 'b.csv', utf8('B'));
      const a = await getFile(root, 'a.csv');
      await a.move(root, 'b.csv');
      expect(await listFiles(root)).toEqual(['b.csv']);
      expect(await readText(root, 'b.csv')).toBe('A');
      await a.move('c.csv');
      expect(a.name).toBe('c.csv');
      expect(await listFiles(root)).toEqual(['c.csv']);
    });

    it('a removed file handle reports NotFoundError and entries compare', async () => {
      const file = await getFile(root, 'a.csv', { create: true });
      expect(await file.isSameEntry(await getFile(root, 'a.csv'))).toBe(true);
      expect(await file.isSameEntry(root)).toBe(false);
      await root.removeEntry('a.csv');
      expect(await rejectionName(file.getFile())).toBe('NotFoundError');
    });

    it('moves the modified time forward on every write', async () => {
      const file = await getFile(root, 'a.csv', { create: true });
      await replaceFileBytes(file, utf8('1'));
      const first = (await file.getFile()).lastModified;
      await new Promise(waitShort);
      await replaceFileBytes(file, utf8('2'));
      expect((await file.getFile()).lastModified).toBeGreaterThan(first);
    });
  });
}

/**
 * Timer callback for a short pause.
 *
 * @param {() => void} resolve - Promise resolver.
 * @returns {void}
 */
function waitShort(resolve) {
  setTimeout(resolve, 20);
}
