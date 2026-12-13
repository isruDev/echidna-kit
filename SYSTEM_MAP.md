# SYSTEM_MAP: where every EchiDNA system lives

READ THIS FIRST, in any EchiDNA repo (eDNALite, eDNALabel, eDNAHub, echidna-kit), before
you write a type, style, module, error code, event, contract or helper.

Rules:

1. A thing exists in one place. Search this file, then `MAP.generated.md`, then the code.
2. When a second app needs an app-local system, it moves into this kit in the same
   change, and this file is updated.
3. App-only things (app-only error codes, events, components) stay in the app, in its own
   `src/contracts/` catalog. Never reuse a kit name for something else.
4. `MAP.generated.md` is the exact index (every export, typedef, event, error code, CSS
   token and CSS class with file:line). This file explains which one to use and why.
5. Import by package name: `echidna-kit/contracts`, `echidna-kit/core/<area>`,
   `echidna-kit/ui/<file>.js`, `echidna-kit/ui/styles/<file>.css`,
   `echidna-kit/config/<file>`, `echidna-kit/test-support/<file>.js`.

## Repos

All repos are siblings under the same dev root, so paths are relative to any repo.

| Repo | Sibling path | URL | Owns |
| --- | --- | --- | --- |
| echidna-kit | `../echidna-kit` | https://github.com/isruDev/echidna-kit | contracts, core runtime, UI styles and primitives, lint/test/PWA config, map, dup-check |
| eDNAHub | `../eDNAHub` | https://isru.dev/ednahub/v1/ | lab workspace folder, records journal, ingest, backups, logs UI |
| eDNALite | `../eDNABook` | https://isrudev.github.io/eDNALite/ (repo isruDev/eDNALite) | field sample logging PWA, field export v2 |
| eDNALabel | `../eDNALabel` | https://isru.dev/ednalabel/v1/ | QR/Data Matrix label design and print export |

## Look here before you build X

Contracts and data (`echidna-kit/contracts`)

| Before you build | Use this | Where |
| --- | --- | --- |
| An ID prefix, ID validity check, entity type | `classifyId`, `isPrefixedId`, `ID_PREFIXES`, `ENTITY_TYPES`, `STOP_ID`, `MAX_ID_LENGTH` | `contracts/ids.js` |
| A case-only duplicate ID check | `caseOnlyDuplicates` | `contracts/ids.js` |
| A UTC timestamp format, check or file stamp | `toUtcIso`, `isUtcIso`, `utcStamp`, `UTC_ISO` | `contracts/time.js` |
| "Which row is current" (newest action time, then higher row_id) | `pickCurrent` | `contracts/time.js` |
| A permanent CSV schema (column list, enums, required fields) | `RECORD_SCHEMAS` and one schema per file (`USED_IDS`, `SAMPLES_METADATA`, `ACTIVITY_LOG`, `STORAGE_LOG`, `REAGENTS_LOG`, `EQUIPMENT_LOG`, `LOCATIONS_GRID`, `INGEST_LOG`, `BACKUP_LOG`, `AUDIT_LOG`) | `contracts/records/` |
| A schema header or a column definition helper | `headerOf`, `recordSchema`, `column`, `enumColumn`, `utcColumn`, `idColumn`, `ROW_ID`, `SOURCE_FILE`, `ROW_HASH` | `contracts/records/columns.js` |
| Row validation | `validateRow` (throws `CONTRACT_ROW_INVALID`) | `contracts/records/validate-row.js` |
| eDNALite v2 field export columns, detection, action time, content hash | `FIELD_EXPORT_V2_COLUMNS`, `isFieldExportV2Header`, `deriveActionTime`, `fieldExportContentHash` | `contracts/field-export-v2.js` |
| Daily lab-event CSV (columns, steps, pipelines, validation) | `LAB_EVENT_COLUMNS`, `LAB_EVENTS`, `validateLabEventRow`, `isLabEventsHeader` | `contracts/lab-events.js` |
| Protocol QR JSON (350-char budget, encode, parse) | `encodeProtocolQr`, `parseProtocolQr`, `PROTOCOL_QR_MAX_CHARS` | `contracts/protocol-qr.js` |
| "What kind of file is this" (CSV header or SQLite tables) | `detectCsvKind`, `detectSqliteKind`, `FILE_KINDS` | `contracts/detect-kind.js` |
| Any contract typedef (IDs, columns, schemas, event payloads, QR) | typedefs | `contracts/types.js` |
| Small contract constants and helpers: `PREFIXED_ID` (ID regex), `LIST_SEPARATOR` and `pipeAligned` (pipe lists), `ERROR_CODE_RE` and `EVENT_NAME_RE` (name grammar), `MISC_PARAM_ENTRY_SEPARATOR`, `newestEditTime`, `parseCollectionDate`, `FIELD_EXPORT_V2_NAMES`, `FIELD_EXPORT_V2_ALWAYS`, `SAMPLE_ID_COLUMN`, `SQLITE_TABLE`, `LAB_EVENT_PIPELINES`, `LAB_EVENT_STEPS`, `REMAINDER_STATUSES`, `PROTOCOL_QR_VERSION` | the contract constants named | `contracts/ids.js`, `contracts/records/columns.js`, `contracts/field-export-v2.js`, `contracts/lab-events.js`, `contracts/protocol-qr.js` |
| Sample files to test against (real v2 exports, lab events, QR) | fixtures | `contracts/fixtures/` (`echidna-kit/contracts/fixtures/*`) |

