// Typedefs for core/events.

/**
 * A subscriber. Receives the payload and the event name (useful for '*').
 *
 * @callback EventHandler
 * @param {unknown} payload - Event payload; its typedef is named in the catalog entry.
 * @param {string} name - Event name.
 * @returns {void|Promise<void>} A rejection of a returned promise becomes error.raised.
 */

/**
 * The event bus.
 *
 * @typedef {object} Bus
 * @property {(name: string, handler: EventHandler) => () => void} on - Subscribes; returns unsubscribe. '*' receives every event.
 * @property {(name: string, payload: unknown) => void} emit - Dispatches synchronously; throws ContractError for an unknown name.
 */

/**
 * Options of createBus.
 *
 * @typedef {object} BusOptions
 * @property {{ error: (...args: unknown[]) => void }} [console] - Receives failures of error.raised handlers; default globalThis.console.
 */

/**
 * One subscription.
 *
 * @typedef {object} Subscription
 * @property {string} name - Event name or '*'.
 * @property {EventHandler} handler - The handler.
 */

export {};
