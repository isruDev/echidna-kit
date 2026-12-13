import { describeFolderContract } from './fs-contract.shared.js';

/** Name of the current test folder inside OPFS. */
let current = '';

/**
 * Makes a fresh, uniquely named folder in the origin private file system.
 *
 * @returns {Promise<FileSystemDirectoryHandle>} Folder handle.
 */
async function makeOpfsRoot() {
  current = `kit-fs-${crypto.randomUUID()}`;
  const opfs = await navigator.storage.getDirectory();
  return opfs.getDirectoryHandle(current, { create: true });
}

/**
 * Removes the current test folder.
 *
 * @returns {Promise<void>} Resolves when removed.
 */
async function disposeOpfsRoot() {
  const opfs = await navigator.storage.getDirectory();
  await opfs.removeEntry(current, { recursive: true });
}

describeFolderContract('OPFS (Chromium)', { makeRoot: makeOpfsRoot, dispose: disposeOpfsRoot });
