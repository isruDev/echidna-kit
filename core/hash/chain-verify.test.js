import { describe, it, expect, beforeAll } from 'vitest';
import { verifyChain, chainTail, breakRanges, compareWithRecorded } from './chain-verify.js';
import { buildChainedLines } from './chain-build.js';
import { utf8 } from '../csv/index.js';

/** Header of the test file. */
const HEADER = ['row_id', 'id', 'note', 'source_file', 'row_hash'];
/** Header line text. */
const HEADER_LINE = 'row_id,id,note,source_file,row_hash';

/**
 * Five rows with unique note tokens; row 2 holds a quoted comma, quote and newline.
 *
 * @type {string[][]}
 */
const ROWS = [
  ['1', 'SMP-1', 'note-1', 'eDNAHub'],
  ['2', 'SMP-2', 'say "a,\nb" note-2', 'eDNAHub'],
  ['3', 'SMP-3', 'note-3', 'eDNAHub'],
  ['4', 'lo 004_b', 'note-4 µ', 'f.csv'],
  ['5', 'SMP-5', ' note-5', 'eDNAHub'],
];

/**
 * Joins lines with a line end, ending with one.
 *
 * @param {string[]} parts - Lines.
 * @param {string} eol - '\n' or '\r\n'.
 * @returns {string} Text.
 */
function joinLines(parts, eol) {
  return `${parts.join(eol)}${eol}`;
}

let built;

beforeAll(async () => {
  built = await buildChainedLines({ header: HEADER, rows: ROWS, previousHash: null });
});

describe('verifyChain', () => {
  it('passes a clean file and reports the tail', async () => {
    const report = await verifyChain(utf8(built.text), { expectedHeader: HEADER_LINE });
    expect(report.breaks).toEqual([]);
    expect(report.rowCount).toBe(5);
    expect(report.lastRowId).toBe(5);
    expect(report.lastRowHash).toBe(built.lines[4].rowHash);
    expect(report.headerMatches).toBe(true);
  });

  it('accepts CRLF line ends (an accepted Excel save)', async () => {
    const plain = await buildChainedLines({ header: HEADER, rows: [ROWS[0], ROWS[1]], previousHash: null });
    const crlf = joinLines([HEADER_LINE, plain.lines[0].line, plain.lines[1].line], '\r\n');
    expect((await verifyChain(utf8(crlf))).breaks).toEqual([]);
  });

  it('reports a tampered row with its row number and nothing else', async () => {
    const report = await verifyChain(utf8(built.text.replace('note-3', 'note-X')));
    expect(report.breaks).toEqual([{ row: 3, kind: 'hash_mismatch' }]);
  });

  it('breaks row 1 when the header changes', async () => {
    const report = await verifyChain(utf8(built.text.replace('note,', 'Note,')), { expectedHeader: HEADER_LINE });
    expect(report.breaks).toEqual([{ row: 1, kind: 'hash_mismatch' }]);
    expect(report.headerMatches).toBe(false);
  });

  it('reports a deleted middle row as one break; later row_ids continue from the stored ones', async () => {
    const report = await verifyChain(utf8(built.text.replace(`${built.lines[2].line}\n`, '')));
    expect(report.breaks).toEqual([{ row: 3, kind: 'hash_mismatch' }]);
    expect(report.lastRowId).toBe(5);
  });

  it('requires each row_id to be the previous row_id plus one', async () => {
    const skipped = await buildChainedLines({ header: HEADER, rows: [ROWS[0], ['3', ...ROWS[2].slice(1)]], previousHash: null });
    expect((await verifyChain(utf8(skipped.text))).breaks).toEqual([{ row: 2, kind: 'row_id_mismatch' }]);
  });

  it('reports an unterminated quote opened in the header', async () => {
    const plain = await buildChainedLines({ header: HEADER, rows: [ROWS[0]], previousHash: null });
    const report = await verifyChain(utf8(plain.text.replace('note,', '"note,')));
    expect(report.rowCount).toBe(0);
    expect(report.breaks).toEqual([{ row: 1, kind: 'unterminated_quote' }]);
  });

  it('marks a cut-off hash as malformed', async () => {
    const cut = built.text.slice(0, built.text.length - 10);
    expect((await verifyChain(utf8(cut))).breaks).toEqual([{ row: 5, kind: 'malformed' }]);
  });

  it('reports an unterminated quote reaching the end of the file at the row where it opened', async () => {
    const typed = await verifyChain(utf8(built.text.replace('note-3', '5"x')));
    expect(typed.breaks).toEqual([{ row: 3, kind: 'unterminated_quote' }]);
    const lastRow = await verifyChain(utf8(`${built.text}6,SMP-6,5"x,eDNAHub`));
    expect(lastRow.breaks).toEqual([{ row: 6, kind: 'unterminated_quote' }]);
  });

  it('accepts a balanced last row without a line end', async () => {
    expect((await verifyChain(utf8(built.text.slice(0, -1)))).breaks).toEqual([]);
  });

  it('re-anchors an acknowledged break and verifies the rows after it', async () => {
    const tampered = built.text.replace('note-2', 'note-X').replace('note-3', 'note-Y');
    const anchor = { breakRowFrom: 2, breakRowTo: 3, anchorHash: built.lines[2].rowHash };
    expect((await verifyChain(utf8(tampered), { anchors: [anchor] })).breaks).toEqual([]);
    const wrong = { ...anchor, anchorHash: '0'.repeat(64) };
    expect((await verifyChain(utf8(tampered), { anchors: [wrong] })).breaks).toEqual([{ row: 3, kind: 'anchor_mismatch' }]);
  });

  it('chains row 1 from a given hash (schema-change .v2 file)', async () => {
    const prev = built.lines[4].rowHash;
    const next = await buildChainedLines({ header: HEADER, rows: [ROWS[0]], previousHash: prev });
    const file = `${HEADER_LINE}\n${next.text}`;
    expect((await verifyChain(utf8(file), { row1PreviousHash: prev })).breaks).toEqual([]);
  });

  it('returns an empty report for an empty file', async () => {
    expect(await verifyChain(new Uint8Array())).toMatchObject({ rowCount: 0, lastRowHash: null, breaks: [] });
  });
});