Core runtime (`echidna-kit/core/<area>`)

| Before you build | Use this | Where |
| --- | --- | --- |
| CSV quoting, writing a CSV line or file | `quoteField`, `serializeLine`, `serializeCsv` (the one quoting rule, LF) | `core/csv` |
| CSV reading, quote-aware record splitting, UTF-8 bytes | `parseCsv`, `parseCsvObjects`, `splitRecords`, `recordBytes`, `utf8`, `decodeUtf8`, `concatBytes` | `core/csv` |
| SHA-256, content hash | `sha256Hex`, `contentHash` | `core/hash` |
| row_hash chain: build, verify, tail, breaks, compare with recorded tail | `buildChainedLines`, `verifyChain`, `chainTail`, `breakRanges`, `compareWithRecorded`, `headerHash`, `rowHashOf` | `core/hash` |
| Appending validated rows to a records file | `buildRecordAppend` | `core/hash` |
| Acknowledged chain breaks from the audit log (restore-aware) | `anchorsFromAuditRows` | `core/hash` |
| An error class, error code throw, error payload, safe context | `EchidnaError` and `WorkspaceError`, `RecordsError`, `IngestError`, `BackupError`, `ContractError`, `toEchidnaError`, `errorPayload`, `safeData` (limits `MAX_TEXT`, `MAX_ITEMS`) | `core/errors` |
| Wrapping a user action with error handling and a correlation id | `bindRunAction`, `newCorrelationId` | `core/errors` |
| Global error and unhandled-rejection handlers | `installGlobalHandlers` | `core/errors` |
| An event bus | `createBus`, `ANY_EVENT` | `core/events` |
| App-only events or error codes | `registerCatalog({events, codes})` (throws `CONTRACT_NAME_COLLISION`) | `core/catalog` |
| Check every recovery action has a handler | `recoveryActionIds`, `missingRecoveryHandlers` | `core/catalog` |
| Look up a code or event: user text and recovery for a code, payload type for an event | `codeEntry` (code -> user text, recovery), `eventEntry`, `hasEvent`, `codeNames`, `eventNames`, `resetCatalog` (tests only) | `core/catalog` |
| Logging (levels, sinks, correlation id) | `createLogger`, `logBusEvents`, sinks: `createConsoleSink`, `createMemoryRingSink`, `createWorkspaceCsvSink`, `createIndexedDbRingSink`, `flushOnHidden` | `core/logger` |
| Reading or filtering logs | `parseLogCsv`, `filterLog`, `monthlyLogName`, `serializeLogEntries`, `LOG_COLUMNS`, `LOG_LEVELS`, `levelRank`, `busEventLevel` | `core/logger` |
| Folder and file helpers on a directory handle (get, read, list, move, write) | `getDirectory`, `getFile`, `readBytes`, `readText`, `listFiles`, `moveFile`, `writeNewFile`, `ensureDirectories`, `isFolderEmpty`, `splitPath` | `core/fs` |
| Check a file exists in a folder | `fileExists` | `core/fs` |
| Appending to a file safely (swap file) and lock-error mapping | `appendBytes`, `replaceFileBytes`, `mapWriteError`, `LOCK_ERROR_NAMES` (lock becomes `RECORDS_FILE_LOCKED`) | `core/fs` |
| Cleaning leftover `.crswap` files | `sweepOrphanSwapFiles` (returns `{removed, failed}`), `removeOrphanSwapFiles`, `isSwapFileName` | `core/fs` |
| Folder permission state or request | `permissionState`, `requestReadWrite` | `core/fs` |
| An in-memory folder for tests (fault injection, epoch-ms `now`) | `createMemoryFolder` | `core/fs` |
| Backup (collect, zip, manifest, verify, target, retention, run) | `runBackup` (returns `retention: {removed, error}`), `folderSource`, `createFolderTarget`, `packageZip`, `verifyArchive`, `applyRetention`, `isIntervalDue`, `backupArchiveName` | `core/backup` |
| Restore from an archive into an empty folder | `restoreArchive` (cleans up on failure; refuses `:`/NUL paths and case or NFC duplicate paths) | `core/backup` |
| Reading a zip | `readArchive`, `MANIFEST_NAME`, `MANIFEST_FORMAT` | `core/backup` |
| Collect source files, stream an archive, recognize a backup archive name | `collectFiles`, `archiveStream`, `isBackupArchiveName` | `core/backup` |

