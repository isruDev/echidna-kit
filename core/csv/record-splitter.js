// Quote-aware record splitter over raw bytes (spec 4.3 audit byte reader).
// LF outside quotes ends a record; a CR right before it is part of the line end.
// Accepts LF and CRLF (an accepted Excel save may leave CRLF). Never decodes or
// re-serializes, so the audit hashes exactly what is on disk.

/** Double quote byte. */
const QUOTE = 0x22;
/** Line feed byte. */
const LF = 0x0a;
/** Carriage return byte. */
const CR = 0x0d;

/**
 * Locates every record in a CSV byte buffer.
 *
 * @param {Uint8Array} bytes - File bytes as read from disk.
 * @returns {import('./types.js').RecordSpan[]} Records in order, without line ends.
 *   A blank line yields an empty span; a last record without LF has lineEnd 'none'.
 * @remarks RFC 4180 doubled quotes toggle the quote state twice, so they need no
 * special case. 0x22, 0x0A and 0x0D never occur inside multi-byte UTF-8.
 * @example
 * splitRecords(utf8('a\r\nb\n')); // [{start:0,end:1,lineEnd:'crlf'},{start:3,end:4,lineEnd:'lf'}]
 */
export function splitRecords(bytes) {
  const spans = [];
  let start = 0;
  let inQuotes = false;
  for (let i = 0; i < bytes.length; i += 1) {
    const byte = bytes[i];
    if (byte === QUOTE) {
      inQuotes = !inQuotes;
    } else if (byte === LF && !inQuotes) {
      const crlf = i > start && bytes[i - 1] === CR;
      spans.push({ start, end: crlf ? i - 1 : i, lineEnd: crlf ? 'crlf' : 'lf' });
      start = i + 1;
    }
  }
  if (start < bytes.length) spans.push({ start, end: bytes.length, lineEnd: 'none' });
  return spans;
}

/**
 * Returns the bytes of one record (a view, not a copy).
 *
 * @param {Uint8Array} bytes - The buffer the span came from.
 * @param {import('./types.js').RecordSpan} span - A span from splitRecords.
 * @returns {Uint8Array} Record bytes without the line end.
 * @example
 * recordBytes(bytes, splitRecords(bytes)[0]); // header bytes
 */
export function recordBytes(bytes, span) {
  return bytes.subarray(span.start, span.end);
}
