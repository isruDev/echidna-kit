// runAction (spec 5.2): wraps every user action. Never throws; a failure becomes
// error.raised (with the action id and correlation id) and an { ok: false } result.
import { toEchidnaError } from './echidna-error.js';
import { errorPayload } from './error-payload.js';

/**
 * Makes a new correlation id (one per user action run: one ingest, one backup).
 *
 * @returns {string} A random UUID.
 * @example
 * newCorrelationId(); // '3b2c...'
 */
export function newCorrelationId() {
  return crypto.randomUUID();
}

/**
 * Binds runAction to a bus.
 *
 * @param {import('../events/types.js').Bus} bus - The app's bus.
 * @param {import('./types.js').RunActionOptions} [options] - Correlation id factory.
 * @returns {(actionId: string, fn: (ctx: import('./types.js').ActionContext) => unknown) => Promise<import('./types.js').ActionResult>} runAction.
 * @example
 * const runAction = bindRunAction(bus);
 * button.addEventListener('click', () => runAction('backup.run', runBackupNow));
 */
export function bindRunAction(bus, options = {}) {
  const newId = options.newId ?? newCorrelationId;

  /**
   * Runs one user action.
   *
   * @param {string} actionId - Stable id of the action, e.g. 'ingest.commit'.
   * @param {(ctx: import('./types.js').ActionContext) => unknown} fn - The action; may be async.
   * @returns {Promise<import('./types.js').ActionResult>} ok with value, or not ok with the error.
   */
  async function runAction(actionId, fn) {
    const correlationId = newId();
    try {
      return { ok: true, value: await fn({ correlationId }) };
    } catch (err) {
      const error = toEchidnaError(err);
      bus.emit('error.raised', errorPayload(error, { source: 'action', actionId, correlationId }));
      return { ok: false, error };
    }
  }

  return runAction;
}
