// Global handlers (spec 5.2): window `error` and `unhandledrejection` become error.raised.
import { toEchidnaError } from './echidna-error.js';
import { errorPayload } from './error-payload.js';

/**
 * Installs the global error handlers on a target (normally window).
 *
 * @param {EventTarget} target - Where error and unhandledrejection events fire.
 * @param {import('../events/types.js').Bus} bus - The app's bus.
 * @returns {() => void} Uninstall function.
 * @example
 * installGlobalHandlers(window, bus);
 */
export function installGlobalHandlers(target, bus) {
  /**
   * Handles a script error.
   *
   * @param {Event & { error?: unknown, message?: string }} event - ErrorEvent.
   * @returns {void}
   */
  function onError(event) {
    raise(bus, event.error ?? event.message ?? 'error');
  }

  /**
   * Handles an unhandled promise rejection.
   *
   * @param {Event & { reason?: unknown }} event - PromiseRejectionEvent.
   * @returns {void}
   */
  function onRejection(event) {
    raise(bus, event.reason);
  }

  target.addEventListener('error', onError);
  target.addEventListener('unhandledrejection', onRejection);

  /**
   * Removes both handlers.
   *
   * @returns {void}
   */
  function uninstall() {
    target.removeEventListener('error', onError);
    target.removeEventListener('unhandledrejection', onRejection);
  }
  return uninstall;
}

/**
 * Emits error.raised for a value caught globally.
 *
 * @param {import('../events/types.js').Bus} bus - The bus.
 * @param {unknown} value - The error or rejection reason.
 * @returns {void}
 */
function raise(bus, value) {
  bus.emit('error.raised', errorPayload(toEchidnaError(value), { source: 'global' }));
}
