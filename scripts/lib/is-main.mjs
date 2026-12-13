// Shared "is this module the CLI entry" check for kit scripts.
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Tells whether a module is the process entry file. Resolves symlinks on the entry path,
 * because npm installs bins as symlinks on macOS and Linux while import.meta.url is already resolved.
 *
 * @param {string} moduleUrl - The module's import.meta.url.
 * @param {string|undefined} entryPath - process.argv[1].
 * @returns {boolean} True when the module is the entry file.
 * @example
 * if (isMain(import.meta.url, process.argv[1])) await main();
 */
export function isMain(moduleUrl, entryPath) {
  if (!entryPath) return false;
  try {
    return realpathSync(entryPath) === realpathSync(fileURLToPath(moduleUrl));
  } catch {
    return false;
  }
}
