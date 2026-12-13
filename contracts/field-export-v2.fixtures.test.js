import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import initSqlJs from 'sql.js';
import {
  FIELD_EXPORT_V2_COLUMNS, isFieldExportV2Header, deriveActionTime, fieldExportContentHash, SQLITE_TABLE,
} from './field-export-v2.js';
import { caseOnlyDuplicates, classifyId } from './ids.js';
import { parseCsvObjects, decodeUtf8, splitRecords } from '../core/csv/index.js';
import { sha256Hex } from '../core/hash/index.js';

const require = createRequire(import.meta.url);

/**
 * Reads a fixture's bytes.
 *
 * @param {string} name - File name in contracts/fixtures/field-export-v2/.
 * @returns {Uint8Array} Bytes.
 */
function fixture(name) {
  return new Uint8Array(readFileSync(new URL(`./fixtures/field-export-v2/${name}`, import.meta.url)));
}

/**
 * Tells sql.js where its wasm file is.
 *
 * @param {string} file - File sql.js asks for.
 * @returns {string} Absolute path inside the sql.js package.
 */
function locateSqlFile(file) {
  return require.resolve(`sql.js/dist/${file}`);
}

/**
 * Reads the samples table of a v2 SQLite export.
 *
 * @param {Uint8Array} bytes - Database file.
 * @returns {Promise<{ columns: string[], rows: Array<Record<string, string>> }>} Columns and rows.
 */
async function readSqlite(bytes) {
  const SQL = await initSqlJs({ locateFile: locateSqlFile });
  const db = new SQL.Database(bytes);
  try {
    const [result] = db.exec(`SELECT * FROM ${SQLITE_TABLE}`);
    const rows = [];
    for (const values of result.values) {
      const row = {};
      for (let c = 0; c < result.columns.length; c += 1) row[result.columns[c]] = values[c] === null ? '' : String(values[c]);
      rows.push(row);
    }
    return { columns: result.columns, rows };
  } finally {
    db.close();
  }
}

/**
 * Finds a row by samp_name.
 *
 * @param {Array<Record<string, string>>} rows - Rows.
 * @param {string} id - samp_name.
 * @returns {Record<string, string>} The row.
 * @throws {Error} When absent.
 */
function rowOf(rows, id) {
  for (const row of rows) if (row.samp_name === id) return row;
  throw new Error(`fixture lacks ${id}`);
}

const INGESTED = '2026-12-10T12:00:00Z';
let csv;
let sqlite;

beforeAll(async () => {
  csv = parseCsvObjects(decodeUtf8(fixture('aquatic.csv')));
  sqlite = await readSqlite(fixture('aquatic.db'));
});

describe('field-export-v2 fixtures (eDNALite v2.0.0 output)', () => {
  it('match SOURCE.json byte for byte', async () => {
    const source = JSON.parse(decodeUtf8(fixture('SOURCE.json')));
    expect(source.ednaliteRef).toBe('v2.0.0');
    for (const [name, hash] of Object.entries(source.sha256)) {
      expect(await sha256Hex(fixture(name))).toBe(hash);
    }
  });

  it('keep the kit copy of EXPORT_COLUMNS honest', () => {
    expect(JSON.parse(decodeUtf8(fixture('export-columns.json')))).toEqual(FIELD_EXPORT_V2_COLUMNS);
  });

  it('are detected as field-export-v2 in both formats with the same columns', async () => {
    expect(isFieldExportV2Header(csv.header)).toBe(true);
    expect(sqlite.columns).toEqual(csv.header);
    const organismal = parseCsvObjects(decodeUtf8(fixture('organismal.csv')));
    expect(isFieldExportV2Header(organismal.header)).toBe(true);
    expect((await readSqlite(fixture('organismal.db'))).columns).toEqual(organismal.header);
  });

  it('use CRLF line ends (Papa.unparse default)', () => {
    expect(splitRecords(fixture('aquatic.csv'))[0].lineEnd).toBe('crlf');
  });

  it('hash every CSV row the same as its SQLite row (re-export appends nothing)', async () => {
    expect(sqlite.rows).toHaveLength(csv.rows.length);
    for (let i = 0; i < csv.rows.length; i += 1) {
      expect(await fieldExportContentHash(sqlite.rows[i])).toBe(await fieldExportContentHash(csv.rows[i]));
    }
  });

  it('confirm the edit_log and collection_date formats behind the action-time rules', () => {
    expect(deriveActionTime(rowOf(csv.rows, 'LO-001'), INGESTED)).toMatchObject({ actionAtUtc: '2026-06-12T15:40:00Z', source: 'edit_log' });
    expect(deriveActionTime(rowOf(csv.rows, 'LO-005'), INGESTED)).toMatchObject({ actionAtUtc: '2026-06-15T10:30:00Z', source: 'edit_log' });
    expect(deriveActionTime(rowOf(csv.rows, 'LO-002'), INGESTED)).toMatchObject({ actionAtUtc: '2026-06-12T14:02:00Z', source: 'collection_date' });
    expect(rowOf(csv.rows, 'LO-004').collection_date).toBe('spring 2026');
    expect(deriveActionTime(rowOf(csv.rows, 'LO-004'), INGESTED)).toEqual({ actionAtUtc: INGESTED, source: 'ingested_at', anomaly: 'no reliable action time' });
  });

  it('keep free-text IDs verbatim and expose the case-only duplicate', () => {
    const ids = [];
    for (const row of csv.rows) ids.push(row.samp_name);
    expect(ids).toContain('lo 003_b');
    expect(classifyId('lo 003_b')).toMatchObject({ entityType: 'raw_sample', explicit: false, valid: true });
    expect(caseOnlyDuplicates(ids)).toEqual([['LO-001', 'lo-001']]);
    expect(rowOf(csv.rows, 'lo 003_b').recordedBy).toBe('Jo "JJ" Smith, Al');
  });
});
