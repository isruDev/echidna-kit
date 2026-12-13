// Restore (spec 6.4): unpack into a new empty folder, compare with the manifest, emit
// restore.completed. The chain audit and the folder switch are app work.
import { BackupError } from '../errors/echidna-error.js';
import { isFolderEmpty, splitPath, writeNewFile, readBytes } from '../fs/folder-paths.js';
import { sha256Hex } from '../hash/sha256.js';
import { readArchive } from './read-archive.js';
import { verifyArchive } from './verify-archive.js';
import { MANIFEST_NAME } from './package-zip.js';

/**
 * Tells whether an entry path stays inside the folder.
 *
 * @param {string} path - Entry name.
 * @returns {boolean} True when splitPath accepts it.
 */
function isSafePath(path) {
  try {
    splitPath(path);
    return true;
  } catch {
    return false;
  }
}

/**
 * Throws the invalid-archive error.
 *
 * @param {string} reason - Reason code.
 * @returns {never} Never returns.
 * @throws {BackupError} Always, RESTORE_ARCHIVE_INVALID.
 */
function invalid(reason) {
  throw new BackupError('RESTORE_ARCHIVE_INVALID', { context: { reason } });
}

/**
 * Restores an archive into an empty folder.
 *
 * @param {import('./types.js').RestoreOptions} options - Archive bytes, destination, bus, name, correlation id.
 * @returns {Promise<import('./types.js').RestoreResult>} Files unpacked and the manifest.
 * @throws {BackupError} RESTORE_TARGET_NOT_EMPTY; RESTORE_ARCHIVE_INVALID (unreadable, manifest mismatch, unsafe path,
 *   paths equal ignoring case (they collide on Windows and macOS folders), read-back mismatch).
 * @example
 * const { manifest } = await restoreArchive({ bytes, dest: newFolder, bus, archiveName });
 */
export async function restoreArchive(options) {
  const { bytes, dest, bus, archiveName = '', correlationId = null } = options;
  if (!(await isFolderEmpty(dest))) throw new BackupError('RESTORE_TARGET_NOT_EMPTY');
  const report = await verifyArchive(bytes);
  if (!report.ok) invalid(report.problems[0]?.reason ?? 'unreadable');
  const files = [];
  const folded = new Set();
  for (const entry of readArchive(bytes)) {
    if (entry.path === MANIFEST_NAME) continue;
    if (!isSafePath(entry.path)) invalid('unsafe_path');
    const key = entry.path.toLowerCase();
    if (folded.has(key)) invalid('duplicate_path');
    folded.add(key);
    files.push(entry);
  }
  for (const entry of files) await writeNewFile(dest, entry.path, entry.bytes);
  const expected = new Map();
  for (const file of report.manifest.files) expected.set(file.path, file.sha256);
  for (const entry of files) {
    if ((await sha256Hex(await readBytes(dest, entry.path))) !== expected.get(entry.path)) invalid('read_back_mismatch');
  }
  bus.emit('restore.completed', { archiveName, files: files.length, workspaceId: report.manifest.workspace_id ?? null, correlationId });
  return { files: files.length, manifest: report.manifest };
}
