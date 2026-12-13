import { describe, it, expect } from 'vitest';
import { detectCsvKind, detectSqliteKind, FILE_KINDS } from './detect-kind.js';
import { FIELD_EXPORT_V2_ALWAYS } from './field-export-v2.js';
import { LAB_EVENT_COLUMNS } from './lab-events.js';

describe('detect-kind', () => {
  it('classifies CSV headers', () => {
    expect(detectCsvKind(FIELD_EXPORT_V2_ALWAYS)).toBe(FILE_KINDS.fieldExportV2Csv);
    expect(detectCsvKind(LAB_EVENT_COLUMNS)).toBe(FILE_KINDS.labEventsCsv);
    expect(detectCsvKind(['a', 'b'])).toBeNull();
  });

  it('classifies SQLite files by their samples table', () => {
    expect(detectSqliteKind({ samples: [...FIELD_EXPORT_V2_ALWAYS] })).toBe(FILE_KINDS.fieldExportV2Sqlite);
    expect(detectSqliteKind({ other: [...FIELD_EXPORT_V2_ALWAYS] })).toBeNull();
    expect(detectSqliteKind({ samples: ['samp_name'] })).toBeNull();
  });
});
