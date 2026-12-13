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

export {};
