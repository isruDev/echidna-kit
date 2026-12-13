import { describe, it, expect, vi, beforeEach } from 'vitest';
import { runBackup } from './run-backup.js';
import { createFolderTarget } from './folder-target.js';
import { folderSource, collectFiles } from './collect.js';
import { verifyArchive } from './verify-archive.js';
import { createMemoryFolder } from '../fs/memory-folder.js';
import { getDirectory } from '../fs/folder-paths.js';
import { createBus, ANY_EVENT } from '../events/bus.js';
import { resetCatalog } from '../catalog/registry.js';
import { buildRecordAppend } from '../hash/index.js';
import { RECORD_SCHEMAS } from '../../contracts/records/index.js';
import { rejectionCode } from '../../test-support/codes.js';

/** Backup metadata. */
const META = { workspaceId: 'ws-1', app: 'eDNAHub', appVersion: '1.0.0' };
/** Fixed clock. */
const NOW = new Date('2026-12-10T12:00:00Z');

/**
 * Fixed clock function.
 *
 * @returns {Date} NOW.
 */
function now() {
  return NOW;
}

/**
 * Builds a memory workspace with one records file and a workspace.json.
 *
 * @returns {Promise<{ root: FileSystemDirectoryHandle, control: import('../fs/types.js').MemoryFolderControl, sources: import('./types.js').BackupSource[] }>} Workspace.
 */
async function workspace() {
  const { root, control } = createMemoryFolder();
  const row = { id: 'LO-001', entity_type: 'raw_sample', display_label: '', created_at_utc: '2026-12-10T11:00:00Z', source_app: 'eDNAHub_Ingest', status: 'Active' };
  const plan = await buildRecordAppend({ schema: RECORD_SCHEMAS['used_ids.csv'], rows: [row], tail: null, sourceFile: 'a.csv' });
  control.writeText('records/used_ids.csv', plan.text);
  control.writeText('config/workspace.json', '{"workspace_id":"ws-1"}');
  const sources = [folderSource({ id: 'records', root, dir: 'records', records: true }), folderSource({ id: 'config', root, dir: 'config' })];
  return { root, control, sources };
}

/**
 * Records every bus event.
 *
 * @param {import('../events/types.js').Bus} bus - Bus.
 * @returns {Array<[string, unknown]>} Live list of [name, payload].
 */
function recordEvents(bus) {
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
  return seen;
}

/**
 * Map callback: event name.
 *
 * @param {[string, unknown]} e - Recorded event.
 * @returns {string} Name.
 */
function nameOf(e) {
  return e[0];
}

beforeEach(() => {
  resetCatalog();
});

