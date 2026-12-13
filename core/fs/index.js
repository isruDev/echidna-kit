// echidna-kit/core/fs: File System Access helpers, swap-file append, folder fake.
export { createMemoryFolder } from './memory-folder.js';
export {
  splitPath, getDirectory, getFile, fileExists, readBytes, readText, listFiles, isFolderEmpty,
  moveFile, writeNewFile, ensureDirectories,
} from './folder-paths.js';
export { permissionState, requestReadWrite } from './permissions.js';
export { appendBytes, replaceFileBytes, mapWriteError, LOCK_ERROR_NAMES } from './swap-append.js';
export { removeOrphanSwapFiles, sweepOrphanSwapFiles, isSwapFileName } from './crswap-cleanup.js';
