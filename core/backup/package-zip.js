// Package stage (spec 6.4): fflate streaming zip, manifest.json last. Hashes are
// computed from the exact arrays pushed into the zip.
import { Zip, ZipDeflate } from 'fflate';
import { sha256Hex } from '../hash/sha256.js';
import { chainTail } from '../hash/chain-verify.js';
import { utf8, concatBytes } from '../csv/bytes.js';

/** Manifest entry name. */
export const MANIFEST_NAME = 'manifest.json';
/** Manifest format id. */
export const MANIFEST_FORMAT = 'echidna-backup/1';
/** Deflate level. */
const LEVEL = 6;

/**
 * Adds one file to the zip.
 *
 * @param {Zip} zip - Open zip.
 * @param {string} path - Entry name.
 * @param {Uint8Array} bytes - Content.
 * @param {Date} mtime - Entry time.
 * @returns {void}
 */
function addFile(zip, path, bytes, mtime) {
  const entry = new ZipDeflate(path, { level: LEVEL, mtime });
  zip.add(entry);
  entry.push(bytes, true);
}

/**
 * Builds a manifest file entry.
 *
 * @param {import('./types.js').CollectedFile} file - File.
 * @returns {Promise<import('./types.js').ManifestFile>} Entry.
 */
async function manifestEntry(file) {
  const entry = { path: file.path, size: file.bytes.byteLength, sha256: await sha256Hex(file.bytes) };
  if (file.records) {
    const tail = chainTail(file.bytes);
    entry.rows = tail.rowCount;
    entry.last_row_hash = tail.lastRowHash;
  }
  return entry;
}

/**
 * Packages files into a zip with a manifest.
 *
 * @param {import('./types.js').PackageInput} input - Files and metadata.
 * @returns {Promise<import('./types.js').PackagedArchive>} Chunks, size, archive hash, manifest.
 * @throws {Error} An fflate error.
 * @example
 * const packaged = await packageZip({ files, meta });
 */
export async function packageZip(input) {
  const { files, meta } = input;
  const chunks = [];
  let failure = null;
  const zip = new Zip(
    /**
     * Receives zip output.
     *
     * @param {Error|null} err - fflate error.
     * @param {Uint8Array} chunk - Output bytes.
     * @returns {void}
     */
    function onZipData(err, chunk) {
      if (err) failure = err;
      else chunks.push(chunk);
    },
  );
  const mtime = new Date(meta.createdAtUtc);
  const entries = [];
  for (const file of files) {
    entries.push(await manifestEntry(file));
    addFile(zip, file.path, file.bytes, mtime);
  }
  const manifest = {
    format: MANIFEST_FORMAT,
    created_at_utc: meta.createdAtUtc,
    workspace_id: meta.workspaceId,
    app: meta.app,
    app_version: meta.appVersion,
    policy: meta.policyId,
    files: entries,
  };
  addFile(zip, MANIFEST_NAME, utf8(`${JSON.stringify(manifest, null, 2)}\n`), mtime);
  zip.end();
  if (failure !== null) throw failure;
  const bytes = concatBytes(chunks);
  return { chunks, size: bytes.byteLength, archiveSha256: await sha256Hex(bytes), manifest };
}

/**
 * Streams a packaged archive (the write stage input).
 *
 * @param {import('./types.js').PackagedArchive} packaged - Archive.
 * @returns {ReadableStream<Uint8Array>} Fresh stream over the chunks.
 * @example
 * await target.write(name, archiveStream(packaged));
 */
export function archiveStream(packaged) {
  return new Blob(packaged.chunks).stream();
}