Errors, events and codes (one catalog)

| Before you add | Check first | Where |
| --- | --- | --- |
| An error code | `KIT_ERROR_CODES` (every kit code has area, user text, recovery) | `contracts/error-codes.js` |
| An event name | `KIT_EVENTS` (name, area, payload typedef) | `contracts/events.js` |
| An app-only code or event | the app's `src/contracts/` catalog, registered with `registerCatalog` | app repo |

UI (`echidna-kit/ui/*`)

| Before you build | Use this | Where |
| --- | --- | --- |
| A toast | `showToast` | `ui/toast.js` |
| A banner, an error banner with a recovery button | `showBanner`, `clearBanner`, `errorBanner` | `ui/banner.js` |
| A modal dialog | `showDialog` | `ui/dialog.js` |
| A light/dark theme toggle | `bindThemeToggle` | `ui/theme-toggle.js` |
| A service-worker update banner and flow | `showUpdateBanner`, `UPDATE_BANNER_TEXT`, `watchForUpdate`, `requestActivation` | `ui/update-banner.js`, `ui/update-flow.js` |
| Service-worker registration (reload once on update) | `registerServiceWorker` | `ui/register-sw.js` |
| Colors, spacing, radii, fonts, control sizes | tokens, never raw values: `--bg-*`, `--text-*`, `--accent*`, `--on-accent`, `--ok`, `--ok-bg`, `--warn*`, `--err*`, `--bar-*` (`--bar-btn-hover`, `--bar-tint`), `--select-chevron`, `--font-ui`, `--font-mono`, `--fs-*`, `--s1`..`--s6`, `--r-1`..`--r-3` | `ui/styles/tokens.css` |
| Reset, base, `.sr-only`, `.icon` | base | `ui/styles/base.css` |
| Buttons (`.btn*`), fields, `.seg`, `.check`, `.hint`, `.readout` | controls | `ui/styles/controls.css` |
| Dialog chrome (`.dialog*`, `.note*`) | dialog | `ui/styles/dialog.css` |
| Toast, banner, update banner styles | feedback | `ui/styles/feedback.css` |

