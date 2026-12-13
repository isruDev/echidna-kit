// Kit event catalog (spec 5.1). Every event is named area.action and has a payload
// typedef in contracts/types.js. Placement rule: an event raised by a kit module
// lives here; an event raised only by app modules lives in the app's
// src/contracts/events.js and is added with registerCatalog().

/** Event name format: area.action, lowercase with underscores. */
export const EVENT_NAME_RE = /^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/;

/**
 * Builds one frozen catalog entry.
 *
 * @param {string} area - Name prefix.
 * @param {string} payload - Payload typedef name in contracts/types.js.
 * @param {string} description - When it is raised.
 * @returns {import('./types.js').EventEntry} The entry.
 */
function event(area, payload, description) {
  return Object.freeze({ area, payload, description });
}

/**
 * Events in the kit catalog.
 *
 * @type {Readonly<Record<string, import('./types.js').EventEntry>>}
 */
export const KIT_EVENTS = Object.freeze({
  'error.raised': event('error', 'ErrorRaisedPayload', 'An error reached runAction, a global handler or bus handler isolation.'),
  'backup.due': event('backup', 'BackupDuePayload', 'A backup policy is due and has not run yet.'),
  'backup.started': event('backup', 'BackupStartedPayload', 'runBackup started.'),
  'backup.completed': event('backup', 'BackupCompletedPayload', 'A backup was written, read back, verified and recorded.'),
  'backup.failed': event('backup', 'BackupFailedPayload', 'A backup stopped with an error.'),
  'restore.completed': event('restore', 'RestoreCompletedPayload', 'A backup was unpacked into an empty folder and matched its manifest.'),
  'records.audit_passed': event('records', 'RecordsAuditPassedPayload', 'Every records chain verified at startup.'),
  'records.audit_failed': event('records', 'RecordsAuditFailedPayload', 'A records file failed the audit.'),
});
