import { describe, it, expect, afterEach } from 'vitest';
import { registerCatalog } from './register-catalog.js';
import { hasEvent, codeEntry, resetCatalog } from './registry.js';
import { EchidnaError } from '../errors/index.js';
import { codeOf } from '../../test-support/codes.js';

/** A valid eDNAHub-style app catalog. */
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

describe('registerCatalog', () => {
  it('registers app events and codes for the bus and EchidnaError', () => {
    registerCatalog(APP);
    expect(hasEvent('workspace.opened')).toBe(true);
    expect(new EchidnaError('WORKSPACE_FOLDER_INVALID').area).toBe('workspace');
  });

  it('throws CONTRACT_NAME_COLLISION on a kit name and registers nothing', () => {
    const clash = {
      events: { 'error.raised': APP.events['workspace.opened'], 'ingest.completed': APP.events['workspace.opened'] },
    };
    expect(codeOf(registerCatalog.bind(null, clash))).toBe('CONTRACT_NAME_COLLISION');
    expect(hasEvent('ingest.completed')).toBe(false);
  });

  it('throws on a second registration of the same app name', () => {
    registerCatalog(APP);
    expect(codeOf(registerCatalog.bind(null, { codes: APP.codes }))).toBe('CONTRACT_NAME_COLLISION');
  });

  it('rejects malformed names', () => {
    expect(codeOf(registerCatalog.bind(null, { events: { OpenedWorkspace: APP.events['workspace.opened'] } })))
      .toBe('CONTRACT_NAME_COLLISION');
    expect(codeOf(registerCatalog.bind(null, { codes: { 'bad-code': APP.codes.WORKSPACE_FOLDER_INVALID } })))
      .toBe('CONTRACT_NAME_COLLISION');
    expect(codeEntry('bad-code')).toBeNull();
  });
});
