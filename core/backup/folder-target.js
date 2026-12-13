// Folder BackupTarget over a directory handle (spec 6.4): the workspace /backups/
// folder (post-ingest) or a user-picked folder (monthly; USB drive, synced folder).
import { permissionState } from '../fs/permissions.js';

/** Archive extension. */
const ZIP = '.zip';
/** DOMException names that mean "not there". */
const MISSING = new Set(['NotFoundError', 'TypeMismatchError']);

/**
 * Catch callback that ignores an error (cleanup after a failure already being thrown).
 *
 * @returns {void}
 */
function ignoreError() {}

/**
 * Creates a folder target.
 *
 * @param {import('./types.js').FolderTargetOptions} options - Id and folder (null when none chosen).
 * @returns {import('./types.js').BackupTarget} The target.
 * @example
 * createFolderTarget({ id: 'post-ingest', dir: await getDirectory(root, 'backups', { create: true }) });
 */
export function createFolderTarget(options) {
  const { id, dir } = options;

  /**
   * Checks the folder.
   *
   * @returns {Promise<import('./types.js').TargetState>} State.
   */
  async function available() {
    if (dir === null) return 'missing';
    try {
      if ((await permissionState(dir)) !== 'granted') return 'permission';
      await dir.keys().next();
      return 'ok';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotAllowedError') return 'permission';
      return 'missing';
    }
  }

  /**
   * Tells whether a file of this name is already in the folder.
   *
   * @param {string} name - File name.
   * @returns {Promise<boolean>} True when present.
   * @throws {DOMException} Errors other than NotFoundError/TypeMismatchError.
   */
  async function hasEntry(name) {
    try {
      await dir.getFileHandle(name);
      return true;
    } catch (err) {
      if (err instanceof DOMException && MISSING.has(err.name)) return false;
      throw err;
    }
  }

  /**
   * Writes a new archive from a stream; never replaces an existing file.
   *
   * @remarks The exists-check and the create are not atomic. Archive names carry a
   * second-resolution UTC stamp and the app runs one backup at a time.
   *
   * @param {string} name - File name.
   * @param {ReadableStream<Uint8Array>} stream - Archive bytes.
   * @returns {Promise<void>} Resolves when closed.
   * @throws {DOMException} InvalidModificationError when the name exists (the old file is kept); write errors (the partial file is removed first).
   */
  async function write(name, stream) {
    if (await hasEntry(name)) {
      await stream.cancel().catch(ignoreError);
      throw new DOMException(`${name} already exists.`, 'InvalidModificationError');
    }
    const file = await dir.getFileHandle(name, { create: true });
    try {
      await stream.pipeTo(await file.createWritable());
    } catch (err) {
      await dir.removeEntry(name).catch(ignoreError);
      throw err;
    }
  }

  /**
   * Reads an archive.
   *
   * @param {string} name - File name.
   * @returns {Promise<Blob>} File.
   */
  async function read(name) {
    return (await dir.getFileHandle(name)).getFile();
  }

  /**
   * Lists archives.
   *
   * @returns {Promise<string[]>} .zip names, sorted.
   */
  async function list() {
    const names = [];
    for await (const [name, handle] of dir.entries()) {
      if (handle.kind === 'file' && name.endsWith(ZIP)) names.push(name);
    }
    return names.sort();
  }

  /**
   * Deletes an archive.
   *
   * @param {string} name - File name.
   * @returns {Promise<void>} Resolves when removed.
   */
  async function remove(name) {
    await dir.removeEntry(name);
  }

  return { id, available, write, read, list, remove };
}
