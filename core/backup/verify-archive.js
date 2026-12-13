// Verify stage (spec 6.4): check every manifest entry against the archive bytes.
import { sha256Hex } from '../hash/sha256.js';
import { decodeUtf8 } from '../csv/bytes.js';
import { readArchive } from './read-archive.js';
import { MANIFEST_NAME } from './package-zip.js';

/**
 * Sort callback: orders problems by path.
 *
 * @param {import('./types.js').VerifyProblem} a - First.
 * @param {import('./types.js').VerifyProblem} b - Second.
 * @returns {number} Negative, zero or positive.
 */
function byPath(a, b) {
  return a.path < b.path ? -1 : a.path > b.path ? 1 : 0;
}

/**
 * Parses the manifest entry.
 *
 * @param {import('./types.js').ArchiveEntry|undefined} entry - manifest.json entry.
 * @returns {import('./types.js').BackupManifest|null} Manifest, or null when absent or unparseable.
 */
function parseManifest(entry) {
  if (entry === undefined) return null;
  try {
    const manifest = JSON.parse(decodeUtf8(entry.bytes));
    return Array.isArray(manifest.files) ? manifest : null;
  } catch {
    return null;
  }
}

/**
 * Verifies archive bytes against the manifest inside them.
 *
 * @param {Uint8Array} bytes - Whole archive as read back from the target.
 * @returns {Promise<import('./types.js').VerifyReport>} Report; never throws for a bad archive.
 * @example
 * const report = await verifyArchive(new Uint8Array(await (await target.read(name)).arrayBuffer()));
 */
export async function verifyArchive(bytes) {
  let entries;
  try {
    entries = readArchive(bytes);
  } catch {
    return { ok: false, problems: [{ path: '', reason: 'unreadable' }], manifest: null };
  }
  const byName = new Map();
  for (const entry of entries) byName.set(entry.path, entry);
  const manifest = parseManifest(byName.get(MANIFEST_NAME));
  if (manifest === null) return { ok: false, problems: [{ path: MANIFEST_NAME, reason: 'no_manifest' }], manifest: null };
  const problems = [];
  const listed = new Set([MANIFEST_NAME]);
  for (const file of manifest.files) {
    listed.add(file.path);
    const entry = byName.get(file.path);
    if (entry === undefined) problems.push({ path: file.path, reason: 'missing' });
    else if (entry.bytes.byteLength !== file.size) problems.push({ path: file.path, reason: 'size' });
    else if ((await sha256Hex(entry.bytes)) !== file.sha256) problems.push({ path: file.path, reason: 'sha256' });
  }
  for (const name of byName.keys()) if (!listed.has(name)) problems.push({ path: name, reason: 'extra' });
  problems.sort(byPath);
  return { ok: problems.length === 0, problems, manifest };
}
