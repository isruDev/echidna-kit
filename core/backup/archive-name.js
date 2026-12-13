// Backup archive names and the interval due check (spec 6.4 policies).
import { utcStamp } from '../../contracts/time.js';

/** One day in milliseconds. */
const DAY_MS = 86400000;

/**
 * Names an archive.
 *
 * @param {string} prefix - App prefix, e.g. 'ednahub'.
 * @param {Date} date - Creation time.
 * @returns {string} '<prefix>_<YYYYMMDDTHHMMSSZ>.zip'; names sort by time.
 * @example
 * backupArchiveName('ednahub', new Date()); // 'ednahub_20261210T150512Z.zip'
 */
export function backupArchiveName(prefix, date) {
  return `${prefix}_${utcStamp(date)}.zip`;
}

/**
 * Tells whether a file name is an archive of this prefix.
 *
 * @param {string} prefix - App prefix.
 * @param {string} name - File name.
 * @returns {boolean} True for '<prefix>_<stamp>.zip'.
 * @example
 * isBackupArchiveName('ednahub', 'ednahub_20261210T150512Z.zip'); // true
 */
export function isBackupArchiveName(prefix, name) {
  return name.startsWith(`${prefix}_`) && /^\d{8}T\d{6}Z\.zip$/.test(name.slice(prefix.length + 1));
}

/**
 * Tells whether an interval policy is due.
 *
 * @param {string|null} lastUtc - Last successful backup (UTC ISO), or null.
 * @param {Date} now - Now.
 * @param {number} days - Interval in days (monthly: 30, configurable).
 * @returns {boolean} True when never run or at least `days` days ago.
 * @example
 * isIntervalDue(state.lastBackup.monthly ?? null, new Date(), settings.monthlyDays);
 */
export function isIntervalDue(lastUtc, now, days) {
  if (lastUtc === null) return true;
  return now.getTime() - Date.parse(lastUtc) >= days * DAY_MS;
}
