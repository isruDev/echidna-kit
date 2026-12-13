// readwrite permission helpers. requestReadWrite needs a user gesture in the browser
// (the "Reconnect lab folder" / "Run backup" button click).

/** Permission descriptor used everywhere. */
const READWRITE = Object.freeze({ mode: 'readwrite' });

/**
 * Reads the readwrite permission state of a handle.
 *
 * @param {FileSystemHandle} handle - Directory or file handle.
 * @returns {Promise<import('./types.js').PermissionState>} 'granted', 'prompt' or 'denied'; 'granted' when the handle has no permission API.
 * @example
 * if (await permissionState(root) === 'prompt') showReconnectButton();
 */
export async function permissionState(handle) {
  if (typeof handle.queryPermission !== 'function') return 'granted';
  return handle.queryPermission(READWRITE);
}

/**
 * Requests readwrite permission (call from a click handler).
 *
 * @param {FileSystemHandle} handle - Directory or file handle.
 * @returns {Promise<import('./types.js').PermissionState>} The state after the request.
 * @example
 * button.addEventListener('click', reconnect); // reconnect() calls requestReadWrite(root)
 */
export async function requestReadWrite(handle) {
  if (typeof handle.requestPermission !== 'function') return 'granted';
  return handle.requestPermission(READWRITE);
}
