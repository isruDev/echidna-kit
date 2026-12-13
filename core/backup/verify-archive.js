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
 * Tells whether a manifest file entry has the required fields and types.
 *
 * @param {unknown} file - One element of manifest.files.
 * @returns {boolean} True for an object with string path, number size and string sha256.
 */
function isManifestFile(file) {
  return typeof file === 'object' && file !== null
    && typeof file.path === 'string' && typeof file.size === 'number' && typeof file.sha256 === 'string';
}

/**
 * Parses and checks the manifest entry.
 *
 * @param {import('./types.js').ArchiveEntry} entry - manifest.json entry.
 * @returns {import('./types.js').BackupManifest|null} Manifest, or null when unparseable or malformed.
 */
function parseManifest(entry) {
  let manifest;
  try {
    manifest = JSON.parse(decodeUtf8(entry.bytes));
  } catch {
    return null;
  }
  if (typeof manifest !== 'object' || manifest === null || !Array.isArray(manifest.files)) return null;
  return manifest.files.every(isManifestFile) ? manifest : null;
}

/**
 * Builds a failed report with one problem.
 *
 * @param {string} path - Problem path.
 * @param {import('./types.js').VerifyProblem['reason']} reason - Problem reason.
 * @param {import('./types.js').ArchiveEntry[]} entries - Entries read (empty when unreadable).
 * @returns {import('./types.js').VerifyReport} Report.
 */
function failed(path, reason, entries) {
  return { ok: false, problems: [{ path, reason }], manifest: null, entries };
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
    return failed('', 'unreadable', []);
  }
  const byName = new Map();
  for (const entry of entries) byName.set(entry.path, entry);
  const manifestEntry = byName.get(MANIFEST_NAME);
  if (manifestEntry === undefined) return failed(MANIFEST_NAME, 'no_manifest', entries);
  const manifest = parseManifest(manifestEntry);
  if (manifest === null) return failed(MANIFEST_NAME, 'bad_manifest', entries);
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
  return { ok: problems.length === 0, problems, manifest, entries };
}
