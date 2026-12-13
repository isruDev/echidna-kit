// Path helpers over File System Access directory handles. Paths are '/'-separated and
// relative to the given root. Platform errors (NotFoundError, NotAllowedError, ...) pass
// through unchanged; the app maps them to its own codes.
import { decodeUtf8 } from '../csv/bytes.js';
import { mapWriteError } from './swap-append.js';

/** DOMException names that mean "not there". */
const MISSING = new Set(['NotFoundError', 'TypeMismatchError']);
/** DOMException names that mean "move() is not available here" (InvalidStateError is a lock, not this). */
const NO_MOVE = new Set(['NotSupportedError', 'NotAllowedError']);

/**
 * Splits a relative path into names.
 *
 * @param {string} path - Relative path, e.g. 'records/used_ids.csv'.
 * @returns {string[]} Names.
 * @throws {TypeError} For an empty path, empty segment, '.', '..' or a backslash.
 * @example
 * splitPath('logs/app_2026-12.csv'); // ['logs', 'app_2026-12.csv']
 */
export function splitPath(path) {
  const parts = path.split('/');
  for (const part of parts) {
    if (part === '' || part === '.' || part === '..' || part.includes('\\')) {
      throw new TypeError(`Unsafe workspace path: ${JSON.stringify(path)}`);
    }
  }
  return parts;
}

/**
 * Walks to a directory.
 *
 * @param {FileSystemDirectoryHandle} root - Root.
 * @param {string} path - Directory path; '' for the root itself.
 * @param {{ create?: boolean }} [options] - create: make missing directories.
 * @returns {Promise<FileSystemDirectoryHandle>} The directory.
 * @throws {DOMException} NotFoundError when missing and not created; TypeError from splitPath.
 * @example
 * const records = await getDirectory(root, 'records', { create: true });
 */
export async function getDirectory(root, path, options = {}) {
  if (path === '') return root;
  let dir = root;
  for (const name of splitPath(path)) dir = await dir.getDirectoryHandle(name, { create: options.create === true });
  return dir;
}

/**
 * Splits a path into its parent path and last name.
 *
 * @param {string} path - Relative path.
 * @returns {{ parent: string, name: string }} Parent ('' for the root) and name.
 * @throws {TypeError} From splitPath.
 */
function parentAndName(path) {
  const parts = splitPath(path);
  return { parent: parts.slice(0, -1).join('/'), name: parts[parts.length - 1] };
}

/**
 * Gets a file handle.
 *
 * @param {FileSystemDirectoryHandle} root - Root.
 * @param {string} path - File path.
 * @param {{ create?: boolean }} [options] - create: make the file (empty) and its parents.
 * @returns {Promise<FileSystemFileHandle>} The file.
 * @throws {DOMException} NotFoundError when missing and not created.
 * @example
 * const file = await getFile(root, 'records/used_ids.csv', { create: true });
 */
export async function getFile(root, path, options = {}) {
  const { parent, name } = parentAndName(path);
  const create = options.create === true;
  const dir = await getDirectory(root, parent, { create });
  return dir.getFileHandle(name, { create });
}

/**
 * Tells whether a file exists.
 *
 * @param {FileSystemDirectoryHandle} root - Root.
 * @param {string} path - File path.
 * @returns {Promise<boolean>} True when a file is there.
 * @throws {DOMException} Errors other than NotFoundError/TypeMismatchError (e.g. NotAllowedError).
 * @example
 * if (await fileExists(root, 'config/workspace.json')) openExisting();
 */
export async function fileExists(root, path) {
  try {
    await getFile(root, path);
    return true;
  } catch (err) {
    if (err instanceof DOMException && MISSING.has(err.name)) return false;
    throw err;
  }
}

/**
 * Reads a file's bytes.
 *
 * @param {FileSystemDirectoryHandle} root - Root.
 * @param {string} path - File path.
 * @returns {Promise<Uint8Array>} Bytes exactly as stored.
 * @throws {DOMException} NotFoundError when missing.
 * @example
 * const bytes = await readBytes(root, 'records/used_ids.csv');
 */
export async function readBytes(root, path) {
  const file = await (await getFile(root, path)).getFile();
  return new Uint8Array(await file.arrayBuffer());
}

/**
 * Reads a file as UTF-8 text (BOM kept, see decodeUtf8).
 *
 * @param {FileSystemDirectoryHandle} root - Root.
 * @param {string} path - File path.
 * @returns {Promise<string>} Text.
 * @throws {DOMException} NotFoundError when missing.
 * @example
 * JSON.parse(await readText(root, 'config/workspace.json'));
 */
export async function readText(root, path) {
  return decodeUtf8(await readBytes(root, path));
}

/**
 * Lists file paths under a directory.
 *
 * @param {FileSystemDirectoryHandle} dir - Directory.
 * @param {{ recursive?: boolean }} [options] - recursive: include subdirectories.
 * @returns {Promise<string[]>} Paths relative to dir, sorted.
 * @example
 * await listFiles(await getDirectory(root, 'ingestion')); // ['a.csv'] (processed/ skipped)
 */
