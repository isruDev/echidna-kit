// UTF-8 helpers shared by csv, hash, fs and backup.

/** Shared UTF-8 encoder. */
const ENCODER = new TextEncoder();

/** Shared UTF-8 decoder; ignoreBOM keeps a BOM visible as U+FEFF (an audit must see it). */
const DECODER = new TextDecoder('utf-8', { ignoreBOM: true });

/**
 * Encodes text as UTF-8.
 *
 * @param {string} text - Text.
 * @returns {Uint8Array} UTF-8 bytes.
 * @example
 * utf8('row_id'); // Uint8Array [114, 111, ...]
 */
export function utf8(text) {
  return ENCODER.encode(text);
}

/**
 * Decodes UTF-8 bytes; a leading BOM stays as U+FEFF.
 *
 * @param {Uint8Array} bytes - UTF-8 bytes.
 * @returns {string} Text.
 * @example
 * decodeUtf8(await readBytes(root, 'records/used_ids.csv'));
 */
export function decodeUtf8(bytes) {
  return DECODER.decode(bytes);
}

/**
 * Concatenates byte arrays.
 *
 * @param {Uint8Array[]} parts - Arrays in order.
 * @returns {Uint8Array} One new array holding every byte.
 * @example
 * concatBytes([utf8(previousHash), rowBytes]);
 */
export function concatBytes(parts) {
  let size = 0;
  for (const part of parts) size += part.length;
  const out = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}
