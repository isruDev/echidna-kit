import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

/**
 * Public names each entry point must export (the interfaces apps consume).
 *
 * @type {Record<string, string[]>}
 */
const EXPECTED = {
  'echidna-kit/contracts': [
    'classifyId', 'isPrefixedId', 'caseOnlyDuplicates', 'ENTITY_TYPES', 'ID_PREFIXES', 'STOP_ID', 'MAX_ID_LENGTH',
    'toUtcIso', 'isUtcIso', 'utcStamp', 'pickCurrent',
    'RECORD_SCHEMAS', 'USED_IDS', 'SAMPLES_METADATA', 'ACTIVITY_LOG', 'STORAGE_LOG', 'REAGENTS_LOG', 'EQUIPMENT_LOG',
    'LOCATIONS_GRID', 'INGEST_LOG', 'BACKUP_LOG', 'AUDIT_LOG', 'headerOf', 'validateRow',
    'FIELD_EXPORT_V2_COLUMNS', 'FIELD_EXPORT_V2_NAMES', 'FIELD_EXPORT_V2_ALWAYS', 'SAMPLE_ID_COLUMN', 'SQLITE_TABLE',
    'isFieldExportV2Header', 'deriveActionTime', 'fieldExportContentHash',
    'detectCsvKind', 'detectSqliteKind', 'FILE_KINDS',
    'KIT_EVENTS', 'KIT_ERROR_CODES', 'EVENT_NAME_RE', 'ERROR_CODE_RE',
    'LAB_EVENT_COLUMNS', 'validateLabEventRow', 'encodeProtocolQr', 'parseProtocolQr', 'PROTOCOL_QR_MAX_CHARS',
  ],
  'echidna-kit/core/catalog': ['registerCatalog', 'recoveryActionIds', 'missingRecoveryHandlers', 'resetCatalog'],
  'echidna-kit/core/events': ['createBus', 'ANY_EVENT'],
  'echidna-kit/core/errors': [
    'EchidnaError', 'WorkspaceError', 'RecordsError', 'IngestError', 'BackupError', 'ContractError',
    'toEchidnaError', 'safeData', 'errorPayload', 'bindRunAction', 'installGlobalHandlers', 'newCorrelationId',
  ],
  'echidna-kit/core/csv': [
    'serializeLine', 'serializeCsv', 'quoteField', 'parseCsv', 'parseCsvObjects', 'splitRecords', 'recordBytes',
    'utf8', 'decodeUtf8', 'concatBytes',
  ],
  'echidna-kit/core/hash': [
    'sha256Hex', 'contentHash', 'buildRecordAppend', 'verifyChain', 'chainTail', 'breakRanges', 'compareWithRecorded',
    'anchorsFromAuditRows', 'buildChainedLines', 'headerHash', 'rowHashOf',
  ],
  'echidna-kit/core/fs': [
    'getDirectory', 'getFile', 'fileExists', 'readBytes', 'readText', 'listFiles', 'isFolderEmpty', 'ensureDirectories',
    'writeNewFile', 'moveFile', 'appendBytes', 'replaceFileBytes', 'mapWriteError', 'LOCK_ERROR_NAMES',
    'removeOrphanSwapFiles', 'sweepOrphanSwapFiles', 'isSwapFileName',
    'permissionState', 'requestReadWrite', 'createMemoryFolder', 'splitPath',
  ],
  'echidna-kit/core/logger': [
    'createLogger', 'logBusEvents', 'createMemoryRingSink', 'createConsoleSink', 'createWorkspaceCsvSink',
    'flushOnHidden', 'createIndexedDbRingSink', 'parseLogCsv', 'filterLog', 'monthlyLogName', 'serializeLogEntries',
  ],
  'echidna-kit/core/backup': [
    'runBackup', 'restoreArchive', 'folderSource', 'createFolderTarget', 'isIntervalDue', 'backupArchiveName',
    'verifyArchive', 'applyRetention', 'collectFiles', 'packageZip', 'archiveStream', 'readArchive', 'MANIFEST_NAME',
  ],
  'echidna-kit/ui/index.js': [
    'showToast', 'showBanner', 'clearBanner', 'errorBanner', 'showDialog', 'bindThemeToggle', 'showUpdateBanner',
    'watchForUpdate', 'requestActivation', 'registerServiceWorker',
  ],
  'echidna-kit/config/eslint.config.js': ['createEslintConfig', 'DEFAULT_IGNORES'],
  'echidna-kit/config/vitest.presets.js': ['nodeProject', 'browserProject'],
  'echidna-kit/config/vite-pwa.js': ['resolveBuildConfig', 'majorFromBase', 'staleCacheNames'],
  'echidna-kit/test-support/codes.js': ['codeOf', 'rejectionCode', 'rejectionName'],
  'echidna-kit/test-support/timing.js': ['settle'],
};

/**
 * Tokens apps rely on, by theme coverage.
 *
 * @type {string[]}
 */
const TOKENS = ['--ok', '--ok-bg', '--font-mono', '--on-accent', '--bar-btn-hover', '--bar-tint', '--select-chevron'];

/**
 * Lists the expected names a module does not export.
 *
 * @param {Record<string, unknown>} mod - Imported module namespace.
 * @param {string[]} names - Expected export names.
 * @returns {string[]} Names missing from the module.
 */
function missingNames(mod, names) {
  const missing = [];
  for (const name of names) if (!(name in mod)) missing.push(name);
  return missing;
}

describe('package exports map', () => {
  it('resolves every public entry by package name and exports every consumed name', async () => {
    for (const [entry, names] of Object.entries(EXPECTED)) {
      const mod = await import(entry);
      expect(missingNames(mod, names), entry).toEqual([]);
    }
  });

  it('classifies an ID through the contracts entry', async () => {
    const contracts = await import('echidna-kit/contracts');
    expect(contracts.classifyId('SMP-26-0041').entityType).toBe('raw_sample');
  });

  it('exposes files apps read directly', () => {
    expect(readFileSync(require.resolve('echidna-kit/SYSTEM_MAP.md'), 'utf8')).toContain('## Pending adoption');
    expect(readFileSync(require.resolve('echidna-kit/MAP.generated.md'), 'utf8')).toContain('## Exports');
    expect(require.resolve('echidna-kit/contracts/fixtures/field-export-v2/aquatic.csv')).toMatch(/aquatic\.csv$/);
    expect(require.resolve('echidna-kit/ui/styles/tokens.css')).toMatch(/tokens\.css$/);
  });

  it('ships the tokens apps rely on', () => {
    const tokens = readFileSync(require.resolve('echidna-kit/ui/styles/tokens.css'), 'utf8');
    for (const name of TOKENS) expect(tokens, name).toContain(`${name}:`);
  });
});
