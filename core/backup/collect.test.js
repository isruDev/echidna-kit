import { describe, it, expect } from 'vitest';
import { folderSource, collectFiles } from './collect.js';
import { createMemoryFolder } from '../fs/memory-folder.js';
import { decodeUtf8 } from '../csv/index.js';
import { rejectionCode } from '../../test-support/codes.js';

describe('collect', () => {
  it('lists folder files with workspace paths, skips swap files, flags records', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('records/used_ids.csv', 'h\n');
    control.writeText('records/used_ids.csv.crswap', 'h\n1\n');
    control.writeText('ingestion/processed/x_a.csv', 'A');
    control.writeText('ingestion/new.csv', 'not collected');
    const files = await collectFiles([
      folderSource({ id: 'records', root, dir: 'records', records: true }),
      folderSource({ id: 'processed', root, dir: 'ingestion/processed' }),
      folderSource({ id: 'logs', root, dir: 'logs' }),
    ]);
    expect(files.map(pathAndFlag)).toEqual([['records/used_ids.csv', true], ['ingestion/processed/x_a.csv', false]]);
    expect(decodeUtf8(files[0].bytes)).toBe('h\n');
  });

  it('refuses two files with the same path or a file named manifest.json', async () => {
    const { root, control } = createMemoryFolder();
    control.writeText('config/a.json', '{}');
    const twice = [folderSource({ id: 'one', root, dir: 'config' }), folderSource({ id: 'two', root, dir: 'config' })];
    expect(await rejectionCode(collectFiles(twice))).toBe('CONTRACT_NAME_COLLISION');
    const manifest = { id: 'm', list: listManifestOnly };
    expect(await rejectionCode(collectFiles([manifest]))).toBe('CONTRACT_NAME_COLLISION');
  });
});

/**
 * Map callback: path and records flag of a collected file.
 *
 * @param {import('./types.js').CollectedFile} f - File.
 * @returns {[string, boolean]} Pair.
 */
function pathAndFlag(f) {
  return [f.path, f.records];
}

/**
 * BackupSource.list that returns a root-level manifest.json.
 *
 * @returns {Promise<import('./types.js').SourceFile[]>} One file.
 */
async function listManifestOnly() {
  return [{ path: 'manifest.json', records: false, read: readEmpty }];
}

/**
 * Reads nothing.
 *
 * @returns {Promise<Uint8Array>} Empty bytes.
 */
async function readEmpty() {
  return new Uint8Array();
}
