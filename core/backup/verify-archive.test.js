import { describe, it, expect } from 'vitest';
import { zipSync } from 'fflate';
import { verifyArchive } from './verify-archive.js';
import { packageZip } from './package-zip.js';
import { sha256Hex } from '../hash/index.js';
import { utf8, concatBytes } from '../csv/index.js';

/** Fixed metadata. */
const META = { workspaceId: 'ws-1', app: 'eDNAHub', appVersion: '1.0.0', policyId: 'monthly', createdAtUtc: '2026-12-10T12:00:00Z' };

/**
 * Builds a zip with a hand-written manifest.
 *
 * @param {Record<string, string>} files - Entry name -> text.
 * @param {Array<{ path: string, size: number, sha256: string }>|null} manifestFiles - Manifest files, or null for no manifest.
 * @returns {Uint8Array} Zip bytes.
 */
function handZip(files, manifestFiles) {
  const entries = {};
  for (const [name, text] of Object.entries(files)) entries[name] = utf8(text);
  if (manifestFiles !== null) entries['manifest.json'] = utf8(JSON.stringify({ format: 'echidna-backup/1', files: manifestFiles }));
  return zipSync(entries);
}

describe('verifyArchive', () => {
  it('passes a packaged archive', async () => {
    const packaged = await packageZip({ files: [{ path: 'a.csv', bytes: utf8('A'), records: false }], meta: META });
    const report = await verifyArchive(concatBytes(packaged.chunks));
    expect(report).toEqual({ ok: true, problems: [], manifest: packaged.manifest });
  });

  it('fails a cut-off archive as unreadable or missing manifest', async () => {
    const packaged = await packageZip({ files: [{ path: 'a.csv', bytes: utf8('A'.repeat(1000)), records: false }], meta: META });
    const bytes = concatBytes(packaged.chunks);
    const report = await verifyArchive(bytes.subarray(0, 40));
    expect(report.ok).toBe(false);
  });

  it('names missing, wrong-size, wrong-hash and extra files', async () => {
    const a = await sha256Hex('A');
    const bytes = handZip({ 'a.csv': 'A', 'b.csv': 'B', 'extra.csv': 'X' }, [
      { path: 'a.csv', size: 1, sha256: a },
      { path: 'b.csv', size: 2, sha256: await sha256Hex('B') },
      { path: 'c.csv', size: 1, sha256: a },
      { path: 'd.csv', size: 1, sha256: a },
    ]);
    const report = await verifyArchive(bytes);
    expect(report.ok).toBe(false);
    expect(report.problems).toEqual([
      { path: 'b.csv', reason: 'size' },
      { path: 'c.csv', reason: 'missing' },
      { path: 'd.csv', reason: 'missing' },
      { path: 'extra.csv', reason: 'extra' },
    ]);
    const wrongHash = handZip({ 'a.csv': 'A' }, [{ path: 'a.csv', size: 1, sha256: '0'.repeat(64) }]);
    expect((await verifyArchive(wrongHash)).problems).toEqual([{ path: 'a.csv', reason: 'sha256' }]);
  });

  it('fails an archive without a manifest', async () => {
    expect((await verifyArchive(handZip({ 'a.csv': 'A' }, null))).problems).toEqual([{ path: 'manifest.json', reason: 'no_manifest' }]);
  });
});
