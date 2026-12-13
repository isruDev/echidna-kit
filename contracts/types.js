// Every contract typedef (spec section 4 and the catalogs of section 5).
// Sections are appended by area; nothing here has runtime code.

// ---------- IDs (contracts/ids.js) ----------

/**
 * Entity type of an ID (spec 4.1).
 *
 * @typedef {'raw_sample'|'processed_sample'|'location'|'reagent'|'equipment'|'personnel'|'protocol'|'control_stop'} EntityType
 */

/**
 * Result of classifyId.
 *
 * @typedef {object} IdClass
 * @property {EntityType} entityType - Entity type of the prefix; raw_sample when there is no known prefix.
 * @property {boolean} explicit - True when the ID starts with a known prefix or is STOP.
 * @property {boolean} valid - Prefixed IDs: matches the grammar. Other IDs: not empty.
 * @property {string|null} prefix - The matched prefix ('SMP-', 'STOP'), or null.
 */

// ---------- Catalogs (contracts/error-codes.js, contracts/events.js) ----------

/**
 * The one recovery button of an error.
 *
 * @typedef {object} Recovery
 * @property {string} label - Button text, e.g. 'Retry'.
 * @property {string} actionId - Action the app runs on click, e.g. 'action.retry'.
 */

/**
 * One error code's catalog entry.
 *
 * @typedef {object} ErrorCodeEntry
 * @property {string} area - Area: app, contract, records, backup, workspace, ingest.
 * @property {string} userMessage - Where / why / fix in plain words.
 * @property {Recovery} recovery - The recovery action.
 */

/**
 * One event's catalog entry.
 *
 * @typedef {object} EventEntry
 * @property {string} area - Equals the part of the name before the dot.
 * @property {string} payload - Name of the payload typedef in contracts/types.js (or the app's types).
 * @property {string} description - When the event is raised.
 */

/**
 * Events and codes to register (kit catalogs, or an app's src/contracts catalogs).
 *
 * @typedef {object} Catalog
 * @property {Record<string, EventEntry>} [events] - Events by name.
 * @property {Record<string, ErrorCodeEntry>} [codes] - Error codes by code.
 */

/**
 * A value allowed in error context, event payload data and log data: never row contents.
 *
 * @typedef {string|number|boolean|null|Array<string|number>} SafeValue
 */

// ---------- Kit event payloads (contracts/events.js) ----------

/**
 * Payload of error.raised.
 *
 * @typedef {object} ErrorRaisedPayload
 * @property {string} code - Error code.
 * @property {string} area - Error area.
 * @property {string} message - Developer message (logs only).
 * @property {string} userMessage - Where / why / fix in plain words (the banner text).
 * @property {Recovery} recovery - The one recovery button.
 * @property {Record<string, SafeValue>} context - Safe data: IDs, counts, file names.
 * @property {'action'|'global'|'bus'} source - Which of the three catch points raised it.
 * @property {string|null} actionId - runAction's action id, else null.
 * @property {string|null} event - The event whose handler failed (source 'bus'), else null.
 * @property {string|null} correlationId - The action run's correlation id, else null.
 */

/**
 * Payload of backup.due.
 *
 * @typedef {object} BackupDuePayload
 * @property {string} policyId - Policy that is due.
 * @property {string} targetId - Its target.
 * @property {string|null} lastBackupUtc - Last successful backup of the policy, or null.
 * @property {string|null} correlationId - Correlation id, or null.
 */

/**
 * Payload of backup.started.
 *
 * @typedef {object} BackupStartedPayload
 * @property {string} policyId - Policy being run.
 * @property {string} targetId - Target written to.
 * @property {string} archiveName - Archive file name.
 * @property {string|null} correlationId - Correlation id, or null.
 */

/**
 * Payload of backup.completed.
 *
 * @typedef {object} BackupCompletedPayload
 * @property {string} policyId - Policy run.
 * @property {string} targetId - Target written to.
 * @property {string} archiveName - Archive file name.
 * @property {string} archiveSha256 - SHA-256 of the archive bytes.
 * @property {number} files - Files in the archive (manifest excluded).
 * @property {boolean} verified - True: read back and every hash matched.
 * @property {string|null} correlationId - Correlation id, or null.
 */

