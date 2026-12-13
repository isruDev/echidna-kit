// row_hash chain build (spec 4.3). The bytes hashed are exactly the bytes written:
// the kit serializer's line up to (not including) the ',' before row_hash.
import { serializeLine } from '../csv/csv-writer.js';
import { utf8, concatBytes } from '../csv/bytes.js';
import { sha256Hex } from './sha256.js';
import { ContractError } from '../errors/echidna-error.js';

/**
 * Hashes a header line (row 1's previous_hash).
 *
 * @param {string} headerLine - Header line without its line end.
 * @returns {Promise<string>} lowercase_hex(SHA-256(header_bytes)).
 * @example
 * await headerHash('row_id,id,source_file,row_hash');
 */
export async function headerHash(headerLine) {
  return sha256Hex(headerLine);
}

/**
 * Computes one row_hash.
 *
 * @param {string} previousHash - Previous row_hash (or the header hash for row 1).
 * @param {Uint8Array} rowBytes - Row bytes up to, not including, the ',' before row_hash.
 * @returns {Promise<string>} lowercase_hex(SHA-256(UTF-8(previousHash) + rowBytes)).
 * @example
 * await rowHashOf(previous, utf8('1,SMP-1,eDNAHub'));
 */
export async function rowHashOf(previousHash, rowBytes) {
  return sha256Hex(concatBytes([utf8(previousHash), rowBytes]));
}

/**
 * Serializes rows and chains their row_hash values.
 *
 * @param {import('./types.js').ChainInput} input - Header, rows and the file's last row_hash (or null).
 * @returns {Promise<import('./types.js').ChainedText>} Text for one append, the lines, and the new last hash.
 * @throws {ContractError} CONTRACT_ROW_INVALID (reason 'column_count') when a row does not have header.length - 1 values.
 * @example
 * const { text } = await buildChainedLines({ header, rows, previousHash: tail?.rowHash ?? null });
 */
export async function buildChainedLines(input) {
  const { header, rows, previousHash } = input;
  let text = '';
  let previous = previousHash;
  if (previous === null) {
    const headerLine = serializeLine(header);
    previous = await headerHash(headerLine);
    text += `${headerLine}\n`;
  }
  const lines = [];
  for (const values of rows) {
    if (values.length !== header.length - 1) {
      throw new ContractError('CONTRACT_ROW_INVALID', {
        context: { reason: 'column_count', expected: header.length - 1, got: values.length },
      });
    }
    const body = serializeLine(values);
    const rowHash = await rowHashOf(previous, utf8(body));
    const line = `${body},${rowHash}`;
    lines.push({ line, rowHash });
    text += `${line}\n`;
    previous = rowHash;
  }
  return { text, lines, lastHash: previous };
}
