// Typedefs of core/backup (spec 6.4).

/**
 * One file a source offers.
 *
 * @typedef {object} SourceFile
 * @property {string} path - Workspace-relative path; becomes the zip entry name.
 * @property {boolean} records - True for a hash-chained records CSV (manifest gets rows and last_row_hash).
 * @property {() => Promise<Uint8Array>} read - Reads the bytes (called once).
 */

/**
 * BackupSource (spec 6.4).
 *
 * @typedef {object} BackupSource
 * @property {string} id - Source id (records, config, processed, logs).
 * @property {() => Promise<SourceFile[]>} list - Files of the source.
 */

/**
 * A file read for packaging.
 *
 * @typedef {object} CollectedFile
 * @property {string} path - Workspace-relative path.
 * @property {Uint8Array} bytes - Bytes read once; hashed and zipped from this same array.
 * @property {boolean} records - Records CSV flag.
 */

/**
 * Backup metadata written into the manifest.
 *
 * @typedef {object} BackupMeta
 * @property {string} workspaceId - workspace_id.
 * @property {string} app - App name.
 * @property {string} appVersion - App version.
 * @property {string} policyId - Policy that ran.
 * @property {string} createdAtUtc - UTC ISO creation time.
 */

/**
 * One manifest file entry.
 *
 * @typedef {object} ManifestFile
 * @property {string} path - Zip entry name.
 * @property {number} size - Bytes.
 * @property {string} sha256 - SHA-256 of the bytes.
 * @property {number} [rows] - Records files: data rows.
 * @property {string|null} [last_row_hash] - Records files: last row_hash.
 */

/**
 * manifest.json content.
 *
 * @typedef {object} BackupManifest
 * @property {string} format - 'echidna-backup/1'.
 * @property {string} created_at_utc - Creation time.
 * @property {string} workspace_id - Workspace id.
 * @property {string} app - App name.
 * @property {string} app_version - App version.
 * @property {string} policy - Policy id.
 * @property {ManifestFile[]} files - Every file except the manifest.
 */

/**
 * A packaged archive held in memory.
 *
 * @typedef {object} PackagedArchive
 * @property {Uint8Array[]} chunks - Zip bytes in order.
 * @property {number} size - Total bytes.
 * @property {string} archiveSha256 - SHA-256 of all chunks.
 * @property {BackupManifest} manifest - The manifest written last into the zip.
 */

/**
 * Input of packageZip.
 *
 * @typedef {object} PackageInput
 * @property {CollectedFile[]} files - Files in archive order.
 * @property {BackupMeta} meta - Manifest metadata.
 */

/**
 * Options of folderSource.
 *
 * @typedef {object} FolderSourceOptions
 * @property {string} id - Source id.
 * @property {FileSystemDirectoryHandle} root - Workspace root.
 * @property {string} dir - Folder path under root; a missing folder yields no files.
 * @property {boolean} [records] - Mark every file as a records CSV.
 * @property {boolean} [recursive] - Include subfolders; default false.
 */

/**
 * One zip entry read back.
 *
 * @typedef {object} ArchiveEntry
 * @property {string} path - Entry name.
 * @property {Uint8Array} bytes - Uncompressed bytes.
 */

/**
 * One verify problem.
 *
 * @typedef {object} VerifyProblem
 * @property {string} path - Entry path ('' when the archive is unreadable).
 * @property {'unreadable'|'no_manifest'|'bad_manifest'|'missing'|'size'|'sha256'|'extra'} reason - What failed (bad_manifest: unparseable, or a files entry without string path, number size, string sha256).
 */

/**
 * Result of verifyArchive.
 *
 * @typedef {object} VerifyReport
 * @property {boolean} ok - True when every manifest file is present with its size and hash, and nothing extra.
 * @property {VerifyProblem[]} problems - Problems sorted by path.
 * @property {BackupManifest|null} manifest - The archive's manifest, or null.
 * @property {ArchiveEntry[]} entries - Entries read, in zip order (empty when unreadable); restore reuses them.
 */

/**
 * Outcome of retention on the returned backup result.
 *
 * @typedef {object} RetentionOutcome
 * @property {string[]} removed - Archives removed, oldest first; [] when retention failed (some may be gone).
 * @property {string|null} error - Error code or DOMException name when retention failed, else null.
 */

/**
 * Target availability.
 *
 * @typedef {'ok'|'missing'|'permission'} TargetState
 */

