import { describe, it, expect } from 'vitest';
import { applyRetention } from './retention.js';
import { createFolderTarget } from './folder-target.js';
import { createMemoryFolder } from '../fs/memory-folder.js';

/**
 * Makes a folder target holding the given file names.
 *
 * @param {string[]} names - File names in backups/.
 * @returns {import('./types.js').BackupTarget} Target.
 */
function targetWith(names) {
  const { root, control } = createMemoryFolder();
  for (const name of names) control.writeText(name, 'x');
  return createFolderTarget({ id: 'local', dir: root });
}

/**
 * Builds n archive names, one day apart.
 *
 * @param {number} n - Count.
 * @returns {string[]} Names, oldest first.
 */
function archives(n) {
  const out = [];
  for (let i = 1; i <= n; i += 1) out.push(`ednahub_202612${String(i).padStart(2, '0')}T000000Z.zip`);
  return out;
}

describe('applyRetention', () => {
  it('removes the oldest archives past keep, and only this prefix', async () => {
    const target = targetWith([...archives(12), 'other_20261201T000000Z.zip']);
    expect(await applyRetention(target, { prefix: 'ednahub', keep: 10 })).toEqual(archives(2));
    expect((await target.list()).length).toBe(11);
  });

  it('keeps everything when keep is null', async () => {
    const target = targetWith(archives(3));
    expect(await applyRetention(target, { prefix: 'ednahub', keep: null })).toEqual([]);
  });
});
