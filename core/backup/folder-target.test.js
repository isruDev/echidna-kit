import { describe, it, expect } from 'vitest';
import { createFolderTarget } from './folder-target.js';
import { createMemoryFolder } from '../fs/memory-folder.js';
import { getDirectory } from '../fs/folder-paths.js';
import { utf8 } from '../csv/index.js';
import { rejectionName } from '../../test-support/codes.js';

/**
 * Makes a target over a fresh memory folder.
 *
 * @returns {Promise<{ target: import('./types.js').BackupTarget, control: import('../fs/types.js').MemoryFolderControl }>} Target and control.
 */
async function makeTarget() {
  const { root, control } = createMemoryFolder({ name: 'usb' });
  const dir = await getDirectory(root, 'backups', { create: true });
  return { target: createFolderTarget({ id: 'usb', dir }), control };
}

describe('folder target', () => {
  it('writes a stream, reads it back, lists only .zip files, removes', async () => {
    const { target, control } = await makeTarget();
    expect(await target.available()).toBe('ok');
    await target.write('b.zip', new Blob([utf8('BB')]).stream());
    await target.write('a.zip', new Blob([utf8('A')]).stream());
    control.writeText('backups/notes.txt', 'n');
    expect(new Uint8Array(await (await target.read('b.zip')).arrayBuffer())).toEqual(utf8('BB'));
    expect(await target.list()).toEqual(['a.zip', 'b.zip']);
    await target.remove('a.zip');
    expect(await target.list()).toEqual(['b.zip']);
  });

  it('reports missing (no folder, folder gone) and permission states', async () => {
    expect(await createFolderTarget({ id: 'none', dir: null }).available()).toBe('missing');
    const { target, control } = await makeTarget();
    control.setPermission('prompt');
    expect(await target.available()).toBe('permission');
    control.setPermission('granted');
    control.detach();
    expect(await target.available()).toBe('missing');
  });

  it('leaves no partial archive when a write fails', async () => {
    const { target, control } = await makeTarget();
    control.failNext('backups/c.zip', 'write', 'QuotaExceededError');
    expect(await rejectionName(target.write('c.zip', new Blob([utf8('C')]).stream()))).toBe('QuotaExceededError');
    expect(await target.list()).toEqual([]);
  });

  it('never overwrites an existing archive name', async () => {
    const { target, control } = await makeTarget();
    control.writeText('backups/d.zip', 'old');
    expect(await rejectionName(target.write('d.zip', new Blob([utf8('new')]).stream()))).toBe('InvalidModificationError');
    expect(control.readText('backups/d.zip')).toBe('old');
  });
});