describe('runBackup', () => {
  it('runs every stage, records a verified result, emits started then completed', async () => {
    const { root, control, sources } = await workspace();
    const target = createFolderTarget({ id: 'local', dir: await getDirectory(root, 'backups', { create: true }) });
    const bus = createBus();
    const events = recordEvents(bus);
    const record = vi.fn();
    const result = await runBackup({
      policy: { id: 'post-ingest', target, retention: { keep: 10 } }, sources, meta: META, bus, now, archivePrefix: 'ednahub', record, correlationId: 'c-1',
    });
    expect(result).toMatchObject({ policyId: 'post-ingest', targetId: 'local', archiveName: 'ednahub_20261210T120000Z.zip', files: 2, verified: true, startedAtUtc: '2026-12-10T12:00:00Z' });
    const { retention, ...recorded } = result;
    expect(record).toHaveBeenCalledWith(recorded);
    expect(retention).toEqual({ removed: [], error: null });
    expect(events.map(nameOf)).toEqual(['backup.started', 'backup.completed']);
    expect(events[1][1]).toMatchObject({ archiveSha256: result.archiveSha256, verified: true, correlationId: 'c-1' });
    const report = await verifyArchive(control.readBytes('backups/ednahub_20261210T120000Z.zip'));
    expect(report.manifest.files[0]).toMatchObject({ path: 'records/used_ids.csv', rows: 1 });
  });

  it('fails fast with BACKUP_TARGET_UNAVAILABLE when the folder is gone; nothing recorded', async () => {
    const { sources } = await workspace();
    const bus = createBus();
    const events = recordEvents(bus);
    const record = vi.fn();
    const target = createFolderTarget({ id: 'usb', dir: null });
    const run = runBackup({ policy: { id: 'monthly', target, retention: { keep: null } }, sources, meta: META, bus, now, archivePrefix: 'ednahub', record });
    expect(await rejectionCode(run)).toBe('BACKUP_TARGET_UNAVAILABLE');
    expect(record).not.toHaveBeenCalled();
    expect(events.map(nameOf)).toEqual(['backup.started', 'backup.failed']);
    expect(events[1][1]).toMatchObject({ code: 'BACKUP_TARGET_UNAVAILABLE', policyId: 'monthly', targetId: 'usb' });
  });

  it('asks for permission with BACKUP_PERMISSION_NEEDED', async () => {
    const { sources } = await workspace();
    const usb = createMemoryFolder({ name: 'usb' });
    usb.control.setPermission('prompt');
    const target = createFolderTarget({ id: 'usb', dir: usb.root });
    const run = runBackup({ policy: { id: 'monthly', target, retention: { keep: null } }, sources, meta: META, bus: createBus(), now, archivePrefix: 'ednahub', record: vi.fn() });
    expect(await rejectionCode(run)).toBe('BACKUP_PERMISSION_NEEDED');
  });

  it('records verified=false, then throws BACKUP_VERIFY_FAILED, and keeps old archives', async () => {
    const { root, control, sources } = await workspace();
    control.writeText('backups/ednahub_20261101T000000Z.zip', 'old');
    const target = createFolderTarget({ id: 'local', dir: await getDirectory(root, 'backups') });
    const record = vi.fn();
    const run = runBackup({
      policy: { id: 'post-ingest', target, retention: { keep: 1 } }, sources, meta: META, bus: createBus(), now, archivePrefix: 'ednahub', record,
      stages: { verify: failingVerify },
    });
    expect(await rejectionCode(run)).toBe('BACKUP_VERIFY_FAILED');
    expect(record.mock.calls[0][0]).toMatchObject({ verified: false });
    expect(control.exists('backups/ednahub_20261101T000000Z.zip')).toBe(true);
  });

  it('a log flush during the backup cannot break verify (hashes come from the zipped bytes)', async () => {
    const { root, control, sources } = await workspace();
    const target = createFolderTarget({ id: 'local', dir: await getDirectory(root, 'backups', { create: true }) });
    /**
     * Collect stage that changes a source file right after reading it.
     *
     * @param {{ sources: import('./types.js').BackupSource[] }} input - Stage input.
     * @returns {Promise<import('./types.js').CollectedFile[]>} Files as read.
     */
    async function collectThenChange(input) {
      const files = await collectFiles(input.sources);
      control.writeText('config/workspace.json', '{"workspace_id":"ws-1","changed":true}');
      return files;
    }
    const result = await runBackup({
      policy: { id: 'post-ingest', target, retention: { keep: 10 } }, sources, meta: META, bus: createBus(), now, archivePrefix: 'ednahub', record: vi.fn(),
      stages: { collect: collectThenChange },
    });
    expect(result.verified).toBe(true);
  });

  it('applies retention after a verified backup', async () => {
    const { root, control, sources } = await workspace();
    control.writeText('backups/ednahub_20261101T000000Z.zip', 'old');
    const target = createFolderTarget({ id: 'local', dir: await getDirectory(root, 'backups') });
    const result = await runBackup({ policy: { id: 'post-ingest', target, retention: { keep: 1 } }, sources, meta: META, bus: createBus(), now, archivePrefix: 'ednahub', record: vi.fn() });
    expect(await target.list()).toEqual(['ednahub_20261210T120000Z.zip']);
    expect(result.retention).toEqual({ removed: ['ednahub_20261101T000000Z.zip'], error: null });
  });

  it('a retention failure after a verified backup logs a warning and still completes', async () => {
    const { root, control, sources } = await workspace();
    control.writeText('backups/ednahub_20261101T000000Z.zip', 'old');
    control.lock('backups/ednahub_20261101T000000Z.zip');
    const target = createFolderTarget({ id: 'local', dir: await getDirectory(root, 'backups') });
    const bus = createBus();
    const events = recordEvents(bus);
    const logger = { log: vi.fn(), flush: vi.fn(), addSink: vi.fn() };
    const result = await runBackup({
      policy: { id: 'post-ingest', target, retention: { keep: 1 } }, sources, meta: META, bus, now, archivePrefix: 'ednahub', record: vi.fn(), logger, correlationId: 'c-2',
    });
    expect(result).toMatchObject({ verified: true, retention: { removed: [], error: 'NoModificationAllowedError' } });
    expect(events.map(nameOf)).toEqual(['backup.started', 'backup.completed']);
    expect(logger.log).toHaveBeenCalledWith(expect.objectContaining({ level: 'warn', area: 'backup', correlationId: 'c-2' }));
    expect(control.exists('backups/ednahub_20261101T000000Z.zip')).toBe(true);
  });
});

/**
 * Verify stage that always fails.
 *
 * @returns {Promise<import('./types.js').VerifyReport>} Failing report.
 */
async function failingVerify() {
  return { ok: false, problems: [{ path: 'records/used_ids.csv', reason: 'sha256' }], manifest: null };
}
