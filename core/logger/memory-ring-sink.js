// Memory ring sink (spec 5.3): last 500 entries for the UI.

/**
 * Creates a memory ring sink.
 *
 * @param {import('./types.js').MemoryRingOptions} [options] - Capacity.
 * @returns {import('./types.js').MemoryRingSink} The sink.
 * @example
 * const ring = createMemoryRingSink();
 * ring.onChange(renderLogPanel);
 */
export function createMemoryRingSink(options = {}) {
  const { capacity = 500, console: out = globalThis.console } = options;
  let items = [];
  let listeners = [];

  return {
    /**
     * Adds entries.
     *
     * @param {import('./types.js').LogEntry[]} entries - Entries.
     * @returns {void}
     */
    write(entries) {
      items = [...items, ...entries].slice(-capacity);
      for (const listener of listeners) {
        try {
          listener();
        } catch (err) {
          out.error('[echidna-kit logger] ring listener failed', err);
        }
      }
    },
    /**
     * Nothing to flush.
     *
     * @returns {Promise<void>} Resolved.
     */
    async flush() {},
    /**
     * Copies the entries.
     *
     * @returns {import('./types.js').LogEntry[]} Oldest first.
     */
    entries() {
      return [...items];
    },
    /**
     * Empties the ring.
     *
     * @returns {void}
     */
    clear() {
      items = [];
    },
    /**
     * Subscribes to writes.
     *
     * @param {() => void} listener - Called after each write.
     * @returns {() => void} Unsubscribe.
     */
    onChange(listener) {
      listeners = [...listeners, listener];
      /**
       * Removes the listener.
       *
       * @returns {void}
       */
      return function unsubscribe() {
        listeners = listeners.filter(isOther.bind(null, listener));
      };
    },
  };
}

/**
 * Filter callback bound to a listener: true for every other listener.
 *
 * @param {() => void} target - Listener to remove.
 * @param {() => void} item - Listener.
 * @returns {boolean} True when item is not target.
 */
function isOther(target, item) {
  return item !== target;
}
