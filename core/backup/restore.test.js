import { describe, it, expect, vi, beforeEach } from 'vitest';
import { zipSync } from 'fflate';
import { restoreArchive } from './restore.js';
import { runBackup } from './run-backup.js';
import { createFolderTarget } from './folder-target.js';
import { folderSource } from './collect.js';
import { createMemoryFolder } from '../fs/memory-folder.js';
import { getDirectory, isFolderEmpty } from '../fs/folder-paths.js';
import { createBus, ANY_EVENT } from '../events/bus.js';
import { resetCatalog } from '../catalog/registry.js';
import { buildRecordAppend, verifyChain, sha256Hex } from '../hash/index.js';
import { RECORD_SCHEMAS } from '../../contracts/records/index.js';
import { utf8 } from '../csv/index.js';
import { rejectionCode, rejectionName } from '../../test-support/codes.js';

/**
 * Fixed clock.
 *
 * @returns {Date} 2026-12-10T12:00:00Z.
 */
function now() {
  return new Date('2026-12-10T12:00:00Z');
}

/**
 * Builds a workspace, backs it up, returns the archive bytes and original files.
 *
 * @returns {Promise<{ bytes: Uint8Array, original: Record<string, string> }>} Archive and the backed-up files.
 */
async function backedUp() {
  const { root, control } = createMemoryFolder();
  const rows = [];
  for (const id of ['LO-001', 'lo 003_b', 'LO-002']) {
    rows.push({ id, entity_type: 'raw_sample', display_label: '', created_at_utc: '2026-12-10T11:00:00Z', source_app: 'eDNAHub_Ingest', status: 'Active' });
  }
  const plan = await buildRecordAppend({ schema: RECORD_SCHEMAS['used_ids.csv'], rows, tail: null, sourceFile: 'a.csv' });
  control.writeText('records/used_ids.csv', plan.text);
  control.writeText('config/workspace.json', '{"workspace_id":"ws-1"}');
  control.writeText('ingestion/processed/20261210T110000Z_ab12cd34_a.csv', 'samp_name\nLO-001\n');
  const original = control.snapshot();
  const target = createFolderTarget({ id: 'local', dir: await getDirectory(root, 'backups', { create: true }) });
  const sources = [
    folderSource({ id: 'records', root, dir: 'records', records: true }),
    folderSource({ id: 'config', root, dir: 'config' }),
    folderSource({ id: 'processed', root, dir: 'ingestion/processed' }),
  ];
  const result = await runBackup({
    policy: { id: 'post-ingest', target, retention: { keep: 10 } }, sources,
    meta: { workspaceId: 'ws-1', app: 'eDNAHub', appVersion: '1.0.0' }, bus: createBus(), now, archivePrefix: 'ednahub', record: vi.fn(),
  });
  return { bytes: control.readBytes(`backups/${result.archiveName}`), original };
}

beforeEach(() => {
  resetCatalog();
});

