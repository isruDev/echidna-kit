import { describe, it, expect } from 'vitest';
import { packageZip, archiveStream, MANIFEST_NAME, MANIFEST_FORMAT } from './package-zip.js';
import { readArchive } from './read-archive.js';
import { buildChainedLines, sha256Hex } from '../hash/index.js';
import { utf8, concatBytes } from '../csv/index.js';

/** Fixed backup metadata. */
const META = { workspaceId: 'ws-1', app: 'eDNAHub', appVersion: '1.0.0', policyId: 'post-ingest', createdAtUtc: '2026-12-10T12:00:00Z' };

describe('packageZip', () => {
  it('zips every file plus a manifest with sizes, hashes and records tails', async () => {
    const chain = await buildChainedLines({ header: ['row_id', 'id', 'source_file', 'row_hash'], rows: [['1', 'A', 'eDNAHub'], ['2', 'B', 'eDNAHub']], previousHash: null });
    const files = [
      { path: 'records/used_ids.csv', bytes: utf8(chain.text), records: true },
      { path: 'config/workspace.json', bytes: utf8('{"workspace_id":"ws-1"}'), records: false },
    ];
    const packaged = await packageZip({ files, meta: META });
    expect(packaged.manifest).toEqual({
      format: MANIFEST_FORMAT, created_at_utc: '2026-12-10T12:00:00Z', workspace_id: 'ws-1', app: 'eDNAHub',
      app_version: '1.0.0', policy: 'post-ingest',
      files: [
        { path: 'records/used_ids.csv', size: files[0].bytes.byteLength, sha256: await sha256Hex(files[0].bytes), rows: 2, last_row_hash: chain.lastHash },
        { path: 'config/workspace.json', size: files[1].bytes.byteLength, sha256: await sha256Hex(files[1].bytes) },
      ],
    });
    const bytes = concatBytes(packaged.chunks);
    expect(packaged.size).toBe(bytes.byteLength);
    expect(packaged.archiveSha256).toBe(await sha256Hex(bytes));
    const entries = readArchive(bytes);
    expect(entries.map(pathOf)).toEqual(['records/used_ids.csv', 'config/workspace.json', MANIFEST_NAME]);
    expect(entries[0].bytes).toEqual(files[0].bytes);
  });

  it('streams the same bytes it hashed', async () => {
    const packaged = await packageZip({ files: [{ path: 'a.txt', bytes: utf8('a'), records: false }], meta: META });
    const streamed = new Uint8Array(await new Response(archiveStream(packaged)).arrayBuffer());
    expect(await sha256Hex(streamed)).toBe(packaged.archiveSha256);
  });
});

/**
 * Map callback: entry path.
 *
 * @param {{ path: string }} e - Entry.
 * @returns {string} Path.
 */
function pathOf(e) {
  return e.path;
}
