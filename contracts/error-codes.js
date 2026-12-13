// Kit error code catalog (spec 5.2). Each code and its user text is defined once.
// Placement rule (spec 5.1): a code raised by a kit module lives here; a code raised
// only by app modules lives in the app's src/contracts/error-codes.js and is added at
// startup with registerCatalog().

/** Error code format: UPPER_SNAKE. */
export const ERROR_CODE_RE = /^[A-Z][A-Z0-9_]*$/;

/**
 * Builds one frozen catalog entry.
 *
 * @param {string} area - Area: app, contract, records, backup.
 * @param {string} userMessage - Where / why / fix in plain words.
 * @param {string} label - Recovery button text.
 * @param {string} actionId - Recovery action the app runs on click.
 * @returns {import('./types.js').ErrorCodeEntry} The entry.
 */
function entry(area, userMessage, label, actionId) {
  return Object.freeze({ area, userMessage, recovery: Object.freeze({ label, actionId }) });
}

/**
 * Error codes raised by kit modules.
 *
 * @type {Readonly<Record<string, import('./types.js').ErrorCodeEntry>>}
 */
export const KIT_ERROR_CODES = Object.freeze({
  UNEXPECTED: entry('app',
    'Something went wrong inside the app. The last step did not finish. Reload the app and try again.',
    'Reload app', 'app.reload'),
  CONTRACT_UNKNOWN_NAME: entry('contract',
    'The app used an event or error name it does not know. This is a bug; nothing was saved. Reload the app and report it if it happens again.',
    'Reload app', 'app.reload'),
  CONTRACT_NAME_COLLISION: entry('contract',
    'Two parts of the app use the same event or error name. This is a bug in the app build, so it stopped. Report it.',
    'Reload app', 'app.reload'),
  CONTRACT_ROW_INVALID: entry('contract',
    'A row does not match its file format, so it was not written. Check the column named in the details, fix the source file, then try again.',
    'Show details', 'error.details'),
  RECORDS_CHAIN_BROKEN: entry('records',
    'A records file was changed outside the app (often by saving it in Excel). Adding data to that file is paused. Restore it from the last backup, or accept it as is with a note.',
    'Restore from backup', 'records.restore'),
  RECORDS_TRUNCATED: entry('records',
    'A records file is shorter than the app last saw, or it is missing. Rows may have been deleted. Restore it from the last backup.',
    'Restore from backup', 'records.restore'),
  RECORDS_SCHEMA_MISMATCH: entry('records',
    'A records file has different columns than the app expects. Nothing was written to it. Restore it from the last backup.',
    'Restore from backup', 'records.restore'),
  RECORDS_FILE_LOCKED: entry('records',
    'Another program (often Excel) has a records file open, so the app could not save. Nothing was lost. Close the file in that program, then press Retry.',
    'Retry', 'action.retry'),
  BACKUP_TARGET_UNAVAILABLE: entry('backup',
    'The backup folder cannot be found (the USB drive may be unplugged). Adding data still works. Plug the drive in or pick another folder, then run the backup.',
    'Run backup', 'backup.run'),
  BACKUP_PERMISSION_NEEDED: entry('backup',
    'The browser needs your permission to write to the backup folder. Press Run backup and allow access.',
    'Run backup', 'backup.run'),
  BACKUP_VERIFY_FAILED: entry('backup',
    'The new backup did not read back correctly, so it is marked as not verified. Your records are unchanged. Run the backup again; if it fails again, pick another folder.',
    'Run backup', 'backup.run'),
  RESTORE_ARCHIVE_INVALID: entry('backup',
    'The backup file could not be read or does not match its own file list, so nothing was unpacked. Pick another backup file.',
    'Pick backup', 'restore.pick_archive'),
  RESTORE_TARGET_NOT_EMPTY: entry('backup',
    'The folder picked for the restore is not empty, so nothing was unpacked. Create a new empty folder and pick it.',
    'Pick folder', 'restore.pick_folder'),
});
