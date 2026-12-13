import { describe, it, expect, vi } from 'vitest';
import { bindRunAction, newCorrelationId } from './run-action.js';
import { createBus } from '../events/index.js';
import { RecordsError } from './echidna-error.js';

/**
 * Returns a fixed correlation id.
 *
 * @returns {string} 'corr-1'.
 */
function fixedId() {
  return 'corr-1';
}

/**
 * Action that returns the correlation id it was given.
 *
 * @param {import('./types.js').ActionContext} ctx - Action context.
 * @returns {Promise<string>} The correlation id.
 */
async function echoId(ctx) {
  return ctx.correlationId;
}

/**
 * Action that fails with a locked file.
 *
 * @returns {Promise<void>} Always rejects.
 * @throws {RecordsError} RECORDS_FILE_LOCKED, as a rejection.
 */
async function lockedAction() {
  throw new RecordsError('RECORDS_FILE_LOCKED', { context: { file: 'used_ids.csv' } });
}

/**
 * Action that fails with a plain error.
 *
 * @returns {void} Never returns.
 * @throws {Error} Always.
 */
function plainFailure() {
  throw new Error('row contents here');
}

describe('runAction', () => {
  it('returns ok with the value and passes the correlation id', async () => {
    const runAction = bindRunAction(createBus(), { newId: fixedId });
    expect(await runAction('ingest.commit', echoId)).toEqual({ ok: true, value: 'corr-1' });
  });

  it('never throws: emits error.raised with the action id and correlation id', async () => {
    const bus = createBus();
    const raised = vi.fn();
    bus.on('error.raised', raised);
    const runAction = bindRunAction(bus, { newId: fixedId });
    const result = await runAction('ingest.commit', lockedAction);
    expect(result.ok).toBe(false);
    expect(result.error?.code).toBe('RECORDS_FILE_LOCKED');
    expect(raised.mock.calls[0][0]).toMatchObject({
      code: 'RECORDS_FILE_LOCKED', source: 'action', actionId: 'ingest.commit', correlationId: 'corr-1',
    });
  });

  it('turns a plain error into UNEXPECTED', async () => {
    const result = await bindRunAction(createBus())('x.y', plainFailure);
    expect(result.error?.code).toBe('UNEXPECTED');
  });
});

describe('newCorrelationId', () => {
  it('makes a UUID', () => {
    expect(newCorrelationId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });
});