describe('chainTail', () => {
  it('reads row count, last row_id and last row_hash without hashing', () => {
    expect(chainTail(utf8(built.text))).toEqual({
      headerText: HEADER_LINE, rowCount: 5, lastRowId: 5, lastRowHash: built.lines[4].rowHash,
    });
    expect(chainTail(utf8(`${HEADER_LINE}\n`))).toEqual({ headerText: HEADER_LINE, rowCount: 0, lastRowId: 0, lastRowHash: null });
  });
});

describe('breakRanges', () => {
  it('groups consecutive broken rows', () => {
    expect(breakRanges([{ row: 1, kind: 'hash_mismatch' }, { row: 2, kind: 'hash_mismatch' }, { row: 5, kind: 'malformed' }]))
      .toEqual([{ from: 1, to: 2 }, { from: 5, to: 5 }]);
  });
});

describe('compareWithRecorded', () => {
  it('catches a cut-off tail that still passes the chain', async () => {
    const cut = built.text.slice(0, built.text.length - built.lines[4].line.length - 1);
    const report = await verifyChain(utf8(cut));
    expect(report.breaks).toEqual([]);
    expect(compareWithRecorded(report, { rowCount: 5, lastRowHash: built.lines[4].rowHash })).toBe('truncated');
  });

  it('reports match, changed and grown', async () => {
    const report = await verifyChain(utf8(built.text));
    expect(compareWithRecorded(report, { rowCount: 5, lastRowHash: built.lines[4].rowHash })).toBe('match');
    expect(compareWithRecorded(report, { rowCount: 5, lastRowHash: 'x' })).toBe('changed');
    expect(compareWithRecorded(report, { rowCount: 4, lastRowHash: 'x' })).toBe('grown');
  });
});
