import { describeFolderContract } from './fs-contract.shared.js';
import { createMemoryFolder } from './memory-folder.js';

/**
 * Makes a fresh memory root.
 *
 * @returns {Promise<FileSystemDirectoryHandle>} Root handle.
 */
async function makeMemoryRoot() {
  return createMemoryFolder().root;
}

describeFolderContract('memory folder', { makeRoot: makeMemoryRoot });
