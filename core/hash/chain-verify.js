// row_hash chain verify (spec 4.3 audit, 6.2). Hashes bytes as read; never
// re-serializes, so a kit upgrade cannot break an existing chain. Each row is checked
// against the stored row_hash of the row before it, which localizes a tampered row.
import { splitRecords, recordBytes } from '../csv/record-splitter.js';
import { decodeUtf8 } from '../csv/bytes.js';
import { sha256Hex } from './sha256.js';
import { rowHashOf } from './chain-build.js';

/** Comma byte. */
const COMMA = 0x2c;
/** Double quote byte. */
const QUOTE = 0x22;
/** A well-formed row_hash. */
const HEX64 = /^[0-9a-f]{64}$/;
/** A well-formed row_id. */
const ROW_ID = /^[1-9]\d*$/;

/**
 * Splits one record into hashed bytes, stored hash and row_id.
 *
 * @param {Uint8Array} record - Record bytes without line end.
 * @returns {{ hashed: Uint8Array, storedHash: string, rowId: number|null }} Parts; storedHash '' without a comma.
 */
function parseRow(record) {
  const last = record.lastIndexOf(COMMA);
  if (last === -1) return { hashed: record, storedHash: '', rowId: null };
  const idText = decodeUtf8(record.subarray(0, record.indexOf(COMMA)));
  return {
    hashed: record.subarray(0, last),
    storedHash: decodeUtf8(record.subarray(last + 1)),
    rowId: ROW_ID.test(idText) ? Number(idText) : null,
  };
}

/**
 * Tells whether a record is an unterminated quoted field that reached the end of the file.
 *
 * @param {Uint8Array} record - Record bytes without line end.
 * @param {import('../csv/types.js').RecordSpan} span - The record's span.
 * @returns {boolean} True when the record has no line end and an odd number of quote bytes.
 * @remarks Doubled quotes add two, so an odd count means a quote is still open. The
 * splitter then swallowed every later line into this record, so the row where it
 * starts is the row where the quote opened.
 */
function isUnterminatedQuote(record, span) {
  if (span.lineEnd !== 'none') return false;
  let quotes = 0;
  for (const byte of record) {
    if (byte === QUOTE) quotes += 1;
  }
  return quotes % 2 === 1;
}

/**
 * Finds the acknowledged break that covers a row.
 *
 * @param {import('./types.js').ChainAnchor[]} anchors - Anchors of the file.
 * @param {number} row - 1-based data row.
 * @returns {import('./types.js').ChainAnchor|null} The anchor, or null.
 */
function anchorCovering(anchors, row) {
  for (const anchor of anchors) {
    if (row >= anchor.breakRowFrom && row <= anchor.breakRowTo) return anchor;
  }
  return null;
}

/**
 * Checks one row.
 *
 * @param {{ hashed: Uint8Array, storedHash: string, rowId: number|null }} parsed - Parsed row.
 * @param {number} row - 1-based data row position in the file.
 * @param {string} previous - Stored row_hash of the row before (or the row 1 anchor hash).
 * @param {number} expectedRowId - row_id of the row before plus one (spec 4.3: monotonic, not positional).
 * @param {import('./types.js').ChainAnchor|null} anchor - Acknowledged break covering the row.
 * @returns {Promise<import('./types.js').ChainBreak['kind']|null>} The break kind, or null when the row verifies.
 */
async function checkRow(parsed, row, previous, expectedRowId, anchor) {
  if (anchor !== null) {
    return row === anchor.breakRowTo && parsed.storedHash !== anchor.anchorHash ? 'anchor_mismatch' : null;
  }
  if (!HEX64.test(parsed.storedHash)) return 'malformed';
  if ((await rowHashOf(previous, parsed.hashed)) !== parsed.storedHash) return 'hash_mismatch';
  if (parsed.rowId !== expectedRowId) return 'row_id_mismatch';
  return null;
}

/**
 * Verifies the row_hash chain of a records file.
 *
 * @param {Uint8Array} bytes - File bytes exactly as read from disk.
 * @param {import('./types.js').VerifyOptions} [options] - Anchors, row-1 hash override, expected header.
 * @returns {Promise<import('./types.js').ChainReport>} Breaks plus the tail as found.
 * @example
 * const report = await verifyChain(await readBytes(root, 'records/used_ids.csv'), { anchors, expectedHeader });
 */
