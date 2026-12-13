// Typedefs for core/hash.

/**
 * Input of buildChainedLines.
 *
 * @typedef {object} ChainInput
 * @property {ReadonlyArray<string>} header - Full header, row_hash last.
 * @property {ReadonlyArray<ReadonlyArray<string>>} rows - Values in header order, without row_hash.
 * @property {string|null} previousHash - Last row_hash of the file; null for a new file (header written, header hash used).
 */

/**
 * One chained line.
 *
 * @typedef {object} ChainedLine
 * @property {string} line - Line text without line end: values, ',', row_hash.
 * @property {string} rowHash - The row_hash.
 */

/**
 * Output of buildChainedLines.
 *
 * @typedef {object} ChainedText
 * @property {string} text - Text to append in one write: header line first for a new file; every line ends in LF.
 * @property {ChainedLine[]} lines - Data lines in order.
 * @property {string} lastHash - row_hash of the last line; the header hash for a new file with no rows; previousHash otherwise.
 */

/**
 * One chain break.
 *
 * @typedef {object} ChainBreak
 * @property {number} row - 1-based data row position in the file (1 for an open quote in the header).
 * @property {'hash_mismatch'|'row_id_mismatch'|'malformed'|'anchor_mismatch'|'unterminated_quote'} kind - What failed.
 *   unterminated_quote: a quote opened in this row is never closed, so this row and every later line
 *   were read as one record up to the end of the file (a hand-typed `5"x`); rowCount stops counting here.
 *   row_id_mismatch: row_id is not the previous row's stored row_id plus one (monotonic, not positional).
 */

/**
 * An acknowledged break (audit_log row with anchor_hash).
 *
 * @typedef {object} ChainAnchor
 * @property {number} breakRowFrom - First accepted row.
 * @property {number} breakRowTo - Last accepted row (the last row at acknowledgement).
 * @property {string} anchorHash - Stored row_hash of breakRowTo at acknowledgement.
 */

/**
 * Options of verifyChain.
 *
 * @typedef {object} VerifyOptions
 * @property {ChainAnchor[]} [anchors] - Acknowledged breaks of this file.
 * @property {string|null} [row1PreviousHash] - Schema-change file: the old file's last row_hash (replaces the header hash).
 * @property {string|null} [expectedHeader] - Contract header line; sets headerMatches.
 */

/**
 * Result of verifyChain.
 *
 * @typedef {object} ChainReport
 * @property {string} headerText - Header line as read (a BOM stays visible).
 * @property {string|null} headerHash - SHA-256 of the header bytes; null for an empty file.
 * @property {boolean} headerMatches - True when no expectedHeader was given or it equals headerText.
 * @property {number} rowCount - Data rows.
 * @property {number} lastRowId - row_id of the last row that has a readable one; 0 when none.
 * @property {string|null} lastRowHash - Stored row_hash text of the last row; null when no rows.
 * @property {ChainBreak[]} breaks - Breaks in row order; empty when the chain verifies.
 */

/**
 * Tail of a records file, read without hashing.
 *
 * @typedef {object} ChainTail
 * @property {string} headerText - Header line.
 * @property {number} rowCount - Data rows.
 * @property {number} lastRowId - Last row_id, 0 when none.
 * @property {string|null} lastRowHash - Last row_hash, null when none.
 */

/**
 * A run of consecutive broken rows.
 *
 * @typedef {object} BreakRange
 * @property {number} from - First row.
 * @property {number} to - Last row.
 */

/**
 * What app_state.json recorded for a file.
 *
 * @typedef {object} RecordedTail
 * @property {number} rowCount - Row count at the last audit or append.
 * @property {string|null} lastRowHash - Last row_hash then.
 */

/**
 * Last row of a records file, cached by the app.
 *
 * @typedef {object} RecordTail
 * @property {number} rowId - Last row_id.
 * @property {string} rowHash - Last row_hash.
 */

/**
 * Input of buildRecordAppend.
 *
 * @typedef {object} RecordAppendInput
 * @property {import('../../contracts/types.js').RecordSchema} schema - Target file's contract.
 * @property {Array<Record<string, string>>} rows - Middle columns only (no row_id, source_file, row_hash).
 * @property {RecordTail|null} tail - Cached tail; null when the file does not exist yet (header is written).
 * @property {string} sourceFile - source_file for every row: the archived name, or 'eDNAHub'.
 */

/**
 * One line ready to append (what the journal stores).
 *
 * @typedef {object} AppendLine
 * @property {number} rowId - Its row_id (the idempotency key).
 * @property {string} rowHash - Its row_hash.
 * @property {string} line - Line text without line end.
 */

/**
 * Output of buildRecordAppend.
 *
 * @typedef {object} RecordAppend
 * @property {string} text - Exact text for one swap-file write (header first for a new file).
 * @property {AppendLine[]} lines - Data lines in order.
 * @property {RecordTail|null} tail - New tail; the old tail when rows is empty.
 */

export {};