/**
 * Payload of backup.failed.
 *
 * @typedef {object} BackupFailedPayload
 * @property {string} policyId - Policy run.
 * @property {string} targetId - Target.
 * @property {string} archiveName - Planned archive name.
 * @property {string} code - Error code that stopped it.
 * @property {string|null} correlationId - Correlation id, or null.
 */

/**
 * Payload of restore.completed.
 *
 * @typedef {object} RestoreCompletedPayload
 * @property {string} archiveName - Archive restored, or '' when unknown.
 * @property {number} files - Files unpacked.
 * @property {string|null} workspaceId - workspace_id from the manifest, or null.
 * @property {string|null} correlationId - Correlation id, or null.
 */

/**
 * Payload of records.audit_passed.
 *
 * @typedef {object} RecordsAuditPassedPayload
 * @property {number} files - Records files verified.
 * @property {number} rows - Data rows verified.
 * @property {string|null} correlationId - Correlation id, or null.
 */

/**
 * Payload of records.audit_failed.
 *
 * @typedef {object} RecordsAuditFailedPayload
 * @property {string} file - Records file name.
 * @property {'chain_break'|'truncated'|'header_changed'} kind - What failed.
 * @property {number|null} row - First bad data row (1-based), or null.
 * @property {string|null} correlationId - Correlation id, or null.
 */

// ---------- Field export v2 (contracts/field-export-v2.js) ----------

/**
 * One eDNALite v2 export column.
 *
 * @typedef {object} FieldExportColumn
 * @property {string} name - CSV header and SQLite column name.
 * @property {boolean} always - True when every export has it.
 */

/**
 * The action time of an ingested v2 row and how it was found.
 *
 * @typedef {object} ActionTime
 * @property {string} actionAtUtc - UTC ISO action time.
 * @property {'edit_log'|'collection_date'|'ingested_at'} source - Rule that applied (spec 4.4).
 * @property {string|null} anomaly - 'no reliable action time' when rule 3 applied, else null.
 */

// ---------- Records (contracts/records) ----------

/**
 * Value type of a column.
 *
 * @typedef {'text'|'int'|'decimal'|'utc'|'date'|'enum'|'id'|'id_list'|'num_list'|'sha256'} ColumnType
 */

/**
 * One contract column (spec 4.3).
 *
 * @typedef {object} ColumnSpec
 * @property {string} name - Column name.
 * @property {ColumnType} type - Value type.
 * @property {boolean} required - True: the cell must not be blank.
 * @property {string} format - enum: allowed values joined by '|'; other types: a short format note ('' for free text).
 */

/**
 * Cross-column rule of a schema.
 *
 * @callback RowCheck
 * @param {Record<string, string>} row - Row by column name.
 * @returns {string|null} Reason when the row breaks the rule, else null.
 */

/**
 * Schema of one permanent records CSV (spec 4.4).
 *
 * @typedef {object} RecordSchema
 * @property {string} file - File name in /records/.
 * @property {string} actionTimeColumn - The one action-time column.
 * @property {ReadonlyArray<ColumnSpec>} columns - Every column in order: row_id first, source_file and row_hash last.
 * @property {ReadonlyArray<RowCheck>} checks - Cross-column rules.
 */

// ---------- Protocol QR (contracts/protocol-qr.js) ----------

/**
 * Offshoot prompt of a protocol.
 *
 * @typedef {object} ProtocolQrOffshoot
 * @property {number} n - Offshoots per sample (integer >= 1).
 * @property {string} p - ID prefix of the offshoots, e.g. 'EXT-'.
 * @property {string} l - Short label shown on the prompt.
 */

/**
 * Protocol QR JSON payload (spec 4.7).
 *
 * @typedef {object} ProtocolQr
 * @property {'SOP'} t - Payload type.
 * @property {number} v - Contract version (integer >= 1).
 * @property {string} id - SOP- ID.
 * @property {string} n - Short protocol name.
 * @property {string[]} rgt - Reagent prompt hints.
 * @property {string[]} eqp - Equipment prompt hints.
 * @property {ProtocolQrOffshoot} [off] - Offshoot prompt, absent when none.
 * @property {0|1} rem - 1: ask the original sample's fate.
 */

export {};
