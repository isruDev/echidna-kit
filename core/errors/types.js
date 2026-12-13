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

/**
 * Context handed to an action function.
 *
 * @typedef {object} ActionContext
 * @property {string} correlationId - One id per action run; pass it into events and log lines.
 */

/**
 * Outcome of runAction. Exactly one of value or error is set.
 *
 * @typedef {object} ActionResult
 * @property {boolean} ok - True when the action resolved.
 * @property {unknown} [value] - The action's value when ok.
 * @property {import('./echidna-error.js').EchidnaError} [error] - The error when not ok.
 */

/**
 * Options of bindRunAction.
 *
 * @typedef {object} RunActionOptions
 * @property {() => string} [newId] - Correlation id factory; default newCorrelationId.
 */

export {};
