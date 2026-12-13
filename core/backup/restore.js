// Restore (spec 6.4): unpack into a new empty folder, compare with the manifest, emit
// restore.completed. The chain audit and the folder switch are app work.
import { BackupError } from '../errors/echidna-error.js';
import { isFolderEmpty, splitPath, writeNewFile, readBytes } from '../fs/folder-paths.js';
import { sha256Hex } from '../hash/sha256.js';
import { verifyArchive } from './verify-archive.js';
import { MANIFEST_NAME } from './package-zip.js';

/** NUL, never allowed in an entry path. */
const NUL = String.fromCharCode(0);

/**
 * Tells whether an entry path stays inside the folder.
 *
 * @param {string} path - Entry name.
 * @returns {boolean} True when splitPath accepts it and it holds no ':' (drive letters,
 *   NTFS alternate data streams) and no NUL.
 */
function isSafePath(path) {
  if (path.includes(':') || path.includes(NUL)) return false;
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
 * Catch callback that ignores an error (cleanup after a failure already being thrown).
 *
 * @returns {void}
 */
function ignoreError() {}

/**
 * Picks the entries to unpack and checks every path before anything is written.
 *
 * @param {import('./types.js').ArchiveEntry[]} entries - Entries of a verified archive.
 * @returns {import('./types.js').ArchiveEntry[]} Entries except the manifest.
 * @throws {BackupError} RESTORE_ARCHIVE_INVALID for an unsafe path, or two paths equal after
 *   NFC normalization and lowercasing (they collide on Windows and macOS folders).
 */
function checkedEntries(entries) {
  const files = [];
  const folded = new Set();
  for (const entry of entries) {
    if (entry.path === MANIFEST_NAME) continue;
    if (!isSafePath(entry.path)) invalid('unsafe_path');
    const key = entry.path.normalize('NFC').toLowerCase();
    if (folded.has(key)) invalid('duplicate_path');
    folded.add(key);
    files.push(entry);
  }
  return files;
}

/**
 * Writes the entries and checks each read-back hash. On any failure, removes every
 * top-level entry it created (best effort) and rethrows, so a retry finds the folder empty.
 *
 * @param {FileSystemDirectoryHandle} dest - Empty destination folder.
 * @param {import('./types.js').ArchiveEntry[]} files - Entries to write.
 * @param {import('./types.js').BackupManifest} manifest - Verified manifest.
 * @returns {Promise<void>} Resolves when every file is written and matches.
 * @throws {BackupError|DOMException} RESTORE_ARCHIVE_INVALID on a read-back mismatch; write errors as thrown.
 */
async function writeAndCheck(dest, files, manifest) {
  const expected = new Map();
  for (const file of manifest.files) expected.set(file.path, file.sha256);
  const created = new Set();
  try {
    for (const entry of files) {
      created.add(splitPath(entry.path)[0]);
      await writeNewFile(dest, entry.path, entry.bytes);
    }
    for (const entry of files) {
      if ((await sha256Hex(await readBytes(dest, entry.path))) !== expected.get(entry.path)) invalid('read_back_mismatch');
    }
  } catch (err) {
    for (const name of created) await dest.removeEntry(name, { recursive: true }).catch(ignoreError);
    throw err;
  }
}

/**
 * Restores an archive into an empty folder.
 *
 * @param {import('./types.js').RestoreOptions} options - Archive bytes, destination, bus, name, correlation id.
 * @returns {Promise<import('./types.js').RestoreResult>} Files unpacked and the manifest.
 * @throws {BackupError|DOMException} RESTORE_TARGET_NOT_EMPTY; RESTORE_ARCHIVE_INVALID (unreadable, bad manifest,
 *   manifest mismatch, unsafe or colliding path, read-back mismatch); write errors (what was written is removed first).
 * @example
 * const { manifest } = await restoreArchive({ bytes, dest: newFolder, bus, archiveName });
 */
export async function restoreArchive(options) {
  const { bytes, dest, bus, archiveName = '', correlationId = null } = options;
  if (!(await isFolderEmpty(dest))) throw new BackupError('RESTORE_TARGET_NOT_EMPTY');
  const report = await verifyArchive(bytes);
  if (!report.ok) invalid(report.problems[0]?.reason ?? 'unreadable');
  const files = checkedEntries(report.entries);
  await writeAndCheck(dest, files, report.manifest);
  bus.emit('restore.completed', { archiveName, files: files.length, workspaceId: report.manifest.workspace_id ?? null, correlationId });
  return { files: files.length, manifest: report.manifest };
}
