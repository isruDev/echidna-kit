// SHA-256 as lowercase hex through WebCrypto (browser and Node 22).
// One-shot only: WebCrypto has no incremental digest (research-runtime.md section 7).
import { utf8 } from '../csv/bytes.js';

/**
 * Hashes text (as UTF-8) or bytes with SHA-256.
 *
 * @param {string|Uint8Array} data - Text or bytes.
 * @returns {Promise<string>} 64 lowercase hex characters.
 * @example
 * await sha256Hex('abc'); // 'ba7816bf...'
 */
export async function sha256Hex(data) {
  const bytes = typeof data === 'string' ? utf8(data) : data;
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return toHex(new Uint8Array(digest));
}

/**
 * Writes bytes as lowercase hex.
 *
 * @param {Uint8Array} bytes - Bytes.
 * @returns {string} Two hex characters per byte.
 */
function toHex(bytes) {
  let out = '';
  for (const byte of bytes) out += byte.toString(16).padStart(2, '0');
  return out;
}
