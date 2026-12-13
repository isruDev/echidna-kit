// Event bus (spec 5.1). Synchronous dispatch in registration order ('*' included).
// Each handler is isolated: a throw or an async rejection becomes error.raised and
// the other handlers still run. A failure inside an error.raised handler goes to the
// console only, never back onto the bus, so a failing logger sink cannot loop.
import { hasEvent } from '../catalog/registry.js';
import { ContractError, toEchidnaError } from '../errors/echidna-error.js';
import { errorPayload } from '../errors/error-payload.js';

/** Wildcard subscription name: receives every event. */
export const ANY_EVENT = '*';

/** The error event; its handlers' failures never re-enter the bus. */
const ERROR_EVENT = 'error.raised';

/**
 * Creates an event bus that validates names against the catalog registry.
 *
 * @param {import('./types.js').BusOptions} [options] - Console for re-entrant failures.
 * @returns {import('./types.js').Bus} The bus.
 * @example
 * const bus = createBus();
 * const off = bus.on('backup.completed', showBackupToast);
 * bus.emit('backup.completed', payload);
 */
export function createBus(options = {}) {
  const out = options.console ?? globalThis.console;
  /**
   * Subscriptions in registration order. Replaced, never mutated, so a running
   * dispatch loop keeps its snapshot.
   *
   * @type {import('./types.js').Subscription[]}
   */
  let subs = [];
  /** Number of error.raised dispatches in progress; failures during them go to the console. */
  let errorDepth = 0;

  /**
   * Subscribes a handler.
   *
   * @param {string} name - Registered event name, or '*'.
   * @param {import('./types.js').EventHandler} handler - Handler.
   * @returns {() => void} Unsubscribe function.
   * @throws {ContractError} CONTRACT_UNKNOWN_NAME for an unregistered name.
   */
  function on(name, handler) {
    if (name !== ANY_EVENT) assertKnown(name);
    const sub = { name, handler };
    subs = [...subs, sub];
    /**
     * Removes this subscription.
     *
     * @returns {void}
     */
    function unsubscribe() {
      subs = withoutSub(subs, sub);
    }
    return unsubscribe;
  }

  /**
   * Dispatches an event synchronously.
   *
   * @param {string} name - Registered event name.
   * @param {unknown} payload - Payload matching the catalog's typedef.
   * @returns {void}
   * @throws {ContractError} CONTRACT_UNKNOWN_NAME for an unregistered name.
   */
  function emit(name, payload) {
    assertKnown(name);
    const isError = name === ERROR_EVENT;
    if (isError) errorDepth += 1;
    try {
      for (const sub of subs) {
        if (sub.name === name || sub.name === ANY_EVENT) runHandler(sub.handler, name, payload);
      }
    } finally {
      if (isError) errorDepth -= 1;
    }
  }

  /**
   * Runs one handler in isolation.
   *
   * @param {import('./types.js').EventHandler} handler - Handler.
   * @param {string} name - Event name.
   * @param {unknown} payload - Payload.
   * @returns {void}
   */
  function runHandler(handler, name, payload) {
    let result;
    try {
      result = handler(payload, name);
    } catch (err) {
      report(err, name);
      return;
    }
    if (result && typeof result.then === 'function') {
      Promise.resolve(result).catch(
        /**
         * Reports an async handler rejection.
         *
         * @param {unknown} err - Rejection reason.
         * @returns {void}
         */
        function onRejected(err) {
          report(err, name);
        },
      );
    }
  }

  /**
   * Turns a handler failure into error.raised, or into a console line when the
   * failing handler was itself handling error.raised (re-entrancy guard).
   *
   * @param {unknown} err - What the handler threw.
   * @param {string} name - Event the handler was handling.
   * @returns {void}
   */
  function report(err, name) {
    if (name === ERROR_EVENT || errorDepth > 0) {
      out.error('echidna bus: an error.raised handler failed', err);
      return;
    }
    emit(ERROR_EVENT, errorPayload(toEchidnaError(err), { source: 'bus', event: name }));
  }

  return { on, emit };
}

/**
 * Throws when an event name is not registered.
 *
 * @param {string} name - Event name.
 * @returns {void}
 * @throws {ContractError} CONTRACT_UNKNOWN_NAME.
 */
function assertKnown(name) {
  if (!hasEvent(name)) throw new ContractError('CONTRACT_UNKNOWN_NAME', { context: { kind: 'event', name } });
}

/**
 * Returns a copy of a subscription list without one subscription.
 *
 * @param {import('./types.js').Subscription[]} list - Current list.
 * @param {import('./types.js').Subscription} sub - Subscription to drop.
 * @returns {import('./types.js').Subscription[]} New list (the same list when absent).
 */
function withoutSub(list, sub) {
  const index = list.indexOf(sub);
  return index === -1 ? list : [...list.slice(0, index), ...list.slice(index + 1)];
}
