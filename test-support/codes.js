// Test helpers: read the error code a call throws or a promise rejects with,
// so tests never pass inline arrows to expect().

/**
 * Runs a function and returns the `code` of what it throws.
 *
 * @param {() => unknown} fn - Function expected to throw (use fn.bind(null, ...args)).
 * @returns {string|null} The thrown value's code, 'NO_CODE' when it has none, null when nothing was thrown.
 * @example
 * expect(codeOf(parseProtocolQr.bind(null, '{}'))).toBe('CONTRACT_ROW_INVALID');
 */
export function codeOf(fn) {
  try {
    fn();
  } catch (err) {
    return readCode(err);
  }
  return null;
}

/**
 * Awaits a promise and returns the `code` of its rejection.
 *
 * @param {Promise<unknown>} promise - Promise expected to reject.
 * @returns {Promise<string|null>} The rejection's code, 'NO_CODE' when it has none, null when it resolved.
 * @example
 * expect(await rejectionCode(appendBytes(handle, bytes))).toBe('RECORDS_FILE_LOCKED');
 */
export async function rejectionCode(promise) {
  try {
    await promise;
  } catch (err) {
    return readCode(err);
  }
  return null;
}

/**
 * Reads the `code` property of a thrown value.
 *
 * @param {unknown} err - Thrown value.
 * @returns {string} The code, or 'NO_CODE'.
 */
function readCode(err) {
  if (err && typeof err === 'object' && 'code' in err && typeof err.code === 'string') return err.code;
  return 'NO_CODE';
}

/**
 * Awaits a promise and returns the `name` of its rejection (DOMException tests).
 *
 * @param {Promise<unknown>} promise - Promise expected to reject.
 * @returns {Promise<string|null>} The rejection's name, 'NO_NAME' when it has none, null when it resolved.
 * @example
 * expect(await rejectionName(file.getFile())).toBe('NotFoundError');
 */
export async function rejectionName(promise) {
  try {
    await promise;
  } catch (err) {
    return typeof err === 'object' && err !== null && typeof err.name === 'string' ? err.name : 'NO_NAME';
  }
  return null;
}
