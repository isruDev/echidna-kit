import { describe, it, expect } from 'vitest';
import { createMemoryFolder } from './memory-folder.js';
import { rejectionName } from '../../test-support/codes.js';

/**
 * Lists the names in a directory handle.
 *
 * @param {FileSystemDirectoryHandle} dir - Directory.
 * @returns {Promise<string[]>} Sorted names.
 */
async function namesIn(dir) {
  const names = [];
  for await (const name of dir.keys()) names.push(name);
  return names.sort();
}

/**
 * Reads a file handle as text.
 *
 * @param {FileSystemFileHandle} file - File handle.
 * @returns {Promise<string>} Text.
 */
async function textOf(file) {
  return (await file.getFile()).text();
}

describe('createMemoryFolder', () => {
  it('creates nested directories and files on request only', async () => {
    const { root } = createMemoryFolder({ name: 'lab' });
    expect(root.kind).toBe('directory');
    expect(root.name).toBe('lab');
    expect(await rejectionName(root.getDirectoryHandle('records'))).toBe('NotFoundError');
    const records = await root.getDirectoryHandle('records', { create: true });
    const file = await records.getFileHandle('a.csv', { create: true });
    expect(file.kind).toBe('file');
    expect(await textOf(file)).toBe('');
    expect(await rejectionName(root.getFileHandle('records'))).toBe('TypeMismatchError');
  });

  it('writes through a swap file that is visible until close', async () => {
    const { root } = createMemoryFolder();
    const file = await root.getFileHandle('a.csv', { create: true });
    const writable = await file.createWritable();
    await writable.write('hello');
    expect(await namesIn(root)).toEqual(['a.csv', 'a.csv.crswap']);
    expect(await textOf(file)).toBe('');
    await writable.close();
    expect(await namesIn(root)).toEqual(['a.csv']);
    expect(await textOf(file)).toBe('hello');
  });

  it('keeps existing data, seeks, truncates and aborts', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('a.csv', 'abc');
    const file = await root.getFileHandle('a.csv');
    const keep = await file.createWritable({ keepExistingData: true });
    await keep.seek(3);
    await keep.write(new TextEncoder().encode('def'));
    await keep.write({ type: 'write', position: 0, data: 'X' });
    await keep.close();
    expect(await textOf(file)).toBe('Xbcdef');
    const cut = await file.createWritable({ keepExistingData: true });
    await cut.truncate(2);
    await cut.close();
    expect(await textOf(file)).toBe('Xb');
    const dropped = await file.createWritable();
    await dropped.write('zzz');
    await dropped.abort();
    expect(await textOf(file)).toBe('Xb');
    expect(await namesIn(root)).toEqual(['a.csv']);
  });

  it('accepts piped streams (backup writes)', async () => {
    const { root, control } = createMemoryFolder();
    const file = await root.getFileHandle('b.zip', { create: true });
    await new Blob(['one', 'two']).stream().pipeTo(await file.createWritable());
    expect(control.readText('b.zip')).toBe('onetwo');
  });

  it('removes entries and refuses a non-empty directory without recursive', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('d/x.txt', 'x');
    expect(await rejectionName(root.removeEntry('d'))).toBe('InvalidModificationError');
    await root.removeEntry('d', { recursive: true });
    expect(await namesIn(root)).toEqual([]);
    expect(await rejectionName(root.removeEntry('d'))).toBe('NotFoundError');
  });

  it('moves and renames files; a removed handle is gone', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('ingestion/a.csv', 'A');
    control.writeText('ingestion/processed/old.csv', 'O');
    const ingestion = await root.getDirectoryHandle('ingestion');
    const processed = await ingestion.getDirectoryHandle('processed');
    const file = await ingestion.getFileHandle('a.csv');
    await file.move(processed, 'new.csv');
    expect(file.name).toBe('new.csv');
    expect(control.snapshot()).toEqual({ 'ingestion/processed/new.csv': 'A', 'ingestion/processed/old.csv': 'O' });
    // Real Chromium (OPFS) replaces an existing target; the kit guards with its own existence check.
    await file.move(processed, 'old.csv');
    expect(control.snapshot()).toEqual({ 'ingestion/processed/old.csv': 'A' });
    await file.move('renamed.csv');
    expect(control.exists('ingestion/processed/renamed.csv')).toBe(true);
    await processed.removeEntry('renamed.csv');
    expect(await rejectionName(file.getFile())).toBe('NotFoundError');
  });

  it('compares entries', async () => {
    const { root } = createMemoryFolder();
    const a = await root.getFileHandle('a', { create: true });
    expect(await a.isSameEntry(await root.getFileHandle('a'))).toBe(true);
    expect(await a.isSameEntry(root)).toBe(false);
  });
});