Tooling

| Before you build | Use this | Where |
| --- | --- | --- |
| ESLint config with JSDoc rules | `createEslintConfig`, `DEFAULT_IGNORES` | `config/eslint.config.js` |
| Docstring check script | `config/check_docstrings.py`, launched by `scripts/run-python.mjs` (works with `python3`, `python`, `py`) | `config/`, `scripts/` |
| Vitest node and browser projects | `nodeProject`, `browserProject`, `ALWAYS_EXCLUDED` | `config/vitest.presets.js` |
| PWA and deploy config (per-major base path, scope, cache and DB names, stale cache filter) | `resolveBuildConfig`, `majorFromBase`, `staleCacheNames` | `config/vite-pwa.js` |
| Test helpers (read error codes without inline arrows, settle timers) | `codeOf`, `rejectionCode`, `rejectionName`, `settle` | `test-support/codes.js`, `test-support/timing.js` |
| Duplicate guard in an app's lint | `echidna-dup-check [--app-root <dir>]` | `scripts/dup-check.mjs` (bin) |
| Regenerate the export index | `npm run map` (CI fails on a stale `MAP.generated.md`) | `scripts/map.mjs` |

## App-local systems not in the kit yet

Do not rebuild these blindly. Move each to the kit when a second app needs it.

| App | Path | What |
| --- | --- | --- |
| eDNALite | `js/backup.js` | IndexedDB backup |
| eDNALite | `js/export.js`, `js/export-terms.js` | field export (CSV, SQLite) |
| eDNALite | `js/scanner.js` | camera QR scanner |
| eDNALite | `js/update-banner.js`, `js/sw-update.js` | its own SW update banner (kit has `ui/update-banner.js`; adopt in eDNALite v3) |
| eDNALabel | `src/ids` | ID pattern and batch IDs |
| eDNALabel | `src/code` | QR / Data Matrix encoding |
| eDNALabel | `src/encode` | PDF, PNG, TIFF, BMP, ZIP writers |
| eDNALabel | `src/export` | export dialog flow |
| eDNAHub | `src/` (when it exists) | workspace folder layout, records journal, ingest, logs UI |

## Pending adoption

Temporary duplicates allowed by spec 2.5. dup-check reports these as pending, not failures.

| App | Path | Kit file | Removed in |
| --- | --- | --- | --- |
| ednalite | js/export-terms.js | contracts/field-export-v2.js | eDNALite v3 |
| ednalite | css/style.css | ui/styles/tokens.css | eDNALite v3 |
| ednalabel | src/ui/styles/tokens.css | ui/styles/tokens.css | eDNALabel v2 |
| ednalabel | src/ui/styles/base.css | ui/styles/base.css | eDNALabel v2 |
| ednalabel | src/ui/styles/controls.css | ui/styles/controls.css | eDNALabel v2 |
| ednalabel | src/ui/styles/dialog.css | ui/styles/dialog.css | eDNALabel v2 |
| ednalabel | src/ui/styles/layout.css | ui/styles/feedback.css | eDNALabel v2 |
| ednalabel | eslint.config.js | config/eslint.config.js | eDNALabel v2 |
| ednalabel | scripts/check_docstrings.py | config/check_docstrings.py | eDNALabel v2 |
| ednalabel | scripts/site/* | config/vite-pwa.js | eDNALabel v2 |
| ednalabel | src/encode/zip.js | core/backup/package-zip.js | eDNALabel v2 |
| ednalabel | src/ui/toast.js | ui/toast.js | eDNALabel v2 |
| ednalabel | src/ui/theme-tabs.js | ui/theme-toggle.js | eDNALabel v2 |
| ednalabel | src/pwa/update-banner.js | ui/update-banner.js | eDNALabel v2 |
| ednalabel | src/pwa/update-flow.js | ui/update-flow.js | eDNALabel v2 |
| ednalabel | src/pwa/cache-names.js | config/vite-pwa.js | eDNALabel v2 |