export async function verifyChain(bytes, options = {}) {
  const { anchors = [], row1PreviousHash = null, expectedHeader = null } = options;
  const spans = splitRecords(bytes);
  if (spans.length === 0) {
    return { headerText: '', headerHash: null, headerMatches: expectedHeader === null, rowCount: 0, lastRowId: 0, lastRowHash: null, breaks: [] };
  }
  const headerBytes = recordBytes(bytes, spans[0]);
  const headerText = decodeUtf8(headerBytes);
  const headerHash = await sha256Hex(headerBytes);
  let previous = row1PreviousHash ?? headerHash;
  const breaks = [];
  if (spans.length === 1 && isUnterminatedQuote(headerBytes, spans[0])) breaks.push({ row: 1, kind: 'unterminated_quote' });
  let previousRowId = 0;
  let lastRowId = 0;
  let lastRowHash = null;
  for (let i = 1; i < spans.length; i += 1) {
    const record = recordBytes(bytes, spans[i]);
    const parsed = parseRow(record);
    const kind = isUnterminatedQuote(record, spans[i])
      ? 'unterminated_quote'
      : await checkRow(parsed, i, previous, previousRowId + 1, anchorCovering(anchors, i));
    if (kind !== null) breaks.push({ row: i, kind });
    previous = parsed.storedHash;
    previousRowId = parsed.rowId ?? previousRowId + 1;
    lastRowId = parsed.rowId ?? lastRowId;
    lastRowHash = parsed.storedHash;
  }
  return {
    headerText,
    headerHash,
    headerMatches: expectedHeader === null || expectedHeader === headerText,
    rowCount: spans.length - 1,
    lastRowId,
    lastRowHash,
    breaks,
  };
}

/**
 * Reads the tail of a records file without hashing (journal tails, backup manifests).
 *
 * @param {Uint8Array} bytes - File bytes.
 * @returns {import('./types.js').ChainTail} Header text, row count, last row_id and row_hash.
 * @example
 * chainTail(bytes).lastRowHash;
 */
export function chainTail(bytes) {
  const spans = splitRecords(bytes);
  if (spans.length === 0) return { headerText: '', rowCount: 0, lastRowId: 0, lastRowHash: null };
  const headerText = decodeUtf8(recordBytes(bytes, spans[0]));
  if (spans.length === 1) return { headerText, rowCount: 0, lastRowId: 0, lastRowHash: null };
  const parsed = parseRow(recordBytes(bytes, spans[spans.length - 1]));
  return { headerText, rowCount: spans.length - 1, lastRowId: parsed.rowId ?? 0, lastRowHash: parsed.storedHash || null };
}

/**
 * Groups breaks into runs of consecutive rows (audit_log break_row_from/to).
 *
 * @param {import('./types.js').ChainBreak[]} breaks - Breaks in row order.
 * @returns {import('./types.js').BreakRange[]} Runs in order.
 * @example
 * breakRanges(report.breaks); // [{ from: 1, to: 120 }]
 */
export function breakRanges(breaks) {
  const ranges = [];
  for (const { row } of breaks) {
    const last = ranges[ranges.length - 1];
    if (last && row === last.to + 1) last.to = row;
    else ranges.push({ from: row, to: row });
  }
  return ranges;
}

/**
 * Compares a report with what app_state.json recorded (spec 6.2 truncation check).
 *
 * @param {import('./types.js').ChainReport} report - Fresh verifyChain report.
 * @param {import('./types.js').RecordedTail} recorded - Recorded row count and last row_hash.
 * @returns {'match'|'truncated'|'changed'|'grown'} truncated: fewer rows; changed: same count, other last hash; grown: more rows.
 * @remarks Check the verifyChain breaks for 'unterminated_quote' first: an open quote
 * swallows every later line into one record, so a file with a swallowed tail reads
 * as 'truncated' here although no row was removed.
 * @example
 * if (compareWithRecorded(report, state.files['used_ids.csv']) === 'truncated') throw new RecordsError('RECORDS_TRUNCATED');
 */
export function compareWithRecorded(report, recorded) {
  if (report.rowCount < recorded.rowCount) return 'truncated';
  if (report.rowCount > recorded.rowCount) return 'grown';
  return report.lastRowHash === recorded.lastRowHash ? 'match' : 'changed';
}