export async function listFiles(dir, options = {}) {
  const out = [];
  await collectFiles(dir, '', options.recursive === true, out);
  return out.sort();
}

/**
 * Collects file paths of one directory level.
 *
 * @param {FileSystemDirectoryHandle} dir - Directory.
 * @param {string} prefix - Path prefix ('' or 'sub/').
 * @param {boolean} recursive - Descend into subdirectories.
 * @param {string[]} out - Accumulator.
 * @returns {Promise<void>} Resolves when done.
 */
async function collectFiles(dir, prefix, recursive, out) {
  for await (const [name, handle] of dir.entries()) {
    if (handle.kind === 'file') out.push(`${prefix}${name}`);
    else if (recursive) await collectFiles(handle, `${prefix}${name}/`, true, out);
  }
}

/**
 * Tells whether a directory has no entries at all.
 *
 * @param {FileSystemDirectoryHandle} dir - Directory.
 * @returns {Promise<boolean>} True when empty.
 * @example
 * if (await isFolderEmpty(picked)) await createLayout(picked);
 */
export async function isFolderEmpty(dir) {
  const first = await dir.keys().next();
  return first.done === true;
}

/**
 * Creates directories (and their parents).
 *
 * @param {FileSystemDirectoryHandle} root - Root.
 * @param {ReadonlyArray<string>} paths - Directory paths.
 * @returns {Promise<void>} Resolves when all exist.
 * @example
 * await ensureDirectories(root, ['ingestion/processed', 'records', 'exports', 'backups', 'logs', 'config']);
 */
export async function ensureDirectories(root, paths) {
  for (const path of paths) await getDirectory(root, path, { create: true });
}

/**
 * Writes a new file in one write; refuses to overwrite.
 *
 * @remarks The exists-check and the write are not atomic. Safe only under the single-writer
 * lock with unique target names.
 *
 * @param {FileSystemDirectoryHandle} root - Root.
 * @param {string} path - File path (parents created).
 * @param {Uint8Array} bytes - Content.
 * @returns {Promise<void>} Resolves when closed.
 * @throws {DOMException} InvalidModificationError when the file exists; any write error (the empty file is removed first).
 * @example
 * await writeNewFile(root, 'exports/used_ids_20261210.csv', bytes);
 */
export async function writeNewFile(root, path, bytes) {
  if (await fileExists(root, path)) throw new DOMException(`${path} already exists.`, 'InvalidModificationError');
  const { parent, name } = parentAndName(path);
  const dir = await getDirectory(root, parent, { create: true });
  const handle = await dir.getFileHandle(name, { create: true });
  let writable = null;
  try {
    writable = await handle.createWritable();
    await writable.write(bytes);
    await writable.close();
  } catch (err) {
    if (writable !== null) await writable.abort().catch(ignoreError);
    await dir.removeEntry(name).catch(ignoreError);
    throw err;
  }
}

/**
 * Catch callback that ignores an error (cleanup after a failure already being thrown).
 *
 * @returns {void}
 */
function ignoreError() {}

/**
 * Moves a file; parents of the target are created. Uses FileSystemFileHandle.move and
 * falls back to copy + remove where move is unavailable. A locked source (Excel) surfaces as
 * RECORDS_FILE_LOCKED and is never duplicated: a failed source removal deletes the copy.
 *
 * @remarks The exists-check and the move are not atomic (move replaces an existing target on
 * OPFS). Safe only under the single-writer lock with unique target names.
 *
 * @param {FileSystemDirectoryHandle} root - Root.
 * @param {string} fromPath - Source file path.
 * @param {string} toPath - Target file path.
 * @returns {Promise<void>} Resolves when moved.
 * @throws {DOMException|import('../errors/echidna-error.js').RecordsError} InvalidModificationError when the target exists; NotFoundError when the source is missing; RECORDS_FILE_LOCKED when the source is locked.
 * @example
 * await moveFile(root, 'ingestion/aquatic.csv', `ingestion/processed/${archivedName}`);
 */
export async function moveFile(root, fromPath, toPath) {
  if (await fileExists(root, toPath)) throw new DOMException(`${toPath} already exists.`, 'InvalidModificationError');
  const source = await getFile(root, fromPath);
  const { parent, name } = parentAndName(toPath);
  const target = await getDirectory(root, parent, { create: true });
  if (typeof source.move === 'function') {
    try {
      await source.move(target, name);
      return;
    } catch (err) {
      if (!(err instanceof DOMException && NO_MOVE.has(err.name))) throw mapWriteError(err, fromPath);
    }
  }
  await writeNewFile(root, toPath, await readBytes(root, fromPath));
  const from = parentAndName(fromPath);
  try {
    await (await getDirectory(root, from.parent)).removeEntry(from.name);
  } catch (err) {
    await target.removeEntry(name).catch(ignoreError);
    throw mapWriteError(err, fromPath);
  }
}
