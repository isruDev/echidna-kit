// Builds one records append (spec 6.2 appendRows): validate -> assign row_ids from the
// cached tail -> chain from the cached last hash. The caller writes `text` in one
// swap-file write (core/fs appendBytes) and journals `lines`.
import { headerOf } from '../../contracts/records/columns.js';
import { validateRow } from '../../contracts/records/validate-row.js';
import { buildChainedLines } from './chain-build.js';

/** audit_log kinds that can carry an acknowledgement anchor. */
const ANCHOR_KINDS = new Set(['chain_break', 'truncated', 'header_changed']);
/** A positive integer cell. */
const POSITIVE_INT = /^[1-9]\d*$/;

/**
 * Builds the text and lines of one append to a records file.
 *
 * @param {import('./types.js').RecordAppendInput} input - Schema, rows, cached tail, source file.
 * @returns {Promise<import('./types.js').RecordAppend>} Text for one write, lines with row_id and row_hash, new tail.
 * @throws {import('../errors/echidna-error.js').ContractError} CONTRACT_ROW_INVALID from validateRow (nothing is built).
 * @example
 * const plan = await buildRecordAppend({ schema: USED_IDS, rows, tail: state.tails['used_ids.csv'] ?? null, sourceFile });
 */
export async function buildRecordAppend(input) {
  const { schema, rows, tail, sourceFile } = input;
  const firstRowId = tail === null ? 1 : tail.rowId + 1;
  const values = [];
  for (let i = 0; i < rows.length; i += 1) {
    const row = { ...rows[i], source_file: sourceFile };
    validateRow(schema, row);
    const ordered = [];
    for (const spec of schema.columns) {
      if (spec.name === 'row_hash') continue;
      ordered.push(spec.name === 'row_id' ? String(firstRowId + i) : row[spec.name] ?? '');
    }
    values.push(ordered);
  }
  const chained = await buildChainedLines({ header: headerOf(schema), rows: values, previousHash: tail === null ? null : tail.rowHash });
  const lines = [];
  for (let i = 0; i < chained.lines.length; i += 1) {
    lines.push({ rowId: firstRowId + i, rowHash: chained.lines[i].rowHash, line: chained.lines[i].line });
  }
  const last = lines[lines.length - 1];
  return { text: chained.text, lines, tail: last ? { rowId: last.rowId, rowHash: last.rowHash } : tail };
}

/**
 * Reads the acknowledged breaks of one file from audit_log rows.
 *
 * @param {ReadonlyArray<Record<string, string>>} auditRows - audit_log rows by column name, in file order.
 * @param {string} file - Records file name.
 * @returns {import('./types.js').ChainAnchor[]} Anchors for verifyChain, in log order; anchors logged before the
 *   file's newest `restored` row are dropped (a restore starts a new trust point).
 * @example
 * const anchors = anchorsFromAuditRows(auditRows, 'used_ids.csv');
 */
export function anchorsFromAuditRows(auditRows, file) {
  let anchors = [];
  for (const row of auditRows) {
    if (row.file !== file) continue;
    if (row.kind === 'restored') {
      anchors = [];
      continue;
    }
    if (!ANCHOR_KINDS.has(row.kind) || !row.anchor_hash) continue;
    if (!POSITIVE_INT.test(row.break_row_from ?? '') || !POSITIVE_INT.test(row.break_row_to ?? '')) continue;
    anchors.push({ breakRowFrom: Number(row.break_row_from), breakRowTo: Number(row.break_row_to), anchorHash: row.anchor_hash });
  }
  return anchors;
}
