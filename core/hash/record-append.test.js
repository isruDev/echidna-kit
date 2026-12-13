import { describe, it, expect } from 'vitest';
import { buildRecordAppend, anchorsFromAuditRows } from './record-append.js';
import { verifyChain, chainTail } from './chain-verify.js';
import { RECORD_SCHEMAS } from '../../contracts/records/index.js';
import { utf8 } from '../csv/index.js';
import { rejectionCode } from '../../test-support/codes.js';

/**
 * Builds a valid used_ids row.
 *
 * @param {string} id - The ID.
 * @returns {Record<string, string>} Row without row_id, source_file, row_hash.
 */
function usedRow(id) {
  return { id, entity_type: 'raw_sample', display_label: '', created_at_utc: '2026-12-10T12:00:00Z', source_app: 'eDNAHub_Ingest', status: 'Active' };
}

describe('buildRecordAppend', () => {
  it('creates a new file, then appends; the joined file verifies clean', async () => {
    const schema = RECORD_SCHEMAS['used_ids.csv'];
    const first = await buildRecordAppend({ schema, rows: [usedRow('LO-001'), usedRow('lo 003_b')], tail: null, sourceFile: 'a.csv' });
    expect(first.text.startsWith('row_id,id,entity_type,display_label,created_at_utc,source_app,status,source_file,row_hash\n')).toBe(true);
    expect(first.lines.map(rowIdOf)).toEqual([1, 2]);
    expect(first.tail).toEqual({ rowId: 2, rowHash: first.lines[1].rowHash });

    const second = await buildRecordAppend({ schema, rows: [usedRow('LO-002')], tail: first.tail, sourceFile: 'eDNAHub' });
    expect(second.text.startsWith('3,LO-002,')).toBe(true);
    const report = await verifyChain(utf8(first.text + second.text));
    expect(report.breaks).toEqual([]);
    expect(report.rowCount).toBe(3);
    expect(report.lastRowHash).toBe(second.tail?.rowHash);
  });

  it('appends cleanly after a deleted row was accepted through an anchor', async () => {
    const schema = RECORD_SCHEMAS['used_ids.csv'];
    const ids = ['LO-001', 'LO-002', 'LO-003', 'LO-004', 'LO-005'];
    const first = await buildRecordAppend({ schema, rows: ids.map(usedRow), tail: null, sourceFile: 'eDNAHub' });
    const deleted = first.text.replace(`${first.lines[2].line}\n`, '');
    const found = await verifyChain(utf8(deleted));
    expect(found.breaks).toEqual([{ row: 3, kind: 'hash_mismatch' }]);
    const anchor = { breakRowFrom: 3, breakRowTo: found.rowCount, anchorHash: found.lastRowHash ?? '' };
    const tail = chainTail(utf8(deleted));
    const next = await buildRecordAppend({
      schema, rows: [usedRow('LO-006')], tail: { rowId: tail.lastRowId, rowHash: tail.lastRowHash ?? '' }, sourceFile: 'eDNAHub',
    });
    expect((await verifyChain(utf8(deleted + next.text), { anchors: [anchor] })).breaks).toEqual([]);
  });

  it('validates every row before building anything', async () => {
    const schema = RECORD_SCHEMAS['used_ids.csv'];
    const bad = { ...usedRow('X'), status: 'Lost' };
    expect(await rejectionCode(buildRecordAppend({ schema, rows: [usedRow('A'), bad], tail: null, sourceFile: 'eDNAHub' })))
      .toBe('CONTRACT_ROW_INVALID');
  });
});

/**
 * Map callback: reads the row id of an append line.
 *
 * @param {{ rowId: number }} line - Append line.
 * @returns {number} The row id.
 */
function rowIdOf(line) {
  return line.rowId;
}

describe('anchorsFromAuditRows', () => {
  it('keeps acknowledged breaks of one file only', () => {
    const rows = [
      { file: 'used_ids.csv', kind: 'restored', break_row_from: '', break_row_to: '', anchor_hash: '' },
      { file: 'used_ids.csv', kind: 'chain_break', break_row_from: '1', break_row_to: '40', anchor_hash: 'a'.repeat(64) },
      { file: 'used_ids.csv', kind: 'chain_break', break_row_from: '1', break_row_to: '40', anchor_hash: '' },
      { file: 'ingest_log.csv', kind: 'header_changed', break_row_from: '1', break_row_to: '9', anchor_hash: 'b'.repeat(64) },
    ];
    expect(anchorsFromAuditRows(rows, 'used_ids.csv')).toEqual([{ breakRowFrom: 1, breakRowTo: 40, anchorHash: 'a'.repeat(64) }]);
  });

  it('ignores archive_missing rows and keeps earlier anchors', () => {
    const rows = [
      { file: 'used_ids.csv', kind: 'chain_break', break_row_from: '1', break_row_to: '40', anchor_hash: 'a'.repeat(64) },
      { file: 'used_ids.csv', kind: 'archive_missing', break_row_from: '', break_row_to: '', anchor_hash: '' },
      { file: 'used_ids.csv', kind: 'archive_missing', break_row_from: '5', break_row_to: '6', anchor_hash: 'd'.repeat(64) },
    ];
    expect(anchorsFromAuditRows(rows, 'used_ids.csv')).toEqual([{ breakRowFrom: 1, breakRowTo: 40, anchorHash: 'a'.repeat(64) }]);
  });

  it('drops anchors older than the newest restore of that file', () => {
    const rows = [
      { file: 'used_ids.csv', kind: 'chain_break', break_row_from: '1', break_row_to: '40', anchor_hash: 'a'.repeat(64) },
      { file: 'used_ids.csv', kind: 'restored', break_row_from: '', break_row_to: '', anchor_hash: '' },
      { file: 'ingest_log.csv', kind: 'chain_break', break_row_from: '2', break_row_to: '3', anchor_hash: 'c'.repeat(64) },
      { file: 'used_ids.csv', kind: 'truncated', break_row_from: '50', break_row_to: '50', anchor_hash: 'b'.repeat(64) },
    ];
    expect(anchorsFromAuditRows(rows, 'used_ids.csv')).toEqual([{ breakRowFrom: 50, breakRowTo: 50, anchorHash: 'b'.repeat(64) }]);
    expect(anchorsFromAuditRows(rows, 'ingest_log.csv')).toHaveLength(1);
  });
});
