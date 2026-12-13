// Typedefs for core/errors.

/**
 * Options of an EchidnaError.
 *
 * @typedef {object} EchidnaErrorOptions
 * @property {string} [message] - Developer message for logs; default '<CODE>: <user text>'.
 * @property {unknown} [cause] - The underlying error.
 * @property {Record<string, unknown>} [context] - Safe data (IDs, counts, file names); unsafe values are dropped.
 */

/**
 * Where an error was turned into error.raised.
 *
 * @typedef {object} ErrorOrigin
 * @property {'action'|'global'|'bus'} source - runAction, a global handler, or bus handler isolation.
 * @property {string|null} [actionId] - Action id (source 'action').
 * @property {string|null} [event] - Event whose handler failed (source 'bus').
 * @property {string|null} [correlationId] - Correlation id of the action run.
 */

export {};
