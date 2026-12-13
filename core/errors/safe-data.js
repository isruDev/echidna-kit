// Keeps only safe values for error context, event data and log data:
// short strings, finite numbers, booleans, null, and short arrays of strings or
// numbers. Objects are dropped, so a whole row can never ride along by accident.

/** Longest kept string; longer text is clipped and ends with '...'. */
export const MAX_TEXT = 200;

/** Most array items kept. */
export const MAX_ITEMS = 50;

/**
 * Filters a data object down to safe values.
 *
 * @param {Record<string, unknown>} data - Candidate data.
 * @returns {Record<string, import('../../contracts/types.js').SafeValue>} Safe values; `_dropped` lists dropped keys (comma-joined).
 * @example
 * safeData({ file: 'a.csv', row: { x: 1 } }); // { file: 'a.csv', _dropped: 'row' }
 */
export function safeData(data) {
  /**
   * Safe values kept so far.
   *
   * @type {Record<string, import('../../contracts/types.js').SafeValue>}
   */
  const out = {};
  const dropped = [];
  for (const [key, value] of Object.entries(data)) {
    const safe = safeValue(value);
    if (safe === undefined) dropped.push(key);
    else out[key] = safe;
  }
  if (dropped.length > 0) out._dropped = dropped.join(',');
  return out;
}

/**
 * Converts one value to a safe value.
 *
 * @param {unknown} value - Candidate value.
 * @returns {import('../../contracts/types.js').SafeValue|undefined} The safe value, or undefined to drop it.
 */
function safeValue(value) {
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value === 'string') return clip(value);
  if (!Array.isArray(value)) return undefined;
  const items = [];
  for (const item of value.slice(0, MAX_ITEMS)) {
    if (typeof item === 'string') items.push(clip(item));
    else if (typeof item === 'number' && Number.isFinite(item)) items.push(item);
    else return undefined;
  }
  return items;
}

/**
 * Clips text to MAX_TEXT characters.
 *
 * @param {string} text - Text.
 * @returns {string} The text, or its first MAX_TEXT - 3 characters plus '...'.
 */
function clip(text) {
  return text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT - 3)}...` : text;
}