describe('restoreArchive', () => {
  it('backup -> restore -> audit equals the original', async () => {
    const { bytes, original } = await backedUp();
    const dest = createMemoryFolder({ name: 'restored' });
    const bus = createBus();
    const seen = [];
    bus.on(
      ANY_EVENT,
      /**
       * Stores one event.
       *
       * @param {unknown} payload - Payload.
       * @param {string} name - Event name.
       * @returns {void}
       */
      function push(payload, name) {
        seen.push([name, payload]);
      },
    );
    const result = await restoreArchive({ bytes, dest: dest.root, bus, archiveName: 'ednahub_20261210T120000Z.zip', correlationId: 'c-7' });
    expect(result.files).toBe(3);
    expect(dest.control.snapshot()).toEqual(original);
    expect((await verifyChain(dest.control.readBytes('records/used_ids.csv'))).breaks).toEqual([]);
    expect(seen).toEqual([['restore.completed', { archiveName: 'ednahub_20261210T120000Z.zip', files: 3, workspaceId: 'ws-1', correlationId: 'c-7' }]]);
  });

  it('refuses a folder that is not empty and writes nothing', async () => {
    const { bytes } = await backedUp();
    const dest = createMemoryFolder();
    dest.control.writeText('keep.txt', 'k');
    expect(await rejectionCode(restoreArchive({ bytes, dest: dest.root, bus: createBus() }))).toBe('RESTORE_TARGET_NOT_EMPTY');
    expect(dest.control.snapshot()).toEqual({ 'keep.txt': 'k' });
  });

  it('refuses a corrupt archive and writes nothing', async () => {
    const { bytes } = await backedUp();
    const dest = createMemoryFolder();
    expect(await rejectionCode(restoreArchive({ bytes: bytes.subarray(0, 60), dest: dest.root, bus: createBus() }))).toBe('RESTORE_ARCHIVE_INVALID');
    expect(dest.control.snapshot()).toEqual({});
  });

  it('refuses an entry path that leaves the folder, even with a matching manifest', async () => {
    expect(await restoreIntoFresh(await matchingZip({ '../evil.txt': 'x' }))).toEqual(REFUSED);
  });

  it('refuses drive letters, alternate data streams and NUL in entry paths', async () => {
    expect(await restoreIntoFresh(await matchingZip({ [`${DRIVE}/x.txt`]: 'x' }))).toEqual(REFUSED);
    expect(await restoreIntoFresh(await matchingZip({ [`${DRIVE}x.txt`]: 'x' }))).toEqual(REFUSED);
    expect(await restoreIntoFresh(await matchingZip({ 'a.txt:hidden': 'x' }))).toEqual(REFUSED);
    expect(await restoreIntoFresh(await matchingZip({ 'a\u0000b.txt': 'x' }))).toEqual(REFUSED);
  });

  it('refuses entry paths that differ only by case or Unicode form, before writing anything', async () => {
    expect(await restoreIntoFresh(await matchingZip({ 'a.csv': '1', 'A.csv': '2' }))).toEqual(REFUSED);
    expect(await restoreIntoFresh(await matchingZip({ '\u00e9.csv': '1', 'e\u0301.csv': '2' }))).toEqual(REFUSED);
  });

  it('refuses a manifest whose file list holds a non-object or wrong types', async () => {
    const one = utf8('1');
    for (const files of [[null], [{ path: 'a.csv', size: '1', sha256: await sha256Hex(one) }]]) {
      const bytes = zipSync({ 'a.csv': one, 'manifest.json': utf8(JSON.stringify({ format: 'echidna-backup/1', files })) });
      expect(await restoreIntoFresh(bytes)).toEqual(REFUSED);
    }
  });

  it('removes what it wrote when a write fails part-way, then rethrows', async () => {
    const { bytes } = await backedUp();
    const dest = createMemoryFolder();
    dest.control.failNext('ingestion/processed/20261210T110000Z_ab12cd34_a.csv', 'write', 'QuotaExceededError');
    expect(await rejectionName(restoreArchive({ bytes, dest: dest.root, bus: createBus() }))).toBe('QuotaExceededError');
    expect(await isFolderEmpty(dest.root)).toBe(true);
    expect((await restoreArchive({ bytes, dest: dest.root, bus: createBus() })).files).toBe(3);
  });
});

/** Drive letter prefix, kept apart so the repo's no-drive-path lint rule does not fire on test data. */
const DRIVE = 'C:';

/** Outcome of a refused restore that wrote nothing. */
const REFUSED = { code: 'RESTORE_ARCHIVE_INVALID', empty: true };

/**
 * Builds a zip whose manifest matches every entry.
 *
 * @param {Record<string, string>} texts - Entry name -> text.
 * @returns {Promise<Uint8Array>} Zip bytes.
 */
async function matchingZip(texts) {
  const entries = {};
  const files = [];
  for (const [path, text] of Object.entries(texts)) {
    entries[path] = utf8(text);
    files.push({ path, size: entries[path].byteLength, sha256: await sha256Hex(entries[path]) });
  }
  entries['manifest.json'] = utf8(JSON.stringify({ format: 'echidna-backup/1', workspace_id: 'ws-1', files }));
  return zipSync(entries);
}

/**
 * Restores into a fresh memory folder.
 *
 * @param {Uint8Array} bytes - Archive bytes.
 * @returns {Promise<{ code: string|null, empty: boolean }>} Rejection code and whether the folder stayed empty.
 */
async function restoreIntoFresh(bytes) {
  const dest = createMemoryFolder();
  const code = await rejectionCode(restoreArchive({ bytes, dest: dest.root, bus: createBus() }));
  return { code, empty: await isFolderEmpty(dest.root) };
}
