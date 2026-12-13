import { describe, it, expect, afterEach } from 'vitest';
import { hasEvent, eventEntry, codeEntry, eventNames, codeNames, addCatalog, resetCatalog } from './registry.js';

/** An app catalog (shape of eDNAHub's src/contracts). */
const APP = {
  events: { 'workspace.opened': { area: 'workspace', payload: 'WorkspaceOpenedPayload', description: 'Folder opened.' } },
  codes: {
    WORKSPACE_FOLDER_INVALID: {
      area: 'workspace',
      userMessage: 'Choose an empty folder or an existing lab folder.',
      recovery: { label: 'Pick folder', actionId: 'workspace.pick' },
    },
  },
};

afterEach(() => {
  resetCatalog();
});

describe('registry', () => {
  it('starts with the kit catalogs', () => {
    expect(hasEvent('error.raised')).toBe(true);
    expect(eventEntry('backup.completed')?.area).toBe('backup');
    expect(codeEntry('RECORDS_FILE_LOCKED')?.recovery.label).toBe('Retry');
    expect(codeEntry('NOPE')).toBeNull();
    expect(eventNames()).toContain('records.audit_failed');
    expect(codeNames()).toContain('UNEXPECTED');
  });

  it('adds an app catalog and forgets it on reset', () => {
    addCatalog(APP);
    expect(hasEvent('workspace.opened')).toBe(true);
    expect(codeEntry('WORKSPACE_FOLDER_INVALID')?.area).toBe('workspace');
    resetCatalog();
    expect(hasEvent('workspace.opened')).toBe(false);
  });
});
