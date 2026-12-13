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
 * Removes every orphan .crswap file.
 *
 * @param {FileSystemDirectoryHandle} dir - Workspace root.
 * @param {{ recursive?: boolean }} [options] - recursive: default true.
 * @returns {Promise<string[]>} Removed paths relative to dir, sorted.
 * @example
 * const removed = await removeOrphanSwapFiles(root); // log the count, never block startup
 */
export async function removeOrphanSwapFiles(dir, options = {}) {
  const removed = [];
  await sweep(dir, '', options.recursive !== false, removed);
  return removed.sort();
}

/**
 * Removes swap files of one directory level.
 *
 * @param {FileSystemDirectoryHandle} dir - Directory.
 * @param {string} prefix - Path prefix.
 * @param {boolean} recursive - Descend into subdirectories.
 * @param {string[]} removed - Accumulator.
 * @returns {Promise<void>} Resolves when done.
 */
async function sweep(dir, prefix, recursive, removed) {
  const entries = [];
  for await (const entry of dir.entries()) entries.push(entry);
  for (const [name, handle] of entries) {
    if (handle.kind === 'directory') {
      if (recursive) await sweep(handle, `${prefix}${name}/`, true, removed);
    } else if (isSwapFileName(name)) {
      await dir.removeEntry(name);
      removed.push(`${prefix}${name}`);
    }
  }
}