/**
 * BackupTarget (spec 6.4; remove added for retention).
 *
 * @typedef {object} BackupTarget
 * @property {string} id - Target id.
 * @property {() => Promise<TargetState>} available - ok, missing (no folder or removed), permission (needs a re-grant gesture).
 * @property {(name: string, stream: ReadableStream<Uint8Array>) => Promise<void>} write - Writes a new archive; refuses an existing name; no partial file on failure.
 * @property {(name: string) => Promise<Blob>} read - Reads an archive.
 * @property {() => Promise<string[]>} list - .zip names, sorted.
 * @property {(name: string) => Promise<void>} remove - Deletes an archive.
 */

/**
 * Options of createFolderTarget.
 *
 * @typedef {object} FolderTargetOptions
 * @property {string} id - Target id.
 * @property {FileSystemDirectoryHandle|null} dir - Folder, or null when none is chosen yet.
 */

/**
 * Retention rule.
 *
 * @typedef {object} RetentionRule
 * @property {string} prefix - Archive name prefix.
 * @property {number|null} keep - Archives kept; null keeps all.
 */

/**
 * BackupPolicy (spec 6.4).
 *
 * @typedef {object} BackupPolicy
 * @property {string} id - Policy id ('post-ingest', 'monthly').
 * @property {BackupTarget} target - Where archives go.
 * @property {{ keep: number|null }} retention - Archives kept (null: all).
 * @property {(state: unknown, now: Date) => boolean} [isDue] - App-side due check (see isIntervalDue); runBackup does not call it.
 */

/**
 * Result handed to the record stage and returned by runBackup.
 *
 * @typedef {object} BackupResult
 * @property {string} policyId - Policy.
 * @property {string} targetId - Target.
 * @property {string} archiveName - Archive name.
 * @property {string} archiveSha256 - Archive hash.
 * @property {number} files - Files in the archive (manifest excluded).
 * @property {boolean} verified - Verify passed.
 * @property {VerifyProblem[]} problems - Verify problems.
 * @property {string} startedAtUtc - Start time.
 * @property {string} finishedAtUtc - End of verify.
 * @property {string|null} correlationId - Correlation id.
 * @property {RetentionOutcome} [retention] - Set on the result runBackup returns; absent in the record stage (retention runs after it).
 */

/**
 * Replaceable stages (spec 6.4); any subset may be overridden.
 *
 * @typedef {object} BackupStages
 * @property {(input: { policy: BackupPolicy, now: Date, archivePrefix: string }) => { archiveName: string, createdAtUtc: string }} [plan] - Names the archive.
 * @property {(input: { sources: BackupSource[] }) => Promise<CollectedFile[]>} [collect] - Reads the files.
 * @property {(input: PackageInput) => Promise<PackagedArchive>} [package] - Builds the zip.
 * @property {(input: { target: BackupTarget, archiveName: string, packaged: PackagedArchive }) => Promise<void>} [write] - Writes the zip.
 * @property {(input: { target: BackupTarget, archiveName: string, packaged: PackagedArchive }) => Promise<VerifyReport>} [verify] - Reads back and checks.
 */

/**
 * Options of runBackup.
 *
 * @typedef {object} RunBackupOptions
 * @property {BackupPolicy} policy - Policy to run.
 * @property {BackupSource[]} sources - Sources in archive order.
 * @property {{ workspaceId: string, app: string, appVersion: string }} meta - Manifest metadata.
 * @property {import('../events/types.js').Bus} bus - Event bus.
 * @property {(result: BackupResult) => Promise<void>|void} record - Record stage (backup_log row, app_state.json).
 * @property {string} archivePrefix - Archive name prefix.
 * @property {() => Date} [now] - Clock.
 * @property {string|null} [correlationId] - Correlation id of the run.
 * @property {BackupStages} [stages] - Stage overrides.
 * @property {import('../logger/types.js').Logger} [logger] - Gets a warn entry when retention fails; none logged without it.
 */

/**
 * Options of restoreArchive.
 *
 * @typedef {object} RestoreOptions
 * @property {Uint8Array} bytes - Archive bytes.
 * @property {FileSystemDirectoryHandle} dest - New empty folder.
 * @property {import('../events/types.js').Bus} bus - Event bus.
 * @property {string} [archiveName] - Archive name for the event; default ''.
 * @property {string|null} [correlationId] - Correlation id.
 */

/**
 * Result of restoreArchive.
 *
 * @typedef {object} RestoreResult
 * @property {number} files - Files unpacked.
 * @property {BackupManifest} manifest - The archive manifest (Plan B compares its records tails with the audit).
 */

export {};
