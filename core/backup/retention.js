// Retention (spec 6.4): post-ingest keeps the last 10; monthly keeps all.
import { isBackupArchiveName } from './archive-name.js';

/**
 * Removes the oldest archives past the rule.
 *
 * @param {import('./types.js').BackupTarget} target - Target.
 * @param {import('./types.js').RetentionRule} rule - Prefix and keep count.
 * @returns {Promise<string[]>} Removed names, oldest first.
 * @remarks Retention counts every archive with the prefix in the target folder. When
 * policies can share a folder, give each policy its own archive prefix, or one policy's
 * retention removes the other's archives.
 * @example
 * await applyRetention(target, { prefix: 'ednahub', keep: 10 });
 */
export async function applyRetention(target, rule) {
  if (rule.keep === null) return [];
  const archives = (await target.list()).filter(isBackupArchiveName.bind(null, rule.prefix));
  const excess = archives.slice(0, Math.max(0, archives.length - rule.keep));
  for (const name of excess) await target.remove(name);
  return excess;
}
