// Swap-file append (research-runtime.md section 3). createWritable({keepExistingData})
// copies the file to <file>.crswap; close() replaces the original atomically. An
// interrupted append leaves the original unchanged. A file another program holds open
// makes close() reject: mapped to RECORDS_FILE_LOCKED.
import { EchidnaError, RecordsError } from '../errors/echidna-error.js';

/**
 * DOMException names treated as "file locked by another program". NoModificationAllowedError
 * is the spec 7 simulated name; InvalidStateError is included because the real Windows
 * name with Excel is unconfirmed (spec 10 real-PC check).
 *
 * @type {ReadonlyArray<string>}
 */
export const LOCK_ERROR_NAMES = Object.freeze(['NoModificationAllowedError', 'InvalidStateError']);

/**
 * Maps a write error.
 *
 * @param {unknown} err - Error from the File System Access API.
 * @param {string} path - File path for the error context.
 * @returns {unknown} RecordsError RECORDS_FILE_LOCKED for a lock error; the error itself otherwise.
 * @example
 * throw mapWriteError(err, 'records/used_ids.csv');
 */
export function mapWriteError(err, path) {
  if (err instanceof EchidnaError) return err;
  if (err instanceof DOMException && LOCK_ERROR_NAMES.includes(err.name)) {
    return new RecordsError('RECORDS_FILE_LOCKED', { cause: err, context: { file: path, domError: err.name } });
  }
  return err;
}

/**
 * Catch callback that ignores an error (abort after a failure already being thrown).
 *
 * @returns {void}
 */
function ignoreError() {}

/**
 * Runs one swap-file write and closes it.
 *
 * @param {FileSystemFileHandle} fileHandle - Target file.
 * @param {boolean} keepExistingData - Start from the current content.
 * @param {(writable: FileSystemWritableFileStream) => Promise<void>} writeFn - Writes into the stream.
 * @param {string} path - Path for error context.
 * @returns {Promise<void>} Resolves after close().
 * @throws {RecordsError|DOMException} Mapped error; the stream is aborted.
 */
async function swapWrite(fileHandle, keepExistingData, writeFn, path) {
  let writable = null;
  try {
    writable = await fileHandle.createWritable({ keepExistingData });
    await writeFn(writable);
    await writable.close();
  } catch (err) {
    if (writable !== null) await writable.abort().catch(ignoreError);
    throw mapWriteError(err, path);
  }
}

/**
 * Appends bytes to the end of a file in one swap-file write.
 *
 * @param {FileSystemFileHandle} fileHandle - Target file (may be empty).
 * @param {Uint8Array} bytes - Bytes to append (one records append, or a log batch).
 * @param {{ path?: string }} [options] - path: workspace path for the error context; default the file name.
 * @returns {Promise<number>} File size after the append.
 * @throws {RecordsError} RECORDS_FILE_LOCKED when another program holds the file; other platform errors unchanged.
 * @example
 * await appendBytes(await getFile(root, 'records/used_ids.csv', { create: true }), utf8(plan.text), { path: 'records/used_ids.csv' });
 */
export async function appendBytes(fileHandle, bytes, options = {}) {
  const path = options.path ?? fileHandle.name;
  let size = 0;
  /**
   * Seeks to the old end and writes the bytes.
   *
   * @param {FileSystemWritableFileStream} writable - Open stream.
   * @returns {Promise<void>} Resolves when written.
   */
  async function writeAtEnd(writable) {
    await writable.write({ type: 'write', position: size, data: bytes });
  }
  try {
    size = (await fileHandle.getFile()).size;
  } catch (err) {
    throw mapWriteError(err, path);
  }
  await swapWrite(fileHandle, true, writeAtEnd, path);
  return size + bytes.byteLength;
}

/**
 * Replaces a whole file in one swap-file write (config JSON, journal).
 *
 * @param {FileSystemFileHandle} fileHandle - Target file.
 * @param {Uint8Array} bytes - New content.
 * @param {{ path?: string }} [options] - path: workspace path for the error context.
 * @returns {Promise<void>} Resolves after close().
 * @throws {RecordsError} RECORDS_FILE_LOCKED when another program holds the file; other platform errors unchanged.
 * @example
 * await replaceFileBytes(await getFile(root, 'config/app_state.json', { create: true }), utf8(JSON.stringify(state)));
 */
export async function replaceFileBytes(fileHandle, bytes, options = {}) {
  const path = options.path ?? fileHandle.name;
  /**
   * Writes the full content.
   *
   * @param {FileSystemWritableFileStream} writable - Open stream.
   * @returns {Promise<void>} Resolves when written.
   */
  async function writeAll(writable) {
    await writable.write(bytes);
  }
  await swapWrite(fileHandle, false, writeAll, path);
}
