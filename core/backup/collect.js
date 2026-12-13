// Collect stage (spec 6.4): read every source file once.
import { getDirectory, listFiles, readBytes } from '../fs/folder-paths.js';
import { isSwapFileName } from '../fs/crswap-cleanup.js';
import { ContractError } from '../errors/echidna-error.js';
import { MANIFEST_NAME } from './package-zip.js';

/**
 * Builds a BackupSource over one workspace folder.
 *
 * @param {import('./types.js').FolderSourceOptions} options - Id, root, folder, flags.
 * @returns {import('./types.js').BackupSource} The source.
 * @example
 * folderSource({ id: 'records', root, dir: 'records', records: true });
 */
export function folderSource(options) {
  const { id, root, dir, records = false, recursive = false } = options;

  /**
   * Lists the folder's files (none when the folder is missing).
   *
   * @returns {Promise<import('./types.js').SourceFile[]>} Files.
   */
  async function list() {
    let folder;
    try {
      folder = await getDirectory(root, dir);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotFoundError') return [];
      throw err;
    }
    const out = [];
    for (const rel of await listFiles(folder, { recursive })) {
      if (isSwapFileName(rel)) continue;
      const path = `${dir}/${rel}`;
      out.push({ path, records, read: readBytes.bind(null, root, path) });
    }
    return out;
  }

  return { id, list };
}

/**
 * Reads every file of every source.
 *
 * @param {ReadonlyArray<import('./types.js').BackupSource>} sources - Sources in archive order.
 * @returns {Promise<import('./types.js').CollectedFile[]>} Files.
 * @throws {ContractError} CONTRACT_NAME_COLLISION for a repeated path or a root-level manifest.json.
 * @example
 * const files = await collectFiles(sources);
 */
export async function collectFiles(sources) {
  const seen = new Set([MANIFEST_NAME]);
  const out = [];
  for (const source of sources) {
    for (const file of await source.list()) {
      if (seen.has(file.path)) {
        throw new ContractError('CONTRACT_NAME_COLLISION', { context: { kind: 'backup_path', name: file.path, source: source.id } });
      }
      seen.add(file.path);
      out.push({ path: file.path, bytes: await file.read(), records: file.records });
    }
  }
  return out;
}
