// Backup pipeline (spec 6.4): plan -> collect -> package -> write -> verify -> record.
// Throws on failure; the app runs it inside runAction (spec 5.1).
import { BackupError, toEchidnaError } from '../errors/echidna-error.js';
import { toUtcIso } from '../../contracts/time.js';
import { backupArchiveName } from './archive-name.js';
import { collectFiles } from './collect.js';
import { packageZip, archiveStream } from './package-zip.js';
import { verifyArchive } from './verify-archive.js';
import { applyRetention } from './retention.js';

/**
 * Default plan stage.
 *
 * @param {{ now: Date, archivePrefix: string }} input - Clock value and prefix.
 * @returns {{ archiveName: string, createdAtUtc: string }} Archive name and creation time.
 */
function planStage(input) {
  return { archiveName: backupArchiveName(input.archivePrefix, input.now), createdAtUtc: toUtcIso(input.now) };
}

/**
 * Default collect stage.
 *
 * @param {{ sources: import('./types.js').BackupSource[] }} input - Sources.
 * @returns {Promise<import('./types.js').CollectedFile[]>} Files.
 */
function collectStage(input) {
  return collectFiles(input.sources);
}

/**
 * Default write stage.
 *
 * @param {{ target: import('./types.js').BackupTarget, archiveName: string, packaged: import('./types.js').PackagedArchive }} input - Target, name, archive.
 * @returns {Promise<void>} Resolves when written.
 */
function writeStage(input) {
  return input.target.write(input.archiveName, archiveStream(input.packaged));
}

/**
 * Default verify stage: read back from the target and check the manifest.
 *
 * @param {{ target: import('./types.js').BackupTarget, archiveName: string }} input - Target and name.
 * @returns {Promise<import('./types.js').VerifyReport>} Report.
 */
async function verifyStage(input) {
  const blob = await input.target.read(input.archiveName);
  return verifyArchive(new Uint8Array(await blob.arrayBuffer()));
}

/**
 * Default stages.
 *
 * @type {Required<import('./types.js').BackupStages>}
 */
const DEFAULT_STAGES = Object.freeze({ plan: planStage, collect: collectStage, package: packageZip, write: writeStage, verify: verifyStage });

/**
 * Throws when the target cannot take a backup now.
 *
 * @param {import('./types.js').BackupTarget} target - Target.
 * @returns {Promise<void>} Resolves when available.
 * @throws {BackupError} BACKUP_TARGET_UNAVAILABLE or BACKUP_PERMISSION_NEEDED.
 */
async function requireTarget(target) {
  const state = await target.available();
  if (state === 'missing') throw new BackupError('BACKUP_TARGET_UNAVAILABLE', { context: { target: target.id } });
  if (state === 'permission') throw new BackupError('BACKUP_PERMISSION_NEEDED', { context: { target: target.id } });
}

/**
 * Runs one backup.
 *
 * @param {import('./types.js').RunBackupOptions} options - Policy, sources, metadata, bus, record stage, prefix, clock, overrides.
 * @returns {Promise<import('./types.js').BackupResult>} The verified result.
 * @throws {BackupError} BACKUP_TARGET_UNAVAILABLE, BACKUP_PERMISSION_NEEDED, BACKUP_VERIFY_FAILED; other failures as EchidnaError (UNEXPECTED for unknown errors).
 * @example
 * await runAction('backup.run', function run(ctx) {
 *   return runBackup({ policy, sources, meta, bus, record, archivePrefix: 'ednahub', correlationId: ctx.correlationId });
 * });
 */
export async function runBackup(options) {
  const { policy, sources, meta, bus, record, archivePrefix, now = defaultNow, correlationId = null } = options;
  const stages = { ...DEFAULT_STAGES, ...(options.stages ?? {}) };
  const target = policy.target;
  const startedAt = now();
  const { archiveName, createdAtUtc } = stages.plan({ policy, now: startedAt, archivePrefix });
  const base = { policyId: policy.id, targetId: target.id, archiveName, correlationId };
  bus.emit('backup.started', base);
  try {
    await requireTarget(target);
    const files = await stages.collect({ sources });
    const packaged = await stages.package({ files, meta: { ...meta, policyId: policy.id, createdAtUtc } });
    await stages.write({ target, archiveName, packaged });
    const report = await stages.verify({ target, archiveName, packaged });
    const result = {
      ...base,
      archiveSha256: packaged.archiveSha256,
      files: files.length,
      verified: report.ok,
      problems: report.problems,
      startedAtUtc: toUtcIso(startedAt),
      finishedAtUtc: toUtcIso(now()),
    };
    await record(result);
    if (!report.ok) throw new BackupError('BACKUP_VERIFY_FAILED', { context: { archive: archiveName, problems: report.problems.length } });
    await applyRetention(target, { prefix: archivePrefix, keep: policy.retention.keep });
    bus.emit('backup.completed', {
      policyId: policy.id, targetId: target.id, archiveName, archiveSha256: result.archiveSha256, files: result.files, verified: true, correlationId,
    });
    return result;
  } catch (err) {
    const error = toEchidnaError(err);
    bus.emit('backup.failed', { ...base, code: error.code });
    throw error;
  }
}

/**
 * Default clock.
 *
 * @returns {Date} Now.
 */
function defaultNow() {
  return new Date();
}