/**
 * Fixed time source.
 *
 * @returns {number} Epoch ms.
 */
function fixedNow() {
  return 5000;
}

describe('clock', () => {
  it('uses epoch ms from an injectable now and stays monotonic', async () => {
    const { root, control } = createMemoryFolder({ now: fixedNow });
    const file = await root.getFileHandle('a.csv', { create: true });
    expect((await file.getFile()).lastModified).toBe(5000);
    control.writeText('a.csv', 'x');
    const first = (await file.getFile()).lastModified;
    expect(first).toBeGreaterThan(5000);
    const writable = await file.createWritable();
    await writable.close();
    expect((await file.getFile()).lastModified).toBeGreaterThan(first);
  });

  it('a locked file refuses move and keeps the folder unchanged', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('in/a.csv', 'A');
    control.lock('in/a.csv', 'InvalidStateError');
    const file = await (await root.getDirectoryHandle('in')).getFileHandle('a.csv');
    expect(await rejectionName(file.move(root, 'a.csv'))).toBe('InvalidStateError');
    expect(control.snapshot()).toEqual({ 'in/a.csv': 'A' });
  });
});

describe('control', () => {
  it('fails the next matching operation once', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('a.csv', 'abc');
    control.failNext('a.csv', 'write', 'QuotaExceededError');
    const file = await root.getFileHandle('a.csv');
    const writable = await file.createWritable({ keepExistingData: true });
    expect(await rejectionName(writable.write('x'))).toBe('QuotaExceededError');
    const again = await file.createWritable({ keepExistingData: true });
    await again.write('d');
    await again.close();
    expect(control.readText('a.csv')).toBe('dbc');
  });

  it('locks a file: close rejects, the original and folder stay as they were', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('a.csv', 'abc');
    control.lock('a.csv');
    const file = await root.getFileHandle('a.csv');
    const writable = await file.createWritable({ keepExistingData: true });
    await writable.write('zzz');
    expect(await rejectionName(writable.close())).toBe('NoModificationAllowedError');
    expect(control.snapshot()).toEqual({ 'a.csv': 'abc' });
    control.lock('a.csv', 'InvalidStateError');
    const second = await file.createWritable();
    expect(await rejectionName(second.close())).toBe('InvalidStateError');
    control.unlock('a.csv');
    const third = await file.createWritable();
    await third.write('ok');
    await third.close();
    expect(control.readText('a.csv')).toBe('ok');
  });

  it('models permission prompts and grants', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('a.csv', 'abc');
    control.setPermission('prompt');
    expect(await root.queryPermission({ mode: 'readwrite' })).toBe('prompt');
    expect(await rejectionName(root.getFileHandle('a.csv'))).toBe('NotAllowedError');
    expect(await root.requestPermission({ mode: 'readwrite' })).toBe('prompt');
    control.setPermission('prompt', { grantOnRequest: true });
    expect(await root.requestPermission({ mode: 'readwrite' })).toBe('granted');
    expect(await textOf(await root.getFileHandle('a.csv'))).toBe('abc');
  });

  it('detaches the folder (USB drive removed)', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('a.csv', 'abc');
    const file = await root.getFileHandle('a.csv');
    control.detach();
    expect(await rejectionName(file.getFile())).toBe('NotFoundError');
    expect(await rejectionName(root.getDirectoryHandle('x', { create: true }))).toBe('NotFoundError');
    control.reattach();
    expect(await textOf(file)).toBe('abc');
  });
});
