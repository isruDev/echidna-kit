import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { KIT_ERROR_CODES, ERROR_CODE_RE } from './error-codes.js';
import { KIT_EVENTS, EVENT_NAME_RE } from './events.js';

/** Text of contracts/types.js, to check that every payload typedef exists. */
const TYPES_TEXT = readFileSync(new URL('./types.js', import.meta.url), 'utf8');

describe('KIT_ERROR_CODES', () => {
  it('holds exactly the milestone 1 kit codes', () => {
    expect(Object.keys(KIT_ERROR_CODES).sort()).toEqual([
      'BACKUP_PERMISSION_NEEDED',
      'BACKUP_TARGET_UNAVAILABLE',
      'BACKUP_VERIFY_FAILED',
      'CONTRACT_NAME_COLLISION',
      'CONTRACT_ROW_INVALID',
      'CONTRACT_UNKNOWN_NAME',
      'RECORDS_CHAIN_BROKEN',
      'RECORDS_FILE_LOCKED',
      'RECORDS_SCHEMA_MISMATCH',
      'RECORDS_TRUNCATED',
      'RESTORE_ARCHIVE_INVALID',
      'RESTORE_TARGET_NOT_EMPTY',
      'UNEXPECTED',
    ]);
  });

  it('gives every code an area, where/why/fix text and one recovery action', () => {
    for (const [code, entry] of Object.entries(KIT_ERROR_CODES)) {
      expect(ERROR_CODE_RE.test(code)).toBe(true);
      expect(entry.area).toMatch(/^[a-z]+$/);
      expect(entry.userMessage.length).toBeGreaterThan(40);
      expect(entry.recovery.label).not.toBe('');
      expect(entry.recovery.actionId).toMatch(/^[a-z_]+\.[a-z_]+$/);
    }
  });
});

describe('KIT_EVENTS', () => {
  it('holds exactly the milestone 1 kit events', () => {
    expect(Object.keys(KIT_EVENTS).sort()).toEqual([
      'backup.completed',
      'backup.due',
      'backup.failed',
      'backup.started',
      'error.raised',
      'records.audit_failed',
      'records.audit_passed',
      'restore.completed',
    ]);
  });

  it('names every event area.action with its area and a payload typedef in types.js', () => {
    for (const [name, entry] of Object.entries(KIT_EVENTS)) {
      expect(EVENT_NAME_RE.test(name)).toBe(true);
      expect(name.split('.')[0]).toBe(entry.area);
      expect(TYPES_TEXT).toContain(`@typedef {object} ${entry.payload}`);
    }
  });
});
