// Startup cleanup of orphan Chromium swap files (spec 6.1). Call before the app opens
// any writable: it would delete the swap file of a write in progress.

/** Suffix of Chromium swap files. */
const SWAP_SUFFIX = '.crswap';

/**
 * Tells whether a name is a swap file name.
 *
 * @param {string} name - Entry name.
 * @returns {boolean} True when it ends in '.crswap'.
 * @example
 * isSwapFileName('used_ids.csv.crswap'); // true
 */
export function isSwapFileName(name) {
  return name.endsWith(SWAP_SUFFIX);
}

/**
 * Removes every orphan .crswap file; a failed removal is recorded and the sweep continues.
 *
 * @param {FileSystemDirectoryHandle} dir - Workspace root.
 * @param {{ recursive?: boolean }} [options] - recursive: default true.
 * @returns {Promise<{ removed: string[], failed: string[] }>} Removed and failed paths relative to dir, sorted.
 * @remarks Call only after taking the writer lock (spec 6.1), never from a read-only tab: it
 * would delete the swap file of a write in progress.
 * @example
 * const { removed, failed } = await sweepOrphanSwapFiles(root); // log both, never block startup
 */
export async function sweepOrphanSwapFiles(dir, options = {}) {
  const result = { removed: [], failed: [] };
  await sweep(dir, '', options.recursive !== false, result);
  result.removed.sort();
  result.failed.sort();
  return result;
}

/**
 * Removes every orphan .crswap file.
 *
 * @param {FileSystemDirectoryHandle} dir - Workspace root.
 * @param {{ recursive?: boolean }} [options] - recursive: default true.
 * @returns {Promise<string[]>} Removed paths relative to dir, sorted; failures are skipped (use sweepOrphanSwapFiles to see them).
 * @remarks Call only after taking the writer lock (spec 6.1), never from a read-only tab.
 * @example
 * const removed = await removeOrphanSwapFiles(root); // log the count, never block startup
 */
export async function removeOrphanSwapFiles(dir, options = {}) {
  return (await sweepOrphanSwapFiles(dir, options)).removed;
}

/**
 * Removes swap files of one directory level.
 *
 * @param {FileSystemDirectoryHandle} dir - Directory.
 * @param {string} prefix - Path prefix.
 * @param {boolean} recursive - Descend into subdirectories.
 * @param {{ removed: string[], failed: string[] }} result - Accumulator.
 * @returns {Promise<void>} Resolves when done.
 */
async function sweep(dir, prefix, recursive, result) {
  const entries = [];
  for await (const entry of dir.entries()) entries.push(entry);
  for (const [name, handle] of entries) {
    if (handle.kind === 'directory') {
      if (recursive) await sweep(handle, `${prefix}${name}/`, true, result);
    } else if (isSwapFileName(name)) {
      try {
        await dir.removeEntry(name);
        result.removed.push(`${prefix}${name}`);
      } catch {
        result.failed.push(`${prefix}${name}`);
      }
    }
  }
}
