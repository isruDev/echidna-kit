import { describe, it, expect } from 'vitest';
import { buildChainedLines, headerHash, rowHashOf } from './chain-build.js';
import { sha256Hex } from './sha256.js';
import { utf8 } from '../csv/index.js';
import { rejectionCode } from '../../test-support/codes.js';

/** Header of a small records file. */
const HEADER = ['row_id', 'id', 'note', 'source_file', 'row_hash'];

describe('buildChainedLines', () => {
  it('writes the header for a new file and chains row 1 from the header hash', async () => {
    const out = await buildChainedLines({
      header: HEADER,
      rows: [['1', 'SMP-1', 'a,b', 'eDNAHub'], ['2', 'SMP-2', '', 'eDNAHub']],
      previousHash: null,
    });
    const h0 = await sha256Hex('row_id,id,note,source_file,row_hash');
    const h1 = await sha256Hex(`${h0}1,SMP-1,"a,b",eDNAHub`);
    const h2 = await sha256Hex(`${h1}2,SMP-2,,eDNAHub`);
    expect(out.text).toBe(`row_id,id,note,source_file,row_hash\n1,SMP-1,"a,b",eDNAHub,${h1}\n2,SMP-2,,eDNAHub,${h2}\n`);
    expect(out.lines).toEqual([
      { line: `1,SMP-1,"a,b",eDNAHub,${h1}`, rowHash: h1 },
      { line: `2,SMP-2,,eDNAHub,${h2}`, rowHash: h2 },
    ]);
    expect(out.lastHash).toBe(h2);
  });

  it('continues an existing file from its last row_hash without a header', async () => {
    const prev = 'f'.repeat(64);
    const out = await buildChainedLines({ header: HEADER, rows: [['3', 'SMP-3', 'x', 'eDNAHub']], previousHash: prev });
    expect(out.text).toBe(`3,SMP-3,x,eDNAHub,${await sha256Hex(`${prev}3,SMP-3,x,eDNAHub`)}\n`);
  });

  it('returns only the header for a new file with no rows', async () => {
    const out = await buildChainedLines({ header: HEADER, rows: [], previousHash: null });
    expect(out.text).toBe('row_id,id,note,source_file,row_hash\n');
    expect(out.lastHash).toBe(await headerHash('row_id,id,note,source_file,row_hash'));
  });

  it('rejects a row with the wrong number of values', async () => {
    expect(await rejectionCode(buildChainedLines({ header: HEADER, rows: [['1', 'x']], previousHash: null })))
      .toBe('CONTRACT_ROW_INVALID');
  });
});

describe('rowHashOf', () => {
  it('hashes UTF-8(previous) followed by the row bytes', async () => {
    expect(await rowHashOf('ab', utf8('µ'))).toBe(await sha256Hex('abµ'));
  });
});
