import { describe, it, expect, beforeEach } from 'vitest';
import { recoveryActionIds, missingRecoveryHandlers } from './recovery.js';
import { registerCatalog } from './register-catalog.js';
import { resetCatalog } from './registry.js';
import { KIT_ERROR_CODES } from '../../contracts/error-codes.js';

/**
 * Recovery handler stub.
 *
 * @returns {void}
 */
function noop() {}

beforeEach(() => {
  resetCatalog();
});

describe('recovery actions', () => {
  it('lists every recovery actionId of kit and app codes, once, sorted', () => {
    registerCatalog({
      events: {},
      codes: { WORKSPACE_PERMISSION_LOST: { area: 'workspace', userMessage: 'Reconnect.', recovery: { label: 'Reconnect lab folder', actionId: 'workspace.reconnect' } } },
    });
    const ids = recoveryActionIds();
    expect(ids).toContain('workspace.reconnect');
    expect(ids).toContain(KIT_ERROR_CODES.UNEXPECTED.recovery.actionId);
    expect([...ids].sort()).toEqual(ids);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('names the actionIds that have no handler (object or Map table)', () => {
    const all = recoveryActionIds();
    const table = {};
    for (const id of all.slice(1)) table[id] = noop;
    expect(missingRecoveryHandlers(table)).toEqual([all[0]]);
    expect(missingRecoveryHandlers(new Map(Object.entries(table)))).toEqual([all[0]]);
  });
});
