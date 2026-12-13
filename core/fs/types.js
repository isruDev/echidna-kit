// Typedefs of core/fs.

/**
 * File operations the fake can fail on purpose.
 *
 * @typedef {'getFile'|'createWritable'|'write'|'close'|'removeEntry'|'getFileHandle'|'getDirectoryHandle'|'move'} FakeOp
 */

/**
 * Permission state of a handle (same values as the browser's PermissionState).
 *
 * @typedef {'granted'|'prompt'|'denied'} PermissionState
 */

/**
 * Options of control.setPermission.
 *
 * @typedef {object} PermissionOptions
 * @property {boolean} [grantOnRequest] - True: requestPermission turns 'prompt' into 'granted'.
 */

/**
 * Test control of a memory folder.
 *
 * @typedef {object} MemoryFolderControl
 * @property {(path: string, op: FakeOp, errorName?: string) => void} failNext - Next `op` on `path` rejects with a DOMException of that name (default 'InvalidStateError'); one shot.
 * @property {(path: string, errorName?: string) => void} lock - close() of a writable on `path` rejects (default 'NoModificationAllowedError'), like a file Excel holds open.
 * @property {(path: string) => void} unlock - Removes the lock.
 * @property {(state: PermissionState, options?: PermissionOptions) => void} setPermission - Sets the folder permission state.
 * @property {() => void} detach - Every operation rejects with NotFoundError (target folder removed).
 * @property {() => void} reattach - Undoes detach.
 * @property {(path: string, text: string) => void} writeText - Writes a file directly (parents created; no guards).
 * @property {(path: string, bytes: Uint8Array) => void} writeBytes - Writes bytes directly.
 * @property {(path: string) => string|null} readText - Reads a file directly; null when absent.
 * @property {(path: string) => Uint8Array|null} readBytes - Reads bytes directly; null when absent.
 * @property {(path: string) => boolean} exists - True when a file or directory is at path.
 * @property {() => Record<string, string>} snapshot - Every file as text, keyed by path, sorted.
 */

/**
 * A memory folder and its control.
 *
 * @typedef {object} MemoryFolder
 * @property {FileSystemDirectoryHandle} root - Root directory handle (the "picked" folder).
 * @property {MemoryFolderControl} control - Test control.
 */

/**
 * Options of createMemoryFolder.
 *
 * @typedef {object} MemoryFolderOptions
 * @property {string} [name] - Root folder name; default 'lab'.
 * @property {() => number} [now] - Time source in epoch ms; default Date.now. Inject a constant in tests.
 */

export {};
