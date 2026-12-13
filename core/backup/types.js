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

export {};
