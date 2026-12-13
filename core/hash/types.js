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
 * @property {number} row - 1-based data row (the expected row_id).
 * @property {'hash_mismatch'|'row_id_mismatch'|'malformed'|'anchor_mismatch'|'unterminated_quote'} kind - What failed.
 *   unterminated_quote: a quote opened in this row is never closed, so this row and every later line
 *   were read as one record up to the end of the file (a hand-typed `5"x`); rowCount stops counting here.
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

export {};
